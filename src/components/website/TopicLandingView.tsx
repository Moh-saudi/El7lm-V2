'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Compass,
  Globe2,
  GraduationCap,
  MapPin,
  Phone,
  Shield,
  Sparkles,
} from 'lucide-react';
import StoreBadges from '@/components/website/StoreBadges';
import { WebsiteShell } from '@/components/website/WebsiteShell';
import { useTranslation } from '@/lib/i18n';
import { getTranslation, LANGUAGES, type SupportedLang } from '@/lib/website-i18n';

export type WebsiteTopic =
  | 'nisr'
  | 'clubs'
  | 'academies'
  | 'coaches'
  | 'agents'
  | 'offices';

const OFFICE_ROWS = [
  { id: 'qa', hq: true, countryKey: 'co_qa', cityKey: 'ci_qa', addrKey: 'ad_qa', phone: '+974 7054 2458', wa: '97470542458' },
  { id: 'eg', hq: false, countryKey: 'co_eg', cityKey: 'ci_eg', addrKey: 'ad_eg', phone: '+20 101 779 9580', wa: '201017799580' },
  { id: 'sa', hq: false, countryKey: 'co_sa', cityKey: 'ci_sa', addrKey: 'ad_sa', phone: '+974 7054 2458', wa: '97470542458' },
  { id: 'ma', hq: false, countryKey: 'co_ma', cityKey: 'ci_ma', addrKey: 'ad_ma', phone: '+974 7054 2458', wa: '97470542458' },
  { id: 'pt', hq: false, countryKey: 'co_pt', cityKey: 'ci_pt', addrKey: 'ad_pt', phone: '+974 7054 2458', wa: '97470542458' },
  { id: 'es', hq: false, countryKey: 'co_es', cityKey: 'ci_es', addrKey: 'ad_es', phone: '+974 7054 2458', wa: '97470542458' },
  { id: 'sn', hq: false, countryKey: 'co_sn', cityKey: 'ci_sn', addrKey: 'ad_sn', phone: '+974 7054 2458', wa: '97470542458' },
] as const;

const TOPIC_META: Record<
  WebsiteTopic,
  {
    registerRole?: string;
    titleKey: string;
    bodyKey: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  nisr: {
    registerRole: 'player',
    titleKey: 'na_h',
    bodyKey: 'na_p',
    Icon: Sparkles,
  },
  clubs: {
    registerRole: 'club',
    titleKey: 'v2',
    bodyKey: 'pb_clubs',
    Icon: Shield,
  },
  academies: {
    registerRole: 'academy',
    titleKey: 'v3',
    bodyKey: 'pb_academies',
    Icon: GraduationCap,
  },
  coaches: {
    registerRole: 'trainer',
    titleKey: 'v4',
    bodyKey: 'pb_coaches',
    Icon: ClipboardList,
  },
  agents: {
    registerRole: 'agent',
    titleKey: 'v5',
    bodyKey: 'pb_agents',
    Icon: Briefcase,
  },
  offices: {
    titleKey: 'of_h',
    bodyKey: 'of_p',
    Icon: Globe2,
  },
};

interface TopicLandingViewProps {
  topic: WebsiteTopic;
  seoHeadline?: string;
  highlights?: Array<{ title: string; detail: string }>;
}

export default function TopicLandingView({
  topic,
  seoHeadline,
  highlights = [],
}: TopicLandingViewProps) {
  const { locale, isRTL } = useTranslation();
  const lang = ((locale as SupportedLang) || 'ar');
  const foundIdx = LANGUAGES.findIndex((item) => item.code === lang);
  const langIdx = foundIdx >= 0 ? foundIdx : 1;
  const tw = (key: string, fallback = '') => getTranslation(key, langIdx, fallback);

  const meta = TOPIC_META[topic];
  const Icon = meta.Icon;
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const heading = seoHeadline || tw(meta.titleKey);
  const body = tw(meta.bodyKey);

  return (
    <WebsiteShell title={heading}>
      <div className="min-h-screen bg-[#f4f6f9] pt-24 pb-16 px-4 sm:px-6" dir={isRTL ? 'rtl' : 'ltr'}>
        <article className="max-w-5xl mx-auto">
          <div className="mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0b1426] transition-colors"
            >
              <BackArrow className="w-3.5 h-3.5" />
              <span>{tw('pg_b')}</span>
            </Link>
          </div>

          {/* Hero Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="bg-[#0b1426] text-white p-7 sm:p-10 relative overflow-hidden">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold mb-4">
                <Icon className="w-3.5 h-3.5" />
                <span>{topic === 'nisr' ? tw('na_lbl') : tw('pg_l')}</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight max-w-3xl">
                {heading}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
                {body}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                >
                  <Compass className="w-4 h-4" />
                  <span>{tw('v1')}</span>
                </Link>

                {meta.registerRole && (
                  <Link
                    href={`/auth/register?role=${meta.registerRole}`}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition-colors"
                  >
                    <Award className="w-4 h-4 text-emerald-400" />
                    <span>{tw('join_now')}</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Topic-specific Content */}
            <div className="p-6 sm:p-10 space-y-8">
              {topic === 'nisr' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex flex-wrap gap-2">
                      {[tw('c1'), tw('c2'), tw('c3')].map((chip, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {chip}
                        </span>
                      ))}
                    </div>

                    <div className="pt-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        {tw('na_l')}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                        {['العربية', 'English', 'Français', 'Español', 'Português'].map((l) => (
                          <span key={l} className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 font-medium">
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        {tw('na_d')}
                      </p>
                      <StoreBadges soonLabel={tw('soon')} />
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex justify-center">
                    <img
                      src="/assets/img/nisr-app-screen.jpg"
                      alt={tw('app_alt')}
                      className="w-full max-w-[260px] rounded-3xl border-[6px] border-[#0b1426] shadow-xl object-contain"
                    />
                  </div>
                </div>
              )}

              {topic === 'offices' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {OFFICE_ROWS.map((office) => (
                    <div
                      key={office.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <Building2 className="w-4 h-4 text-emerald-600" />
                          {tw(office.countryKey)} · {tw(office.cityKey)}
                        </span>
                        {office.hq && (
                          <span className="px-2 py-0.5 rounded-full bg-[#0b1426] text-emerald-400 text-[10px] font-bold">
                            {tw('hqtag')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{tw(office.addrKey)}</span>
                      </p>
                      <a
                        href={`https://wa.me/${office.wa}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 pt-1"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{office.phone}</span>
                      </a>
                    </div>
                  ))}
                </div>
              )}

              {highlights.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {highlights.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
                    >
                      <h2 className="text-sm font-bold text-slate-900 mb-1.5">{item.title}</h2>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  El7lm Sports Platform · {locale === 'ar' ? 'الدوحة، قطر' : 'Doha, Qatar'} · info@el7lm.com
                </p>
                <a
                  href="https://wa.me/97470542458"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{tw('pg_c')} (+974 7054 2458)</span>
                </a>
              </div>
            </div>
          </div>
        </article>
      </div>
    </WebsiteShell>
  );
}
