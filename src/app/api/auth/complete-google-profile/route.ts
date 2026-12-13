import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeUser } from '@/lib/api/user-auth';
import { normalizeCanonicalE164Phone } from '@/lib/validation/phone-validation';

const NON_PLAYER_TABLES = ['admins', 'employees', 'clubs', 'academies', 'trainers', 'agents', 'marketers'] as const;

function hasValidPhoneDigits(raw?: string | null): boolean {
  if (!raw) return false;
  const digits = String(raw).replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export async function GET(request: NextRequest) {
  const auth = await authorizeUser(request);
  if (!auth.ok) {
    return 'response' in auth
      ? auth.response
      : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getSupabaseAdmin();
  const user = auth.user;
  const userId = user.id;
  const email = String(user.email || '').trim().toLowerCase();
  const meta = (user.user_metadata || {}) as Record<string, any>;

  // Check if account is a non-player role (org/admin accounts skip player phone prompt)
  for (const tbl of NON_PLAYER_TABLES) {
    const { data } = await db.from(tbl).select('id, accountType').eq('uid', userId).limit(1).maybeSingle();
    if (data) {
      return NextResponse.json({
        ok: true,
        hasPhone: true,
        phone: '',
        fullName: String(meta.full_name || meta.name || ''),
        email,
        avatarUrl: String(meta.avatar_url || meta.picture || ''),
        position: '',
        accountType: String((data as any).accountType || tbl.slice(0, -1)),
      });
    }
  }

  const [{ data: playerRow }, { data: userRow }] = await Promise.all([
    db
      .from('players')
      .select('id, full_name, name, email, phone, whatsapp, phoneNormalized, profile_image, profile_image_url, position, accountType')
      .or(`id.eq.${userId},uid.eq.${userId}`)
      .limit(1)
      .maybeSingle(),
    db
      .from('users')
      .select('id, full_name, name, email, phone, whatsapp, phoneNormalized, profile_image, profile_image_url, position, accountType')
      .or(`id.eq.${userId},uid.eq.${userId}`)
      .limit(1)
      .maybeSingle(),
  ]);

  const p = (playerRow || {}) as Record<string, any>;
  const u = (userRow || {}) as Record<string, any>;

  const resolvedPhone = String(
    p.phone || p.phoneNormalized || p.whatsapp || u.phone || u.phoneNormalized || u.whatsapp || user.phone || '',
  ).trim();

  const resolvedName = String(
    p.full_name || p.name || u.full_name || u.name || meta.full_name || meta.name || '',
  ).trim();

  const resolvedAvatar = String(
    p.profile_image || p.profile_image_url || u.profile_image || u.profile_image_url || meta.avatar_url || meta.picture || '',
  ).trim();

  return NextResponse.json({
    ok: true,
    hasPhone: hasValidPhoneDigits(resolvedPhone),
    phone: resolvedPhone,
    fullName: resolvedName,
    email,
    avatarUrl: resolvedAvatar,
    position: String(p.position || u.position || ''),
    accountType: String(p.accountType || u.accountType || 'player'),
  });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeUser(request);
  if (!auth.ok) {
    return 'response' in auth
      ? auth.response
      : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const rawPhone = String(body.phone || '').trim();
    const normalizedPhone = normalizeCanonicalE164Phone(rawPhone);
    const digits = normalizedPhone.replace(/\D/g, '');

    if (digits.length < 8 || digits.length > 15) {
      return NextResponse.json(
        { ok: false, error: 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة (مثال: +201012345678)' },
        { status: 400 },
      );
    }

    const db = getSupabaseAdmin();
    const user = auth.user;
    const userId = user.id;
    const email = String(user.email || '').trim().toLowerCase();
    const meta = (user.user_metadata || {}) as Record<string, any>;

    const fullName =
      String(body.fullName || '').trim() ||
      String(meta.full_name || meta.name || '').trim() ||
      'لاعب منصة الحلم';
    const position = body.position ? String(body.position).trim().slice(0, 50) : undefined;
    const avatarUrl = String(meta.avatar_url || meta.picture || '').trim() || null;
    const googleId = String(meta.provider_id || meta.sub || '').trim() || null;
    const now = new Date().toISOString();

    const { data: existingPlayer } = await db
      .from('players')
      .select('id, profile_image, profile_image_url')
      .or(`id.eq.${userId},uid.eq.${userId}`)
      .limit(1)
      .maybeSingle();

    const playerPayload: Record<string, any> = {
      uid: userId,
      accountType: 'player',
      email: email || null,
      full_name: fullName,
      name: fullName,
      phone: normalizedPhone,
      phoneNormalized: normalizedPhone,
      whatsapp: normalizedPhone,
      googleId,
      isActive: true,
      updatedAt: now,
    };
    if (position) playerPayload.position = position;
    if (avatarUrl && !(existingPlayer as any)?.profile_image) {
      playerPayload.profile_image = avatarUrl;
    }
    if (avatarUrl && !(existingPlayer as any)?.profile_image_url) {
      playerPayload.profile_image_url = avatarUrl;
    }

    if (existingPlayer) {
      await db.from('players').update(playerPayload).eq('id', (existingPlayer as any).id);
    } else {
      await db.from('players').insert({
        id: userId,
        createdAt: now,
        isNewUser: false,
        ...playerPayload,
      });
    }

    try {
      await db.from('users').upsert(
        {
          id: userId,
          uid: userId,
          accountType: 'player',
          email: email || null,
          full_name: fullName,
          name: fullName,
          displayName: fullName,
          phone: normalizedPhone,
          phoneNormalized: normalizedPhone,
          whatsapp: normalizedPhone,
          googleId,
          profile_image: avatarUrl,
          profile_image_url: avatarUrl,
          ...(position ? { position } : {}),
          isActive: true,
          updatedAt: now,
        },
        { onConflict: 'id' },
      );
    } catch {}

    return NextResponse.json({
      ok: true,
      phone: normalizedPhone,
      fullName,
      email,
      avatarUrl: avatarUrl || '',
      position: position || '',
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'تعذر حفظ البيانات' },
      { status: 500 },
    );
  }
}
