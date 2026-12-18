'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Video,
  X,
} from 'lucide-react';
import { useAccountTypeAuth } from '@/hooks/useAccountTypeAuth';
import { useAuth } from '@/lib/firebase/auth-provider';
import { getExploreOpportunities } from '@/lib/firebase/opportunities';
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

const PROFILE_PROGRESS_FIELDS = [
  ['full_name', 'name'],
  ['phone', 'whatsapp'],
  ['country', 'nationality'],
  ['position', 'playing_position', 'primary_position'],
  ['birth_date', 'age'],
  ['profile_image', 'profile_image_url'],
  ['height'],
  ['weight'],
];

function computeProfileProgress(userData: Record<string, any> | null | undefined): number {
  if (!userData) return 20;
  let filled = 0;
  for (const keys of PROFILE_PROGRESS_FIELDS) {
    if (keys.some((k) => Boolean(userData[k] && String(userData[k]).trim()))) {
      filled += 1;
    }
  }
  return Math.max(20, Math.round((filled / PROFILE_PROGRESS_FIELDS.length) * 100));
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

  const profileProgress = useMemo(
    () => computeProfileProgress(userData as Record<string, any> | null),
    [userData]
  );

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
      className="min-h-screen bg-[#f4f6f9] pb-24 md:pb-10 font-cairo"
    >
      {showPhoneModal && (
        <PhoneCollectionModal
          isOpen={showPhoneModal}
          onClose={() => setShowPhoneModal(false)}
        />
      )}

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 space-y-5">
        {/* Non-blocking Phone Prompt Banner (only when phone missing — never locks screen) */}
        {needsPhonePrompt && (
          <div className="rounded-2xl bg-white border border-emerald-200/90 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {t('auth.addPhoneBannerTitle')}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {t('auth.addPhoneBannerDesc')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPhoneModal(true)}
                className="h-10 px-4 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                {t('auth.addPhoneBannerCta')}
              </button>
              <button
                type="button"
                onClick={handleDismissPhoneBanner}
                aria-label={t('sharedComponents.otp.close')}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Executive Welcome & Profile Progress Card */}
        <section className="rounded-2xl bg-[#0b1426] text-white p-5 sm:p-7 shadow-sm border border-slate-800/80">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t('dashboard.welcomeLabel')}</span>
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {t('dashboard.welcomePlayer')}, {playerFirstName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t('dashboard.completeProfileDesc')}
              </p>
            </div>

            <div className="w-full lg:w-[340px] rounded-xl bg-white/[0.06] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {t('dashboard.profileReadyLabel')}
                </span>
                <span className="text-base font-bold tabular-nums text-emerald-400">
                  {profileProgress}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${profileProgress}%` }}
                />
              </div>
              <Link
                href="/dashboard/player/profile"
                className="w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-[#0b1426] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <User className="w-4 h-4" />
                <span>{t('dashboard.updateProfileAction')}</span>
                <ArrowDir className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Quick Actions Grid (Mobile 2x2, Desktop 4-col, >= 44px touch targets) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href="/dashboard/player/explore-opportunities"
            className="min-h-[80px] rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-sm p-4 flex flex-col justify-between gap-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              {t('dashboard.searchOpportunities')}
            </span>
          </Link>

          <Link
            href="/dashboard/player/videos"
            className="min-h-[80px] rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-sm p-4 flex flex-col justify-between gap-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Video className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              {t('dashboard.videos')}
            </span>
          </Link>

          <Link
            href="/dashboard/player/profile"
            className="min-h-[80px] rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-sm p-4 flex flex-col justify-between gap-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              {t('dashboard.profile')}
            </span>
          </Link>

          <Link
            href="/tournaments/unified-registration"
            className="min-h-[80px] rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-sm p-4 flex flex-col justify-between gap-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              {t('dashboard.tournamentRegistration')}
            </span>
          </Link>
        </section>

        {/* Balanced Main Grid: Opportunities + Organization Affiliation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Opportunities Column */}
          <section className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {t('dashboard.latestOpportunities')}
                </h2>
              </div>
              <Link
                href="/dashboard/player/explore-opportunities"
                className="text-xs sm:text-sm font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 min-h-[36px]"
              >
                <span>{t('dashboard.openInExplore')}</span>
                <ArrowDir className="w-3.5 h-3.5" />
              </Link>
            </div>

            {visibleOpportunities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {visibleOpportunities.map((opp) => {
                  const typeLabel = getOpportunityTypeLabel(opp.opportunityType, locale);
                  const feeBadge = formatFeeBadge(opp, locale);
                  return (
                    <Link
                      key={opp.id}
                      href={`/dashboard/player/explore-opportunities?opportunity=${opp.id}`}
                      className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all flex flex-col"
                    >
                      {opp.coverImage ? (
                        <div className="relative h-36 bg-slate-900 overflow-hidden">
                          <img
                            src={opp.coverImage}
                            alt={opp.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          <span
                            className={`absolute top-2.5 end-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold shadow-xs ${feeBadge.badgeCls}`}
                          >
                            {feeBadge.shortText}
                          </span>
                        </div>
                      ) : (
                        <div className="h-2 bg-emerald-600" />
                      )}

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                              {typeLabel}
                            </span>
                            {(opp.countryCode || opp.country) && (
                              <OpportunityCountryFlag
                                country={opp.countryCode || opp.country}
                                locale={locale}
                                size="xs"
                              />
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-emerald-700 transition-colors">
                            {opp.title}
                          </h3>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{opp.organizerName}</span>
                          </span>
                          {!opp.coverImage && (
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${feeBadge.badgeCls}`}>
                              {feeBadge.shortText}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                {t('dashboard.noOpportunities')}
              </div>
            )}
          </section>

          {/* Organization Card Column (Full-width on mobile, 4 cols on desktop) */}
          <aside className="lg:col-span-4 space-y-4">
            {user && (
              <PlayerOrganizationCard
                playerId={user.id}
                playerName={String(userData?.full_name || userData?.name || user.email || '')}
              />
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
