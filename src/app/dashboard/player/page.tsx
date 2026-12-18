'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Compass,
  Phone,
  Sparkles,
  Trophy,
  User,
  Video,
  X,
} from 'lucide-react';
import { useAccountTypeAuth } from '@/hooks/useAccountTypeAuth';
import { useAuth } from '@/lib/supabase/auth-provider';
import { getExploreOpportunities } from '@/lib/supabase/opportunities';
import { useTranslation } from '@/lib/i18n';
import { Opportunity } from '@/types/opportunities';
import {
  formatFeeBadge,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
} from '@/components/opportunities/opportunity-utils';
import { OpportunityCountryFlag } from '@/components/opportunities/OpportunityCountryFlag';
import PlayerOrganizationCard from '@/components/referrals/PlayerOrganizationCard';
import PhoneCollectionModal from '@/components/player/PhoneCollectionModal';

const PROFILE_PROGRESS_FIELDS: Array<{ keys: string[]; reminderKey?: string }> = [
  { keys: ['full_name', 'name'], reminderKey: 'name' },
  { keys: ['phone', 'whatsapp'], reminderKey: 'phone' },
  { keys: ['country', 'nationality'], reminderKey: 'nationality' },
  { keys: ['position', 'playing_position', 'primary_position'], reminderKey: 'position' },
  { keys: ['birth_date', 'dateOfBirth', 'age'], reminderKey: 'dateOfBirth' },
  { keys: ['profile_image', 'profile_image_url'] },
  { keys: ['height'] },
  { keys: ['weight'] },
];

const GREETING_PREFIX: Record<string, string> = {
  ar: 'أهلاً،',
  en: 'Hi,',
  fr: 'Salut,',
  es: 'Hola,',
  pt: 'Olá,',
};

function computeProfileCompletion(userData: Record<string, any> | null | undefined): {
  progress: number;
  missingKeys: string[];
} {
  if (!userData) return { progress: 20, missingKeys: ['position', 'dateOfBirth'] };
  let filled = 0;
  const missingKeys: string[] = [];
  for (const field of PROFILE_PROGRESS_FIELDS) {
    const ok = field.keys.some((k) => Boolean(userData[k] && String(userData[k]).trim()));
    if (ok) {
      filled += 1;
    } else if (field.reminderKey) {
      missingKeys.push(field.reminderKey);
    }
  }
  return {
    progress: Math.max(20, Math.round((filled / PROFILE_PROGRESS_FIELDS.length) * 100)),
    missingKeys,
  };
}

