import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeUser } from '@/lib/api/user-auth';
import { normalizeCanonicalE164Phone } from '@/lib/validation/phone-validation';
import { isRealEmail, sendEmail } from '@/lib/email/sender';
import {
  buildUnsubscribeUrl,
  generateApplicationConfirmEmail,
} from '@/lib/email/opportunity-emails';
import {
  formatFeeBadge,
  formatShortDate,
  normalizeOpportunityRecord,
} from '@/components/opportunities/opportunity-utils';
import { getCountryDisplayName } from '@/components/opportunities/countries';

function sanitizeCustomAnswers(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const k = String(key).trim().slice(0, 64);
    const v = String(val ?? '').trim().slice(0, 500);
    if (k && v) clean[k] = v;
  }
  return clean;
}

export async function POST(request: NextRequest) {
  try {
    const authorization = await authorizeUser(request);
    if (!authorization.ok) {
      return 'response' in authorization
        ? authorization.response
        : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      opportunityId,
      playerId: _ignoredPlayerId,
      guestApply: _ignoredGuestApply,
      ...data
    } = (body || {}) as Record<string, any>;

    if (!opportunityId || typeof opportunityId !== 'string') {
      return NextResponse.json({ error: 'opportunityId required' }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const playerId = authorization.user.id;
    const verifiedEmail = String(authorization.user.email || '').trim().toLowerCase();
    const submittedEmail =
      typeof data.playerEmail === 'string' ? data.playerEmail.trim().toLowerCase() : '';
    const hasVerifiedRealEmail = isRealEmail(verifiedEmail);
    const effectiveEmail = hasVerifiedRealEmail
      ? verifiedEmail
      : isRealEmail(submittedEmail)
        ? submittedEmail
        : '';

    const { data: oppRow, error: oppErr } = await db
      .from('opportunities')
      .select(
        'id, title, organizerId, organizerName, organizerType, applicationDeadline, deadline, country, status, isActive, currentApplicants, metadata',
      )
      .eq('id', opportunityId)
      .limit(1)
      .maybeSingle();

    if (oppErr || !oppRow) {
      return NextResponse.json({ error: 'الفرصة غير موجودة' }, { status: 404 });
    }
    if ((oppRow as any).status !== 'active' || (oppRow as any).isActive === false) {
      return NextResponse.json({ error: 'التقديم مغلق حالياً لهذه الفرصة' }, { status: 400 });
    }

    const { data: dupData } = await db
      .from('opportunity_applications')
      .select('id')
      .eq('opportunityId', opportunityId)
      .eq('playerId', playerId)
      .limit(1)
      .maybeSingle();

    if (dupData) {
      return NextResponse.json({ error: 'لقد تقدمت لهذه الفرصة مسبقاً' }, { status: 409 });
    }

    const normalizedPhone = data.playerPhone
      ? normalizeCanonicalE164Phone(String(data.playerPhone)) || String(data.playerPhone).trim()
      : '';

    const cleanCustomAnswers = sanitizeCustomAnswers(data.customAnswers);
    if (effectiveEmail) {
      cleanCustomAnswers._playerEmail = effectiveEmail;
    }
    const provider = authorization.user.app_metadata?.provider;
    if (typeof provider === 'string' && provider) {
      cleanCustomAnswers._authProvider = provider;
    }

    const playerName =
      String(data.playerName || '').trim() ||
      String(authorization.user.user_metadata?.full_name || '').trim() ||
      'لاعب منصة الحلم';
    const playerPosition = data.playerPosition ? String(data.playerPosition).trim() : '';
    const playerAge =
      data.playerAge !== undefined && data.playerAge !== null && data.playerAge !== ''
        ? Number(data.playerAge)
        : undefined;

    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    // Strip non-column helper field before inserting into opportunity_applications
    delete data.playerEmail;

    const { error: insertError } = await db.from('opportunity_applications').insert({
      id,
      opportunityId,
      playerId,
      ...data,
      playerName,
      opportunityTitle: data.opportunityTitle || (oppRow as any).title || '',
      organizerName: data.organizerName || (oppRow as any).organizerName || '',
      organizerType: data.organizerType || (oppRow as any).organizerType || 'club',
      opportunityDeadline:
        data.opportunityDeadline ?? (oppRow as any).applicationDeadline ?? null,
      ...(normalizedPhone ? { playerPhone: normalizedPhone } : {}),
      ...(playerPosition ? { playerPosition } : {}),
      ...(playerAge && Number.isFinite(playerAge) ? { playerAge } : {}),
      customAnswers: Object.keys(cleanCustomAnswers).length > 0 ? cleanCustomAnswers : null,
      status: 'pending',
      appliedAt: now,
      updatedAt: now,
    });

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const current = Number((oppRow as any).currentApplicants || 0);
    await db
      .from('opportunities')
      .update({ currentApplicants: current + 1 })
      .eq('id', opportunityId);

    // Server-side organizer + admin notifications (service role bypasses client RLS 403)
    const oppTitle = String((oppRow as any).title || data.opportunityTitle || '').trim();
    const organizerId = String((oppRow as any).organizerId || '').trim();
    if (organizerId && organizerId !== 'admin' && organizerId !== playerId) {
      try {
        await db.from('notifications').insert({
          id: crypto.randomUUID(),
          userId: organizerId,
          type: 'interactive',
          title: 'طلب تقديم جديد',
          message: `${playerName} تقدم لفرصتك: ${oppTitle}`,
          priority: 'high',
          actionUrl: `/dashboard/opportunities/${opportunityId}/applications`,
          accountType: String((oppRow as any).organizerType || data.organizerType || 'club'),
          isRead: false,
          read: false,
          createdAt: now,
        });
      } catch (notifErr) {
        console.warn('⚠️ [ApplyOpportunity] Organizer notification failed:', notifErr);
      }
    }

    // Notify admin dashboard users (in-app alert linking straight to applicants tab)
    try {
      const { data: adminRows } = await db
        .from('users')
        .select('id')
        .eq('accountType', 'admin')
        .limit(5);
      const adminIds = [...new Set((adminRows || []).map((r: any) => String(r.id)).filter(Boolean))];
      if (adminIds.length > 0) {
        const contactSummary = [playerPosition, normalizedPhone, effectiveEmail]
          .filter(Boolean)
          .join(' · ');
        await db.from('notifications').insert(
          adminIds.map((adminId) => ({
            id: crypto.randomUUID(),
            userId: adminId,
            type: 'interactive',
            title: `تقديم جديد: ${oppTitle}`,
            message: `${playerName}${contactSummary ? ` (${contactSummary})` : ''}`,
            priority: 'high',
            actionUrl: '/dashboard/admin/opportunities?tab=applicants',
            accountType: 'admin',
            isRead: false,
            read: false,
            createdAt: now,
          })),
        );
      }
    } catch (adminNotifErr) {
      console.warn('⚠️ [ApplyOpportunity] Admin notification failed:', adminNotifErr);
    }

    // Best-effort sync of real email & basic fields back to players, users, and Supabase Auth
    try {
      const { data: existingPlayer } = await db
        .from('players')
        .select('id, email, phone, position')
        .or(`id.eq.${playerId},uid.eq.${playerId}`)
        .limit(1)
        .maybeSingle();

      if (existingPlayer) {
        const patch: Record<string, any> = {};
        if (effectiveEmail && !isRealEmail((existingPlayer as any).email)) {
          patch.email = effectiveEmail;
        }
        if (normalizedPhone && !(existingPlayer as any).phone) {
          patch.phone = normalizedPhone;
        }
        if (playerPosition && !(existingPlayer as any).position) {
          patch.position = playerPosition;
        }
        if (Object.keys(patch).length > 0) {
          await db.from('players').update(patch).eq('id', (existingPlayer as any).id);
        }
      }

      if (effectiveEmail) {
        const { data: userRow } = await db
          .from('users')
          .select('id, email')
          .eq('id', playerId)
          .limit(1)
          .maybeSingle();
        if (userRow && !isRealEmail((userRow as any).email)) {
          await db.from('users').update({ email: effectiveEmail }).eq('id', playerId);
        }
        // Only update auth.users email when current auth email is missing or placeholder
        if (!hasVerifiedRealEmail) {
          try {
            await db.auth.admin.updateUserById(playerId, {
              email: effectiveEmail,
              email_confirm: true,
            });
          } catch {}
        }
      }
    } catch {}

    // Send immediate confirmation email to player's real email
    let emailSent = false;
    let emailId: string | null = null;
    if (isRealEmail(effectiveEmail)) {
      try {
        const normalizedOpp = normalizeOpportunityRecord(oppRow as Record<string, any>, 'ar');
        const feeBadge = formatFeeBadge(normalizedOpp, 'ar');
        const countryLabel = getCountryDisplayName(
          normalizedOpp.countryCode || normalizedOpp.country,
          'ar',
        );
        const deadlineText = normalizedOpp.applicationDeadline
          ? formatShortDate(normalizedOpp.applicationDeadline, 'ar')
          : '';
        const opportunityUrl = `https://www.el7lm.com/explore/${opportunityId}`;
        const unsubscribeUrl = buildUnsubscribeUrl(effectiveEmail);

        const { subject, html, text } = generateApplicationConfirmEmail({
          playerName,
          opportunityTitle: normalizedOpp.title || 'فرصة منصة الحلم',
          organizerName: normalizedOpp.organizerName || 'منصة الحلم',
          countryLabel,
          countryCode: normalizedOpp.countryCode || normalizedOpp.country,
          feeText: feeBadge.text,
          deadlineText,
          coverImage: normalizedOpp.coverImage || null,
          organizerLogo: normalizedOpp.organizerLogo || null,
          opportunityUrl,
          unsubscribeUrl,
        });

        const emailResult = await sendEmail({
          to: effectiveEmail,
          subject,
          html,
          text,
          type: 'opportunity-confirmation',
          userId: playerId,
          userName: playerName,
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
          metadata: {
            source: 'opportunity-apply',
            opportunityId,
            applicationId: id,
            deliveryStatus: 'sent',
          },
        });
        emailSent = Boolean(emailResult?.success);
        emailId = emailResult?.id || null;
      } catch (emailErr) {
        console.warn('⚠️ [ApplyOpportunity] Confirmation email failed:', emailErr);
      }
    }

    // Best-effort admin email alert to info@el7lm.com so team can follow up immediately
    try {
      const adminTo = process.env.ADMIN_ALERT_EMAIL || 'info@el7lm.com';
      const adminUrl = 'https://www.el7lm.com/dashboard/admin/opportunities?tab=applicants';
      const replyLine = effectiveEmail
        ? `<p><strong>البريد:</strong> <a href="mailto:${effectiveEmail}">${effectiveEmail}</a></p>`
        : '<p><strong>البريد:</strong> غير مسجل</p>';
      await sendEmail({
        to: adminTo,
        subject: `تقديم جديد: ${playerName} — ${oppTitle}`,
        html: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7;color:#0f172a">
          <h2 style="margin:0 0 12px">تقديم جديد على فرصة</h2>
          <p><strong>الفرصة:</strong> ${oppTitle}</p>
          <p><strong>اللاعب:</strong> ${playerName}</p>
          <p><strong>المركز:</strong> ${playerPosition || '—'}</p>
          <p><strong>العمر:</strong> ${playerAge || '—'}</p>
          <p><strong>الهاتف:</strong> <span dir="ltr">${normalizedPhone || '—'}</span></p>
          ${replyLine}
          <p style="margin-top:16px"><a href="${adminUrl}" style="display:inline-block;padding:10px 18px;background:#0b1426;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold">فتح قائمة المتقدمين</a></p>
        </div>`,
        text: `تقديم جديد على فرصة: ${oppTitle}\nاللاعب: ${playerName}\nالمركز: ${playerPosition || '-'}\nالعمر: ${playerAge || '-'}\nالهاتف: ${normalizedPhone || '-'}\nالبريد: ${effectiveEmail || 'غير مسجل'}\n${adminUrl}`,
        type: 'notification',
        metadata: { source: 'admin-opportunity-alert', opportunityId, applicationId: id },
      });
    } catch {}

    return NextResponse.json({
      id,
      isGuest: false,
      email: effectiveEmail || null,
      emailSent,
      emailId,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
