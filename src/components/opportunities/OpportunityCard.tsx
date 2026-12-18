'use client';

import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  MapPin,
  Users,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Star,
  BedDouble,
  Utensils,
  Bus,
  ArrowUpLeft,
  ArrowUpRight,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { Opportunity } from '@/types/opportunities';
import {
  OPPORTUNITY_TYPE_VISUALS,
  formatFeeBadge,
  getOpportunityTypeLabel,
  getDeadlineInfo,
  formatShortDate,
  normalizeExternalUrl,
  getSocialPlatformLabel,
} from './opportunity-utils';
import { OpportunityCountryFlag } from './OpportunityCountryFlag';
import { getCountryDisplayName } from './countries';

export interface OpportunityCardProps {
  opportunity: Opportunity;
  locale?: string;
  isRTL?: boolean;
  isApplied?: boolean;
  applicationStatus?: string;
  isSaved?: boolean;
  onSelect: (opportunity: Opportunity) => void;
  onQuickApply?: (opportunity: Opportunity) => void;
  onToggleSave?: (opportunityId: string) => void;
}

const COPY: Record<string, Record<string, string>> = {
  ar: {
    featured: 'فرصة مميزة',
    free: 'مجاناً',
    years: 'سنة',
    allAges: 'جميع الأعمار',
    daysLeft: 'متبقي {{n}} يوم',
    closesToday: 'يغلق اليوم',
    closed: 'انتهى التقديم',
    open: 'متاح للتقديم',
    applied: 'تم التقديم',
    details: 'التفاصيل والتقديم',
    housing: 'إقامة',
    meals: 'إعاشة',
    transport: 'انتقالات',
  },
  en: {
    featured: 'Featured',
    free: 'Free',
    years: 'yrs',
    allAges: 'All ages',
    daysLeft: '{{n}}d left',
    closesToday: 'Closes today',
    closed: 'Closed',
    open: 'Open',
    applied: 'Applied',
    details: 'View & Apply',
    housing: 'Housing',
    meals: 'Meals',
    transport: 'Transport',
  },
  fr: {
    featured: 'À la une',
    free: 'Gratuit',
    years: 'ans',
    allAges: 'Tous âges',
    daysLeft: '{{n}}j restants',
    closesToday: "Ferme aujourd'hui",
    closed: 'Fermé',
    open: 'Ouvert',
    applied: 'Postulé',
    details: 'Voir & Postuler',
    housing: 'Hébergement',
    meals: 'Repas',
    transport: 'Transport',
  },
  es: {
    featured: 'Destacado',
    free: 'Gratis',
    years: 'años',
    allAges: 'Todas las edades',
    daysLeft: 'Quedan {{n}}d',
    closesToday: 'Cierra hoy',
    closed: 'Cerrado',
    open: 'Abierto',
    applied: 'Enviado',
    details: 'Ver y Solicitar',
    housing: 'Alojamiento',
    meals: 'Comidas',
    transport: 'Transporte',
  },
  pt: {
    featured: 'Destaque',
    free: 'Grátis',
    years: 'anos',
    allAges: 'Todas as idades',
    daysLeft: '{{n}}d restantes',
    closesToday: 'Fecha hoje',
    closed: 'Encerrado',
    open: 'Aberto',
    applied: 'Enviado',
    details: 'Ver e Candidatar',
    housing: 'Alojamento',
    meals: 'Refeições',
    transport: 'Transporte',
  },
};

