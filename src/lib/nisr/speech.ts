export const MAX_SPEECH_TEXT_LENGTH = 4_000;

export function pcmToWavBuffer(pcmBuf: Buffer, sampleRate = 16000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22); // Channels (mono)
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * 2, 28); // Byte rate
  header.writeUInt16LE(channels * 2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

export async function synthesizeNisrSpeech(
  text: string,
  apiKey: string,
  signal: AbortSignal,
  budgetMs = 24_000,
): Promise<Buffer | undefined> {
  const spokenText = text.replace(/[*_#`"]/g, '').trim();
  if (!spokenText) return;

  const models = [...new Set([
    process.env.GEMINI_NISR_TTS_MODEL?.trim(),
    'gemini-3.8-flash-lite-tts',
    'gemini-3.1-flash-tts-preview',
    'gemini-2.5-flash-preview-tts',
    'gemini-3.8-flash-tts',
  ].filter(Boolean))];
  const deadline = performance.now() + budgetMs;

  for (const model of models) {
    const remainingMs = Math.floor(deadline - performance.now());
    if (signal.aborted || remainingMs < 500) return;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Read the following text aloud in its original language, from beginning to end:\n\n${spokenText}` }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
          },
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(remainingMs)]),
      });
      if (!response.ok) {
        console.warn('[nisr] TTS provider HTTP', response.status);
        if ([400, 404, 429, 500, 502, 503, 504].includes(response.status)) continue;
        return;
      }

      const data = await response.json();
      const candidate = data.candidates?.[0];
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') return;
      const parts = candidate?.content?.parts;
      if (!Array.isArray(parts)) return;

      const clips = parts.flatMap((part) => {
        const inline = part?.inlineData;
        if (typeof inline?.data !== 'string' || !inline.data) return [];
        return [{ data: Buffer.from(inline.data, 'base64'), mimeType: String(inline.mimeType || '').toLowerCase() }];
      });
      if (clips.length === 1 && clips[0].mimeType.includes('wav')) return clips[0].data;
      if (!clips.length || clips.some((clip) =>
        !clip.data.length || clip.data.length % 2 !== 0 || !/^audio\/(l16|pcm)(;|$)/.test(clip.mimeType)
      )) return;

      const sampleRates = clips.map(({ mimeType }) => Number(/(?:^|;)\s*rate=(\d+)/.exec(mimeType)?.[1] || 24000));
      if (sampleRates.some((rate) => rate !== sampleRates[0] || rate < 8000 || rate > 48000)) return;
      return pcmToWavBuffer(Buffer.concat(clips.map((clip) => clip.data)), sampleRates[0]);
    } catch (error) {
      console.warn('[nisr] TTS request failed:', error instanceof Error ? error.name : 'unknown');
      return;
    }
  }
}
