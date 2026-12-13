const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const BOLT_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const LIGHTNING_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';

export class NvidiaHttpError extends Error {
  constructor(readonly status: number, readonly validationDetail?: string) {
    super(`NVIDIA returned HTTP ${status}`);
  }
}

export class NvidiaEmptyReplyError extends Error {
  constructor(readonly outcome: 'token-limit' | 'reasoning-only' | 'empty') {
    super('NVIDIA returned no answer text');
  }
}

export async function generateNvidiaReply(options: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  signal: AbortSignal;
  includeValidationDetail?: boolean;
}): Promise<string> {
  const isBolt = options.model === BOLT_MODEL;
  const generation = isBolt
    ? {
      messages: [{ role: 'user', content: `${options.systemInstruction}\n\n${options.prompt}` }],
      temperature: 1,
      top_p: 0.95,
      seed: 42,
      stream: true,
      parallel_tool_calls: true,
      chat_template_kwargs: { enable_thinking: true },
    }
    : {
      messages: [
        { role: 'system', content: options.systemInstruction },
        { role: 'user', content: options.prompt },
      ],
      temperature: 0.7,
      ...(options.model === LIGHTNING_MODEL && {
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      }),
    };
  const response = await fetch(NVIDIA_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
      Accept: isBolt ? 'text/event-stream' : 'application/json',
    },
    body: JSON.stringify({
      model: options.model,
      max_tokens: 1024,
      ...generation,
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    let validationDetail: string | undefined;
    if (options.includeValidationDetail && [400, 422].includes(response.status)) {
      const payload = await response.json().catch(() => null);
      const fieldErrors = Array.isArray(payload?.detail)
        ? payload.detail.map((entry) => entry?.msg).filter((entry) => typeof entry === 'string').join(' · ')
        : undefined;
      const message = [payload?.error?.message, payload?.detail, payload?.message, fieldErrors]
        .find((value): value is string => typeof value === 'string' && Boolean(value.trim()));
      validationDetail = message
        ?.replaceAll(options.apiKey, '[redacted]')
        .replace(/\bnvapi-[A-Za-z0-9_=-]+/gi, '[redacted]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 360);
    }
    throw new NvidiaHttpError(response.status, validationDetail);
  }

  if (isBolt && response.headers.get('content-type')?.includes('text/event-stream')) {
    return readStreamedReply(response);
  }

  const data = await response.json();
  const choice = data?.choices?.[0];
  const answer = choice?.message?.content;
  if (typeof answer === 'string' && answer.trim()) return answer.trim();
  if (choice?.finish_reason === 'length') throw new NvidiaEmptyReplyError('token-limit');
  if (choice?.message?.reasoning_content) throw new NvidiaEmptyReplyError('reasoning-only');
  throw new NvidiaEmptyReplyError('empty');
}

async function readStreamedReply(response: Response): Promise<string> {
  if (!response.body) return '';

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let answer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      const events = (pending + (value ?? '')).split(/\r?\n\r?\n/);
      pending = done ? '' : events.pop() ?? '';

      for (const event of events) {
        const data = event.split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (!data) continue;
        if (data.trim() === '[DONE]') return answer.trim();

        const payload = JSON.parse(data);
        if (payload?.error) throw new Error('NVIDIA stream failed');
        const content = payload?.choices?.[0]?.delta?.content;
        if (typeof content === 'string') answer += content;
      }
      if (done) return answer.trim();
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