export function OpportunityCard({
  opportunity,
  locale = 'ar',
  isRTL = true,
  isApplied = false,
  isSaved = false,
  onSelect,
  onToggleSave,
}: OpportunityCardProps) {
  const c = COPY[locale.slice(0, 2).toLowerCase()] || COPY.en;
  const visual =
    OPPORTUNITY_TYPE_VISUALS[opportunity.opportunityType] ?? OPPORTUNITY_TYPE_VISUALS.trial;
  const TypeIcon = visual.icon;
  const typeLabel = getOpportunityTypeLabel(opportunity.opportunityType, locale);
  const deadlineInfo = getDeadlineInfo(opportunity.applicationDeadline);

  const countryLabel = getCountryDisplayName(opportunity.countryCode || opportunity.country, locale);
  const locationParts = [opportunity.city, countryLabel].filter(Boolean);
  const locationText = locationParts.join(' · ') || opportunity.location || '';
  const feeBadge = formatFeeBadge(opportunity, locale);

  const ageText =
    opportunity.ageMin && opportunity.ageMax
      ? `${opportunity.ageMin}–${opportunity.ageMax} ${c.years}`
      : opportunity.ageMin
        ? `+${opportunity.ageMin} ${c.years}`
        : opportunity.ageMax
          ? `≤ ${opportunity.ageMax} ${c.years}`
          : c.allAges;

  const dateRangeText =
    opportunity.startDate && opportunity.endDate
      ? `${formatShortDate(opportunity.startDate, locale)} – ${formatShortDate(opportunity.endDate, locale)}`
      : opportunity.startDate
        ? formatShortDate(opportunity.startDate, locale)
        : '';

  const ArrowIcon = isRTL ? ArrowUpLeft : ArrowUpRight;
  const socialUrl = normalizeExternalUrl(opportunity.organizerSocialUrl);
  const socialLabel = socialUrl ? getSocialPlatformLabel(socialUrl, locale) : '';

  return (
    <article
      onClick={() => onSelect(opportunity)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(opportunity);
        }
      }}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-emerald-500/50 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
    >
      {/* Top Media / Athletic Scouting Banner */}
      <div className="relative h-40 sm:h-48 w-full overflow-hidden bg-slate-900">
        {opportunity.coverImage ? (
          <img
            src={opportunity.coverImage}
            alt={opportunity.title}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div
            className="h-full w-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, #0B1426 0%, ${visual.accentHex} 140%)`,
            }}
          >
            <TypeIcon className="w-14 h-14 text-white/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />

        {/* Top Row Badges */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border backdrop-blur-md bg-white/95 ${visual.badgeText} ${visual.badgeBorder}`}
          >
            <TypeIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{typeLabel}</span>
          </span>

          <div className="flex items-center gap-1.5">
            {opportunity.isFeatured && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 shadow-sm">
                <Star className="w-3 h-3 fill-slate-950" />
                <span>{c.featured}</span>
              </span>
            )}
            {onToggleSave && (
              <button
                type="button"
                aria-label="Save opportunity"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSave(opportunity.id);
                }}
                className="w-9 h-9 rounded-full bg-slate-900/65 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
              >
                {isSaved ? (
                  <BookmarkCheck className="w-4 h-4 text-amber-400" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Bottom Overlay: Organizer + Fee */}
        <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            {opportunity.organizerLogo && (
              <img
                src={opportunity.organizerLogo}
                alt={opportunity.organizerName}
                className="w-6 h-6 rounded-full object-cover bg-white p-0.5 shrink-0 border border-white/30"
              />
            )}
            <div className="min-w-0">
              <p className="text-[11px] text-emerald-300 font-semibold truncate">
                {opportunity.organizerName}
              </p>
              {(opportunity.countryCode || opportunity.country || locationText) && (
                <div className="text-xs text-slate-200 flex items-center gap-1.5 truncate mt-0.5">
                  <OpportunityCountryFlag
                    country={opportunity.countryCode || opportunity.country}
                    locale={locale}
                    showName={!opportunity.city}
                    size="xs"
                  />
                  {opportunity.city ? (
                    <span className="truncate">
                      {opportunity.city}
                      {countryLabel ? ` · ${countryLabel}` : ''}
                    </span>
                  ) : !opportunity.country && locationText ? (
                    <span className="truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>{locationText}</span>
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          <span
            className={`shrink-0 max-w-[56%] truncate px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${feeBadge.badgeCls}`}
            title={feeBadge.text}
          >
            {feeBadge.shortText}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 p-3 sm:p-3.5 flex flex-col justify-between gap-2 sm:gap-2.5">
        <div className="space-y-1.5 sm:space-y-2">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:text-emerald-700 transition-colors">
            {opportunity.title}
          </h3>

          {opportunity.description && (
            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
              {opportunity.description}
            </p>
          )}
        </div>

        {/* Signature Scouting-Pass Spec Bar */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>{ageText}</span>
            </span>

            {dateRangeText && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 truncate max-w-full">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">{dateRangeText}</span>
              </span>
            )}

            {opportunity.targetPositions && opportunity.targetPositions.length > 0 && (
              <span className="inline-flex items-center px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 font-mono text-[11px]">
                {opportunity.targetPositions.slice(0, 3).join(' · ')}
                {opportunity.targetPositions.length > 3
                  ? ` +${opportunity.targetPositions.length - 3}`
                  : ''}
              </span>
            )}

            {socialUrl && (
              <a
                href={socialUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 transition-colors"
              >
                <Globe className="w-3 h-3 shrink-0" />
                <span>{socialLabel}</span>
                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              </a>
            )}
          </div>

          {/* Perks icons row (if any) */}
          {(opportunity.providesAccommodation ||
            opportunity.providesMeals ||
            opportunity.providesTransport) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              {opportunity.providesAccommodation && (
                <span className="inline-flex items-center gap-1">
                  <BedDouble className="w-3.5 h-3.5 text-emerald-600" />
                  {c.housing}
                </span>
              )}
              {opportunity.providesMeals && (
                <span className="inline-flex items-center gap-1">
                  <Utensils className="w-3.5 h-3.5 text-emerald-600" />
                  {c.meals}
                </span>
              )}
              {opportunity.providesTransport && (
                <span className="inline-flex items-center gap-1">
                  <Bus className="w-3.5 h-3.5 text-emerald-600" />
                  {c.transport}
                </span>
              )}
            </div>
          )}

          {/* Footer Status & CTA */}
          <div className="flex items-center justify-between gap-2 pt-1">
            {deadlineInfo.isExpired ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">
                <Clock className="w-3.5 h-3.5" />
                <span>{c.closed}</span>
              </span>
            ) : deadlineInfo.daysLeft !== null ? (
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  deadlineInfo.isUrgent ? 'text-amber-600' : 'text-emerald-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {deadlineInfo.daysLeft === 0
                    ? c.closesToday
                    : c.daysLeft.replace('{{n}}', String(deadlineInfo.daysLeft))}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <Clock className="w-3.5 h-3.5" />
                <span>{c.open}</span>
              </span>
            )}

            {isApplied ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{c.applied}</span>
              </span>
            ) : (
              <Link
                href={`/explore/${opportunity.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelect(opportunity);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-900 group-hover:bg-emerald-700 text-white text-xs font-bold transition-colors min-h-[40px]"
              >
                <span>{c.details}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
