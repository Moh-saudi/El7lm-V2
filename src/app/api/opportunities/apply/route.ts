import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeUser } from '@/lib/api/user-auth';
import { rateLimiter, getClientIpFromHeaders } from '@/lib/security/rate-limit';
import {
  normalizeCanonicalE164Phone,
  generatePhoneVariants,
} from '@/lib/validation/phone-validation';
import { findAccountByPhone } from '@/lib/auth/phone-account-lookup';

function sanitizeCustomAnswers(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const clean: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const k = String(key).trim().slice(0, 64);
    const v = String(val ?? '').trim().slice(0, 500);
    if (k && v) clean[k] = v;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      opportunityId,
      playerId: _ignoredPlayerId,
      guestApply,
      ...data
    } = (body || {}) as Record<string, any>;

    if (!opportunityId || typeof opportunityId !== 'string') {
      return NextResponse.json({ error: 'opportunityId required' }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const hasAuthHeader = Boolean(request.headers.get('authorization'));
    const authorization = hasAuthHeader ? await authorizeUser(request) : null;

    // ─── Flow A: Authenticated Platform User ──────────────────────────────────
    if (authorization?.ok) {
      const playerId = authorization.user.id;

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

      const now = new Date().toISOString();
      const id = crypto.randomUUID();

      const { error: insertError } = await db.from('opportunity_applications').insert({
        id,
        opportunityId,
        playerId,
        ...data,
        ...(normalizedPhone ? { playerPhone: normalizedPhone } : {}),
        status: 'pending',
        appliedAt: now,
        updatedAt: now,
      });

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      const { data: oppData } = await db
        .from('opportunities')
        .select('currentApplicants')
        .eq('id', opportunityId)
        .limit(1)
        .maybeSingle();
      const current = Number((oppData as any)?.currentApplicants || 0);
      await db
        .from('opportunities')
        .update({ currentApplicants: current + 1 })
        .eq('id', opportunityId);

      return NextResponse.json({ id, isGuest: false });
    }

    // If caller passed a bad token and didn't request guest apply, reject 401
    if (authorization && !authorization.ok && !guestApply) {
      return authorization.response;
    }

    if (!guestApply) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ─── Flow B: Guest Quick Application (Name + Position + Phone + Age) ───────
    const clientIp = getClientIpFromHeaders(request.headers);
    const rate = rateLimiter.check(`opp_guest_apply:${clientIp}`, {
      windowMs: 10 * 60 * 1000,
      max: 5,
      minIntervalMs: 2000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'تم إرسال عدد كبير من الطلبات، يرجى المحاولة بعد قليل' },
        { status: 429 },
      );
    }

    const playerName = String(data.playerName || '').trim();
    const playerPosition = String(data.playerPosition || '').trim();
    const rawPhone = String(data.playerPhone || '').trim();
    const normalizedPhone = normalizeCanonicalE164Phone(rawPhone);
    const phoneDigits = normalizedPhone.replace(/\D/g, '');
    const playerAge = Number(data.playerAge);

    if (playerName.length < 2 || playerName.length > 120) {
      return NextResponse.json(
        { error: 'يرجى إدخال الاسم الكامل بشكل صحيح' },
        { status: 400 },
      );
    }
    if (!playerPosition || playerPosition.length > 50) {
      return NextResponse.json({ error: 'يرجى اختيار المركز' }, { status: 400 });
    }
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      return NextResponse.json(
        { error: 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة' },
        { status: 400 },
      );
    }
    if (!Number.isInteger(playerAge) || playerAge < 6 || playerAge > 50) {
      return NextResponse.json(
        { error: 'يرجى إدخال عمر صحيح بين 6 و 50 سنة' },
        { status: 400 },
      );
    }

    const { data: oppRow, error: oppErr } = await db
      .from('opportunities')
      .select(
        'id, title, organizerName, organizerType, applicationDeadline, status, isActive, currentApplicants',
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

    // Link existing account by phone if registered, otherwise assign deterministic guest ID
    const matched = await findAccountByPhone(normalizedPhone).catch(() => ({ found: false as const }));
    const linkedAccountId =
      'id' in matched && matched.found ? matched.uid || matched.id : null;
    const resolvedPlayerId = linkedAccountId || `guest_${phoneDigits}`;

    // Check duplicate by playerId OR phone variants on this opportunity
    const phoneVariants = generatePhoneVariants(normalizedPhone);
    const { data: dupByPlayer } = await db
      .from('opportunity_applications')
      .select('id')
      .eq('opportunityId', opportunityId)
      .eq('playerId', resolvedPlayerId)
      .limit(1)
      .maybeSingle();

    if (dupByPlayer) {
      return NextResponse.json(
        { error: 'لقد تقدمت لهذه الفرصة مسبقاً بهذا الرقم' },
        { status: 409 },
      );
    }

    if (phoneVariants.length > 0) {
      const { data: dupByPhone } = await db
        .from('opportunity_applications')
        .select('id')
        .eq('opportunityId', opportunityId)
        .in('playerPhone', phoneVariants)
        .limit(1)
        .maybeSingle();

      if (dupByPhone) {
        return NextResponse.json(
          { error: 'لقد تقدمت لهذه الفرصة مسبقاً بهذا الرقم' },
          { status: 409 },
        );
      }
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const trimmedNote =
      typeof data.message === 'string' && data.message.trim()
        ? data.message.trim().slice(0, 500)
        : null;
    const validCustomAnswers = sanitizeCustomAnswers(data.customAnswers);

    const { error: insertError } = await db.from('opportunity_applications').insert({
      id,
      opportunityId,
      playerId: resolvedPlayerId,
      playerName,
      playerPhone: normalizedPhone,
      playerPosition,
      playerAge,
      opportunityTitle: (oppRow as any).title || '',
      organizerName: (oppRow as any).organizerName || '',
      organizerType: (oppRow as any).organizerType || 'club',
      opportunityDeadline: (oppRow as any).applicationDeadline || null,
      message: trimmedNote,
      customAnswers: validCustomAnswers || null,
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

    return NextResponse.json({ id, normalizedPhone, isGuest: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
