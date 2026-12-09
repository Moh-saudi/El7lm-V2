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
  MessageSquare,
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

const MODAL_COPY = {
  ar: {
    organizer: 'الجهة المنظمة',
    dates: 'تواريخ الفعالية',
    deadline: 'آخر موعد للتسجيل',
    ageGroup: 'الفئة العمرية',
    years: 'سنة',
    allAges: 'مفتوح لجميع الأعمار',
    fee: 'الرسوم',
    free: 'مجاني بالكامل',
    positions: 'المراكز المطلوبة',
    allPositions: 'جميع المراكز',
    perks: 'ما تشمله الفرصة',
    housing: 'إقامة كاملة',
    meals: 'وجبات وإعاشة',
    transport: 'انتقالات داخلية',
    about: 'تفاصيل الفرصة',
    requirements: 'شروط ومتطلبات القبول',
    copyLink: 'نسخ الرابط العام',
    copied: 'تم نسخ رابط الفرصة',
    shareWa: 'مشاركة عبر واتساب',
    openPage: 'فتح بصفحة مستقلة',
    applyNow: 'التقديم على الفرصة',
    loginToApply: 'سجّل دخولك للتقديم الآن',
    registerPlayer: 'إنشاء حساب لاعب مجاني',
    appliedDone: 'تم إرسال طلبك لهذه الفرصة',
    closedLabel: 'انتهى موعد التقديم',
    messageOrg: 'مراسلة المنظم',
    applyTitle: 'تأكيد التقديم على الفرصة',
    applySubtitle: 'سيُرفق ملفك الرياضي المسجل في منصة الحلم تلقائياً مع الطلب',
    autoProfile: 'البيانات المرفقة تلقائياً',
    nameLabel: 'الاسم',
    phoneLabel: 'الهاتف',
    noteLabel: 'ملاحظة أو رسالة للمنظم (اختياري)',
    notePlaceholder: 'اكتب مركزك الأساسي، ناديك الحالي، أو أي استفسار...',
    cancel: 'إلغاء',
    submitApply: 'إرسال طلب التقديم',
    applySuccess: 'تم إرسال طلبك بنجاح!',
    applySuccessSub: 'وصل ملفك الرياضي إلى الجهة المنظمة وسيتم إشعارك فور مراجعته.',
    applyError: 'تعذر إرسال الطلب، يرجى المحاولة مرة أخرى',
    close: 'إغلاق',
  },
  en: {
    organizer: 'Organizer',
    dates: 'Event Dates',
    deadline: 'Registration Deadline',
    ageGroup: 'Age Group',
    years: 'yrs',
    allAges: 'Open to all ages',
    fee: 'Entry Fee',
    free: 'Free of charge',
    positions: 'Target Positions',
    allPositions: 'All positions',
    perks: 'Included Benefits',
    housing: 'Accommodation',
    meals: 'Meals',
    transport: 'Local Transport',
    about: 'Opportunity Details',
    requirements: 'Eligibility & Requirements',
    copyLink: 'Copy public link',
    copied: 'Opportunity link copied',
    shareWa: 'Share via WhatsApp',
    openPage: 'Open full page',
    applyNow: 'Apply for Opportunity',
    loginToApply: 'Sign in to apply now',
    registerPlayer: 'Create free player account',
    appliedDone: 'You have applied to this opportunity',
    closedLabel: 'Registration closed',
    messageOrg: 'Message Organizer',
    applyTitle: 'Confirm Your Application',
    applySubtitle: 'Your El7lm player profile will be attached automatically',
    autoProfile: 'Automatically attached profile',
    nameLabel: 'Name',
    phoneLabel: 'Phone',
    noteLabel: 'Note to organizer (optional)',
    notePlaceholder: 'Mention your primary position, current club, or questions...',
    cancel: 'Cancel',
    submitApply: 'Submit Application',
    applySuccess: 'Application submitted!',
    applySuccessSub: 'Your profile has been sent to the organizer.',
    applyError: 'Could not submit application, please try again',
    close: 'Close',
  },
} as const;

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
  const c = locale.startsWith('ar') ? MODAL_COPY.ar : MODAL_COPY.en;

  const [step, setStep] = useState<'details' | 'apply' | 'success'>('details');
  const [note, setNote] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const visual =
    OPPORTUNITY_TYPE_VISUALS[opportunity.opportunityType] ?? OPPORTUNITY_TYPE_VISUALS.trial;
  const TypeIcon = visual.icon;
  const typeLabel = getOpportunityTypeLabel(opportunity.opportunityType, locale);
  const deadlineInfo = getDeadlineInfo(opportunity.applicationDeadline);

  const locationText =
    [opportunity.location, opportunity.city, opportunity.country].filter(Boolean).join(' · ') || '—';

  const ageText =
    opportunity.ageMin && opportunity.ageMax
      ? `${opportunity.ageMin} – ${opportunity.ageMax} ${c.years}`
      : opportunity.ageMin
        ? `+${opportunity.ageMin} ${c.years}`
        : opportunity.ageMax
          ? `≤ ${opportunity.ageMax} ${c.years}`
          : c.allAges;

  const datesText =
    opportunity.startDate && opportunity.endDate
      ? `${formatShortDate(opportunity.startDate, locale)} — ${formatShortDate(opportunity.endDate, locale)}`
      : opportunity.startDate
        ? formatShortDate(opportunity.startDate, locale)
        : '—';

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
      // Lightweight single-row lookup of player athletic fields only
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
        (locale.startsWith('ar') ? 'لاعب منصة الحلم' : 'El7lm Player');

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
      setStep('success');
    } catch (err: any) {
      toast.error(err?.message || c.applyError);
    } finally {
      setSubmitting(false);
    }
  };

  const cardInner = (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className={
        mode === 'modal'
          ? 'bg-white rounded-2xl w-full max-w-2xl overflow-hidden max-h-[92vh] flex flex-col shadow-2xl border border-slate-200'
          : 'bg-white rounded-3xl w-full overflow-hidden shadow-lg border border-slate-200'
      }
      onClick={(e) => e.stopPropagation()}
    >
      {/* Hero Banner */}
      <div className="relative h-56 sm:h-64 w-full bg-slate-900 shrink-0 overflow-hidden">
        {opportunity.coverImage ? (
          <img
            src={opportunity.coverImage}
            alt={opportunity.title}
            className="h-full w-full object-cover"
          />
        ) : opportunity.promoVideo ? (
          <video
            src={opportunity.promoVideo}
            className="h-full w-full object-cover"
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          <div
            className="h-full w-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, #0B1426 0%, ${visual.accentHex} 140%)`,
            }}
          >
            <TypeIcon className="w-16 h-16 text-white/20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />

        <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-white/95 ${visual.badgeText} ${visual.badgeBorder}`}
          >
            <TypeIcon className="w-3.5 h-3.5" />
            <span>{typeLabel}</span>
          </span>

          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={c.close}
              className="w-10 h-10 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="absolute bottom-4 inset-x-5 text-white space-y-1">
          <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{opportunity.organizerName}</span>
          </p>
          <h1 className="text-lg sm:text-2xl font-black leading-snug">{opportunity.title}</h1>
        </div>
      </div>

      {/* Step Content */}
      {step === 'details' && (
        <>
          <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5">
            {/* Key Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">{c.ageGroup}</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{ageText}</span>
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">{c.fee}</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1">
                  {opportunity.isPaid && opportunity.fee
                    ? `${opportunity.fee} ${opportunity.currency || 'USD'}`
                    : c.free}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">{c.dates}</p>
                <p className="text-xs font-bold text-slate-900 mt-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{datesText}</span>
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">{c.deadline}</p>
                <p
                  className={`text-xs font-extrabold mt-1 flex items-center gap-1 ${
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
                </p>
              </div>
            </div>

            {/* Location & Positions */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 font-semibold">
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                <span>{locationText}</span>
              </span>

              {opportunity.targetPositions && opportunity.targetPositions.length > 0 ? (
                opportunity.targetPositions.map((pos) => (
                  <span
                    key={pos}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold"
                  >
                    {pos}
                  </span>
                ))
              ) : (
                <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-medium">
                  {c.allPositions}
                </span>
              )}
            </div>

            {/* Perks */}
            {(opportunity.providesAccommodation ||
              opportunity.providesMeals ||
              opportunity.providesTransport) && (
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                  {c.perks}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {opportunity.providesAccommodation && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold">
                      <BedDouble className="w-4 h-4" />
                      {c.housing}
                    </span>
                  )}
                  {opportunity.providesMeals && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold">
                      <Utensils className="w-4 h-4" />
                      {c.meals}
                    </span>
                  )}
                  {opportunity.providesTransport && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold">
                      <Bus className="w-4 h-4" />
                      {c.transport}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Description */}
            {opportunity.description && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                  {c.about}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {opportunity.description}
                </p>
              </div>
            )}

            {/* Requirements */}
            {opportunity.requirements && (
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/70 space-y-1.5">
                <h3 className="text-xs font-extrabold text-amber-900 uppercase tracking-wider">
                  {c.requirements}
                </h3>
                <p className="text-sm text-amber-950 leading-relaxed whitespace-pre-line">
                  {opportunity.requirements}
                </p>
              </div>
            )}

            {/* Share Bar */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 min-w-[130px] min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{c.copyLink}</span>
              </button>
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="flex-1 min-w-[130px] min-h-[42px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{c.shareWa}</span>
              </button>
              {mode === 'modal' && (
                <Link
                  href={`/explore/${opportunity.id}`}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{c.openPage}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Primary Action Footer */}
          <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
            {isApplied ? (
              <div className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{c.appliedDone}</span>
              </div>
            ) : deadlineInfo.isExpired ? (
              <div className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-200 text-slate-600 font-bold text-sm flex items-center justify-center gap-2">
                <Clock className="w-4 h-4" />
                <span>{c.closedLabel}</span>
              </div>
            ) : user ? (
              <button
                type="button"
                onClick={() => setStep('apply')}
                className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <Target className="w-4 h-4" />
                <span>{c.applyNow}</span>
              </button>
            ) : (
              <div className="flex-1 flex flex-wrap gap-2">
                <Link
                  href={`/auth/login?redirect=/explore/${opportunity.id}`}
                  className="flex-1 min-w-[170px] min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{c.loginToApply}</span>
                </Link>
                <Link
                  href="/auth/register?role=player"
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center transition-colors"
                >
                  {c.registerPlayer}
                </Link>
              </div>
            )}

            {user && opportunity.organizerId && (
              <SendMessageButton
                user={user}
                userData={userData}
                getUserDisplayName={() =>
                  userData?.full_name || userData?.name || 'Player'
                }
                targetUserId={opportunity.organizerId}
                targetUserName={opportunity.organizerName}
                targetUserType={opportunity.organizerType}
                redirectToMessages={true}
                buttonText={c.messageOrg}
                buttonVariant="outline"
              />
            )}
          </div>
        </>
      )}

      {step === 'apply' && (
        <>
          <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{c.applyTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{c.applySubtitle}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-[11px] font-bold text-slate-400 uppercase">{c.autoProfile}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                <div>
                  <span className="text-slate-400">{c.nameLabel}: </span>
                  <strong className="text-slate-900">
                    {userData?.full_name || userData?.name || user?.email || '—'}
                  </strong>
                </div>
                {userData?.phone && (
                  <div>
                    <span className="text-slate-400">{c.phoneLabel}: </span>
                    <strong className="text-slate-900" dir="ltr">
                      {userData.phone}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {opportunity.customFields?.map((field) => (
              <div key={field.id} className="space-y-1.5">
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
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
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
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  />
                )}
              </div>
            ))}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                <span>{c.noteLabel}</span>
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={c.notePlaceholder}
                className="w-full p-3 rounded-xl border border-slate-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep('details')}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-white transition-colors"
            >
              {c.cancel}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitApplication}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Target className="w-4 h-4" />
              )}
              <span>{c.submitApply}</span>
            </button>
          </div>
        </>
      )}

      {step === 'success' && (
        <div className="p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-black text-slate-900">{c.applySuccess}</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">{c.applySuccessSub}</p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (mode === 'modal' && onClose) onClose();
                else setStep('details');
              }}
              className="min-h-[44px] px-6 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
            >
              {c.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (mode === 'page') {
    return cardInner;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      {cardInner}
    </div>
  );
}
