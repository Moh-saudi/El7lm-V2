const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

export class NvidiaHttpError extends Error {
  constructor(readonly status: number) {
    super(`NVIDIA returned HTTP ${status}`);
  }
}

export async function generateNvidiaReply(options: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  signal: AbortSignal;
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
    throw new NvidiaHttpError(response.status);
  }

  const data = await response.json();
  const answer = data?.choices?.[0]?.message?.content;
  return typeof answer === 'string' ? answer.trim() : '';
}
