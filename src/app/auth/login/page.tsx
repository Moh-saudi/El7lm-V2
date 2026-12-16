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
import WhatsAppOTPVerification from '@/components/shared/WhatsAppOTPVerification';
import {
  detectCountryDialCode,
  generateEmailFromPhone,
  getDashboardRoute,
} from '@/lib/auth/auth-helpers';
import { getBrandingData, type BrandingData } from '@/lib/content/branding-service';
import { countries } from '@/lib/constants/countries';
import { useAuth } from '@/lib/firebase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/config';
import { validatePhoneForCountry } from '@/lib/validation/phone-validation';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Phone,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, logout, signInWithGoogle, user, userData, loading: authLoading } = useAuth();
  const { t, locale, isRTL } = useTranslation();

  const [loginMethod, setLoginMethod] = useState<'phone' | 'email'>('phone');
  const [countryCode, setCountryCode] = useState('+966');
  const [formData, setFormData] = useState({
    phone: '',
    email: '',
    password: '',
    rememberMe: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [useOTP, setUseOTP] = useState(true);
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [phoneForOTP, setPhoneForOTP] = useState('');
  const [branding, setBranding] = useState<BrandingData | null>(null);

  const [checkingPhone, setCheckingPhone] = useState(false);
  const [phoneExists, setPhoneExists] = useState<boolean | null>(null);
  const [phoneFormatError, setPhoneFormatError] = useState<string | null>(null);

  const isLoginAttemptRef = useRef(false);
  const phoneCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Save referral promo code if present in URL
  useEffect(() => {
    const promoFromUrl = searchParams.get('promo');
    if (promoFromUrl?.trim()) {
      try {
        localStorage.setItem('pendingPromoCode', promoFromUrl.trim().toUpperCase());
      } catch {
        // Ignore storage errors
      }
    }
  }, [searchParams]);

  // Geo dial-code auto-detection when no saved phone exists
  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('userPhone')) return;
    let active = true;
    detectCountryDialCode().then((dial) => {
      if (active && dial) setCountryCode(dial);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load branding and remembered credentials
  useEffect(() => {
    getBrandingData().then(setBranding).catch(() => {});

    try {
      const remembered = localStorage.getItem('rememberMe') === 'true';
      if (!remembered) return;

      const savedPhone = localStorage.getItem('userPhone');
      const savedEmail = localStorage.getItem('userEmail');
      const updates: Partial<typeof formData> = { rememberMe: true };

      if (savedPhone) {
        const match = countries.find((c) => savedPhone.startsWith(c.code));
        if (match) {
          setCountryCode(match.code);
          updates.phone = savedPhone.slice(match.code.length);
        } else {
          updates.phone = savedPhone;
        }
        setLoginMethod('phone');
      } else if (savedEmail) {
        updates.email = savedEmail;
        setLoginMethod('email');
      }

      setFormData((prev) => ({ ...prev, ...updates }));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Debounced phone validation + existence check
  useEffect(() => {
    if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);

    if (loginMethod !== 'phone' || !formData.phone.trim()) {
      setPhoneExists(null);
      setPhoneFormatError(null);
      setCheckingPhone(false);
      return;
    }

    const cleanPhone = formData.phone.replace(/\D/g, '').replace(/^0+/, '');
    if (cleanPhone.length < 6) {
      setPhoneExists(null);
      setPhoneFormatError(null);
      setCheckingPhone(false);
      return;
    }

    const formatErr = validatePhoneForCountry(cleanPhone, countryCode);
    setPhoneFormatError(formatErr);
    if (formatErr) {
      setPhoneExists(null);
      setCheckingPhone(false);
      return;
    }

    setCheckingPhone(true);
    phoneCheckTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch('/api/auth/check-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: `${countryCode}${cleanPhone}` }),
        });
        const data = await res.json();
        setPhoneExists(Boolean(data?.exists));
      } catch {
        setPhoneExists(null);
      } finally {
        setCheckingPhone(false);
      }
    }, 700);

    return () => {
      if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);
    };
  }, [formData.phone, countryCode, loginMethod]);

  const showActionToast = (
    title: string,
    subtitle: string,
    actionLabel: string,
    onAction: () => void,
    variant: 'warning' | 'info' = 'warning',
    duration = 7000
  ) => {
    const accent =
      variant === 'info'
        ? 'bg-[#0b1426] hover:bg-[#13203b]'
        : 'bg-amber-600 hover:bg-amber-700';

    toast.custom(
      (toastObj) => (
        <div
          className="bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 max-w-sm w-full font-cairo"
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{subtitle}</p>
          <button
            type="button"
            onClick={() => {
              toast.dismiss(toastObj.id);
              onAction();
            }}
            className={`mt-2.5 w-full h-9 rounded-lg ${accent} text-white text-xs font-semibold transition-colors`}
          >
            {actionLabel}
          </button>
        </div>
      ),
      { duration }
    );
  };

  const getCleanFullPhone = () => {
    const cleanPhone = formData.phone.replace(/\D/g, '').replace(/^0+/, '');
    return {
      cleanPhone,
      fullPhone: `${countryCode}${cleanPhone}`,
    };
  };

  const handleSendOTP = async () => {
    if (!formData.phone.trim()) {
      toast.error(t('auth.errorEnterPhone'));
      return;
    }
    if (checkingPhone) {
      toast.loading(t('auth.errorCheckingPhoneWait'), { duration: 2000 });
      return;
    }

    const { cleanPhone, fullPhone } = getCleanFullPhone();
    const formatErr = validatePhoneForCountry(cleanPhone, countryCode);
    if (formatErr) {
      toast.error(formatErr);
      return;
    }

    if (phoneExists === false) {
      showActionToast(
        t('auth.errorPhoneNotRegistered'),
        t('auth.errorPhoneNotRegisteredRegister'),
        t('auth.createAccount'),
        () => router.push('/auth/register')
      );
      return;
    }

    if (phoneExists === null) {
      try {
        setLoading(true);
        const checkRes = await fetch('/api/auth/check-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: fullPhone }),
        });
        const checkData = await checkRes.json();
        if (!checkData?.exists) {
          setPhoneExists(false);
          showActionToast(
            t('auth.errorPhoneNotRegistered'),
            t('auth.errorPhoneNotRegisteredRegister'),
            t('auth.createAccount'),
            () => router.push('/auth/register')
          );
          setLoading(false);
          return;
        }
        setPhoneExists(true);
      } catch {
        // Proceed if pre-check fails cleanly
      }
    }

    setLoading(true);
    try {
      const response = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: fullPhone,
          purpose: 'login',
          channel: 'whatsapp',
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || t('auth.otpSendFailed'));
      }

      setPhoneForOTP(fullPhone);
      setShowOTPModal(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.otpSendFailed');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOTPVerify = async (otp: string) => {
    isLoginAttemptRef.current = true;
    setLoading(true);
    try {
      const cleanPhoneForOTP = phoneForOTP.replace(/\D/g, '').replace(/^0+/, '');
      const phonePayload = phoneForOTP.startsWith('+')
        ? `+${cleanPhoneForOTP}`
        : phoneForOTP;

      const response = await fetch('/api/auth/otp-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: phonePayload,
          otp,
        }),
      });
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || t('auth.otpVerificationFailed'));
      }

      if (typeof window !== 'undefined') {
        sessionStorage.setItem('otp_firebase_uid', result.uid);
        sessionStorage.setItem('otp_account_type', result.accountType || 'player');
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: result.authEmail,
        password: result.authPassword,
      });

      if (signInError) {
        throw new Error(signInError.message || t('auth.loginFailed'));
      }

      try {
        if (formData.rememberMe) {
          localStorage.setItem('rememberMe', 'true');
          localStorage.setItem('userPhone', phonePayload);
          localStorage.removeItem('userEmail');
        }
      } catch {
        // Ignore storage errors
      }

      setShowOTPModal(false);
      toast.success(
        `${t('auth.toastGreeting')} ${result.userName || ''}`.trim() +
          ` — ${t('auth.toastWelcomeBack')}`
      );
      router.replace(getDashboardRoute(result.accountType));
    } catch (err: unknown) {
      isLoginAttemptRef.current = false;
      const msg = err instanceof Error ? err.message : t('auth.otpVerificationFailed');
      toast.error(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleLoginFailure = async (error: unknown, emailToUse: string) => {
    const errMsg = error instanceof Error ? error.message : '';
    const errCode =
      (error as { code?: string })?.code || '';

    const isInvalidCreds =
      errCode.includes('invalid-credential') ||
      errCode.includes('wrong-password') ||
      errCode.includes('user-not-found') ||
      errMsg.includes('Invalid login credentials') ||
      errMsg.includes('INVALID_LOGIN_CREDENTIALS');

    if (isInvalidCreds) {
      try {
        const syncRes = await fetch('/api/auth/verify-and-sync-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailToUse }),
        });
        const syncData = await syncRes.json();

        if (syncData?.needsSync) {
          showActionToast(
            t('auth.errorNeedsSync'),
            t('auth.suggestSync'),
            t('auth.btnSync'),
            () => router.push('/auth/forgot-password')
          );
          return;
        }

        if (syncData?.hasGoogle && !syncData?.hasPassword) {
          showActionToast(
            t('auth.loginGoogleTitle'),
            t('auth.loginGoogleDesc'),
            t('auth.loginGoogleBtn'),
            () => handleGoogleSignIn(),
            'info',
            9000
          );
          return;
        }

        // Legacy fallback using raw phone without country dial code
        if (loginMethod === 'phone' && syncData?.existsInFirestore === false) {
          try {
            const rawEmail = generateEmailFromPhone(formData.phone.trim());
            if (rawEmail !== emailToUse) {
              const res = await login(rawEmail, formData.password);
              toast.success(t('auth.toastWelcomeBack'));
              router.replace(getDashboardRoute(res.userData?.accountType));
              return;
            }
          } catch {
            // Fall through to standard wrong-password message
          }
        }
      } catch {
        // Ignore sync check failures
      }

      if (phoneExists === false && loginMethod === 'phone') {
        showActionToast(
          t('auth.errorPhoneNotRegistered'),
          t('auth.suggestRegister'),
          t('auth.createAccount'),
          () => router.push('/auth/register')
        );
        return;
      }

      showActionToast(
        t('auth.errorWrongPassword'),
        t('auth.suggestForgotPassword'),
        t('auth.forgotPassword'),
        () => router.push('/auth/forgot-password')
      );
      return;
    }

    if (errCode.includes('too-many-requests') || errMsg.toLowerCase().includes('rate')) {
      toast.error(t('auth.errorTooManyAttempts'));
      return;
    }

    if (errCode.includes('network') || errMsg.toLowerCase().includes('network')) {
      toast.error(t('auth.errorNetwork'));
      return;
    }

    if (errCode.includes('user-disabled') || errMsg.toLowerCase().includes('disabled')) {
      showActionToast(
        t('auth.errorAccountDisabled'),
        t('auth.suggestContactSupport'),
        t('auth.suggestSupportPage'),
        () => router.push('/support')
      );
      return;
    }

    toast.error(errMsg || t('auth.errorDefault'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loginMethod === 'phone' && useOTP) {
      await handleSendOTP();
      return;
    }

    if (loginMethod === 'email' && !formData.email.trim()) {
      toast.error(t('auth.errorEnterEmail'));
      return;
    }

    if (loginMethod === 'phone') {
      if (!formData.phone.trim()) {
        toast.error(t('auth.errorEnterPhone'));
        return;
      }
      if (phoneFormatError) {
        toast.error(phoneFormatError);
        return;
      }
    }

    if (!formData.password) {
      toast.error(t('auth.errorEnterPassword'));
      return;
    }

    setLoading(true);
    isLoginAttemptRef.current = true;

    let emailToUse = '';
    try {
      if (loginMethod === 'email') {
        emailToUse = formData.email.trim();
      } else {
        const { fullPhone } = getCleanFullPhone();
        emailToUse = generateEmailFromPhone(fullPhone);
      }

      try {
        sessionStorage.removeItem('otp_firebase_uid');
        if (formData.rememberMe) {
          localStorage.setItem('rememberMe', 'true');
          if (loginMethod === 'phone') {
            localStorage.setItem('userPhone', getCleanFullPhone().fullPhone);
            localStorage.removeItem('userEmail');
          } else {
            localStorage.setItem('userEmail', emailToUse);
            localStorage.removeItem('userPhone');
          }
        } else {
          localStorage.removeItem('rememberMe');
          localStorage.removeItem('userPhone');
          localStorage.removeItem('userEmail');
        }
      } catch {
        // Ignore storage errors
      }

      const result = await login(emailToUse, formData.password);
      toast.success(
        `${t('auth.toastGreeting')} ${result.userData?.name || ''} — ${t('auth.toastWelcomeBack')}`
      );
      router.replace(getDashboardRoute(result.userData?.accountType));
    } catch (err: unknown) {
      isLoginAttemptRef.current = false;
      await handleLoginFailure(err, emailToUse);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    isLoginAttemptRef.current = true;
    try {
      const result = await signInWithGoogle('player');
      if (result?.user) {
        router.replace(getDashboardRoute(result.userData?.accountType));
      }
    } catch (err: unknown) {
      isLoginAttemptRef.current = false;
      const msg = err instanceof Error ? err.message : t('auth.errorGoogleSignIn');
      toast.error(msg);
      setGoogleLoading(false);
    }
  };

  if (authLoading) {
    return <AuthLoadingScreen isRTL={isRTL} />;
  }

  if (user && userData && !isLoginAttemptRef.current && !showOTPModal) {
    return (
      <AlreadyLoggedInCard
        title={t('auth.alreadyLoggedIn')}
        subtitle={userData.name || user.email || ''}
        primaryLabel={t('auth.goToDashboard')}
        secondaryLabel={t('auth.logoutAndSwitch')}
        onPrimary={() => router.replace(getDashboardRoute(userData.accountType))}
        onSecondary={async () => {
          await logout();
          toast.success(t('auth.logoutAndSwitch'));
        }}
        isRTL={isRTL}
      />
    );
  }

  const phoneStatusState = phoneExists === true
    ? 'valid'
    : phoneExists === false || phoneFormatError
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
        <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {phoneFormatError}
        </span>
      );
    }
    if (phoneExists === true) {
      return (
        <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {t('auth.phoneRegistered')}
        </span>
      );
    }
    if (phoneExists === false) {
      return (
        <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {t('auth.phoneNotRegistered')} —{' '}
          <Link href="/auth/register" className="underline font-bold hover:text-rose-700">
            {t('auth.createAccount')}
          </Link>
        </span>
      );
    }
    return null;
  })();

  const logoSrc = branding?.logoUrl || '/assets/img/logo-emblem.png';

  return (
    <>
      <AuthShell
        branding={branding}
        title={t('common.login')}
        subtitle={t('auth.welcomeBack')}
        isRTL={isRTL}
        asideBadge={t('auth.asideBadge')}
        asideTitle={t('auth.welcomeBack')}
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
        {/* Top bar: mobile brand + language switcher */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link href="/" className="inline-flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden p-1.5">
              <Image
                src={logoSrc}
                alt={branding?.siteName || 'El7lm'}
                width={28}
                height={28}
                className="object-contain w-full h-full"
              />
            </div>
            <span className="text-sm font-bold text-slate-900">
              {branding?.siteName || 'El7lm'}
            </span>
          </Link>
          <div className="hidden lg:block" />
          <LanguageSwitcher variant="light" />
        </div>

        {/* Heading */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('common.login')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{t('auth.welcomeBack')}</p>
        </div>

        {/* Google Sign-In */}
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
              <span>{t('auth.loginWithGoogle')}</span>
            </>
          )}
        </button>

        {/* Divider */}
        <div className="relative my-5 flex items-center">
          <div className="flex-1 h-px bg-slate-200" />
          <span className="px-3 text-xs font-medium text-slate-400">{t('auth.or')}</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        {/* Login Method Switcher */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70 mb-5"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'phone'}
            onClick={() => setLoginMethod('phone')}
            className={`h-9 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 transition-all ${
              loginMethod === 'phone'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>{t('auth.phone')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'email'}
            onClick={() => setLoginMethod('email')}
            className={`h-9 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 transition-all ${
              loginMethod === 'email'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>{t('auth.email')}</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {loginMethod === 'phone' ? (
            <>
              <PhoneInputGroup
                label={t('auth.phoneNumber')}
                countryCode={countryCode}
                onCountryChange={(code) => {
                  setCountryCode(code);
                  setPhoneExists(null);
                  setPhoneFormatError(null);
                }}
                phone={formData.phone}
                onPhoneChange={(val) => setFormData((prev) => ({ ...prev, phone: val }))}
                locale={locale}
                statusState={phoneStatusState}
                feedback={phoneFeedback}
              />

              {/* Verification Mode Selector (OTP vs Password) */}
              <div>
                <p className="text-[13px] font-semibold text-slate-700 mb-1.5">
                  {t('auth.authMethodTitle')}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setUseOTP(true)}
                    className={`min-h-[64px] px-3 py-2.5 rounded-xl border text-start transition-all flex items-start gap-2.5 ${
                      useOTP
                        ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        useOTP
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <WhatsAppMark className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`block text-xs font-bold truncate ${
                          useOTP ? 'text-emerald-950' : 'text-slate-800'
                        }`}
                      >
                        WhatsApp OTP
                      </span>
                      <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                        {t('auth.otpMethodDesc')}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUseOTP(false)}
                    className={`min-h-[64px] px-3 py-2.5 rounded-xl border text-start transition-all flex items-start gap-2.5 ${
                      !useOTP
                        ? 'border-[#0b1426] bg-slate-50 ring-1 ring-[#0b1426]/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        !useOTP
                          ? 'bg-[#0b1426] text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`block text-xs font-bold truncate ${
                          !useOTP ? 'text-slate-900' : 'text-slate-800'
                        }`}
                      >
                        {t('auth.passwordMethodTitle')}
                      </span>
                      <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                        {t('auth.passwordMethodDesc')}
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div>
              <label
                htmlFor="login-email"
                className="block text-[13px] font-semibold text-slate-700 mb-1.5"
              >
                {t('auth.emailLabel')}
              </label>
              <input
                id="login-email"
                type="email"
                dir="ltr"
                value={formData.email}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="name@example.com"
                required
                className="w-full h-11 rounded-xl border border-slate-200 hover:border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all"
              />
            </div>
          )}

          {/* Password Field (shown when using email OR phone+password) */}
          {(loginMethod === 'email' || !useOTP) && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-semibold text-slate-700"
                >
                  {t('auth.passwordLabel')}
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-semibold text-slate-600 hover:text-[#0b1426] transition-colors"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder="••••••••"
                  required
                  className="w-full h-11 rounded-xl border border-slate-200 hover:border-slate-300 bg-white px-3.5 pr-11 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* Remember Me */}
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={formData.rememberMe}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, rememberMe: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 text-[#0b1426] focus:ring-[#0b1426]"
            />
            <span className="text-xs sm:text-[13px] text-slate-600">
              {t('auth.rememberMe')}
            </span>
          </label>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('auth.loggingIn')}</span>
              </>
            ) : loginMethod === 'phone' && useOTP ? (
              <>
                <WhatsAppMark className="w-4 h-4 text-emerald-400" />
                <span>{t('auth.sendOTP')}</span>
              </>
            ) : (
              <span>{t('common.login')}</span>
            )}
          </button>
        </form>

        {/* Bottom Switch */}
        <p className="mt-6 text-center text-xs sm:text-sm text-slate-500">
          {t('auth.noAccount')}{' '}
          <Link
            href="/auth/register"
            className="font-bold text-[#0b1426] hover:text-emerald-700 transition-colors"
          >
            {t('auth.createAccount')}
          </Link>
        </p>
      </AuthShell>

      <WhatsAppOTPVerification
        phoneNumber={phoneForOTP}
        isOpen={showOTPModal}
        onVerificationSuccess={() => {}}
        onVerificationFailed={(err) => toast.error(err)}
        onClose={() => {
          setShowOTPModal(false);
          setLoading(false);
        }}
        onOTPVerify={handleOTPVerify}
        title={t('auth.otpTitle')}
        subtitle={t('auth.otpSubtitle')}
        otpExpirySeconds={180}
        maxAttempts={5}
      />
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthLoadingScreen />}>
      <LoginPageContent />
    </Suspense>
  );
}
