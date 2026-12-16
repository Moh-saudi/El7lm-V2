/**
 * Auth Callback - Route Handler (Server-side)
 * يعالج PKCE code exchange على السيرفر حيث يمكن قراءة code verifier من الـ cookies
 */

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { normalizeCanonicalE164Phone } from '@/lib/validation/phone-validation';

const ACCOUNT_TABLES = ['admins', 'employees', 'clubs', 'academies', 'trainers', 'agents', 'players', 'marketers'];

const TABLE_TO_ACCOUNT_TYPE: Record<string, string> = {
  admins: 'admin',
  employees: 'admin',
  clubs: 'club',
  academies: 'academy',
  trainers: 'trainer',
  agents: 'agent',
  players: 'player',
  marketers: 'marketer',
};

const DASHBOARD_ROUTES: Record<string, string> = {
  player: '/dashboard/player',
  club: '/dashboard/club',
  academy: '/dashboard/academy',
  agent: '/dashboard/agent',
  trainer: '/dashboard/trainer',
  marketer: '/dashboard/marketer',
  admin: '/dashboard/admin',
};

interface GoogleProfileSyncInput {
  email: string;
  fullName: string;
  avatarUrl: string;
  googleId: string;
  oauthPhone: string;
}

async function backfillPlayerRecord(
  db: ReturnType<typeof getSupabaseAdmin>,
  userId: string,
  existing: Record<string, any>,
  profile: GoogleProfileSyncInput,
) {
  const now = new Date().toISOString();
  const patch: Record<string, any> = {
    uid: userId,
    lastLogin: now,
    updatedAt: now,
  };

  if (profile.email && !existing.email) patch.email = profile.email;
  if (profile.fullName && !existing.full_name) patch.full_name = profile.fullName;
  if (profile.fullName && !existing.name) patch.name = profile.fullName;
  if (profile.avatarUrl && !existing.profile_image) patch.profile_image = profile.avatarUrl;
  if (profile.avatarUrl && !existing.profile_image_url) patch.profile_image_url = profile.avatarUrl;
  if (profile.googleId && !existing.googleId) patch.googleId = profile.googleId;
  if (profile.oauthPhone && !existing.phone) {
    const normalized = normalizeCanonicalE164Phone(profile.oauthPhone) || profile.oauthPhone;
    patch.phone = normalized;
    patch.phoneNormalized = normalized;
    patch.whatsapp = normalized;
  }

  await db.from('players').update(patch).eq('id', existing.id);
}

