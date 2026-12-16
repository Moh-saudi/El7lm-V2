import crypto from 'crypto';
import { EL7LM_PLAY_STORE_URL } from '@/components/opportunities/opportunity-utils';

const SITE_BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.el7lm.com').replace(/\/$/, '');
const EL7LM_LOGO_URL = `${SITE_BASE_URL}/assets/img/logo-emblem.png`;

function getUnsubscribeSecret(): string {
  return (
    process.env.CRON_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'el7lm-email-unsub-secret'
  );
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveSafeEmailImageUrl(raw?: string | null): string | null {
  const val = String(raw || '').trim();
  if (!val) return null;
  if (val.startsWith('/')) return `${SITE_BASE_URL}${val}`;
  if (!val.startsWith('https://') && !val.startsWith('http://')) return null;

  try {
    const parsed = new URL(val);
    const pathLower = parsed.pathname.toLowerCase();
    // Skip dynamic PHP/HTML endpoints that return anti-bot HTML instead of raw image bytes
    if (pathLower.endsWith('.php') || pathLower.endsWith('.html') || pathLower.endsWith('.htm')) {
      return null;
    }
    return val;
  } catch {
    return null;
  }
}

export function getCountryFlagPngUrl(countryCode?: string | null): string | null {
  const code = String(countryCode || '').trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(code)) return null;
  return `https://flagcdn.com/w40/${code}.png`;
}

