import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { findAccountByEmail } from '@/lib/auth/email-account-lookup';
import { sendEmail } from '@/lib/email/sender';
import {
  generateVerificationEmail,
  generateVerificationEmailText,
} from '@/lib/email/templates/verification';
import { getServerErrorMessage } from '@/lib/i18n/server-error-messages';
import { deleteEmailOTP, storeEmailOTP } from '@/lib/otp/otp-manager';
import { getClientIpFromHeaders, rateLimiter } from '@/lib/security/rate-limit';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const purpose = body?.purpose === 'registration' ? 'registration' : 'login';

    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { success: false, error: 'يرجى إدخال بريد إلكتروني صحيح' },
        { status: 400 }
      );
    }

    const clientIp = getClientIpFromHeaders(request.headers) || 'unknown';
    const ipRate = rateLimiter.check(`email_otp_ip:${clientIp}`, {
      windowMs: 10 * 60 * 1000,
      max: 12,
      minIntervalMs: 2000,
    });

    if (!ipRate.allowed) {
      const waitSeconds = Math.max(1, Math.ceil(ipRate.retryAfterMs / 1000));
      return NextResponse.json(
        {
          success: false,
          code: 'RATE_LIMIT_EXCEEDED',
          error: `يرجى الانتظار ${waitSeconds} ثانية قبل إعادة المحاولة.`,
          retryAfterSeconds: waitSeconds,
        },
        { status: 429, headers: { 'Retry-After': String(waitSeconds) } }
      );
    }

    const account = await findAccountByEmail(rawEmail);

    if (purpose === 'login' && !account.found) {
      const text = getServerErrorMessage(request, 'accountNotFoundRegisterFirst');
      return NextResponse.json(
        { success: false, code: 'ACCOUNT_NOT_FOUND', error: text },
        { status: 404 }
      );
    }

    if (purpose === 'registration' && account.found) {
      const text = getServerErrorMessage(request, 'accountAlreadyExistsLogin');
      return NextResponse.json(
        {
          success: false,
          code: 'ACCOUNT_ALREADY_EXISTS',
          accountType: account.accountType,
          error: text,
        },
        { status: 409 }
      );
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const storeResult = await storeEmailOTP(rawEmail, otpCode, purpose);

    if (!storeResult.success) {
      return NextResponse.json(
        { success: false, error: storeResult.error || 'تعذر حفظ رمز التحقق' },
        { status: 429 }
      );
    }

    const displayName = name || (account.found ? account.name : '') || rawEmail.split('@')[0];
    const html = generateVerificationEmail({
      userName: displayName,
      otpCode,
      expiresIn: '10 دقائق',
    });
    const text = generateVerificationEmailText({
      userName: displayName,
      otpCode,
      expiresIn: '10 دقائق',
    });

    const emailResult = await sendEmail({
      to: rawEmail,
      subject:
        purpose === 'registration'
          ? 'تأكيد البريد الإلكتروني - منصة الحلم'
          : 'رمز تسجيل الدخول - منصة الحلم',
      html,
      text,
      type: 'verification',
      userName: displayName,
      metadata: { purpose, channel: 'resend_email_otp' },
    });

    if (!emailResult.success) {
      await deleteEmailOTP(rawEmail);
      return NextResponse.json(
        {
          success: false,
          error:
            typeof emailResult.error === 'string'
              ? emailResult.error
              : 'تعذر إرسال رمز التحقق عبر البريد الإلكتروني',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'تم إرسال رمز التحقق إلى بريدك الإلكتروني',
      ...(process.env.NODE_ENV === 'development' && { otp: otpCode }),
    });
  } catch (error: unknown) {
    console.error('[email-otp/send] error:', error);
    return NextResponse.json(
      { success: false, error: 'تعذر إرسال رمز التحقق حالياً' },
      { status: 500 }
    );
  }
}
