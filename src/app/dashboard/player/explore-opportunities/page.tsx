'use client';

import React, { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import { Compass, Building2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { OpportunitiesExplorer } from '@/components/opportunities/OpportunitiesExplorer';

const EntitiesDirectory = dynamic(
  () => import('@/app/dashboard/player/search-opportunities/page'),
  {
    ssr: false,
    loading: () => (
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    ),
  },
);

export default function DashboardExploreOpportunitiesPage() {
  const { locale, isRTL } = useTranslation();
  const [tab, setTab] = useState<'opportunities' | 'entities'>('opportunities');
  const isAr = locale.startsWith('ar');

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
        <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('opportunities')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-colors ${
              tab === 'opportunities'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>{isAr ? 'الفرص والبطولات المتاحة' : 'Active Opportunities'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('entities')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-colors ${
              tab === 'entities'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{isAr ? 'دليل الأندية والوكلاء' : 'Clubs & Agents Directory'}</span>
          </button>
        </div>
      </div>

      {tab === 'opportunities' ? (
        <Suspense
          fallback={
            <div className="max-w-6xl mx-auto px-6 py-8">
              <div className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            </div>
          }
        >
          <OpportunitiesExplorer variant="dashboard" />
        </Suspense>
      ) : (
        <EntitiesDirectory />
      )}
    </div>
  );
}
