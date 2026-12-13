'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Sparkles,
  Target,
  Phone,
  Mail,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/supabase/auth-provider';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { FOOTBALL_POSITIONS } from '@/lib/opportunities/config';

const GATE_COPY: Record<string, Record<string, string>> = {
  ar: {
    eyebrow: 'بوابة الفرص والمعايشات · El7lm',
    titleGoogle: 'سجّل دخولك بحساب Google لعرض الفرص والتقديم',
    subGoogle:
      'بضغطة واحدة نسحب اسمك وصورتك وبريدك الموثّق تلقائياً لتصفح جميع الفرص المتاحة والتقديم عليها واستلام تنبيهات الفرص الجديدة.',
    trust1: 'سحب تلقائي لبياناتك من Google',
    trust2: 'تقديم فوري بضغطة واحدة',
    trust3: 'إشعارات يومية بالفرص الجديدة',
    googleBtn: 'المتابعة بحساب Google',
    backHome: 'العودة للصفحة الرئيسية',
    titlePhone: 'أكمل رقم الهاتف لعرض الفرص',
    subPhone:
      'تم سحب اسمك وصورتك وبريدك من Google بنجاح. أضف رقم واتساب لتصلك التحديثات وتُفتح لك جميع الفرص فوراً.',
    pulledBadge: 'تم السحب من Google',
    phoneLabel: 'رقم الهاتف (واتساب)',
    phonePh: '+201012345678',
    positionLabel: 'المركز (اختياري)',
    selectPosition: 'اختر المركز',
    generalPosition: 'متعدد المراكز / عام',
    saveUnlock: 'حفظ وعرض الفرص الآن',
    phoneErr: 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة',
    saveErr: 'تعذر حفظ رقم الهاتف، حاول مرة أخرى',
    saveOk: 'تم حفظ بياناتك بنجاح — أهلاً بك في الفرص!',
  },
  en: {
    eyebrow: 'Opportunities & Trials Gate · El7lm',
    titleGoogle: 'Sign in with Google to view and apply to opportunities',
    subGoogle:
      'In one click we automatically pull your name, photo, and verified email so you can explore all active opportunities and apply seamlessly.',
    trust1: 'Auto-synced Google profile',
    trust2: 'Instant 1-click applications',
    trust3: 'Daily alerts for new opportunities',
    googleBtn: 'Continue with Google',
    backHome: 'Back to home',
    titlePhone: 'Add your phone number to unlock opportunities',
    subPhone:
      'Your name, photo, and verified email were pulled from Google. Add your WhatsApp phone number to unlock all opportunities right away.',
    pulledBadge: 'Synced from Google',
    phoneLabel: 'Phone (WhatsApp)',
    phonePh: '+201012345678',
    positionLabel: 'Position (optional)',
    selectPosition: 'Select position',
    generalPosition: 'All-round / General',
    saveUnlock: 'Save & View Opportunities',
    phoneErr: 'Please enter a valid phone number with country code',
    saveErr: 'Could not save phone number, please try again',
    saveOk: 'Profile saved — welcome to Opportunities!',
  },
  fr: {
    eyebrow: 'Portail Opportunités & Essais · El7lm',
    titleGoogle: 'Connectez-vous avec Google pour voir et postuler aux opportunités',
    subGoogle:
      'En un clic, nous récupérons automatiquement votre nom, photo et e-mail vérifié pour explorer et postuler à toutes les offres.',
    trust1: 'Profil Google synchronisé automatiquement',
    trust2: 'Candidature rapide en un clic',
    trust3: 'Alertes quotidiennes des nouvelles offres',
    googleBtn: 'Continuer avec Google',
    backHome: "Retour à l'accueil",
    titlePhone: 'Ajoutez votre téléphone pour accéder aux opportunités',
    subPhone:
      'Votre nom, photo et e-mail ont été récupérés via Google. Ajoutez votre numéro WhatsApp pour débloquer toutes les offres.',
    pulledBadge: 'Synchronisé via Google',
    phoneLabel: 'Téléphone (WhatsApp)',
    phonePh: '+33612345678',
    positionLabel: 'Poste (facultatif)',
    selectPosition: 'Choisir le poste',
    generalPosition: 'Polyvalent / Général',
    saveUnlock: 'Enregistrer et voir les offres',
    phoneErr: 'Veuillez saisir un numéro valide avec indicatif',
    saveErr: 'Impossible d’enregistrer le numéro',
    saveOk: 'Profil enregistré — bienvenue !',
  },
  es: {
    eyebrow: 'Portal de Oportunidades y Pruebas · El7lm',
    titleGoogle: 'Inicia sesión con Google para ver y postular a oportunidades',
    subGoogle:
      'Con un clic obtenemos tu nombre, foto y correo verificado automáticamente para explorar y postular a todas las oportunidades.',
    trust1: 'Perfil de Google sincronizado',
    trust2: 'Postulación rápida en un clic',
    trust3: 'Alertas diarias de nuevas ofertas',
    googleBtn: 'Continuar con Google',
    backHome: 'Volver al inicio',
    titlePhone: 'Agrega tu teléfono para ver las oportunidades',
    subPhone:
      'Tu nombre, foto y correo se sincronizaron desde Google. Agrega tu WhatsApp para desbloquear todas las oportunidades.',
    pulledBadge: 'Sincronizado con Google',
    phoneLabel: 'Teléfono (WhatsApp)',
    phonePh: '+34612345678',
    positionLabel: 'Posición (opcional)',
    selectPosition: 'Elegir posición',
    generalPosition: 'Polivalente / General',
    saveUnlock: 'Guardar y ver oportunidades',
    phoneErr: 'Ingresa un teléfono válido con código de país',
    saveErr: 'No se pudo guardar el teléfono',
    saveOk: '¡Perfil guardado — bienvenido!',
  },
  pt: {
    eyebrow: 'Portal de Oportunidades e Testes · El7lm',
    titleGoogle: 'Entre com Google para ver e se candidatar às oportunidades',
    subGoogle:
      'Com um clique puxamos automaticamente o seu nome, foto e e-mail verificado para explorar e candidatar-se a todas as vagas.',
    trust1: 'Perfil Google sincronizado',
    trust2: 'Candidatura rápida em 1 clique',
    trust3: 'Alertas diários de novas oportunidades',
    googleBtn: 'Continuar com Google',
    backHome: 'Voltar ao início',
    titlePhone: 'Adicione o seu telefone para desbloquear',
    subPhone:
      'O seu nome, foto e e-mail foram obtidos do Google. Adicione o seu WhatsApp para desbloquear todas as oportunidades.',
    pulledBadge: 'Sincronizado do Google',
    phoneLabel: 'Telefone (WhatsApp)',
    phonePh: '+351912345678',
    positionLabel: 'Posição (opcional)',
    selectPosition: 'Selecionar posição',
    generalPosition: 'Polivalente / Geral',
    saveUnlock: 'Guardar e ver oportunidades',
    phoneErr: 'Introduza um telefone válido com código de país',
    saveErr: 'Não foi possível guardar o telefone',
    saveOk: 'Perfil guardado — bem-vindo!',
  },
};

