'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  Calendar,
  MapPin,
  Users,
  Clock,
  CheckCircle2,
  Share2,
  Copy,
  BedDouble,
  Utensils,
  Bus,
  Loader2,
  Target,
  ExternalLink,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { Opportunity } from '@/types/opportunities';
import { supabase } from '@/lib/supabase/config';
import { getSupabaseImageUrl } from '@/lib/supabase/image-utils';
import { applyToOpportunity, incrementViewCount } from '@/lib/supabase/opportunities';
import { notifyNewApplication } from '@/lib/opportunities/notifications';
import SendMessageButton from '@/components/messaging/SendMessageButton';
import {
  OPPORTUNITY_TYPE_VISUALS,
  getOpportunityTypeLabel,
  getDeadlineInfo,
  formatShortDate,
  getOpportunityPublicUrl,
} from './opportunity-utils';

const MODAL_COPY: Record<string, Record<string, string>> = {
  ar: {
    dates: 'التواريخ',
    deadline: 'آخر موعد',
    ageGroup: 'العمر',
    years: 'سنة',
    allAges: 'كل الأعمار',
    fee: 'الرسوم',
    free: 'مجاناً',
    allPositions: 'كل المراكز',
    housing: 'إقامة',
    meals: 'وجبات',
    transport: 'انتقالات',
    about: 'تفاصيل الفرصة',
    requirements: 'الشروط والمتطلبات',
    copyLink: 'نسخ الرابط',
    copied: 'تم نسخ الرابط',
    shareWa: 'واتساب',
    openPage: 'صفحة مستقلة',
    applyNow: 'التقديم على الفرصة',
    loginToApply: 'سجّل الدخول للتقديم',
    registerPlayer: 'حساب لاعب جديد',
    appliedDone: 'تم التقديم بنجاح',
    closedLabel: 'انتهى التقديم',
    messageOrg: 'مراسلة',
    applyTitle: 'تأكيد إرسال ملفك الرياضي',
    autoProfile: 'سيُرفق ملفك المسجل تلقائياً:',
    notePlaceholder: 'ملاحظة مختصرة للمنظم (اختياري)...',
    cancel: 'تراجع',
    submitApply: 'تأكيد التقديم',
    applySuccess: 'تم إرسال طلبك بنجاح!',
    applySuccessSub: 'وصل ملفك الرياضي للجهة المنظمة وسيصلك إشعار فور مراجعته.',
    applyError: 'تعذر إرسال الطلب، حاول مرة أخرى',
    close: 'إغلاق',
  },
  en: {
    dates: 'Dates',
    deadline: 'Deadline',
    ageGroup: 'Age',
    years: 'yrs',
    allAges: 'All ages',
    fee: 'Fee',
    free: 'Free',
    allPositions: 'All positions',
    housing: 'Housing',
    meals: 'Meals',
    transport: 'Transport',
    about: 'Details',
    requirements: 'Requirements',
    copyLink: 'Copy link',
    copied: 'Link copied',
    shareWa: 'WhatsApp',
    openPage: 'Full page',
    applyNow: 'Apply Now',
    loginToApply: 'Sign in to Apply',
    registerPlayer: 'Create Player Account',
    appliedDone: 'Application Sent',
    closedLabel: 'Closed',
    messageOrg: 'Message',
    applyTitle: 'Confirm Application',
    autoProfile: 'Auto-attached profile:',
    notePlaceholder: 'Optional short note to organizer...',
    cancel: 'Cancel',
    submitApply: 'Confirm & Send',
    applySuccess: 'Application submitted!',
    applySuccessSub: 'Your profile has been delivered to the organizer.',
    applyError: 'Could not submit application',
    close: 'Close',
  },
  fr: {
    dates: 'Dates',
    deadline: 'Date limite',
    ageGroup: 'Âge',
    years: 'ans',
    allAges: 'Tous âges',
    fee: 'Frais',
    free: 'Gratuit',
    allPositions: 'Tous postes',
    housing: 'Hébergement',
    meals: 'Repas',
    transport: 'Transport',
    about: "Détails de l'opportunité",
    requirements: 'Conditions requises',
    copyLink: 'Copier le lien',
    copied: 'Lien copié',
    shareWa: 'WhatsApp',
    openPage: 'Page complète',
    applyNow: 'Postuler maintenant',
    loginToApply: 'Se connecter pour postuler',
    registerPlayer: 'Créer un compte joueur',
    appliedDone: 'Candidature envoyée',
    closedLabel: 'Inscriptions fermées',
    messageOrg: 'Message',
    applyTitle: 'Confirmer votre candidature',
    autoProfile: 'Profil joueur joint automatiquement :',
    notePlaceholder: "Note facultative pour l'organisateur...",
    cancel: 'Annuler',
    submitApply: 'Envoyer la candidature',
    applySuccess: 'Candidature envoyée !',
    applySuccessSub: "Votre profil sportif a été transmis à l'organisateur.",
    applyError: "Échec de l'envoi",
    close: 'Fermer',
  },
  es: {
    dates: 'Fechas',
    deadline: 'Cierre',
    ageGroup: 'Edad',
    years: 'años',
    allAges: 'Todas las edades',
    fee: 'Cuota',
    free: 'Gratis',
    allPositions: 'Todas las posiciones',
    housing: 'Alojamiento',
    meals: 'Comidas',
    transport: 'Transporte',
    about: 'Detalles',
    requirements: 'Requisitos',
    copyLink: 'Copiar enlace',
    copied: 'Enlace copiado',
    shareWa: 'WhatsApp',
    openPage: 'Página completa',
    applyNow: 'Solicitar ahora',
    loginToApply: 'Iniciar sesión para solicitar',
    registerPlayer: 'Crear cuenta de jugador',
    appliedDone: 'Solicitud enviada',
    closedLabel: 'Cerrado',
    messageOrg: 'Mensaje',
    applyTitle: 'Confirmar solicitud',
    autoProfile: 'Perfil adjunto automáticamente:',
    notePlaceholder: 'Nota opcional para el organizador...',
    cancel: 'Cancelar',
    submitApply: 'Confirmar envío',
    applySuccess: '¡Solicitud enviada!',
    applySuccessSub: 'Tu perfil deportivo ha sido enviado al organizador.',
    applyError: 'Error al enviar la solicitud',
    close: 'Cerrar',
  },
  pt: {
    dates: 'Datas',
    deadline: 'Prazo',
    ageGroup: 'Idade',
    years: 'anos',
    allAges: 'Todas as idades',
    fee: 'Taxa',
    free: 'Grátis',
    allPositions: 'Todas as posições',
    housing: 'Alojamento',
    meals: 'Refeições',
    transport: 'Transporte',
    about: 'Detalhes',
    requirements: 'Requisitos',
    copyLink: 'Copiar link',
    copied: 'Link copiado',
    shareWa: 'WhatsApp',
    openPage: 'Página completa',
    applyNow: 'Candidatar-se',
    loginToApply: 'Entrar para se candidatar',
    registerPlayer: 'Criar conta de jogador',
    appliedDone: 'Candidatura enviada',
    closedLabel: 'Encerrado',
    messageOrg: 'Mensagem',
    applyTitle: 'Confirmar candidatura',
    autoProfile: 'Perfil anexado automaticamente:',
    notePlaceholder: 'Nota opcional para o organizador...',
    cancel: 'Cancelar',
    submitApply: 'Confirmar envio',
    applySuccess: 'Candidatura enviada!',
    applySuccessSub: 'O seu perfil desportivo foi enviado ao organizador.',
    applyError: 'Erro ao enviar candidatura',
    close: 'Fechar',
  },
};