export default function PlayerDashboard() {
  const { t, locale, isRTL } = useTranslation();
  const { isAuthorized, isCheckingAuth } = useAccountTypeAuth({
    allowedTypes: ['player', 'parent'],
    redirectTo: '/dashboard',
  });
  const { user, userData } = useAuth();
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [phoneBannerDismissed, setPhoneBannerDismissed] = useState(false);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  const ArrowDir = isRTL ? ArrowLeft : ArrowRight;

  useEffect(() => {
    getExploreOpportunities()
      .then((list) => setOpportunities(list.slice(0, 6)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    if (sessionStorage.getItem(`phone_prompt_snoozed_${user.id}`) === 'true') {
      setPhoneBannerDismissed(true);
    }
  }, [user?.id]);

  const needsPhonePrompt = Boolean(
    userData &&
      !isCheckingAuth &&
      (!userData.phone || userData.profileUpdateRequested) &&
      !phoneBannerDismissed
  );

  const normalizedOpportunities = useMemo(
    () =>
      opportunities.map((opp) =>
        normalizeOpportunityRecord(opp as unknown as Record<string, any>, locale)
      ),
    [opportunities, locale]
  );

  const visibleOpportunities = useMemo(() => {
    const playerPos = String(userData?.position || userData?.playing_position || '').trim();
    const playerCountry = String(userData?.country || '').trim();
    const recommended = normalizedOpportunities.filter((opp) =>
      Boolean(
        (playerPos && opp.targetPositions?.includes(playerPos)) ||
          (playerCountry && opp.country === playerCountry)
      )
    );
    return (recommended.length ? recommended : normalizedOpportunities).slice(0, 4);
  }, [normalizedOpportunities, userData?.position, userData?.playing_position, userData?.country]);

  const { progress: profileProgress, missingKeys: missingProfileKeys } = useMemo(
    () => computeProfileCompletion(userData as Record<string, any> | null),
    [userData]
  );

  const greetingPrefix = GREETING_PREFIX[locale.slice(0, 2).toLowerCase()] || GREETING_PREFIX.en;

  if (isCheckingAuth) {
    return (
      <div className="min-h-[70dvh] flex items-center justify-center bg-[#f4f6f9]">
        <div className="text-center space-y-3">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
          <p className="text-sm font-medium text-slate-600">{t('dashboard.checkingAuth')}</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) return null;

  const playerFirstName = String(
    userData?.full_name?.split(' ')[0] ||
      userData?.name?.split(' ')[0] ||
      user?.user_metadata?.full_name?.split(' ')[0] ||
      t('dashboard.player')
  );

  const handleDismissPhoneBanner = () => {
    setPhoneBannerDismissed(true);
    if (user?.id && typeof window !== 'undefined') {
      sessionStorage.setItem(`phone_prompt_snoozed_${user.id}`, 'true');
    }
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="mx-auto max-w-6xl space-y-3 sm:space-y-4 font-cairo"
    >
      {showPhoneModal && (
        <PhoneCollectionModal
          isOpen={showPhoneModal}
          onClose={() => setShowPhoneModal(false)}
        />
      )}

      {/* Non-blocking Phone Prompt Banner (only when phone missing — never locks screen) */}
      {needsPhonePrompt && (
        <div className="rounded-xl bg-white border border-emerald-200/90 shadow-xs p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                {t('auth.addPhoneBannerTitle')}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 leading-relaxed">
                {t('auth.addPhoneBannerDesc')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPhoneModal(true)}
              className="h-9 px-3.5 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              {t('auth.addPhoneBannerCta')}
            </button>
            <button
              type="button"
              onClick={handleDismissPhoneBanner}
              aria-label={t('sharedComponents.otp.close')}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Executive Header & Inline Profile Progress */}
      <section className="rounded-2xl bg-[#0b1426] text-white p-4 sm:p-5 shadow-xs border border-slate-800/80">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-snug">
              {greetingPrefix} {playerFirstName}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 line-clamp-1">
              {t('dashboard.completeProfileDesc')}
            </p>
          </div>
          <Link
            href="/dashboard/player/profile"
            className="h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.98] text-[#0b1426] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-all"
          >
            <User className="w-3.5 h-3.5" />
            <span>{t('dashboard.updateProfileAction')}</span>
            <ArrowDir className="w-3.5 h-3.5 hidden sm:block" />
          </Link>
        </div>

        <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-3">
            <span className="text-[11px] sm:text-xs font-medium text-slate-300 shrink-0">
              {t('dashboard.profileReadyLabel')}
            </span>
            <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${profileProgress}%` }}
              />
            </div>
            <span className="text-xs sm:text-sm font-bold tabular-nums text-emerald-400 shrink-0">
              {profileProgress}%
            </span>
          </div>

          {missingProfileKeys.length > 0 && profileProgress < 100 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {missingProfileKeys.slice(0, 3).map((key) => (
                <Link
                  key={key}
                  href="/dashboard/player/profile"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-[10px] sm:text-[11px] font-semibold text-amber-200 transition-colors"
                >
                  <span>+</span>
                  <span>{t(`sharedComponents.profileReminder.fields.${key}`)}</span>
                </Link>
              ))}
              {missingProfileKeys.length > 3 && (
                <Link
                  href="/dashboard/player/profile"
                  className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 text-[10px] sm:text-[11px] font-medium text-slate-300"
                >
                  +{missingProfileKeys.length - 3}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Compact Horizontal Quick Actions Grid (Mobile 2x2, Desktop 4-col, >= 48px touch targets) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <Link
          href="/dashboard/player/explore-opportunities"
          className="min-h-[48px] rounded-xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-xs active:scale-[0.98] px-3 py-2.5 flex items-center gap-2.5 transition-all"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 leading-tight truncate">
            {t('dashboard.searchOpportunities')}
          </span>
        </Link>

        <Link
          href="/dashboard/player/videos"
          className="min-h-[48px] rounded-xl bg-white border border-slate-200/90 hover:border-blue-300 hover:shadow-xs active:scale-[0.98] px-3 py-2.5 flex items-center gap-2.5 transition-all"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Video className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 leading-tight truncate">
            {t('dashboard.videos')}
          </span>
        </Link>

        <Link
          href="/dashboard/player/profile"
          className="min-h-[48px] rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-xs active:scale-[0.98] px-3 py-2.5 flex items-center gap-2.5 transition-all"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <User className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 leading-tight truncate">
            {t('dashboard.profile')}
          </span>
        </Link>

        <Link
          href="/tournaments/unified-registration"
          className="min-h-[48px] rounded-xl bg-white border border-slate-200/90 hover:border-amber-300 hover:shadow-xs active:scale-[0.98] px-3 py-2.5 flex items-center gap-2.5 transition-all"
        >
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 leading-tight truncate">
            {t('dashboard.tournamentRegistration')}
          </span>
        </Link>
      </section>

      {/* Balanced Main Grid: Opportunities + Organization Affiliation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start">
        {/* Opportunities Column */}
        <section className="lg:col-span-8 space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {t('dashboard.latestOpportunities')}
              </h2>
            </div>
            <Link
              href="/dashboard/player/explore-opportunities"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 min-h-[36px]"
            >
              <span>{t('dashboard.openInExplore')}</span>
              <ArrowDir className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visibleOpportunities.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
              {visibleOpportunities.map((opp) => {
                const typeLabel = getOpportunityTypeLabel(opp.opportunityType, locale);
                const feeBadge = formatFeeBadge(opp, locale);
                return (
                  <Link
                    key={opp.id}
                    href={`/dashboard/player/explore-opportunities?opportunity=${opp.id}`}
                    className="group rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-300 active:scale-[0.99] transition-all flex flex-row sm:flex-col items-stretch p-2.5 sm:p-0 gap-3 sm:gap-0"
                  >
                    {opp.coverImage ? (
                      <div className="relative w-[84px] h-[84px] sm:w-full sm:h-32 rounded-lg sm:rounded-none bg-slate-900 overflow-hidden shrink-0">
                        <img
                          src={opp.coverImage}
                          alt={opp.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <span
                          dir={feeBadge.status === 'paid' ? 'ltr' : undefined}
                          className={`hidden sm:inline-flex absolute top-2 end-2 px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shadow-xs ${feeBadge.badgeCls}`}
                        >
                          {feeBadge.shortText}
                        </span>
                      </div>
                    ) : (
                      <div className="w-1.5 sm:w-full sm:h-1.5 rounded-full sm:rounded-none bg-emerald-600 shrink-0" />
                    )}

                    <div className="flex-1 min-w-0 sm:p-3.5 flex flex-col justify-between gap-1.5 sm:gap-2">
                      <div className="space-y-1.5">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] sm:text-[11px] font-semibold">
                            {typeLabel}
                          </span>
                          {(opp.countryCode || opp.country) && (
                            <OpportunityCountryFlag
                              country={opp.countryCode || opp.country}
                              locale={locale}
                              size="xs"
                            />
                          )}
                          <span
                            dir={feeBadge.status === 'paid' ? 'ltr' : undefined}
                            className={`${opp.coverImage ? 'sm:hidden ' : ''}px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums whitespace-nowrap ${feeBadge.badgeCls}`}
                          >
                            {feeBadge.shortText}
                          </span>
                        </div>
                        <h3
                          dir="auto"
                          className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-emerald-700 transition-colors"
                        >
                          {opp.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5 sm:pt-2 sm:border-t sm:border-slate-100">
                        <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{opp.organizerName}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl sm:rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              {t('dashboard.noOpportunities')}
            </div>
          )}
        </section>

        {/* Organization Card Column (Full-width on mobile, 4 cols on desktop) */}
        <aside className="lg:col-span-4 space-y-3">
          {user && (
            <PlayerOrganizationCard
              playerId={user.id}
              playerName={String(userData?.full_name || userData?.name || user.email || '')}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
