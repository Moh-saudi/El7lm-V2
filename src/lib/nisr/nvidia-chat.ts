const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

export class NvidiaHttpError extends Error {
  constructor(readonly status: number, readonly validationDetail?: string) {
    super(`NVIDIA returned HTTP ${status}`);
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
  const response = await fetch(NVIDIA_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify({
      model: options.model,
      messages: [
        { role: 'system', content: options.systemInstruction },
        { role: 'user', content: options.prompt },
      ],
      max_tokens: 1024,
      temperature: 0.7,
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

  const data = await response.json();
  const answer = data?.choices?.[0]?.message?.content;
  return typeof answer === 'string' ? answer.trim() : '';
}
