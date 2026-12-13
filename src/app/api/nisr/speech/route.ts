import { NextRequest, NextResponse } from 'next/server';
import { authorizeUser } from '@/lib/api/user-auth';
import { MAX_SPEECH_TEXT_LENGTH, synthesizeNisrSpeech } from '@/lib/nisr/speech';
import { rateLimiter } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const cacheHeaders = { 'Cache-Control': 'private, no-store' };

function failure(code: string, status: number) {
  return NextResponse.json({ code }, { status, headers: cacheHeaders });
}

export async function POST(request: NextRequest) {
  const started = performance.now();
  const authorization = await authorizeUser(request);
  if (!authorization.ok) return authorization.response;

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > MAX_SPEECH_TEXT_LENGTH) return failure('NISR_EMPTY_REQUEST', 400);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return failure('NISR_NOT_CONFIGURED', 503);

  const rate = rateLimiter.check(`nisr-speech:${authorization.user.id}`, {
    max: 10,
    windowMs: 60_000,
    minIntervalMs: 500,
  });
  if (!rate.allowed) return failure('NISR_RATE_LIMITED', 429);

  const budgetMs = Math.floor(54_000 - (performance.now() - started));
  if (budgetMs <= 0) return failure('NISR_UPSTREAM_UNAVAILABLE', 502);
  const wav = await synthesizeNisrSpeech(text, apiKey, request.signal, budgetMs);
  if (!wav?.length) return failure('NISR_UPSTREAM_UNAVAILABLE', 502);

  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= wav.length) {
        controller.close();
        return;
      }
      const chunk = wav.subarray(offset, offset + 64 * 1024);
      controller.enqueue(chunk);
      offset += chunk.length;
    },
  });

  return new Response(stream, {
    headers: { ...cacheHeaders, 'Content-Type': 'audio/wav', 'X-Content-Type-Options': 'nosniff' },
  });
}