export interface OpportunityDossierProps {
  opportunity: Opportunity;
  mode?: 'modal' | 'page';
  locale?: string;
  isRTL?: boolean;
  user?: any;
  userData?: any;
  isApplied?: boolean;
  onAppliedSuccess?: (opportunityId: string) => void;
  onClose?: () => void;
}

export function OpportunityDossier({
  opportunity,
  mode = 'modal',
  locale = 'ar',
  isRTL = true,
  user,
  userData,
  isApplied = false,
  onAppliedSuccess,
  onClose,
}: OpportunityDossierProps) {
  const router = useRouter();
  const langKey = locale.slice(0, 2).toLowerCase();
  const c = MODAL_COPY[langKey] || MODAL_COPY.en;

  const [showApplyForm, setShowApplyForm] = useState(false);
  const [justSucceeded, setJustSucceeded] = useState(false);
  const [note, setNote] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const visual =
    OPPORTUNITY_TYPE_VISUALS[opportunity.opportunityType] ?? OPPORTUNITY_TYPE_VISUALS.trial;
  const TypeIcon = visual.icon;
  const typeLabel = getOpportunityTypeLabel(opportunity.opportunityType, locale);
  const deadlineInfo = getDeadlineInfo(opportunity.applicationDeadline);
  const hasMedia = Boolean(opportunity.coverImage || opportunity.promoVideo);

  const locationText =
    [opportunity.location, opportunity.city, opportunity.country].filter(Boolean).join(' · ') || '—';

  const ageText =
    opportunity.ageMin && opportunity.ageMax
      ? `${opportunity.ageMin}–${opportunity.ageMax} ${c.years}`
      : opportunity.ageMin
        ? `+${opportunity.ageMin} ${c.years}`
        : opportunity.ageMax
          ? `≤ ${opportunity.ageMax} ${c.years}`
          : c.allAges;

  const datesText =
    opportunity.startDate && opportunity.endDate
      ? `${formatShortDate(opportunity.startDate, locale)} – ${formatShortDate(opportunity.endDate, locale)}`
      : opportunity.startDate
        ? formatShortDate(opportunity.startDate, locale)
        : '—';

  const feeText =
    opportunity.isPaid && opportunity.fee
      ? `${opportunity.fee} ${opportunity.currency || 'USD'}`
      : c.free;

  const handleCopyLink = () => {
    const link = getOpportunityPublicUrl(opportunity.id);
    navigator.clipboard
      .writeText(link)
      .then(() => toast.success(c.copied))
      .catch(() => {});
  };

  const handleShareWhatsApp = () => {
    const link = getOpportunityPublicUrl(opportunity.id);
    const text = `${opportunity.title} — ${opportunity.organizerName}\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSubmitApplication = async () => {
    if (!user?.id) {
      router.push(`/auth/login?redirect=/explore/${opportunity.id}`);
      return;
    }
    setSubmitting(true);
    try {
      const { data: pd } = await supabase
        .from('players')
        .select(
          'position, playing_position, country, nationality, age, height, weight, preferred_foot, foot, current_club, club, contract_status, profile_image, avatar, stats',
        )
        .or(`id.eq.${user.id},uid.eq.${user.id}`)
        .limit(1)
        .maybeSingle();

      const row = (pd || {}) as Record<string, any>;
      const avatarRaw = row.profile_image || row.avatar || userData?.profile_image || '';
      const avatarUrl = avatarRaw ? getSupabaseImageUrl(avatarRaw) || avatarRaw : '';
      const playerName =
        userData?.full_name ||
        userData?.name ||
        user.user_metadata?.full_name ||
        (langKey === 'ar' ? 'لاعب منصة الحلم' : 'El7lm Player');

      await applyToOpportunity(opportunity.id, user.id, {
        opportunityTitle: opportunity.title,
        organizerName: opportunity.organizerName,
        organizerType: opportunity.organizerType,
        opportunityDeadline: opportunity.applicationDeadline,
        playerName,
        playerPhone: userData?.phone || '',
        playerPosition: row.position || row.playing_position || '',
        playerCountry: row.country || row.nationality || userData?.country || '',
        playerAge: row.age ? Number(row.age) : undefined,
        playerHeight: row.height ? Number(row.height) : undefined,
        playerWeight: row.weight ? Number(row.weight) : undefined,
        playerFoot: row.preferred_foot || row.foot || '',
        playerCurrentClub: row.current_club || row.club || '',
        playerContractStatus: row.contract_status || '',
        playerAvatarUrl: avatarUrl,
        playerStats: row.stats || {},
        customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
        message: note.trim() || undefined,
      });

      if (opportunity.organizerId) {
        notifyNewApplication(
          opportunity.organizerId,
          opportunity.organizerType,
          playerName,
          opportunity.title,
          opportunity.id,
        ).catch(() => {});
      }
      incrementViewCount(opportunity.id).catch(() => {});

      toast.success(c.applySuccess);
      onAppliedSuccess?.(opportunity.id);
      setShowApplyForm(false);
      setJustSucceeded(true);
    } catch (err: any) {
      toast.error(err?.message || c.applyError);
    } finally {
      setSubmitting(false);
    }
  };

  const applied = isApplied || justSucceeded;

  const cardInner = (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className={
        mode === 'modal'
          ? 'bg-white rounded-2xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col shadow-2xl border border-slate-200'
          : 'bg-white rounded-2xl w-full overflow-hidden shadow-sm border border-slate-200'
      }
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header: Media Banner ONLY when coverImage/video exists; otherwise ultra-compact 1-strip header */}
      {hasMedia ? (
        <div className="relative h-44 sm:h-52 w-full bg-slate-900 shrink-0 overflow-hidden">
          {opportunity.coverImage ? (
            <img
              src={opportunity.coverImage}
              alt={opportunity.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <video
              src={opportunity.promoVideo}
              className="h-full w-full object-cover"
              controls
              playsInline
              preload="metadata"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/15" />

          <div className="absolute top-3 inset-x-4 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border bg-white/95 ${visual.badgeText} ${visual.badgeBorder}`}
            >
              <TypeIcon className="w-3.5 h-3.5" />
              <span>{typeLabel}</span>
            </span>

            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-extrabold">
                {feeText}
              </span>
              {mode === 'modal' && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={c.close}
                  className="w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="absolute bottom-3 inset-x-4 text-white">
            <p className="text-xs font-bold text-emerald-300 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{opportunity.organizerName}</span>
            </p>
            <div className="text-base sm:text-xl font-extrabold leading-snug mt-0.5">
              {opportunity.title}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#0B1426] text-white px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-emerald-300 border border-white/15">
                <TypeIcon className="w-3 h-3" />
                <span>{typeLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-extrabold">
                {feeText}
              </span>
              <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {opportunity.organizerName}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold leading-snug text-white">
              {opportunity.title}
            </div>
          </div>

          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={c.close}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Body */}
      <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-4">
        {/* Compact Specs Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.ageGroup}</div>
            <div className="text-xs font-extrabold text-slate-900 mt-0.5 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{ageText}</span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.dates}</div>
            <div className="text-xs font-bold text-slate-900 mt-0.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{datesText}</span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.deadline}</div>
            <div
              className={`text-xs font-extrabold mt-0.5 flex items-center gap-1 ${
                deadlineInfo.isExpired
                  ? 'text-rose-600'
                  : deadlineInfo.isUrgent
                    ? 'text-amber-600'
                    : 'text-emerald-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {opportunity.applicationDeadline
                  ? formatShortDate(opportunity.applicationDeadline, locale)
                  : '—'}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">
              <MapPin className="w-3 h-3 inline text-emerald-600 me-0.5" />
              {opportunity.country || '—'}
            </div>
            <div className="text-xs font-bold text-slate-900 mt-0.5 truncate">
              {locationText}
            </div>
          </div>
        </div>

        {/* Inline Pills: Positions + Perks + Share Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {opportunity.targetPositions && opportunity.targetPositions.length > 0 ? (
              opportunity.targetPositions.map((pos) => (
                <span
                  key={pos}
                  className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[11px]"
                >
                  {pos}
                </span>
              ))
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold text-[11px]">
                {c.allPositions}
              </span>
            )}

            {opportunity.providesAccommodation && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <BedDouble className="w-3.5 h-3.5" />
                {c.housing}
              </span>
            )}
            {opportunity.providesMeals && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <Utensils className="w-3.5 h-3.5" />
                {c.meals}
              </span>
            )}
            {opportunity.providesTransport && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <Bus className="w-3.5 h-3.5" />
                {c.transport}
              </span>
            )}
          </div>

          {/* Compact Share Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{c.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="h-8 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{c.shareWa}</span>
            </button>
            {mode === 'modal' && (
              <Link
                href={`/explore/${opportunity.id}`}
                className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{c.openPage}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Description */}
        {opportunity.description && (
          <div className="space-y-1">
            <div className="text-xs font-extrabold text-slate-500">{c.about}</div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {opportunity.description}
            </p>
          </div>
        )}

        {/* Requirements */}
        {opportunity.requirements && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1">
            <div className="text-xs font-extrabold text-amber-900">{c.requirements}</div>
            <p className="text-xs sm:text-sm text-amber-950 leading-relaxed whitespace-pre-line">
              {opportunity.requirements}
            </p>
          </div>
        )}

        {/* Success Confirmation Banner (inline, compact) */}
        {justSucceeded && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-extrabold text-emerald-900">{c.applySuccess}</div>
              <p className="text-xs text-emerald-700 mt-0.5">{c.applySuccessSub}</p>
            </div>
          </div>
        )}

        {/* Inline Compact Application Drawer (no giant full-page screen takeover) */}
        {showApplyForm && !applied && (
          <div className="p-4 rounded-xl bg-slate-50 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-sm font-extrabold text-slate-900">{c.applyTitle}</div>
              <div className="text-xs text-slate-600">
                <span className="text-slate-400">{c.autoProfile} </span>
                <strong className="text-slate-900">
                  {userData?.full_name || userData?.name || user?.email || '—'}
                </strong>
                {userData?.phone && (
                  <span className="ms-2 font-mono text-slate-500" dir="ltr">
                    ({userData.phone})
                  </span>
                )}
              </div>
            </div>

            {opportunity.customFields?.map((field) => (
              <div key={field.id} className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {field.label}
                  {field.required && <span className="text-rose-500 mx-1">*</span>}
                </label>
                {field.type === 'select' && field.options?.length ? (
                  <select
                    value={customAnswers[field.id] || ''}
                    onChange={(e) =>
                      setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="">—</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type === 'number' ? 'number' : 'text'}
                    value={customAnswers[field.id] || ''}
                    onChange={(e) =>
                      setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                )}
              </div>
            ))}

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={c.notePlaceholder}
              className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowApplyForm(false)}
                className="h-9 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100"
              >
                {c.cancel}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitApplication}
                className="h-9 px-5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Target className="w-3.5 h-3.5" />
                )}
                <span>{c.submitApply}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact Footer CTA */}
      {!showApplyForm && (
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2">
          {applied ? (
            <div className="flex-1 h-10 px-4 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{c.appliedDone}</span>
            </div>
          ) : deadlineInfo.isExpired ? (
            <div className="flex-1 h-10 px-4 rounded-xl bg-slate-200 text-slate-600 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
              <Clock className="w-4 h-4" />
              <span>{c.closedLabel}</span>
            </div>
          ) : user ? (
            <button
              type="button"
              onClick={() => setShowApplyForm(true)}
              className="flex-1 h-10 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Target className="w-4 h-4" />
              <span>{c.applyNow}</span>
            </button>
          ) : (
            <div className="flex-1 flex flex-wrap gap-2">
              <Link
                href={`/auth/login?redirect=/explore/${opportunity.id}`}
                className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{c.loginToApply}</span>
              </Link>
              <Link
                href="/auth/register?role=player"
                className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center transition-colors"
              >
                {c.registerPlayer}
              </Link>
            </div>
          )}

          {user && opportunity.organizerId && (
            <SendMessageButton
              user={user}
              userData={userData}
              getUserDisplayName={() => userData?.full_name || userData?.name || 'Player'}
              targetUserId={opportunity.organizerId}
              targetUserName={opportunity.organizerName}
              targetUserType={opportunity.organizerType}
              redirectToMessages={true}
              buttonText={c.messageOrg}
              buttonVariant="outline"
            />
          )}
        </div>
      )}
    </div>
  );

  if (mode === 'page') return cardInner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      {cardInner}
    </div>
  );
}
