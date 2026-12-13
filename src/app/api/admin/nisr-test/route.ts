import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { withPrivateResponseHeaders } from '@/lib/api/admin-auth';
import { generateNvidiaReply, NvidiaEmptyReplyError, NvidiaHttpError } from '@/lib/nisr/nvidia-chat';
import { buildSystemInstruction, extractAnswer } from '@/lib/nisr/text-prompt';
import { rateLimiter } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const adminEmails = new Set(['admin@el7lm.com', 'admin@elhilm.com']);
const adminRoles = new Set(['admin', 'super_admin', 'super-admin']);
const timeoutMs = 10_000;

function json(body: object, status = 200) {
  return withPrivateResponseHeaders(NextResponse.json(body, { status }));
}

async function getLabAdmin(request: NextRequest) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return { response: json({ error: 'سجّل الدخول بحساب الإدارة.' }, 401) };

  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    const user = data?.user;
    if (error || !user) return { response: json({ error: 'جلسة الدخول غير صالحة.' }, 401) };

    const hasAdminRole = adminRoles.has(String(user.app_metadata?.role || '').toLowerCase());
    const hasAdminEmail = Boolean(user.email_confirmed_at && adminEmails.has(user.email?.toLowerCase() || ''));
    if (!hasAdminRole && !hasAdminEmail) {
      return { response: json({ error: 'صفحة الاختبار متاحة لحسابات الإدارة المعتمدة فقط.' }, 403) };
    }

    return { user };
  } catch {
    return { response: json({ error: 'تعذر التحقق من جلسة الإدارة.' }, 503) };
  }
}

export async function GET(request: NextRequest) {
  const access = await getLabAdmin(request);
  return access.response ?? json({ authorized: true });
}

export async function POST(request: NextRequest) {
  const access = await getLabAdmin(request);
  if (access.response) return access.response;

  const rate = rateLimiter.check(`nisr-lab:${access.user.id}`, { max: 6, windowMs: 60_000, minIntervalMs: 1_000 });
  if (!rate.allowed) return json({ error: 'انتظر قليلًا قبل إعادة الاختبار.' }, 429);

  const body = await request.json().catch(() => null);
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > 800) {
    return json({ error: 'اكتب سؤالًا من 1 إلى 800 حرف.' }, 400);
  }

  const nvidiaKey = process.env.NVIDIA_API_KEY?.trim();
  const nvidiaModel = process.env.NVIDIA_NISR_MODEL?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_NISR_MODEL?.trim() || 'gemini-3.1-flash-lite';
  const systemInstruction = buildSystemInstruction('ar');
  const prompt = `[Player Question/Request]:\n${message}\n\n[Fictional Player Profile]:\n- Primary position: Right back\n- Preferred foot: Right\n- Height: 175 cm\n- Weight: 68 kg`;

  async function measure(provider: string, model: string | undefined, run?: (signal: AbortSignal) => Promise<string>) {
    if (!run) return { provider, model, error: 'إعدادات المزود ناقصة.' };
    const start = performance.now();
    const timeout = AbortSignal.timeout(timeoutMs);
    try {
      const answer = await run(AbortSignal.any([request.signal, timeout]));
      const durationMs = Math.round(performance.now() - start);
      return answer
        ? { provider, model, durationMs, answer }
        : { provider, model, durationMs, error: 'المزود لم يرجع ردًا نصيًا صالحًا.' };
    } catch (error) {
      const durationMs = Math.round(performance.now() - start);
      if (timeout.aborted) {
        return { provider, model, durationMs, error: 'انتهت مهلة الاختبار (10 ثوانٍ).' };
      }
      if (error instanceof NvidiaEmptyReplyError) {
        const details = {
          'token-limit': 'وصل النموذج إلى حد التوليد قبل كتابة الإجابة.',
          'reasoning-only': 'أعاد النموذج بيانات التفكير فقط، من دون إجابة.',
          empty: 'انتهى الطلب بدون نص في حقل الإجابة.',
        };
        return { provider, model, durationMs, error: 'المزود لم يرجع ردًا نصيًا صالحًا.', detail: details[error.outcome] };
      }
      if (error instanceof ProviderHttpError || error instanceof NvidiaHttpError) {
        return {
          provider,
          model,
          durationMs,
          error: `خطأ من المزود (HTTP ${error.status}).`,
          detail: error instanceof NvidiaHttpError ? error.validationDetail : undefined,
        };
      }
      return { provider, model, durationMs, error: 'تعذر الاتصال بالمزود.' };
    }
  }

  const results = await Promise.all([
    measure('NVIDIA', nvidiaModel, nvidiaKey && nvidiaModel
      ? (signal) => generateNvidiaReply({
        apiKey: nvidiaKey, model: nvidiaModel, systemInstruction, prompt, signal, includeValidationDetail: true,
      })
      : undefined),
    measure('Gemini', geminiModel, geminiKey ? async (signal) => {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
        }),
        signal,
      });
      if (!response.ok) throw new ProviderHttpError(response.status);
      return extractAnswer(await response.json());
    } : undefined),
  ]);

  return json({ results });
}

class ProviderHttpError extends Error {
  constructor(readonly status: number) {
    super('Provider request failed');
  }
}