function hasDigits(val?: string | null): boolean {
  if (!val) return false;
  const digits = String(val).replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export interface OpportunitiesAuthGateProps {
  active: boolean;
  locale?: string;
  isRTL?: boolean;
  onUnlockStateChange?: (locked: boolean) => void;
}

export function OpportunitiesAuthGate({
  active,
  locale = 'ar',
  isRTL = true,
  onUnlockStateChange,
}: OpportunitiesAuthGateProps) {
  const { user, userData, loading: authLoading, signInWithGoogle, refreshUserData } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const langKey = locale.slice(0, 2).toLowerCase();
  const c = GATE_COPY[langKey] || GATE_COPY.en;
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const [gateMode, setGateMode] = useState<'none' | 'google' | 'phone'>('none');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [positionInput, setPositionInput] = useState('');
  const [pulledProfile, setPulledProfile] = useState<{
    name: string;
    email: string;
    avatarUrl: string;
  }>({ name: '', email: '', avatarUrl: '' });

  useEffect(() => {
    onUnlockStateChange?.(gateMode !== 'none');
  }, [gateMode, onUnlockStateChange]);

  useEffect(() => {
    if (!active) {
      setGateMode('none');
      return;
    }

    if (authLoading) return;

    if (!user?.id) {
      setGateMode('google');
      return;
    }

    const accountType = String((userData as any)?.accountType || '').toLowerCase();
    if (accountType && accountType !== 'player') {
      setGateMode('none');
      return;
    }

    if (hasDigits((userData as any)?.phone) || hasDigits((userData as any)?.whatsapp)) {
      setGateMode('none');
      return;
    }

    let cancelled = false;
    authenticatedFetch('/api/auth/complete-google-profile', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        if (!json || !json.ok) {
          setGateMode('none');
          return;
        }
        if (json.accountType && json.accountType !== 'player') {
          setGateMode('none');
          return;
        }
        if (json.hasPhone) {
          setGateMode('none');
          return;
        }
        setPulledProfile({
          name:
            json.fullName ||
            (user.user_metadata?.full_name as string) ||
            (user.user_metadata?.name as string) ||
            '',
          email: json.email || user.email || '',
          avatarUrl:
            json.avatarUrl ||
            (user.user_metadata?.avatar_url as string) ||
            (user.user_metadata?.picture as string) ||
            '',
        });
        if (json.position) setPositionInput(json.position);
        setGateMode('phone');
      })
      .catch(() => {
        if (!cancelled) setGateMode('none');
      });

    return () => {
      cancelled = true;
    };
  }, [active, authLoading, user?.id, user?.email, user?.user_metadata, userData]);

  const handleGoogleLogin = async () => {
    setGoogleBusy(true);
    try {
      const qs = searchParams.toString();
      const targetPath = qs ? `${pathname}?${qs}` : pathname || '/explore';
      document.cookie = `el7lm_oauth_next=${encodeURIComponent(
        targetPath,
      )}; path=/; max-age=600; SameSite=Lax`;
      await signInWithGoogle('player');
    } catch (err: any) {
      toast.error(err?.message || c.saveErr);
      setGoogleBusy(false);
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasDigits(phoneInput)) {
      toast.error(c.phoneErr);
      return;
    }

    setSavingPhone(true);
    try {
      const res = await authenticatedFetch('/api/auth/complete-google-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneInput.trim(),
          fullName: pulledProfile.name || undefined,
          position: positionInput || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || c.saveErr);
      }

      toast.success(c.saveOk);
      setGateMode('none');
      refreshUserData().catch(() => {});
    } catch (err: any) {
      toast.error(err?.message || c.saveErr);
    } finally {
      setSavingPhone(false);
    }
  };

  if (gateMode === 'none') return null;

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-3xl bg-white/90 backdrop-blur-xl border border-white/70 shadow-2xl overflow-hidden">
        {/* Compact Frosted Navy Header */}
        <div className="bg-[#0B1426]/95 text-white px-5 py-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{c.eyebrow}</span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold leading-snug text-white">
            {gateMode === 'google' ? c.titleGoogle : c.titlePhone}
          </h2>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {gateMode === 'google' ? (
            <>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{c.subGoogle}</p>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{c.trust1}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <Target className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{c.trust2}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{c.trust3}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogleLogin}
                className="w-full h-12 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm font-extrabold inline-flex items-center justify-center gap-2.5 shadow-sm transition-all disabled:opacity-60"
              >
                {googleBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.585-5.17 3.585-8.97z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96h-3.98v3.14C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.535 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62h-3.98a11.797 11.797 0 0 0 0 10.76l3.98-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0 7.565 0 3.515 2.7 1.555 6.62l3.98 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                )}
                <span>{c.googleBtn}</span>
              </button>

              <div className="text-center pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <BackArrow className="w-3.5 h-3.5" />
                  <span>{c.backHome}</span>
                </Link>
              </div>
            </>
          ) : (
            <form onSubmit={handleSavePhone} className="space-y-4">
              {/* Pulled Google Profile Summary */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/80">
                {pulledProfile.avatarUrl ? (
                  <img
                    src={pulledProfile.avatarUrl}
                    alt={pulledProfile.name || 'Google User'}
                    className="w-11 h-11 rounded-full object-cover border border-emerald-300 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                    {(pulledProfile.name || pulledProfile.email || 'E').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>{c.pulledBadge}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {pulledProfile.name || '—'}
                  </div>
                  <div dir="ltr" className="text-[11px] font-mono text-slate-600 truncate">
                    {pulledProfile.email}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{c.subPhone}</p>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{c.phoneLabel}</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    autoFocus
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder={c.phonePh}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    {c.positionLabel}
                  </label>
                  <select
                    value={positionInput}
                    onChange={(e) => setPositionInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="">{c.selectPosition}</option>
                    {FOOTBALL_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                    <option value="ALL">{c.generalPosition}</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPhone}
                className="w-full h-11 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                {savingPhone ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{c.saveUnlock}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
