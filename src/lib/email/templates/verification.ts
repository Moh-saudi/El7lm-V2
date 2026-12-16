import {
  buildBrandedEmailFooter,
  buildBrandedEmailHeader,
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
  userName = 'Player',
  otpCode,
  verificationLink,
  expiresIn = '10 minutes',
}: VerificationEmailParams): string {
  const safeName = escapeHtml(userName.trim() || 'Player');
  const safeExpiry = escapeHtml(expiresIn);

  const otpSection = otpCode
    ? `<div style="margin:22px 0;padding:22px 18px;background-color:#f0fdf4;border:1px solid #a7f3d0;border-radius:12px;text-align:center;">
         <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#047857;font-weight:bold;margin-bottom:10px;">One-Time Verification Code</div>
         <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#065f46;line-height:1.2;" dir="ltr">${escapeHtml(otpCode)}</div>
       </div>`
    : '';

  const linkSection = verificationLink
    ? `<div style="text-align:center;margin:24px 0;">
         <a href="${escapeHtml(verificationLink)}" style="display:inline-block;background-color:#0b1426;color:#ffffff;padding:13px 28px;border-radius:10px;font-size:14px;font-weight:bold;text-decoration:none;">
           Verify Email Address
         </a>
       </div>
       <p style="margin:12px 0 0;font-size:11px;color:#94a3b8;word-break:break-all;line-height:1.6;">
         Or copy and open this link in your browser:<br />
         <a href="${escapeHtml(verificationLink)}" style="color:#047857;">${escapeHtml(verificationLink)}</a>
       </p>`
    : '';

  return `<!DOCTYPE html>
<html dir="ltr" lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Email Verification - El7lm</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px -12px rgba(11,20,38,0.12);">
          ${buildBrandedEmailHeader('EL7LM SPORTS PLATFORM', 'Email Verification', { dir: 'ltr' })}
          <tr>
            <td style="padding:28px 28px 24px;text-align:left;">
              <h2 style="margin:0 0 10px;font-size:19px;font-weight:700;color:#0f172a;">Hello ${safeName},</h2>
              <p style="margin:0 0 14px;font-size:14px;color:#475569;line-height:1.7;">
                ${
                  otpCode
                    ? 'Enter the verification code below to verify your email address and access your El7lm account:'
                    : 'Click the button below to confirm your email address and activate your El7lm account:'
                }
              </p>
              ${otpSection}
              ${linkSection}
              <div style="margin-top:18px;padding:13px 16px;background-color:#f8fafc;border-left:3px solid #10b981;border-radius:8px;font-size:12px;color:#475569;line-height:1.65;">
                This ${otpCode ? 'code' : 'link'} expires in <strong style="color:#0f172a;">${safeExpiry}</strong>. For your security, never share it with anyone. If you did not request this email, you can safely ignore it.
              </div>
            </td>
          </tr>
          ${buildBrandedEmailFooter({
            lang: 'en',
            reasonText: 'Automated security email from El7lm Sports Platform (info@el7lm.com).',
          })}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function generateVerificationEmailText({
  userName = 'Player',
  otpCode,
  verificationLink,
  expiresIn = '10 minutes',
}: VerificationEmailParams): string {
  const safeName = userName.trim() || 'Player';
  const details = [
    otpCode ? `Verification Code: ${otpCode}` : null,
    verificationLink ? `Verification Link: ${verificationLink}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return `Hello ${safeName},\n\nUse the details below to verify your email on El7lm (valid for ${expiresIn}):\n${details}\n\nIf you did not request this, you can safely ignore this message.\nWhatsApp Support: ${EL7LM_WHATSAPP_URL} (${EL7LM_WHATSAPP_DISPLAY})`;
}