async function resolveAndSyncGoogleAccount(
  userId: string,
  profile: GoogleProfileSyncInput,
): Promise<string> {
  const db = getSupabaseAdmin();
  const now = new Date().toISOString();

  // 1. Search by uid first
  for (const table of ACCOUNT_TABLES) {
    if (table === 'players') {
      const { data } = await db
        .from('players')
        .select('id, accountType, email, full_name, name, profile_image, profile_image_url, googleId, phone')
        .or(`uid.eq.${userId},id.eq.${userId}`)
        .limit(1)
        .maybeSingle();
      if (data) {
        await backfillPlayerRecord(db, userId, data as Record<string, any>, profile).catch(() => {});
        return (data as any).accountType || 'player';
      }
      continue;
    }

    const { data } = await db.from(table).select('id, accountType').eq('uid', userId).limit(1).maybeSingle();
    if (data) {
      return (data as any).accountType || TABLE_TO_ACCOUNT_TYPE[table] || 'player';
    }
  }

  // 2. Search by email & auto-link uid
  if (profile.email) {
    for (const table of ACCOUNT_TABLES) {
      if (table === 'players') {
        const { data } = await db
          .from('players')
          .select('id, accountType, email, full_name, name, profile_image, profile_image_url, googleId, phone')
          .eq('email', profile.email)
          .limit(1)
          .maybeSingle();
        if (data) {
          await backfillPlayerRecord(db, userId, data as Record<string, any>, profile).catch(() => {});
          console.log(`🔗 [Auth Callback] Linked & synced player ${profile.email}`);
          return (data as any).accountType || 'player';
        }
        continue;
      }

      const { data } = await db.from(table).select('id, accountType').eq('email', profile.email).limit(1).maybeSingle();
      if (data) {
        await db
          .from(table)
          .update({ uid: userId, lastLogin: now } as any)
          .eq('id', (data as any).id);
        console.log(`🔗 [Auth Callback] Linked uid for ${profile.email} in ${table}`);
        return (data as any).accountType || TABLE_TO_ACCOUNT_TYPE[table] || 'player';
      }
    }
  }

  // 3. Brand-new Google user: auto-create players + users records with pulled Google profile
  const displayName = profile.fullName || 'لاعب منصة الحلم';
  const normalizedPhone = profile.oauthPhone
    ? normalizeCanonicalE164Phone(profile.oauthPhone) || profile.oauthPhone
    : null;

  try {
    await db.from('players').insert({
      id: userId,
      uid: userId,
      accountType: 'player',
      email: profile.email || null,
      full_name: displayName,
      name: displayName,
      profile_image: profile.avatarUrl || null,
      profile_image_url: profile.avatarUrl || null,
      googleId: profile.googleId || null,
      phone: normalizedPhone,
      phoneNormalized: normalizedPhone,
      whatsapp: normalizedPhone,
      isActive: true,
      isNewUser: true,
      lastLogin: now,
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    console.warn('⚠️ [Auth Callback] Could not auto-create players row:', err);
  }

  try {
    await db.from('users').upsert(
      {
        id: userId,
        uid: userId,
        accountType: 'player',
        email: profile.email || null,
        full_name: displayName,
        name: displayName,
        displayName,
        profile_image: profile.avatarUrl || null,
        profile_image_url: profile.avatarUrl || null,
        googleId: profile.googleId || null,
        phone: normalizedPhone,
        phoneNormalized: normalizedPhone,
        whatsapp: normalizedPhone,
        isActive: true,
        isNewUser: true,
        lastLogin: now,
        createdAt: now,
        updatedAt: now,
      },
      { onConflict: 'id' },
    );
  } catch (err) {
    console.warn('⚠️ [Auth Callback] Could not auto-sync users row:', err);
  }

  if (profile.email) {
    try {
      const [{ sendEmail, isRealEmail }, { generateWelcomeEmail }] = await Promise.all([
        import('@/lib/email/sender'),
        import('@/lib/email/opportunity-emails'),
      ]);
      if (isRealEmail(profile.email)) {
        const welcome = generateWelcomeEmail({
          userName: displayName,
          recipientEmail: profile.email,
        });
        await sendEmail({
          to: profile.email,
          subject: welcome.subject,
          html: welcome.html,
          text: welcome.text,
          type: 'welcome',
          userId,
          userName: displayName,
          headers: { 'List-Unsubscribe': `<${welcome.unsubscribeUrl}>` },
          metadata: { source: 'google_oauth_signup' },
        });
      }
    } catch (welcomeErr) {
      console.warn('⚠️ [Auth Callback] Welcome email failed (non-blocking):', welcomeErr);
    }
  }

  return 'player';
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const allCookies = request.cookies.getAll();

  console.log('🔵 [Auth Callback] GET hit');
  console.log('🔵 [Auth Callback] origin:', origin);
  console.log('🔵 [Auth Callback] code:', code ? code.substring(0, 20) + '...' : 'MISSING');
  console.log('🔵 [Auth Callback] cookies count:', allCookies.length);
  console.log('🔵 [Auth Callback] cookie names:', allCookies.map((c) => c.name).join(', '));

  if (!code) {
    console.error('❌ [Auth Callback] No code in URL — redirecting to login');
    return NextResponse.redirect(new URL('/auth/login?error=oauth_failed', origin));
  }

  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Cookie writes can be unavailable in read-only server contexts.
          }
        },
      },
    },
  );

  console.log('🔵 [Auth Callback] calling exchangeCodeForSession...');
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  console.log('🔵 [Auth Callback] exchange result — error:', error?.message || 'none', '| session:', !!data.session);

  if (error || !data.session) {
    console.error('❌ [Auth Callback] exchangeCodeForSession failed:', error?.message, error?.status, JSON.stringify(error));
    return NextResponse.redirect(new URL('/auth/login?error=oauth_failed', origin));
  }

  const user = data.session.user;
  const userId = user.id;
  const email = String(user.email || '').trim().toLowerCase();
  const meta = (user.user_metadata || {}) as Record<string, any>;

  const accountType = await resolveAndSyncGoogleAccount(userId, {
    email,
    fullName: String(meta.full_name || meta.name || '').trim(),
    avatarUrl: String(meta.avatar_url || meta.picture || '').trim(),
    googleId: String(meta.provider_id || meta.sub || '').trim(),
    oauthPhone: String(user.phone || meta.phone || '').trim(),
  });
  const dashboardUrl = DASHBOARD_ROUTES[accountType] || '/dashboard/player';

  const rawNext = cookieStore.get('el7lm_oauth_next')?.value;
  let finalRedirect = dashboardUrl;
  if (rawNext) {
    try {
      const decoded = decodeURIComponent(rawNext);
      if (decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.includes('\\')) {
        finalRedirect = decoded;
      }
    } catch {}
    try {
      cookieStore.delete('el7lm_oauth_next');
    } catch {}
  }

  console.log(`[Auth Callback] ${email} → ${accountType} → ${finalRedirect}`);

  return NextResponse.redirect(new URL(finalRedirect, origin));
}
