'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  Compass,
  Sparkles,
  Bookmark,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import {
  OPPORTUNITY_TYPE_VALUES,
  Opportunity,
  OpportunityType,
} from '@/types/opportunities';
import { getPlayerApplications } from '@/lib/supabase/opportunities';
import { PUBLISHER_TYPES } from '@/lib/opportunities/config';
import {
  GUEST_APPLIED_STORAGE_KEY,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
  getDeadlineInfo,
  isValidOpportunityType,
} from './opportunity-utils';
import { getCountryDisplayName, resolveCountryIso } from './countries';
import { OpportunityCountryFlag } from './OpportunityCountryFlag';
import { OpportunityCard } from './OpportunityCard';
import { OpportunityDossier } from './OpportunityModals';
import { OpportunitiesAuthGate } from './OpportunitiesAuthGate';

export interface OpportunitiesExplorerProps {
  variant?: 'public' | 'dashboard';
  headerExtra?: React.ReactNode;
  initialOpportunities?: Record<string, any>[];
}

function prepareOpportunities(rows: Record<string, any>[], locale: string): Opportunity[] {
  const normalized = rows.map((row) => normalizeOpportunityRecord(row, locale));
  normalized.sort((a: Opportunity, b: Opportunity) => {
    const aExp = getDeadlineInfo(a.applicationDeadline).isExpired ? 1 : 0;
    const bExp = getDeadlineInfo(b.applicationDeadline).isExpired ? 1 : 0;
    if (aExp !== bExp) return aExp - bExp;
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  return normalized;
}

const EXPLORER_COPY: Record<string, Record<string, string>> = {
  ar: {
    title: 'الفرص والمعايشات',
    searchPlaceholder: 'بحث عن بطولة، نادي، مدينة...',
    allTypes: 'كل الأنواع',
    allCountries: 'كل الدول',
    matchForMe: 'مناسب لي',
    savedOnly: 'المحفوظة',
    publishBtn: 'نشر فرصة',
    manageMyOpps: 'فرصي',
    emptyTitle: 'لا توجد فرص مطابقة للبحث',
    resetFilters: 'مسح الفلاتر',
  },
  en: {
    title: 'Opportunities',
    searchPlaceholder: 'Search tournament, club, city...',
    allTypes: 'All Types',
    allCountries: 'All Countries',
    matchForMe: 'For Me',
    savedOnly: 'Saved',
    publishBtn: 'Post',
    manageMyOpps: 'My Posts',
    emptyTitle: 'No matching opportunities',
    resetFilters: 'Clear filters',
  },
  fr: {
    title: 'Opportunités',
    searchPlaceholder: 'Rechercher un tournoi, club, ville...',
    allTypes: 'Tous les types',
    allCountries: 'Tous les pays',
    matchForMe: 'Pour moi',
    savedOnly: 'Enregistrées',
    publishBtn: 'Publier',
    manageMyOpps: 'Mes offres',
    emptyTitle: 'Aucune opportunité correspondante',
    resetFilters: 'Réinitialiser',
  },
  es: {
    title: 'Oportunidades',
    searchPlaceholder: 'Buscar torneo, club, ciudad...',
    allTypes: 'Todos los tipos',
    allCountries: 'Todos los países',
    matchForMe: 'Para mí',
    savedOnly: 'Guardadas',
    publishBtn: 'Publicar',
    manageMyOpps: 'Mis ofertas',
    emptyTitle: 'No hay oportunidades coincidentes',
    resetFilters: 'Limpiar filtros',
  },
  pt: {
    title: 'Oportunidades',
    searchPlaceholder: 'Pesquisar torneio, clube, cidade...',
    allTypes: 'Todos os tipos',
    allCountries: 'Todos os países',
    matchForMe: 'Para mim',
    savedOnly: 'Guardadas',
    publishBtn: 'Publicar',
    manageMyOpps: 'Minhas vagas',
    emptyTitle: 'Nenhuma oportunidade encontrada',
    resetFilters: 'Limpar filtros',
  },
};

export function OpportunitiesExplorer({
  variant = 'public',
  headerExtra,
  initialOpportunities,
}: OpportunitiesExplorerProps) {
  const { locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const c = EXPLORER_COPY[locale.slice(0, 2).toLowerCase()] || EXPLORER_COPY.en;

  const initialTypeParam = searchParams.get('type');
  const initialCountryParam = resolveCountryIso(searchParams.get('country'));

  const [opportunities, setOpportunities] = useState<Opportunity[]>(() =>
    Array.isArray(initialOpportunities) && initialOpportunities.length > 0
      ? prepareOpportunities(initialOpportunities, locale)
      : [],
  );
  const [loading, setLoading] = useState(
    !(Array.isArray(initialOpportunities) && initialOpportunities.length > 0),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<OpportunityType | 'all'>(
    isValidOpportunityType(initialTypeParam) ? initialTypeParam : 'all',
  );
  const [selectedCountry, setSelectedCountry] = useState<string>(initialCountryParam || 'all');
  const [forMeOnly, setForMeOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [gateLocked, setGateLocked] = useState(false);

  const syncUrlParams = (nextCountry: string, nextType: OpportunityType | 'all') => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextCountry && nextCountry !== 'all') {
      params.set('country', nextCountry);
    } else {
      params.delete('country');
    }
    if (nextType && nextType !== 'all') {
      params.set('type', nextType);
    } else {
      params.delete('type');
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const handleCountryChange = (val: string) => {
    setSelectedCountry(val);
    syncUrlParams(val, selectedType);
  };

  const handleTypeChange = (val: OpportunityType | 'all') => {
    setSelectedType(val);
    syncUrlParams(selectedCountry, val);
  };

  const handleCloseModal = () => {
    setSelectedOpp(null);
    if (searchParams.has('opportunity') || searchParams.has('id')) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('opportunity');
      params.delete('id');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  };

  const accountType = String((userData as any)?.accountType || '').toLowerCase();
  const isPublisher = Boolean(user && PUBLISHER_TYPES.includes(accountType));
  const isPlayer = Boolean(user && (!accountType || accountType === 'player'));

  useEffect(() => {
    let cancelled = false;
    if (!initialOpportunities || initialOpportunities.length === 0) {
      setLoading(true);
    }
    fetch(`/api/opportunities?explore=true&limit=50&locale=${encodeURIComponent(locale)}`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        if (cancelled) return;
        const rows = Array.isArray(json?.data) ? json.data : [];
        if (rows.length > 0 || !initialOpportunities?.length) {
          const normalized = prepareOpportunities(rows, locale);
          setOpportunities(normalized);

          const deepId = searchParams.get('id') || searchParams.get('opportunity');
          if (deepId) {
            const match = normalized.find((o: Opportunity) => o.id === deepId);
            if (match) setSelectedOpp(match);
          }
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

  useEffect(() => {
    const merged = new Set<string>();
    try {
      const guestRaw = localStorage.getItem(GUEST_APPLIED_STORAGE_KEY);
      if (guestRaw) {
        const list = JSON.parse(guestRaw);
        if (Array.isArray(list)) list.forEach((id) => merged.add(String(id)));
      }
    } catch {}
    if (!user?.id) {
      setAppliedIds(merged);
      return;
    }
    getPlayerApplications(user.id)
      .then((apps) => {
        apps.forEach((a) => merged.add(a.opportunityId));
        setAppliedIds(new Set(merged));
      })
      .catch(() => setAppliedIds(merged));
  }, [user?.id]);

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
      const code = resolveCountryIso(o.countryCode || o.country) || o.country;
      if (code) set.add(code);
    });
    return Array.from(set).sort((a, b) =>
      getCountryDisplayName(a, locale).localeCompare(getCountryDisplayName(b, locale), locale),
    );
  }, [opportunities, locale]);

  const availableTypes = useMemo(() => {
    const present = new Set(opportunities.map((o) => o.opportunityType));
    return OPPORTUNITY_TYPE_VALUES.filter((k) => present.has(k) || k === selectedType);
  }, [opportunities, selectedType]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opportunities.filter((opp) => {
      if (selectedType !== 'all' && opp.opportunityType !== selectedType) return false;
      const oppCountryCode = resolveCountryIso(opp.countryCode || opp.country) || opp.country;
      if (selectedCountry !== 'all' && oppCountryCode !== selectedCountry) return false;
      if (savedOnly && !savedIds.has(opp.id)) return false;

      if (q) {
        const hay = [
          opp.title,
          opp.description,
          opp.organizerName,
          opp.country,
          getCountryDisplayName(opp.countryCode || opp.country, locale),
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

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedType !== 'all' ||
    selectedCountry !== 'all' ||
    forMeOnly ||
    savedOnly;

  const resetAll = () => {
    setSearchQuery('');
    setSelectedType('all');
    setSelectedCountry('all');
    setForMeOnly(false);
    setSavedOnly(false);
    syncUrlParams('all', 'all');
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className={variant === 'public' ? 'min-h-screen bg-slate-50 pt-3 pb-14' : ''}
    >
      {variant === 'public' && (
        <OpportunitiesAuthGate
          active={false}
          locale={locale}
          isRTL={isRTL}
          onUnlockStateChange={setGateLocked}
        />
      )}

      <div
        className={`max-w-7xl mx-auto ${variant === 'public' ? 'px-3 sm:px-5' : ''} space-y-3 transition-all duration-300 ${
          variant === 'public' && gateLocked ? 'blur-[3px] pointer-events-none select-none' : ''
        }`}
      >
        {/* Single Compact Toolbar — Zero wasted vertical space */}
        <div className="bg-white rounded-xl border border-slate-200/90 px-3 py-2 flex flex-wrap items-center gap-2 shadow-2xs">
          {/* Compact Title + Count */}
          <div className="flex items-center gap-2 pe-2">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 whitespace-nowrap">
              {c.title}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
              {filtered.length}
            </span>
          </div>

          {headerExtra}

          {/* Inline Search */}
          <div className="relative flex-1 min-w-[170px]">
            <Search
              className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                isRTL ? 'right-2.5' : 'left-2.5'
              }`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={c.searchPlaceholder}
              className={`w-full h-9 rounded-lg border border-slate-200 bg-slate-50/80 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                isRTL ? 'pr-8 pl-7' : 'pl-8 pr-7'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear"
                className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 ${
                  isRTL ? 'left-2' : 'right-2'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Compact Type Select */}
          <select
            value={selectedType}
            onChange={(e) => handleTypeChange(e.target.value as OpportunityType | 'all')}
            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="all">{c.allTypes}</option>
            {availableTypes.map((tKey) => (
              <option key={tKey} value={tKey}>
                {getOpportunityTypeLabel(tKey, locale)}
              </option>
            ))}
          </select>

          {/* Compact Country Select with Flag Preview */}
          {(countries.length > 0 || selectedCountry !== 'all') && (
            <div className="inline-flex items-center gap-1.5 h-9 px-2 rounded-lg border border-slate-200 bg-slate-50/80">
              {selectedCountry !== 'all' && (
                <OpportunityCountryFlag country={selectedCountry} locale={locale} size="xs" />
              )}
              <select
                value={selectedCountry}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="h-full bg-transparent text-xs font-bold text-slate-700 focus:outline-none"
              >
                <option value="all">{c.allCountries}</option>
                {countries.map((countryCode) => (
                  <option key={countryCode} value={countryCode}>
                    {getCountryDisplayName(countryCode, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isPlayer && (
            <button
              type="button"
              onClick={() => setForMeOnly((v) => !v)}
              className={`h-9 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors ${
                forMeOnly
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{c.matchForMe}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            title={c.savedOnly}
            className={`h-9 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors ${
              savedOnly
                ? 'bg-amber-400 text-slate-950 border-amber-400'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {savedIds.size > 0 && <span>{savedIds.size}</span>}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAll}
              className="h-9 px-2.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{c.resetFilters}</span>
            </button>
          )}

          {isPublisher && (
            <div className="flex items-center gap-1.5">
              <Link
                href="/dashboard/opportunities"
                className="h-9 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center"
              >
                {c.manageMyOpps}
              </Link>
              <Link
                href="/dashboard/opportunities/create"
                className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{c.publishBtn}</span>
              </Link>
            </div>
          )}
        </div>

        {/* Immediate Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-12 px-4 text-center space-y-2.5">
            <Compass className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-900">{c.emptyTitle}</h3>
            <button
              type="button"
              onClick={resetAll}
              className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
            >
              {c.resetFilters}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
