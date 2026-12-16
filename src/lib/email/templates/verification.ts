import {
  buildBrandedEmailHeader,
  buildBrandedEmailFooter,
  EL7LM_WHATSAPP_DISPLAY,
  EL7LM_WHATSAPP_URL,
} from '@/lib/email/opportunity-emails';

interface VerificationEmailParams {
  userName?: string;
  otpCode?: string;
  verificationLink?: string;
  expiresIn?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateVerificationEmail({
  userName = 'اللاعب الكريم',
  otpCode,
  verificationLink,
  expiresIn = '30 دقيقة',
}: VerificationEmailParams): string {
  const safeName = escapeHtml(userName);
  const safeExpiry = escapeHtml(expiresIn);

  const otpSection = otpCode
    ? `<div style="margin:20px 0;padding:18px;background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;text-align:center;">
         <div style="font-size:12px;color:#047857;font-weight:bold;margin-bottom:8px;">رمز التحقق الخاص بك</div>
         <div style="font-family:monospace;font-size:30px;font-weight:bold;letter-spacing:6px;color:#065f46;" dir="ltr">${escapeHtml(otpCode)}</div>
       </div>`
    : '';

  const linkSection = verificationLink
    ? `<div style="text-align:center;margin:22px 0;">
         <a href="${escapeHtml(verificationLink)}" style="display:inline-block;background-color:#059669;color:#ffffff;padding:13px 28px;border-radius:10px;font-size:14px;font-weight:bold;text-decoration:none;">
           تأكيد البريد الإلكتروني
         </a>
       </div>
       <p style="margin:12px 0 0;font-size:11px;color:#94a3b8;word-break:break-all;line-height:1.6;">
         أو انسخ الرابط التالي:<br />
         <a href="${escapeHtml(verificationLink)}" style="color:#047857;">${escapeHtml(verificationLink)}</a>
       </p>`
    : '';

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>تأكيد الحساب - منصة الحلم</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          ${buildBrandedEmailHeader('منصة الحلم الرياضية · El7lm', 'تأكيد البريد الإلكتروني')}
          <tr>
            <td style="padding:26px;">
              <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">مرحباً ${safeName}،</h2>
              <p style="margin:0 0 14px;font-size:14px;color:#475569;line-height:1.8;">
                شكراً لتسجيلك في منصة الحلم الرياضية. أكمل تأكيد بريدك الإلكتروني باستخدام ${otpCode ? 'الرمز التالي' : 'الزر التالي'}:
              </p>
              ${otpSection}
              ${linkSection}
              <div style="margin-top:16px;padding:12px 16px;background-color:#f8fafc;border-right:3px solid #059669;border-radius:8px;font-size:12px;color:#475569;line-height:1.7;">
                هذا ${otpCode ? 'الرمز' : 'الرابط'} صالح لمدة <strong>${safeExpiry}</strong>. لا تشاركه مع أي شخص.
              </div>
            </td>
          </tr>
          ${buildBrandedEmailFooter({
            reasonText: 'رسالة تحقق آلية من منصة الحلم الرياضية (info@el7lm.com).',
          })}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function generateVerificationEmailText({
  userName = 'اللاعب الكريم',
  otpCode,
  verificationLink,
  expiresIn = '30 دقيقة',
}: VerificationEmailParams): string {
  const details = [
    otpCode ? `رمز التحقق: ${otpCode}` : null,
    verificationLink ? `رابط التأكيد: ${verificationLink}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return `مرحباً ${userName}،\n\nلتأكيد حسابك في منصة الحلم (صالح لمدة ${expiresIn}):\n${details}\n\nللمساعدة عبر واتساب: ${EL7LM_WHATSAPP_URL} (${EL7LM_WHATSAPP_DISPLAY})`;
}
