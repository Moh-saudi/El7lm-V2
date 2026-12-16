'use client';

import {
  AlreadyLoggedInCard,
  AuthLoadingScreen,
  AuthShell,
  GoogleMark,
  PhoneInputGroup,
  WhatsAppMark,
} from '@/components/auth/AuthShell';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import {
  detectCountryDialCode,
  getDashboardRoute,
  ROLE_LABELS_KEYS,
} from '@/lib/auth/auth-helpers';
import { countries } from '@/lib/constants/countries';
import { getBrandingData, type BrandingData } from '@/lib/content/branding-service';
import { useAuth } from '@/lib/firebase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/config';
import { validatePhoneForCountry } from '@/lib/validation/phone-validation';
import type { UserRole } from '@/types';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Loader2,
  Megaphone,
  RefreshCw,
  Shield,
  User,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const ACCOUNT_ROLES: Array<{
  value: UserRole;
  labelKey: string;
  descKey: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'player', labelKey: 'auth.rolePlayer', descKey: 'auth.rolePlayerDesc', Icon: User },
  { value: 'club', labelKey: 'auth.roleClub', descKey: 'auth.roleClubDesc', Icon: Shield },
  { value: 'academy', labelKey: 'auth.roleAcademy', descKey: 'auth.roleAcademyDesc', Icon: GraduationCap },
  { value: 'agent', labelKey: 'auth.roleAgent', descKey: 'auth.roleAgentDesc', Icon: Briefcase },
  { value: 'trainer', labelKey: 'auth.roleTrainer', descKey: 'auth.roleTrainerDesc', Icon: ClipboardList },
  { value: 'marketer', labelKey: 'auth.roleMarketer', descKey: 'auth.roleMarketerDesc', Icon: Megaphone },
];

