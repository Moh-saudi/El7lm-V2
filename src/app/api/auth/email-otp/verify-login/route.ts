import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  findAccountByEmail,
  ROLE_COLLECTION_MAP,
} from '@/lib/auth/email-account-lookup';
import { resolveLegacyAuthUser } from '@/lib/auth/phone-account-lookup';
import { deleteEmailOTP, verifyEmailOTP } from '@/lib/otp/otp-manager';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUUID = (v: unknown): v is string => typeof v === 'string' && UUID_REGEX.test(v);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';

    if (!rawEmail || !otp) {
      return NextResponse.json(
        { success: false, error: 'البريد الإلكتروني ورمز التحقق مطلوبان' },
        { status: 400 }
      );
    }

    const otpResult = await verifyEmailOTP(rawEmail, otp);
    if (!otpResult.success) {
      return NextResponse.json(
        { success: false, error: otpResult.error || 'رمز التحقق غير صحيح' },
        { status: 400 }
      );
    }

    const account = await findAccountByEmail(rawEmail);
    if (!account.found) {
      return NextResponse.json(
        { success: false, error: 'البريد الإلكتروني غير مسجل في النظام' },
        { status: 404 }
      );
    }

    const db = getSupabaseAdmin();
    let supabaseUserId: string | null = isUUID(account.uid)
      ? account.uid
      : isUUID(account.id)
        ? account.id
        : null;
    let authEmail = account.email || rawEmail;

    if (supabaseUserId) {
      const { data: cachedAuth, error: cachedErr } =
        await db.auth.admin.getUserById(supabaseUserId);
      if (cachedErr || !cachedAuth?.user) {
        supabaseUserId = null;
      } else if (cachedAuth.user.email) {
        authEmail = cachedAuth.user.email;
      }
    }

    if (!supabaseUserId) {
      const legacyAuth = await resolveLegacyAuthUser({
        profileEmail: rawEmail,
        constructedEmail: account.email || rawEmail,
        legacyId: account.id,
      });
      if (legacyAuth) {
        supabaseUserId = legacyAuth.id;
        authEmail = legacyAuth.email || rawEmail;
      }
    }

    if (!supabaseUserId) {
      const { data: created, error: createErr } = await db.auth.admin.createUser({
        email: rawEmail,
        email_confirm: true,
        user_metadata: {
          db_id: account.id,
          accountType: account.accountType,
          full_name: account.name,
        },
      });
      if (createErr || !created?.user) {
        return NextResponse.json(
          { success: false, error: createErr?.message || 'تعذر تهيئة جلسة الدخول' },
          { status: 500 }
        );
      }
      supabaseUserId = created.user.id;
      authEmail = created.user.email || rawEmail;
    }

    const tempPassword = crypto.randomBytes(32).toString('hex');
    const { error: updateErr } = await db.auth.admin.updateUserById(supabaseUserId, {
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        db_id: account.id,
        accountType: account.accountType,
        full_name: account.name,
      },
    });

    if (updateErr) {
      return NextResponse.json(
        { success: false, error: 'تعذر إنشاء جلسة المصادقة' },
        { status: 500 }
      );
    }

    const tableName = ROLE_COLLECTION_MAP[account.accountType] || 'users';
    const userAgent = request.headers.get('user-agent') || '';
    const clientPlatform = request.headers.get('x-client-platform');
    const isMobile =
      clientPlatform === 'mobile' || /okhttp|Dart|CFNetwork|Dalvik|Mobile/i.test(userAgent);

    const loginUpdate = {
      uid: supabaseUserId,
      lastLogin: new Date().toISOString(),
      lastLoginDevice: isMobile ? 'mobile' : 'web',
    };

    await db.from(tableName).update(loginUpdate as Record<string, unknown>).eq('id', account.id);
    if (tableName !== 'users') {
      await db.from('users').update(loginUpdate as Record<string, unknown>).eq('id', account.id);
    }

    await deleteEmailOTP(rawEmail);

    return NextResponse.json({
      success: true,
      uid: account.id,
      accountType: account.accountType,
      userName: account.name,
      authEmail,
      authPassword: tempPassword,
    });
  } catch (error: unknown) {
    console.error('[email-otp/verify-login] error:', error);
    return NextResponse.json(
      { success: false, error: 'حدث خطأ أثناء التحقق من البريد الإلكتروني' },
      { status: 500 }
    );
  }
}
