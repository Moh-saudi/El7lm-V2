'use client';

import {
  AlreadyLoggedInCard,
  AuthLoadingScreen,
  AuthShell,
  GoogleMark,
  OtpCodeBoxes,
  PhoneInputGroup,
  WhatsAppMark,
} from '@/components/auth/AuthShell';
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
  Mail,
  Megaphone,
  Phone,
  RefreshCw,
  Shield,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ACCOUNT_ROLES: Array<{
  value: UserRole;
  labelKey: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'player', labelKey: 'auth.rolePlayer', Icon: User },
  { value: 'club', labelKey: 'auth.roleClub', Icon: Shield },
  { value: 'academy', labelKey: 'auth.roleAcademy', Icon: GraduationCap },
  { value: 'agent', labelKey: 'auth.roleAgent', Icon: Briefcase },
  { value: 'trainer', labelKey: 'auth.roleTrainer', Icon: ClipboardList },
  { value: 'marketer', labelKey: 'auth.roleMarketer', Icon: Megaphone },
];

export default function RegisterPage() {
  const router = useRouter();
  const { signInWithGoogle, logout, user, userData, loading: authLoading } = useAuth();
  const { t, locale, isRTL } = useTranslation();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [accountType, setAccountType] = useState<UserRole>('player');
  const [name, setName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(countries[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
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

  const [emailExistsError, setEmailExistsError] = useState<string | null>(null);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailFormatError, setEmailFormatError] = useState<string | null>(null);
  const [whatsappPausedMessage, setWhatsappPausedMessage] = useState<string | null>(null);

  const verifyingRef = useRef(false);
  const phoneCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendTimer]);

  // Debounced phone check
  useEffect(() => {
    if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);

    if (channel !== 'phone' || !phone.trim() || phone.trim().length < 7) {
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
        setPhoneExistsError(data?.exists ? t('auth.phoneRegisteredGeneric') : null);
      } catch {
        setPhoneExistsError(null);
      } finally {
        setCheckingPhone(false);
      }
    }, 800);

    return () => {
      if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);
    };
  }, [channel, phone, selectedCountry.code, t]);

  // Debounced email check
  useEffect(() => {
    if (emailCheckTimerRef.current) clearTimeout(emailCheckTimerRef.current);

    const trimmed = email.trim().toLowerCase();
    if (channel !== 'email' || !trimmed) {
      setEmailExistsError(null);
      setEmailFormatError(null);
      setCheckingEmail(false);
      return;
    }

    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailFormatError(trimmed.includes('@') ? t('auth.invalidEmail') : null);
      setEmailExistsError(null);
      setCheckingEmail(false);
      return;
    }

    setEmailFormatError(null);
    setCheckingEmail(true);
    emailCheckTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch('/api/auth/check-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmed }),
        });
        const data = await res.json();
        setEmailExistsError(data?.exists ? t('auth.emailRegistered') : null);
      } catch {
        setEmailExistsError(null);
      } finally {
        setCheckingEmail(false);
      }
    }, 750);

    return () => {
      if (emailCheckTimerRef.current) clearTimeout(emailCheckTimerRef.current);
    };
  }, [channel, email, t]);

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
    }, 1400);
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

    if (channel === 'email') {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
        toast.error(t('auth.invalidEmail'));
        return;
      }
      if (emailExistsError) {
        toast.error(emailExistsError);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/auth/email-otp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: name.trim(),
            purpose: 'registration',
          }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || t('auth.otpSendFailed'));
        }

        toast.success(t('auth.emailOtpSentSuccess'));
        setStep('otp');
        setResendTimer(30);
        setOtp(['', '', '', '', '', '']);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : t('auth.otpSendFailed');
        toast.error(msg);
      } finally {
        setLoading(false);
      }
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
        headers: {
          'Content-Type': 'application/json',
          'x-app-locale': locale,
        },
        body: JSON.stringify({
          phoneNumber: fullPhone,
          name: name.trim(),
          purpose: 'registration',
          channel: 'whatsapp',
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        if (
          ['OTP_PROVIDER_LOCKED', 'OTP_DELIVERY_NOT_CONFIGURED', 'OTP_TEMPLATE_REJECTED'].includes(
            data?.code
          ) ||
          response.status === 503
        ) {
          const fallbackMsg = data?.error || t('auth.whatsappPausedDesc');
          setWhatsappPausedMessage(fallbackMsg);
          toast.error(fallbackMsg);
          return;
        }
        throw new Error(data.error || t('auth.otpSendFailed'));
      }

      setWhatsappPausedMessage(null);
      toast.success(t('auth.otpSentSuccess'));
      setStep('otp');
      setResendTimer(30);
      setOtp(['', '', '', '', '', '']);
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

      try {
        if (channel === 'email') {
          const cleanEmail = email.trim().toLowerCase();
          const res = await fetch('/api/auth/email-otp/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: cleanEmail,
              otp: code,
              accountType,
              name: name.trim(),
            }),
          });
          const data = await res.json();

          if (!res.ok || !data.success) {
            toast.error(data.error || t('auth.otpVerificationFailed'));
            setOtp(['', '', '', '', '', '']);
            return;
          }

          await completeSessionSignIn(
            data.uid,
            data.accountType || accountType,
            data.authEmail,
            data.authPassword,
            name.trim()
          );
          return;
        }

        const { fullPhone } = getCleanFullPhone();
        const verifyRes = await fetch('/api/auth/verify-otp-and-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: fullPhone, otp: code }),
        });
        const verifyData = await verifyRes.json();

        if (!verifyRes.ok || !verifyData.success) {
          toast.error(verifyData.error || t('auth.otpVerificationFailed'));
          setOtp(['', '', '', '', '', '']);
          return;
        }

        if (!verifyData.isNew) {
          const existingRole = verifyData.accountType || 'player';
          const roleLabel = ROLE_LABELS_KEYS[existingRole]
            ? t(ROLE_LABELS_KEYS[existingRole])
            : existingRole;

          toast(t('auth.phoneRegisteredRedirect').replace('{{role}}', roleLabel), {
            duration: 3500,
          });

          await completeSessionSignIn(
            verifyData.uid,
            existingRole,
            verifyData.authEmail,
            verifyData.authPassword,
            verifyData.userName || name.trim()
          );
          return;
        }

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
    [otp, channel, email, accountType, name, getCleanFullPhone, t]
  );

  const handleResendOTP = async () => {
    if (resendTimer > 0 || loading) return;
    setLoading(true);
    try {
      if (channel === 'email') {
        const res = await fetch('/api/auth/email-otp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            name: name.trim(),
            purpose: 'registration',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || t('auth.resendFailed'));
        }
      } else {
        const { fullPhone } = getCleanFullPhone();
        const res = await fetch('/api/otp/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-app-locale': locale,
          },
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

  const emailFeedback = (() => {
    if (checkingEmail) {
      return (
        <span className="inline-flex items-center gap-1.5 text-slate-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {t('auth.checkingPhone')}
        </span>
      );
    }
    if (emailFormatError) {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {emailFormatError}
        </span>
      );
    }
    if (emailExistsError) {
      return (
        <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {emailExistsError} —{' '}
          <Link href="/auth/login" className="underline font-bold hover:text-rose-700">
            {t('common.login')}
          </Link>
        </span>
      );
    }
    return null;
  })();

  const canSubmit =
    !loading &&
    !googleLoading &&
    agreedToTerms &&
    name.trim().length >= 2 &&
    (channel === 'phone'
      ? phone.length >= 7 && !phoneFormatError && !phoneExistsError && !checkingPhone
      : EMAIL_REGEX.test(email.trim()) &&
        !emailFormatError &&
        !emailExistsError &&
        !checkingEmail);

  const stepSubtitle =
    step === 'phone'
      ? t('auth.chooseTypeAndEnterDetails')
      : channel === 'email'
        ? t('auth.welcomeEmailRegistration').replace('{{name}}', name)
        : t('auth.welcomeRegistration').replace('{{name}}', name);

  return (
    <>
      <AuthShell
        branding={branding}
        title={step === 'phone' ? t('auth.signUpTitle') : t('auth.verificationCode')}
        subtitle={stepSubtitle}
        isRTL={isRTL}
        asideBadge={t('auth.asideBadge')}
        asideTitle={t('auth.oneStepToPro')}
        asideDescription={t('auth.asideLoginDesc')}
        asidePoints={[t('auth.asidePoint1'), t('auth.asidePoint2'), t('auth.asidePoint3')]}
        headerMeta={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/70 text-[11px] font-semibold text-slate-600">
            <span>{t('auth.stepLabel')}</span>
            <span>{step === 'phone' ? '1 / 2' : '2 / 2'}</span>
          </span>
        }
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
        {step === 'phone' ? (
          <div className="space-y-4">
            {/* Compact 2-Row Role Grid (3 cols even on mobile) */}
            <div>
              <p className="text-[13px] font-semibold text-slate-700 mb-2">
                {t('auth.registerStepTitle')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {ACCOUNT_ROLES.map((item) => {
                  const active = accountType === item.value;
                  const RoleIcon = item.Icon;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setAccountType(item.value)}
                      className={`relative h-[52px] px-2 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all ${
                        active
                          ? 'border-[#0b1426] bg-[#0b1426] text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      )}
                      <RoleIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-[11px] sm:text-xs font-semibold leading-tight truncate max-w-full">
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
              className="w-full h-12 rounded-xl border border-slate-300/90 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2.5 shadow-2xs transition-all disabled:opacity-50"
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
              <span className="px-3 text-xs font-medium text-slate-400">{t('auth.or')}</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Verification Channel Tabs (High Contrast: WhatsApp vs Email) */}
            <div
              className="grid grid-cols-2 gap-1.5 p-1 h-12 rounded-xl bg-slate-100 border border-slate-200"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'phone'}
                onClick={() => {
                  setWhatsappPausedMessage(null);
                  setChannel('phone');
                }}
                className={`h-full rounded-lg text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 transition-all ${
                  channel === 'phone'
                    ? 'bg-[#0b1426] text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{t('auth.whatsappChannelLabel')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'email'}
                onClick={() => {
                  setWhatsappPausedMessage(null);
                  setChannel('email');
                }}
                className={`h-full rounded-lg text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 transition-all ${
                  channel === 'email'
                    ? 'bg-[#0b1426] text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{t('auth.email')}</span>
              </button>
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
                className="w-full h-12 rounded-xl border border-slate-200 hover:border-slate-300 bg-white px-3.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all"
              />
            </div>

            {/* Phone or Email Field */}
            {channel === 'phone' ? (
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
                searchPlaceholder={t('auth.searchCountry')}
                emptySearchLabel={t('auth.noCountryFound')}
              />
            ) : (
              <div>
                <label
                  htmlFor="register-email"
                  className="block text-[13px] font-semibold text-slate-700 mb-1.5"
                >
                  {t('auth.emailLabel')}
                </label>
                <input
                  id="register-email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendOTP()}
                  placeholder="name@example.com"
                  className={`w-full h-12 rounded-xl border bg-white px-3.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                    emailExistsError
                      ? 'border-rose-400 focus:ring-rose-500/15 focus:border-rose-500'
                      : emailFormatError
                        ? 'border-amber-400 focus:ring-amber-500/15 focus:border-amber-500'
                        : 'border-slate-200 hover:border-slate-300 focus:border-[#0b1426] focus:ring-[#0b1426]/10'
                  }`}
                />
                {emailFeedback && <div className="mt-1.5 text-xs">{emailFeedback}</div>}
              </div>
            )}

            {/* Terms Agreement */}
            <div className="min-h-[44px] flex items-center gap-2.5">
              <input
                id="register-terms"
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0b1426] focus:ring-[#0b1426] shrink-0"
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

            {whatsappPausedMessage && channel === 'phone' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-[13px] font-bold text-slate-900">
                      {t('auth.whatsappPausedTitle')}
                    </p>
                    <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                      {whatsappPausedMessage}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading || loading}
                    className="h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <GoogleMark className="w-4 h-4 shrink-0" />
                    <span>{t('auth.registerWithGoogle')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWhatsappPausedMessage(null);
                      setChannel('email');
                      setTimeout(() => document.getElementById('register-email')?.focus(), 60);
                    }}
                    className="h-10 rounded-lg bg-[#0b1426] hover:bg-[#13203b] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t('auth.switchToEmail')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Submit */}
            <button
              type="button"
              onClick={handleSendOTP}
              disabled={!canSubmit}
              className="w-full h-12 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : channel === 'email' ? (
                <>
                  <Mail className="w-4 h-4 text-emerald-400" />
                  <span>{t('auth.sendEmailOTP')}</span>
                </>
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
          /* Step 2: 6-Digit Verification (WhatsApp or Resend Email) */
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
                <SelectedRoleIcon className="w-4 h-4 text-emerald-600" />
                <span>{t(selectedRoleMeta.labelKey)}</span>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-600 truncate" dir="ltr">
                {channel === 'email' ? email.trim().toLowerCase() : `${selectedCountry.code} ${phone}`}
              </span>
            </div>

            <OtpCodeBoxes
              value={otp}
              onChange={setOtp}
              onComplete={(code) => handleVerifyOTP(code)}
              disabled={loading}
            />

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
              className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-400 flex items-center justify-center gap-2"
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
