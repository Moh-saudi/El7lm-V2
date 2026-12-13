import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { verifyUnsubscribeToken } from '@/lib/email/opportunity-emails';

async function recordUnsubscribe(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const db = getSupabaseAdmin();

  const { data: existing } = await db
    .from('email_logs')
    .select('id')
    .eq('type', 'unsubscribe')
    .eq('to', normalized)
    .limit(1)
    .maybeSingle();

  if (existing) return;

  await db.from('email_logs').insert({
    id: crypto.randomUUID(),
    to: normalized,
    subject: 'Unsubscribed from daily opportunities digest',
    type: 'unsubscribe',
    status: 'success',
    sentAt: Date.now(),
    metadata: {
      unsubscribedAt: new Date().toISOString(),
    },
  });
}

function renderHtmlPage(params: { ok: boolean; email?: string; messageAr: string; messageEn: string }) {
  const safeEmail = params.email ? params.email.replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>إلغاء الاشتراك — منصة الحلم</title>
</head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Tahoma,Arial,sans-serif;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;">
  <div style="max-width:460px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
    <div style="font-size:18px;font-weight:bold;color:${params.ok ? '#047857' : '#be123c'};margin-bottom:10px;">
      ${params.messageAr}
    </div>
    <div style="font-size:13px;color:#475569;margin-bottom:14px;">${params.messageEn}</div>
    ${safeEmail ? `<div style="font-family:monospace;font-size:12px;background:#f1f5f9;padding:8px 12px;border-radius:8px;margin-bottom:18px;color:#0f172a;" dir="ltr">${safeEmail}</div>` : ''}
    <a href="https://www.el7lm.com/explore" style="display:inline-block;background:#0f172a;color:#fff;text-decoration:none;font-size:13px;font-weight:bold;padding:10px 22px;border-radius:10px;">
      العودة إلى صفحة الفرص والمعايشات
    </a>
  </div>
</body>
</html>`;
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || '';
  const email = verifyUnsubscribeToken(token);

  if (!email) {
    return new NextResponse(
      renderHtmlPage({
        ok: false,
        messageAr: 'رابط إلغاء الاشتراك غير صالح أو منتهي الصلاحية',
        messageEn: 'Invalid or expired unsubscribe link.',
      }),
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  try {
    await recordUnsubscribe(email);
  } catch (err) {
    console.warn('⚠️ [Unsubscribe] Failed to record opt-out:', err);
  }

  return new NextResponse(
    renderHtmlPage({
      ok: true,
      email,
      messageAr: 'تم إلغاء اشتراكك في النشرة اليومية للفرص بنجاح',
      messageEn: 'You have been unsubscribed from daily opportunity alerts.',
    }),
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

export async function POST(request: NextRequest) {
  let token = request.nextUrl.searchParams.get('token') || '';
  if (!token) {
    const text = await request.text().catch(() => '');
    const params = new URLSearchParams(text);
    token = params.get('token') || '';
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json({ ok: false, error: 'Invalid token' }, { status: 400 });
  }

  try {
    await recordUnsubscribe(email);
    return NextResponse.json({ ok: true, unsubscribed: email });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Failed' }, { status: 500 });
  }
}