export default function RegisterPage() {
  const router = useRouter();
  const { signInWithGoogle, logout, user, userData, loading: authLoading } = useAuth();
  const { t, locale, isRTL } = useTranslation();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [accountType, setAccountType] = useState<UserRole>('player');
  const [name, setName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(countries[0]);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [branding, setBranding] = useState<BrandingData | null>(null);
  const [forceRegister, setForceRegister] = useState(false);
  const [welcomeRedirect, setWelcomeRedirect] = useState<{
    role: string;
    name: string;
  } | null>(null);

  const [phoneExistsError, setPhoneExistsError] = useState<string | null>(null);
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [phoneFormatError, setPhoneFormatError] = useState<string | null>(null);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyingRef = useRef(false);
  const phoneCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load branding and auto-detect country dial code
  useEffect(() => {
    getBrandingData().then(setBranding).catch(() => {});

    let active = true;
    detectCountryDialCode().then((dial) => {
      if (!active || !dial) return;
      const found = countries.find((c) => c.code === dial);
      if (found) setSelectedCountry(found);
    });
    return () => {
      active = false;
    };
  }, []);

  // Resend countdown timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendTimer]);

  // Debounced phone format validation & existence check
  useEffect(() => {
    if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);

    if (!phone.trim() || phone.trim().length < 7) {
      setPhoneExistsError(null);
      setPhoneFormatError(null);
      setCheckingPhone(false);
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '').replace(/^0+/, '');
    const formatErr = validatePhoneForCountry(cleanPhone, selectedCountry.code);
    if (formatErr) {
      setPhoneFormatError(formatErr);
      setPhoneExistsError(null);
      setCheckingPhone(false);
      return;
    }

    setPhoneFormatError(null);
    setCheckingPhone(true);
    phoneCheckTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch('/api/auth/check-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: `${selectedCountry.code}${cleanPhone}` }),
        });
        const data = await res.json();
        if (data?.exists) {
          setPhoneExistsError(t('auth.phoneRegisteredGeneric'));
        } else {
          setPhoneExistsError(null);
        }
      } catch {
        setPhoneExistsError(null);
      } finally {
        setCheckingPhone(false);
      }
    }, 800);

    return () => {
      if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);
    };
  }, [phone, selectedCountry.code, t]);

  const getCleanFullPhone = useCallback(() => {
    const cleanPhone = phone.replace(/\D/g, '').replace(/^0+/, '');
    return {
      cleanPhone,
      fullPhone: `${selectedCountry.code}${cleanPhone}`,
    };
  }, [phone, selectedCountry.code]);

  const completeSessionSignIn = async (
    uid: string,
    role: string,
    authEmail: string,
    authPassword: string,
    displayName: string
  ) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('otp_firebase_uid', uid);
      sessionStorage.setItem('otp_account_type', role || 'player');
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authPassword,
    });

    if (signInError) {
      throw new Error(signInError.message || t('auth.loginFailed'));
    }

    setWelcomeRedirect({ role, name: displayName });
    setTimeout(() => {
      router.replace(getDashboardRoute(role));
    }, 1500);
  };

  const handleSendOTP = async () => {
    if (!agreedToTerms) {
      toast.error(t('auth.agreeToTermsFirst'));
      return;
    }
    if (!name.trim() || name.trim().length < 2) {
      toast.error(t('auth.enterFullName'));
      return;
    }

    const { cleanPhone, fullPhone } = getCleanFullPhone();
    const formatErr = validatePhoneForCountry(cleanPhone, selectedCountry.code);
    if (formatErr) {
      toast.error(formatErr);
      return;
    }
    if (phoneExistsError) {
      toast.error(phoneExistsError);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: fullPhone,
          name: name.trim(),
          purpose: 'registration',
          channel: 'whatsapp',
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || t('auth.otpSendFailed'));
      }

      toast.success(t('auth.otpSentSuccess'));
      setStep('otp');
      setResendTimer(30);
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.otpSendFailed');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = useCallback(
    async (codeOverride?: string) => {
      const code = codeOverride || otp.join('');
      if (code.length !== 6 || verifyingRef.current) return;

      verifyingRef.current = true;
      setLoading(true);

      const { fullPhone } = getCleanFullPhone();

      try {
        const verifyRes = await fetch('/api/auth/verify-otp-and-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: fullPhone, otp: code }),
        });
        const verifyData = await verifyRes.json();

        if (!verifyRes.ok || !verifyData.success) {
          toast.error(verifyData.error || t('auth.otpVerificationFailed'));
          setOtp(['', '', '', '', '', '']);
          setTimeout(() => otpRefs.current[0]?.focus(), 50);
          return;
        }

        if (!verifyData.isNew) {
          const existingRole = verifyData.accountType || 'player';
          const roleLabel = ROLE_LABELS_KEYS[existingRole]
            ? t(ROLE_LABELS_KEYS[existingRole])
            : existingRole;

          toast(
            t('auth.phoneRegisteredRedirect').replace('{{role}}', roleLabel),
            { duration: 3500 }
          );

          await completeSessionSignIn(
            verifyData.uid,
            existingRole,
            verifyData.authEmail,
            verifyData.authPassword,
            verifyData.userName || name.trim()
          );
          return;
        }

        // Create new account
        const createRes = await fetch('/api/auth/create-user-with-phone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNumber: fullPhone,
            accountType,
            name: name.trim(),
          }),
        });
        const createData = await createRes.json();

        if (!createRes.ok || !createData.success) {
          toast.error(createData.error || t('auth.createAccountFailed'));
          return;
        }

        await completeSessionSignIn(
          createData.uid,
          createData.accountType || accountType,
          createData.authEmail,
          createData.authPassword,
          name.trim()
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : t('auth.otpVerificationFailed');
        toast.error(msg);
      } finally {
        setLoading(false);
        verifyingRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [otp, accountType, name, getCleanFullPhone, t]
  );

  const handleOtpDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...otp];
      next[index] = '';
      setOtp(next);
      return;
    }

    if (clean.length > 1) {
      const digits = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      digits.forEach((d, i) => {
        next[i] = d;
      });
      setOtp(next);
      if (digits.length === 6) {
        handleVerifyOTP(digits.join(''));
      } else {
        otpRefs.current[digits.length]?.focus();
      }
      return;
    }

    const next = [...otp];
    next[index] = clean;
    setOtp(next);

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d !== '')) {
      handleVerifyOTP(next.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0 || loading) return;
    const { fullPhone } = getCleanFullPhone();
    setLoading(true);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: fullPhone,
          name: name.trim(),
          purpose: 'registration',
          channel: 'whatsapp',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t('auth.resendFailed'));
      }
      toast.success(t('auth.resendSuccess'));
      setResendTimer(30);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.resendFailed');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle(accountType);
      if (result?.user) {
        router.replace(getDashboardRoute(result.userData?.accountType || accountType));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.errorGoogleSignIn');
      toast.error(msg);
      setGoogleLoading(false);
    }
  };

  if (authLoading) {
    return <AuthLoadingScreen isRTL={isRTL} />;
  }

  if (welcomeRedirect) {
    const roleLabel = ROLE_LABELS_KEYS[welcomeRedirect.role]
      ? t(ROLE_LABELS_KEYS[welcomeRedirect.role])
      : welcomeRedirect.role;

    return (
      <div
        className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4 font-cairo"
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        <div className="w-full max-w-[400px] bg-white rounded-2xl border border-slate-200/90 shadow-sm p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            {t('auth.toastWelcome')} {welcomeRedirect.name}
          </h2>
          <p className="text-sm text-slate-500 mt-1.5">
            {roleLabel} · {t('auth.redirectingToDashboard')}
          </p>
          <div className="mt-6 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-600 rounded-full animate-pulse w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (user && userData && !forceRegister) {
    return (
      <AlreadyLoggedInCard
        title={t('auth.alreadyLoggedIn')}
        subtitle={userData.name || user.email || ''}
        primaryLabel={t('auth.goToDashboard')}
        secondaryLabel={t('auth.newRegistration')}
        onPrimary={() => router.replace(getDashboardRoute(userData.accountType))}
        onSecondary={async () => {
          setForceRegister(true);
          await logout();
        }}
        isRTL={isRTL}
      />
    );
  }

  const selectedRoleMeta =
    ACCOUNT_ROLES.find((r) => r.value === accountType) || ACCOUNT_ROLES[0];
  const SelectedRoleIcon = selectedRoleMeta.Icon;
  const logoSrc = branding?.logoUrl || '/assets/img/logo-emblem.png';

  const phoneStatusState = phoneExistsError
    ? 'error'
    : phoneFormatError
      ? 'invalid'
      : checkingPhone
        ? 'checking'
        : 'idle';

  const phoneFeedback = (() => {
    if (checkingPhone) {
      return (
        <span className="inline-flex items-center gap-1.5 text-slate-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {t('auth.checkingPhone')}
        </span>
      );
    }
    if (phoneFormatError) {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {phoneFormatError}
        </span>
      );
    }
    if (phoneExistsError) {
      return (
        <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {phoneExistsError} —{' '}
          <Link href="/auth/login" className="underline font-bold hover:text-rose-700">
            {t('common.login')}
          </Link>
        </span>
      );
    }
    return null;
  })();

  return (
    <>
      <AuthShell
        branding={branding}
        title={step === 'phone' ? t('auth.signUpTitle') : t('auth.verificationCode')}
        subtitle={
          step === 'phone'
            ? t('auth.chooseTypeAndEnterDetails')
            : t('auth.welcomeRegistration').replace('{{name}}', name)
        }
        isRTL={isRTL}
        asideBadge={t('auth.asideBadge')}
        asideTitle={t('auth.oneStepToPro')}
        asideDescription={t('auth.asideLoginDesc')}
        asidePoints={[t('auth.asidePoint1'), t('auth.asidePoint2'), t('auth.asidePoint3')]}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link href="/terms" className="hover:text-slate-700 transition-colors">
              {t('auth.terms')}
            </Link>
            <span className="text-slate-300">·</span>
            <Link href="/privacy" className="hover:text-slate-700 transition-colors">
              {t('auth.privacy')}
            </Link>
            <span className="text-slate-300">·</span>
            <Link href="/support" className="hover:text-slate-700 transition-colors">
              {t('auth.support')}
            </Link>
          </div>
        }
      >
        {/* Top Bar: Mobile brand + Step pill + Language switcher */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
              <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden p-1.5">
                <Image
                  src={logoSrc}
                  alt={branding?.siteName || 'El7lm'}
                  width={28}
                  height={28}
                  className="object-contain w-full h-full"
                />
              </div>
            </Link>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
              <span>{t('auth.stepLabel')}</span>
              <span>{step === 'phone' ? '1 / 2' : '2 / 2'}</span>
            </span>
          </div>
          <LanguageSwitcher variant="light" />
        </div>

        {/* Heading */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {step === 'phone' ? t('auth.signUpTitle') : t('auth.verificationCode')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {step === 'phone'
              ? t('auth.chooseTypeAndEnterDetails')
              : t('auth.welcomeRegistration').replace('{{name}}', name)}
          </p>
        </div>

        {step === 'phone' ? (
          <div className="space-y-4">
            {/* Uniform Role Grid */}
            <div>
              <p className="text-[13px] font-semibold text-slate-700 mb-2">
                {t('auth.registerStepTitle')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ACCOUNT_ROLES.map((item) => {
                  const active = accountType === item.value;
                  const RoleIcon = item.Icon;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setAccountType(item.value)}
                      className={`h-[72px] px-3 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all ${
                        active
                          ? 'border-[#0b1426] bg-[#0b1426] text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <RoleIcon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-xs font-semibold leading-tight">
                        {t(item.labelKey)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Google Sign-Up */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || loading}
              className="w-full h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
              ) : (
                <>
                  <GoogleMark className="w-4 h-4 shrink-0" />
                  <span>{t('auth.registerWithGoogle')}</span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative flex items-center">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="px-3 text-xs font-medium text-slate-400">
                {t('auth.whatsappOtpText')}
              </span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Full Name */}
            <div>
              <label
                htmlFor="register-name"
                className="block text-[13px] font-semibold text-slate-700 mb-1.5"
              >
                {t('auth.fullNamePlaceholder')}
              </label>
              <input
                id="register-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendOTP()}
                placeholder={t('auth.fullNamePlaceholder')}
                maxLength={60}
                className="w-full h-11 rounded-xl border border-slate-200 hover:border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all"
              />
            </div>

            {/* Country + Phone */}
            <PhoneInputGroup
              label={t('auth.whatsappPlaceholder')}
              countryCode={selectedCountry.code}
              onCountryChange={(code) => {
                const c = countries.find((x) => x.code === code);
                if (c) {
                  setSelectedCountry(c);
                  setPhone('');
                  setPhoneExistsError(null);
                  setPhoneFormatError(null);
                }
              }}
              phone={phone}
              onPhoneChange={(val) => setPhone(val)}
              locale={locale}
              placeholder={t('auth.whatsappPlaceholder')}
              statusState={phoneStatusState}
              feedback={phoneFeedback}
            />

            {/* Terms Agreement */}
            <div className="flex items-start gap-2.5 pt-0.5">
              <input
                id="register-terms"
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0b1426] focus:ring-[#0b1426]"
              />
              <label
                htmlFor="register-terms"
                className="text-xs sm:text-[13px] text-slate-600 leading-snug cursor-pointer"
              >
                {t('auth.agreeTo')}{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="font-semibold text-[#0b1426] underline underline-offset-2 hover:text-emerald-700 transition-colors"
                >
                  {t('auth.termsAndConditions')}
                </button>
              </label>
            </div>

            {/* Send OTP Submit */}
            <button
              type="button"
              onClick={handleSendOTP}
              disabled={
                loading ||
                googleLoading ||
                !agreedToTerms ||
                phone.length < 7 ||
                Boolean(phoneFormatError) ||
                Boolean(phoneExistsError) ||
                checkingPhone
              }
              className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <WhatsAppMark className="w-4 h-4 text-emerald-400" />
                  <span>{t('auth.sendVerificationCode')}</span>
                </>
              )}
            </button>

            <p className="pt-1 text-center text-xs sm:text-sm text-slate-500">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link
                href="/auth/login"
                className="font-bold text-[#0b1426] hover:text-emerald-700 transition-colors"
              >
                {t('common.login')}
              </Link>
            </p>
          </div>
        ) : (
          /* Step 2: 6-Digit WhatsApp OTP */
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <SelectedRoleIcon className="w-4 h-4 text-emerald-600" />
                <span>{t(selectedRoleMeta.labelKey)}</span>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-600" dir="ltr">
                {selectedCountry.code} {phone}
              </span>
            </div>

            {/* 6 Digit OTP Boxes */}
            <div className="flex items-center justify-between gap-2 max-w-[340px] mx-auto" dir="ltr">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  disabled={loading}
                  aria-label={`Digit ${index + 1}`}
                  className="w-11 h-12 rounded-xl border border-slate-200 bg-white text-center text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/15 focus:border-[#0b1426] transition-all disabled:opacity-50"
                />
              ))}
            </div>

            {loading && (
              <div className="flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                <span>{t('auth.verifyingAndCreating')}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleVerifyOTP()}
              disabled={loading || otp.some((d) => !d)}
              className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:opacity-45 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t('auth.verificationCode')}
            </button>

            <div className="flex items-center justify-between gap-3 pt-1 text-xs">
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={resendTimer > 0 || loading}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0b1426] hover:text-emerald-700 disabled:text-slate-400 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {resendTimer > 0
                    ? `${t('auth.resendCountdown')} ${resendTimer}s`
                    : t('auth.resendCode')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setOtp(['', '', '', '', '', '']);
                }}
                disabled={loading}
                className="font-medium text-slate-500 hover:text-slate-800 transition-colors"
              >
                {t('auth.changeNumberOrRole')}
              </button>
            </div>
          </div>
        )}
      </AuthShell>

      {/* Terms Modal */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px] font-cairo"
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                {t('auth.termsModalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label={t('common.close')}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 max-h-[55vh] overflow-y-auto">
              <pre className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap font-cairo">
                {t('auth.registrationTermsText')}
              </pre>
            </div>
            <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/60">
              <button
                type="button"
                onClick={() => {
                  setAgreedToTerms(true);
                  setShowTermsModal(false);
                }}
                className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors"
              >
                {t('auth.agreeAndClose')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
