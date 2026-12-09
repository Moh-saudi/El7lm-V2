'use client';

import React, { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import { Building2, Compass } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { OpportunitiesExplorer } from '@/components/opportunities/OpportunitiesExplorer';

const EntitiesDirectory = dynamic(
  () => import('@/app/dashboard/player/search-opportunities/page'),
  {
    ssr: false,
    loading: () => (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    ),
  },
);

export default function DashboardExploreOpportunitiesPage() {
  const { locale, isRTL } = useTranslation();
  const [tab, setTab] = useState<'opportunities' | 'entities'>('opportunities');
  const isAr = locale.startsWith('ar');

  if (tab === 'entities') {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 pt-3">
          <button
            type="button"
            onClick={() => setTab('opportunities')}
            className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{isAr ? 'العودة إلى الفرص' : 'Back to Opportunities'}</span>
          </button>
        </div>
        <EntitiesDirectory />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      }
    >
      <OpportunitiesExplorer
        variant="dashboard"
        headerExtra={
          <button
            type="button"
            onClick={() => setTab('entities')}
            className="h-9 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5 text-slate-500" />
            <span>{isAr ? 'الأندية والوكلاء' : 'Clubs & Agents'}</span>
          </button>
        }
      />
    </Suspense>
  );
}
