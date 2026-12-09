'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, ArrowLeft, Compass } from 'lucide-react';
import { WebsiteShell } from '@/components/website/WebsiteShell';
import { useAuth } from '@/lib/supabase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { getPlayerApplications } from '@/lib/supabase/opportunities';
import { Opportunity } from '@/types/opportunities';
import { normalizeOpportunityRecord } from '@/components/opportunities/opportunity-utils';
import { OpportunityDossier } from '@/components/opportunities/OpportunityModals';

export default function OpportunityPublicDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';
  const { locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [isApplied, setIsApplied] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);

    const url = `/api/opportunities?id=${encodeURIComponent(id)}&locale=${encodeURIComponent(locale)}`;
    const fetcher = user ? authenticatedFetch(url) : fetch(url);

    fetcher
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        if (cancelled) return;
        const row = Array.isArray(json?.data) && json.data.length > 0 ? json.data[0] : null;
        setOpportunity(row ? normalizeOpportunityRecord(row, locale) : null);
      })
      .catch(() => {
        if (!cancelled) setOpportunity(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, locale, user]);

  useEffect(() => {
    if (!user?.id || !id) return;
    getPlayerApplications(user.id)
      .then((apps) => setIsApplied(apps.some((a) => a.opportunityId === id)))
      .catch(() => {});
  }, [user?.id, id]);

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const backLabel = locale.startsWith('ar') ? 'العودة إلى جميع الفرص' : 'Back to all opportunities';
  const notFoundTitle = locale.startsWith('ar')
    ? 'هذه الفرصة غير متاحة حالياً أو تم إغلاقها'
    : 'This opportunity is unavailable or has been closed';

  return (
    <WebsiteShell title={opportunity?.title || 'تفاصيل الفرصة'}>
      <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto space-y-5">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-600 hover:text-emerald-700 transition-colors min-h-[40px]"
          >
            <BackIcon className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>

          {loading ? (
            <div className="h-[460px] rounded-3xl bg-white border border-slate-200 animate-pulse" />
          ) : !opportunity ? (
            <div className="bg-white rounded-3xl border border-slate-200 py-20 px-6 text-center space-y-4">
              <Compass className="w-12 h-12 text-slate-300 mx-auto" />
              <h1 className="text-lg font-extrabold text-slate-900">{notFoundTitle}</h1>
              <Link
                href="/explore"
                className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors"
              >
                {backLabel}
              </Link>
            </div>
          ) : (
            <OpportunityDossier
              opportunity={opportunity}
              mode="page"
              locale={locale}
              isRTL={isRTL}
              user={user}
              userData={userData}
              isApplied={isApplied}
              onAppliedSuccess={() => setIsApplied(true)}
            />
          )}
        </div>
      </div>
    </WebsiteShell>
  );
}
