import { NextRequest, NextResponse } from 'next/server';
import { verifyOTPInFirestore } from '@/lib/otp/firestore-otp-manager';
import { verifyPlayReviewOTP } from '@/lib/otp/play-review-otp';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { cleanPhoneNumber, generatePhoneVariants } from '@/lib/validation/phone-validation';
import { findAccountByPhone, resolveLegacyAuthUser } from '@/lib/auth/phone-account-lookup';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawPhone = body.phone || body.phoneNumber;
    const tokenHash = body.tokenHash;
    const otp = body.otp;
    const deviceInfo = body.deviceInfo || {};

    if (!rawPhone || (!tokenHash && !otp)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phone number and either tokenHash or otp are required',
        },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const phone = cleanPhoneNumber(rawPhone);
    let verifiedAuthUser: any = null;

    // 1. Verify tokenHash or OTP
    if (tokenHash) {
      // PKCE token hash verification with Supabase Auth
      try {
        const { data, error } = await admin.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'sms',
        });
        if (error || !data?.user) {
          return NextResponse.json(
            { success: false, error: error?.message || 'Invalid or expired token hash' },
            { status: 401 }
          );
        }
        verifiedAuthUser = data.user;
      } catch (err: any) {
        return NextResponse.json(
          { success: false, error: err?.message || 'Token verification failed' },
          { status: 401 }
        );
      }
    } else if (otp) {
      // Review OTP or Firestore OTP verification
      const reviewResult = await verifyPlayReviewOTP(rawPhone, otp);
      const otpResult = reviewResult.isReviewAccount
        ? reviewResult
        : await verifyOTPInFirestore(rawPhone, otp);

      if (!otpResult.success) {
        return NextResponse.json(
          {
            success: false,
            error: otpResult.error || 'رمز التحقق غير صحيح',
            attemptsRemaining: otpResult.attemptsRemaining,
          },
          { status: 400 }
        );
      }
    }

    // 2. Resolve account record via canonical indexed lookup
    const phoneVariants = generatePhoneVariants(rawPhone);
    let userId: string | null = null;
    let accountType = 'player';
    let userName = '';
    let userEmail = '';
    let userAvatar: string | null = null;
    let cachedUid: string | null = null;
    let isProfileComplete = false;

    const resolved = await findAccountByPhone(rawPhone);
    if (resolved.found) {
      userId = resolved.id;
      userName = resolved.name;
      accountType = resolved.accountType;
      userEmail = resolved.email;
      cachedUid = resolved.uid;
      isProfileComplete = true;
    } else {
      // Check admin table
      const { data: adminUser } = await admin
        .from('admins')
        .select('id, uid, name, email')
        .in('phone', phoneVariants)
        .limit(1)
        .maybeSingle();

      if (adminUser) {
        userId = adminUser.id;
        accountType = 'admin';
        userName = adminUser.name || 'Admin';
        userEmail = adminUser.email || '';
        cachedUid = adminUser.uid || null;
        isProfileComplete = true;
      }
    }

    // 3. User is new if not found in platform tables
    if (!userId) {
      return NextResponse.json({
        success: true,
        isNew: true,
        phone,
        message: 'OTP verified successfully. Please complete registration.',
      });
    }

    // 4. Ensure Supabase Auth identity exists & retrieve session / tokens
    let authUid =
      verifiedAuthUser?.id ||
      (cachedUid && UUID_RE.test(cachedUid) ? cachedUid : null);
    const constructedEmail = userEmail || `${phone}@el7lm.com`;

    if (!authUid && UUID_RE.test(userId)) {
      try {
        const { data: existingUser } = await admin.auth.admin.getUserById(userId);
        if (existingUser?.user) {
          authUid = existingUser.user.id;
        }
      } catch (_) {}
    }

    // If still no auth identity, locate via O(1) Postgres RPC or create user in Supabase Auth
    if (!authUid) {
      const legacyAuth = await resolveLegacyAuthUser({
        profileEmail: userEmail,
        constructedEmail,
        legacyId: userId,
      });
      if (legacyAuth) {
        authUid = legacyAuth.id;
      } else {
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email: constructedEmail,
          phone: `+${phone}`,
          email_confirm: true,
          phone_confirm: true,
          user_metadata: {
            full_name: userName,
            accountType,
            db_id: userId,
            firebase_uid: userId,
            created_by: 'v1_verify_session',
          },
        });
        if (!createError && created?.user) {
          authUid = created.user.id;
        } else if (createError) {
          const retryAuth = await resolveLegacyAuthUser({
            profileEmail: userEmail,
            constructedEmail,
            legacyId: userId,
          });
          if (retryAuth) authUid = retryAuth.id;
        }
      }
    }

    // Generate custom access token/session or temp credentials
    const tempPassword = `El7lm!${userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}!${phone.slice(-4)}`;
    let authEmail = constructedEmail;

    if (authUid) {
      try {
        const { data: authUserData } = await admin.auth.admin.getUserById(authUid);
        if (authUserData?.user?.email) {
          authEmail = authUserData.user.email;
        }
      } catch (err) {
        console.warn('[verify-session] Failed to fetch auth user details:', err);
      }

      await admin.auth.admin
        .updateUserById(authUid, {
          password: tempPassword,
          email_confirm: true,
          phone_confirm: true,
        })
        .catch(() => {});
    }

    // 5. Update lastLogin and lastLoginDevice on users & role tables
    const userAgent = request.headers.get('user-agent') || '';
    const clientPlatform = request.headers.get('x-client-platform') || (deviceInfo?.platform ? 'mobile' : '');
    const isMobile = clientPlatform === 'mobile' || /okhttp|Dart|CFNetwork|Dalvik|Mobile/i.test(userAgent);
    const platformDevice = isMobile ? 'mobile' : 'web';

    const loginUpdate = {
      uid: authUid || userId,
      lastLogin: new Date().toISOString(),
      lastLoginDevice: platformDevice,
    };
    await admin.from('users').update(loginUpdate as any).eq('id', userId);
    const collectionMap: Record<string, string> = {
      player: 'players', club: 'clubs', agent: 'agents',
      academy: 'academies', trainer: 'trainers', marketer: 'marketers',
    };
    const tableName = collectionMap[accountType];
    if (tableName) {
      await admin.from(tableName).update(loginUpdate as any).eq('id', userId);
    }

    // 6. Construct canonical response conforming to PLAN-01 (with hoisted backward-compatibility)
    return NextResponse.json({
      success: true,
      uid: userId,
      accountType,
      userName,
      authEmail: authEmail,
      authPassword: tempPassword,
      tempPassword,
      deviceInfo,
      user: {
        id: userId,
        authUid: authUid || userId,
        phone: `+${phone}`,
        accountType,
        name: userName,
        avatar: userAvatar,
        isProfileComplete,
      },
    });
  } catch (error: any) {
    console.error('Error in /api/v1/auth/otp/verify-session:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