export function createUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const encodedEmail = Buffer.from(normalized, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(normalized)
    .digest('hex')
    .slice(0, 32);
  return `${encodedEmail}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedEmail = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedEmail || !providedSig) return null;

  let decodedEmail = '';
  try {
    decodedEmail = Buffer.from(encodedEmail, 'base64url').toString('utf8').trim().toLowerCase();
  } catch {
    return null;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(decodedEmail)) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(decodedEmail)
    .digest('hex')
    .slice(0, 32);

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return null;

  return crypto.timingSafeEqual(a, b) ? decodedEmail : null;
}

export function buildUnsubscribeUrl(email: string): string {
  return `${SITE_BASE_URL}/api/email/unsubscribe?token=${encodeURIComponent(
    createUnsubscribeToken(email),
  )}`;
}

function buildBrandedEmailHeader(subtitle: string, title: string): string {
  return `
  <tr>
    <td style="background:linear-gradient(135deg,#0b1426 0%,#102542 100%);background-color:#0b1426;padding:24px 28px;text-align:right;border-bottom:3px solid #10b981;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="vertical-align:middle;width:58px;">
            <div style="width:50px;height:50px;background-color:#ffffff;border-radius:12px;padding:5px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
              <img src="${escapeHtml(EL7LM_LOGO_URL)}" alt="El7lm" width="40" height="40" style="display:block;width:40px;height:40px;object-fit:contain;margin:0 auto;" />
            </div>
          </td>
          <td style="vertical-align:middle;padding-right:14px;">
            <div style="color:#34d399;font-size:12px;font-weight:bold;letter-spacing:0.3px;margin-bottom:4px;">${escapeHtml(subtitle)}</div>
            <div style="color:#ffffff;font-size:20px;font-weight:bold;line-height:1.35;">${escapeHtml(title)}</div>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

export function generateApplicationConfirmEmail(params: {
  playerName: string;
  opportunityTitle: string;
  organizerName: string;
  countryLabel?: string;
  countryCode?: string;
  feeText?: string;
  deadlineText?: string;
  coverImage?: string | null;
  organizerLogo?: string | null;
  opportunityUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.playerName || 'كابتن');
  const safeTitle = escapeHtml(params.opportunityTitle);
  const safeOrganizer = escapeHtml(params.organizerName || 'منصة الحلم');
  const safeCountry = escapeHtml(params.countryLabel || '');
  const safeFee = escapeHtml(params.feeText || '');
  const safeDeadline = escapeHtml(params.deadlineText || '');
  const safeCover = resolveSafeEmailImageUrl(params.coverImage);
  const safeOrgLogo = resolveSafeEmailImageUrl(params.organizerLogo);
  const flagUrl = getCountryFlagPngUrl(params.countryCode);

  const subject = `تأكيد التقديم: ${params.opportunityTitle} — منصة الحلم`;

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
          ${buildBrandedEmailHeader('منصة الحلم الرياضية · El7lm', 'تم استلام تقديمك بنجاح')}
          <tr>
            <td style="padding:24px 26px;text-align:right;font-size:14px;line-height:1.75;color:#334155;">
              <p style="margin:0 0 12px;">أهلاً <strong>${safeName}</strong>،</p>
              <p style="margin:0 0 18px;">تم تسجيل طلب تقديمك وإرسال بياناتك إلى الجهة المنظمة بنجاح:</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border-radius:14px;border:1px solid #e2e8f0;overflow:hidden;margin-bottom:22px;">
                ${
                  safeCover
                    ? `<tr>
                  <td>
                    <a href="${escapeHtml(params.opportunityUrl)}" style="display:block;text-decoration:none;">
                      <img src="${escapeHtml(safeCover)}" alt="${safeTitle}" width="548" style="display:block;width:100%;max-height:240px;object-fit:cover;background-color:#0f172a;" />
                    </a>
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:18px;">
                    <div style="font-size:17px;font-weight:bold;color:#0f172a;margin-bottom:10px;line-height:1.45;">${safeTitle}</div>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;color:#475569;">
                      <tr>
                        <td style="padding:3px 0;">
                          ${safeOrgLogo ? `<img src="${escapeHtml(safeOrgLogo)}" alt="${safeOrganizer}" width="18" height="18" style="vertical-align:middle;border-radius:50%;margin-left:6px;object-fit:cover;" />` : ''}
                          <strong>الجهة المنظمة:</strong> ${safeOrganizer}
                        </td>
                      </tr>
                      ${
                        safeCountry
                          ? `<tr>
                        <td style="padding:3px 0;">
                          ${flagUrl ? `<img src="${escapeHtml(flagUrl)}" alt="${safeCountry}" width="20" height="14" style="vertical-align:middle;border-radius:2px;margin-left:6px;border:1px solid #e2e8f0;" />` : ''}
                          <strong>الدولة:</strong> ${safeCountry}
                        </td>
                      </tr>`
                          : ''
                      }
                      ${safeFee ? `<tr><td style="padding:3px 0;"><strong>الرسوم:</strong> ${safeFee}</td></tr>` : ''}
                      ${safeDeadline ? `<tr><td style="padding:3px 0;"><strong>آخر موعد للتقديم:</strong> ${safeDeadline}</td></tr>` : ''}
                    </table>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin:22px 0;">
                <a href="${escapeHtml(params.opportunityUrl)}" style="display:inline-block;background-color:#047857;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 28px;border-radius:10px;">عرض تفاصيل الفرصة</a>
              </div>

              <div style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:14px 16px;font-size:13px;color:#065f46;">
                يمكنك متابعة حالة طلبك واستكمال ملفك الرياضي وفيديوهات المهارات عبر <strong>تطبيق الحلم</strong>:
                <div style="margin-top:8px;">
                  <a href="${escapeHtml(EL7LM_PLAY_STORE_URL)}" style="color:#047857;font-weight:bold;text-decoration:underline;">تحميل تطبيق الحلم من Google Play</a>
                </div>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 26px;text-align:center;font-size:11px;color:#64748b;line-height:1.6;">
              هذه الرسالة مرسلة من منصة الحلم (info@el7lm.com).
              <div style="margin-top:6px;">
                <a href="${escapeHtml(params.unsubscribeUrl)}" style="color:#475569;text-decoration:underline;">إلغاء الاشتراك في الإشعارات اليومية</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `أهلاً ${params.playerName || 'كابتن'}،`,
    `تم استلام تقديمك بنجاح على فرصة: ${params.opportunityTitle}`,
    `الجهة المنظمة: ${params.organizerName || 'منصة الحلم'}`,
    params.countryLabel ? `الدولة: ${params.countryLabel}` : '',
    params.feeText ? `الرسوم: ${params.feeText}` : '',
    params.deadlineText ? `آخر موعد: ${params.deadlineText}` : '',
    `تفاصيل الفرصة: ${params.opportunityUrl}`,
    `تطبيق الحلم: ${EL7LM_PLAY_STORE_URL}`,
    `إلغاء الاشتراك: ${params.unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

export interface DailyDigestOpportunityItem {
  id: string;
  title: string;
  organizerName: string;
  countryLabel: string;
  countryCode?: string;
  city?: string;
  typeLabel: string;
  feeText: string;
  deadlineText?: string;
  coverImage?: string | null;
  organizerLogo?: string | null;
  url: string;
}

export function generateDailyDigestEmail(params: {
  recipientName: string;
  opportunities: DailyDigestOpportunityItem[];
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.recipientName || 'كابتن');
  const count = params.opportunities.length;
  const exploreAllUrl = `${SITE_BASE_URL}/explore`;
  const subject = `أحدث ${count} فرص ومعايشات كرة القدم المتاحة الآن — منصة الحلم`;

  const cardsHtml = params.opportunities
    .map((opp) => {
      const safeTitle = escapeHtml(opp.title);
      const safeOrg = escapeHtml(opp.organizerName);
      const safeCountry = escapeHtml(opp.countryLabel || 'دولي');
      const safeCity = opp.city ? escapeHtml(opp.city) : '';
      const safeType = escapeHtml(opp.typeLabel);
      const safeFee = escapeHtml(opp.feeText);
      const safeDeadline = opp.deadlineText ? escapeHtml(opp.deadlineText) : '';
      const safeCover = resolveSafeEmailImageUrl(opp.coverImage);
      const safeOrgLogo = resolveSafeEmailImageUrl(opp.organizerLogo);
      const flagUrl = getCountryFlagPngUrl(opp.countryCode);

      return `
      <tr>
        <td style="padding-bottom:18px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,0.04);">
            ${
              safeCover
                ? `<tr>
              <td>
                <a href="${escapeHtml(opp.url)}" style="display:block;text-decoration:none;">
                  <img src="${escapeHtml(safeCover)}" alt="${safeTitle}" width="570" style="display:block;width:100%;max-height:210px;object-fit:cover;background-color:#0f172a;" />
                </a>
              </td>
            </tr>`
                : ''
            }
            <tr>
              <td style="padding:16px 18px;text-align:right;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td style="vertical-align:middle;">
                      <span style="display:inline-block;background-color:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:11px;font-weight:bold;padding:3px 10px;border-radius:999px;">${safeType}</span>
                      <span style="display:inline-block;margin-right:6px;background-color:#f8fafc;color:#334155;border:1px solid #e2e8f0;font-size:11px;font-weight:bold;padding:3px 10px;border-radius:999px;">
                        ${flagUrl ? `<img src="${escapeHtml(flagUrl)}" alt="${safeCountry}" width="16" height="11" style="vertical-align:middle;border-radius:2px;margin-left:4px;" />` : ''}
                        ${safeCountry}${safeCity ? ` · ${safeCity}` : ''}
                      </span>
                    </td>
                  </tr>
                </table>

                <div style="font-size:16px;font-weight:bold;color:#0f172a;margin-bottom:8px;line-height:1.45;">
                  <a href="${escapeHtml(opp.url)}" style="color:#0f172a;text-decoration:none;">${safeTitle}</a>
                </div>

                <div style="font-size:12px;color:#475569;margin-bottom:12px;line-height:1.7;">
                  ${safeOrgLogo ? `<img src="${escapeHtml(safeOrgLogo)}" alt="${safeOrg}" width="16" height="16" style="vertical-align:middle;border-radius:50%;margin-left:5px;object-fit:cover;" />` : ''}
                  <strong>المنظم:</strong> ${safeOrg}
                  &nbsp;|&nbsp;
                  <strong>الرسوم:</strong> <span style="color:#0f172a;font-weight:bold;">${safeFee}</span>
                  ${safeDeadline ? `&nbsp;|&nbsp; <strong>آخر موعد:</strong> ${safeDeadline}` : ''}
                </div>

                <a href="${escapeHtml(opp.url)}" style="display:inline-block;background-color:#0b1426;color:#ffffff;text-decoration:none;font-size:12px;font-weight:bold;padding:9px 18px;border-radius:9px;">عرض التفاصيل والتقديم</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>النشرة اليومية للفرص والمعايشات — منصة الحلم</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
          ${buildBrandedEmailHeader('منصة الحلم الرياضية · النشرة اليومية', 'أحدث الفرص والمعايشات المفتوحة للتقديم')}
          <tr>
            <td style="padding:22px 22px 10px;text-align:right;font-size:14px;color:#334155;background-color:#f8fafc;">
              <p style="margin:0 0 16px;line-height:1.7;">أهلاً <strong>${safeName}</strong>، هذه أبرز الفرص والاختبارات والمعايشات النشطة حالياً على منصة الحلم:</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${cardsHtml}
              </table>
              <div style="text-align:center;margin:8px 0 18px;">
                <a href="${escapeHtml(exploreAllUrl)}" style="display:inline-block;background-color:#047857;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 28px;border-radius:10px;">تصفح جميع الفرص المتاحة</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;border-top:1px solid #e2e8f0;padding:18px 24px;text-align:center;font-size:11px;color:#64748b;line-height:1.7;">
              <div style="margin-bottom:6px;">
                <a href="${escapeHtml(EL7LM_PLAY_STORE_URL)}" style="color:#047857;font-weight:bold;text-decoration:none;">تطبيق الحلم على Google Play</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(SITE_BASE_URL)}" style="color:#0f172a;font-weight:bold;text-decoration:none;">موقع منصة الحلم</a>
              </div>
              تصلك هذه النشرة لأنك سجّلت أو تقدّمت عبر منصة الحلم.
              <div style="margin-top:6px;">
                <a href="${escapeHtml(params.unsubscribeUrl)}" style="color:#475569;text-decoration:underline;">إلغاء الاشتراك في النشرة اليومية</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `أهلاً ${params.recipientName || 'كابتن'}،`,
    `أحدث الفرص والمعايشات المتاحة الآن على منصة الحلم:`,
    '',
    ...params.opportunities.map(
      (o, idx) =>
        `${idx + 1}. ${o.title} (${o.countryLabel || 'دولي'}) — ${o.organizerName} | ${o.feeText}\n   ${o.url}`,
    ),
    '',
    `جميع الفرص: ${exploreAllUrl}`,
    `إلغاء الاشتراك: ${params.unsubscribeUrl}`,
  ];

  return { subject, html, text: textLines.join('\n') };
}
