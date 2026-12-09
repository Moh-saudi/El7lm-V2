'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Compass,
  Filter,
  Sparkles,
  Bookmark,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { Opportunity, OpportunityType } from '@/types/opportunities';
import { getPlayerApplications } from '@/lib/supabase/opportunities';
import { PUBLISHER_TYPES } from '@/lib/opportunities/config';
import {
  OPPORTUNITY_TYPE_VISUALS,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
  getDeadlineInfo,
} from './opportunity-utils';
import { OpportunityCard } from './OpportunityCard';
import { OpportunityDossier } from './OpportunityModals';

export interface OpportunitiesExplorerProps {
  variant?: 'public' | 'dashboard';
}

const EXPLORER_COPY = {
  ar: {
    eyebrow: 'بوابة الفرص الرياضية المعتمدة',
    heroTitle: 'اكتشف البطولات الدولية، المعايشات، واختبارات الأندية',
    heroSubtitle:
      'فرص حقيقية محدثة ومعتمدة من منظمي البطولات والأندية والأكاديميات — تصفح التفاصيل وقدّم بملفك الرياضي مباشرة.',
    activeCount: '{{n}} فرصة نشطة الآن',
    searchPlaceholder: 'ابحث باسم البطولة، النادي، المدينة، أو الدولة...',
    allTypes: 'كل الفرص',
    allCountries: 'كل الدول',
    matchForMe: 'مناسب لعمري ومركزي',
    savedOnly: 'المحفوظة',
    publishBtn: 'نشر فرصة جديدة',
    manageMyOpps: 'إدارة فرصي',
    emptyTitle: 'لا توجد فرص تطابق بحثك الحالي',
    emptySubtitle: 'جرّب تغيير نوع الفرصة أو الدولة لعرض جميع الفرص المتاحة.',
    resetFilters: 'إعادة ضبط الفلاتر',
  },
  en: {
    eyebrow: 'Verified Football Opportunities',
    heroTitle: 'Discover International Tournaments, Club Trials & Camps',
    heroSubtitle:
      'Verified opportunities directly from tournament organizers, clubs, and academies. Browse full requirements and apply with your player profile.',
    activeCount: '{{n}} Active Opportunities',
    searchPlaceholder: 'Search by tournament, club, city, or country...',
    allTypes: 'All Types',
    allCountries: 'All Countries',
    matchForMe: 'Matches my age & position',
    savedOnly: 'Saved',
    publishBtn: 'Post Opportunity',
    manageMyOpps: 'Manage My Posts',
    emptyTitle: 'No opportunities match your current filters',
    emptySubtitle: 'Try clearing the search or country filter to browse all active opportunities.',
    resetFilters: 'Reset filters',
  },
} as const;

