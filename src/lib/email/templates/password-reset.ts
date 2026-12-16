import {
  buildBrandedEmailHeader,
  buildBrandedEmailFooter,
  EL7LM_WHATSAPP_DISPLAY,
  EL7LM_WHATSAPP_URL,
} from '@/lib/email/opportunity-emails';

interface PasswordResetParams {
  userName?: string;
  resetLink?: string;
  token?: string;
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

export function generatePasswordResetEmail({
  userName = 'اللاعب الكريم',
  resetLink = 'https://www.el7lm.com/auth/reset-password',
  token,
  expiresIn = '60 دقيقة',
}: PasswordResetParams): string {
  const safeName = escapeHtml(userName);
  const safeLink = escapeHtml(resetLink);
  const safeExpiry = escapeHtml(expiresIn);
  const tokenBlock = token
    ? `<div style="margin:14px 0 0;padding:12px 16px;background-color:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;text-align:center;">
         <div style="font-size:11px;color:#64748b;margin-bottom:4px;">أو استخدم رمز التحقق اليدوي</div>
         <div style="font-family:monospace;font-size:16px;font-weight:bold;letter-spacing:2px;color:#0f172a;">${escapeHtml(token)}</div>
       </div>`
    : '';

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>إعادة تعيين كلمة المرور - منصة الحلم</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          ${buildBrandedEmailHeader('منصة الحلم الرياضية · El7lm', 'إعادة تعيين كلمة المرور')}
          <tr>
            <td style="padding:26px;">
              <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">مرحباً ${safeName}،</h2>
              <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.8;">
                تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في منصة الحلم. اضغط على الزر التالي لاختيار كلمة مرور جديدة:
              </p>
              <div style="text-align:center;margin:22px 0;">
                <a href="${safeLink}" style="display:inline-block;background-color:#059669;color:#ffffff;padding:13px 28px;border-radius:10px;font-size:14px;font-weight:bold;text-decoration:none;">
                  تعيين كلمة مرور جديدة
                </a>
              </div>
              <div style="padding:12px 16px;background-color:#fef3c7;border-right:3px solid #d97706;border-radius:8px;font-size:12px;color:#92400e;line-height:1.7;">
                هذا الرابط صالح لمدة <strong>${safeExpiry}</strong> فقط. إذا لم تطلب تغيير كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان.
              </div>
              ${tokenBlock}
              <p style="margin:18px 0 0;font-size:11px;color:#94a3b8;word-break:break-all;line-height:1.6;">
                إذا لم يعمل الزر، انسخ الرابط التالي في متصفحك:<br />
                <a href="${safeLink}" style="color:#047857;">${safeLink}</a>
              </p>
            </td>
          </tr>
          ${buildBrandedEmailFooter({
            reasonText: 'رسالة أمان آلية من منصة الحلم الرياضية (info@el7lm.com).',
          })}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function generatePasswordResetEmailText({
  userName = 'اللاعب الكريم',
  resetLink = 'https://www.el7lm.com/auth/reset-password',
  token,
  expiresIn = '60 دقيقة',
}: PasswordResetParams): string {
  return `مرحباً ${userName}،\n\nتلقينا طلباً لإعادة تعيين كلمة المرور لحسابك في منصة الحلم.\nاضغط على الرابط التالي (صالح لمدة ${expiresIn}):\n${resetLink}${token ? `\n\nرمز التحقق اليدوي: ${token}` : ''}\n\nللمساعدة عبر واتساب: ${EL7LM_WHATSAPP_URL} (${EL7LM_WHATSAPP_DISPLAY})`;
}

export const generatePasswordResetPlainText = generatePasswordResetEmailText;
