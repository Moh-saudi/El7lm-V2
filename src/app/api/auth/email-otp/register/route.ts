import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  findAccountByEmail,
  ROLE_COLLECTION_MAP,
} from '@/lib/auth/email-account-lookup';
import { deleteEmailOTP, verifyEmailOTP } from '@/lib/otp/otp-manager';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';
    const accountType = typeof body?.accountType === 'string' ? body.accountType : 'player';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!rawEmail || !otp || !name) {
      return NextResponse.json(
        { success: false, error: 'الاسم والبريد الإلكتروني ورمز التحقق مطلوبة' },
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

    const existing = await findAccountByEmail(rawEmail);
    if (existing.found) {
      return NextResponse.json(
        {
          success: false,
          code: 'ACCOUNT_ALREADY_EXISTS',
          accountType: existing.accountType,
          error: 'هذا البريد الإلكتروني مسجل بالفعل، يرجى تسجيل الدخول',
        },
        { status: 409 }
      );
    }

    const db = getSupabaseAdmin();
    const tempPassword = crypto.randomBytes(32).toString('hex');

    const { data: authData, error: authErr } = await db.auth.admin.createUser({
      email: rawEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { accountType, full_name: name },
    });

    if (authErr || !authData?.user) {
      if (authErr?.message?.toLowerCase().includes('already')) {
        return NextResponse.json(
          { success: false, error: 'هذا البريد الإلكتروني مسجل بالفعل' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { success: false, error: authErr?.message || 'تعذر إنشاء الحساب' },
        { status: 500 }
      );
    }

    const uid = authData.user.id;
    const now = new Date().toISOString();
    const tableName = ROLE_COLLECTION_MAP[accountType] || 'users';

    const userDoc = {
      id: uid,
      uid,
      name,
      full_name: name,
      displayName: name,
      email: rawEmail,
      accountType,
      createdAt: now,
      isVerifiedLocal: true,
      isActive: true,
      isDeleted: false,
    };

    await db.from(tableName).insert(userDoc);
    if (tableName !== 'users') {
      try {
        await db.from('users').insert(userDoc);
      } catch {
        // Ignore duplicate compatibility insert
      }
    }

    await deleteEmailOTP(rawEmail);

    return NextResponse.json({
      success: true,
      uid,
      accountType,
      userName: name,
      authEmail: rawEmail,
      authPassword: tempPassword,
    });
  } catch (error: unknown) {
    console.error('[email-otp/register] error:', error);
    return NextResponse.json(
      { success: false, error: 'فشل إنشاء الحساب عبر البريد الإلكتروني' },
      { status: 500 }
    );
  }
}