export function OpportunitiesExplorer({ variant = 'public' }: OpportunitiesExplorerProps) {
  const { locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();
  const searchParams = useSearchParams();
  const c = locale.startsWith('ar') ? EXPLORER_COPY.ar : EXPLORER_COPY.en;

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<OpportunityType | 'all'>('all');
  const [selectedCountry, setSelectedCountry] = useState<string>('all');
  const [forMeOnly, setForMeOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const accountType = String((userData as any)?.accountType || '').toLowerCase();
  const isPublisher = Boolean(user && PUBLISHER_TYPES.includes(accountType));
  const isPlayer = Boolean(user && (!accountType || accountType === 'player'));

  // Fetch active opportunities from public cached API
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/opportunities?explore=true&limit=50&locale=${encodeURIComponent(locale)}`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        if (cancelled) return;
        const rows = Array.isArray(json?.data) ? json.data : [];
        const normalized = rows.map((row: Record<string, any>) =>
          normalizeOpportunityRecord(row, locale),
        );
        // Sort featured & open deadlines first
        normalized.sort((a: Opportunity, b: Opportunity) => {
          const aExp = getDeadlineInfo(a.applicationDeadline).isExpired ? 1 : 0;
          const bExp = getDeadlineInfo(b.applicationDeadline).isExpired ? 1 : 0;
          if (aExp !== bExp) return aExp - bExp;
          if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        });
        setOpportunities(normalized);

        const deepId = searchParams.get('id') || searchParams.get('opportunity');
        if (deepId) {
          const match = normalized.find((o: Opportunity) => o.id === deepId);
          if (match) setSelectedOpp(match);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [locale, searchParams]);

  // Load player's existing applications only when logged in
  useEffect(() => {
    if (!user?.id) return;
    getPlayerApplications(user.id)
      .then((apps) => setAppliedIds(new Set(apps.map((a) => a.opportunityId))))
      .catch(() => {});
  }, [user?.id]);

  // Load saved bookmarks from localStorage
  useEffect(() => {
    const key = `el7lm_saved_opps_${user?.id || 'guest'}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) setSavedIds(new Set(JSON.parse(raw)));
    } catch {}
  }, [user?.id]);

  const toggleSave = (oppId: string) => {
    const key = `el7lm_saved_opps_${user?.id || 'guest'}`;
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(oppId)) next.delete(oppId);
      else next.add(oppId);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {}
      return next;
    });
  };

  const countries = useMemo(() => {
    const set = new Set<string>();
    opportunities.forEach((o) => {
      if (o.country) set.add(o.country);
    });
    return Array.from(set).sort();
  }, [opportunities]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: opportunities.length };
    for (const o of opportunities) {
      counts[o.opportunityType] = (counts[o.opportunityType] || 0) + 1;
    }
    return counts;
  }, [opportunities]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opportunities.filter((opp) => {
      if (selectedType !== 'all' && opp.opportunityType !== selectedType) return false;
      if (selectedCountry !== 'all' && opp.country !== selectedCountry) return false;
      if (savedOnly && !savedIds.has(opp.id)) return false;

      if (q) {
        const hay = [
          opp.title,
          opp.description,
          opp.organizerName,
          opp.country,
          opp.city,
          opp.location,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (forMeOnly && userData) {
        const u = userData as Record<string, any>;
        const playerPos = String(u.position || u.playing_position || '').trim();
        const playerAge = u.age ? Number(u.age) : undefined;
        const posOk =
          !opp.targetPositions?.length ||
          !playerPos ||
          opp.targetPositions.includes(playerPos);
        const ageOk =
          !playerAge ||
          ((!opp.ageMin || playerAge >= opp.ageMin) &&
            (!opp.ageMax || playerAge <= opp.ageMax));
        if (!posOk || !ageOk) return false;
      }

      return true;
    });
  }, [
    opportunities,
    selectedType,
    selectedCountry,
    savedOnly,
    savedIds,
    searchQuery,
    forMeOnly,
    userData,
  ]);

  const resetAll = () => {
    setSearchQuery('');
    setSelectedType('all');
    setSelectedCountry('all');
    setForMeOnly(false);
    setSavedOnly(false);
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 pb-20">
      {/* Athletic Pitch Hero */}
      <section
        className={
          variant === 'public'
            ? 'relative overflow-hidden bg-[#0B1426] text-white pt-24 pb-12 sm:pt-28 sm:pb-16 px-4'
            : 'relative overflow-hidden bg-[#0B1426] text-white rounded-3xl mx-3 sm:mx-6 mt-4 py-8 sm:py-10 px-5 sm:px-8'
        }
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #0F723C 0%, transparent 50%), radial-gradient(circle at 85% 80%, #DB9B2C 0%, transparent 45%)',
          }}
        />
        <div className="relative max-w-6xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
              <Compass className="w-3.5 h-3.5" />
              <span>{c.eyebrow}</span>
              <span className="w-1 h-1 rounded-full bg-emerald-400" />
              <span className="text-amber-300">
                {c.activeCount.replace('{{n}}', String(opportunities.length))}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {c.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {c.heroSubtitle}
            </p>
          </div>

          {isPublisher && (
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                href="/dashboard/opportunities"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>{c.manageMyOpps}</span>
              </Link>
              <Link
                href="/dashboard/opportunities/create"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{c.publishBtn}</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Search Command Bar */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-6 relative z-10 space-y-4">
        <div className="bg-white rounded-2xl shadow-md border border-slate-200/90 p-3 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                  isRTL ? 'right-3.5' : 'left-3.5'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={c.searchPlaceholder}
                className={`w-full h-11 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  isRTL ? 'pr-10 pl-9' : 'pl-10 pr-9'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 ${
                    isRTL ? 'left-3' : 'right-3'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {countries.length > 0 && (
              <div className="relative sm:w-48">
                <Filter
                  className={`w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                    isRTL ? 'right-3' : 'left-3'
                  }`}
                />
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className={`w-full h-11 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                    isRTL ? 'pr-8 pl-3' : 'pl-8 pr-3'
                  }`}
                >
                  <option value="all">{c.allCountries}</option>
                  {countries.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2">
              {isPlayer && (
                <button
                  type="button"
                  onClick={() => setForMeOnly((v) => !v)}
                  className={`h-11 px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                    forMeOnly
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{c.matchForMe}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`h-11 px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                  savedOnly
                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{c.savedOnly}</span>
                {savedIds.size > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-900/10 text-[10px]">
                    {savedIds.size}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Opportunity Type Filter Pills (only showing types that exist + All) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedType('all')}
              className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                selectedType === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.allTypes} ({typeCounts.all || 0})
            </button>

            {(Object.keys(OPPORTUNITY_TYPE_VISUALS) as OpportunityType[])
              .filter((tKey) => (typeCounts[tKey] || 0) > 0)
              .map((tKey) => {
                const vis = OPPORTUNITY_TYPE_VISUALS[tKey];
                const Icon = vis.icon;
                const active = selectedType === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => setSelectedType(tKey)}
                    className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{getOpportunityTypeLabel(tKey, locale)}</span>
                    <span className="opacity-75">({typeCounts[tKey]})</span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-16 px-4 text-center space-y-3">
            <Compass className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-slate-900">{c.emptyTitle}</h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              {c.emptySubtitle}
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
            >
              {c.resetFilters}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
            {filtered.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                locale={locale}
                isRTL={isRTL}
                isApplied={appliedIds.has(opp.id)}
                isSaved={savedIds.has(opp.id)}
                onSelect={(o) => setSelectedOpp(o)}
                onToggleSave={toggleSave}
              />
            ))}
          </div>
        )}
      </div>

      {/* Unified Detail & Apply Modal */}
      {selectedOpp && (
        <OpportunityDossier
          opportunity={selectedOpp}
          mode="modal"
          locale={locale}
          isRTL={isRTL}
          user={user}
          userData={userData}
          isApplied={appliedIds.has(selectedOpp.id)}
          onAppliedSuccess={(id) => setAppliedIds((prev) => new Set(prev).add(id))}
          onClose={() => setSelectedOpp(null)}
        />
      )}
    </div>
  );
}
