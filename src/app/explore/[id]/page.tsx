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
import {
  GUEST_APPLIED_STORAGE_KEY,
  normalizeOpportunityRecord,
} from '@/components/opportunities/opportunity-utils';
import { OpportunityDossier } from '@/components/opportunities/OpportunityModals';

const BACK_COPY: Record<string, { back: string; notFound: string }> = {
  ar: { back: 'العودة إلى جميع الفرص', notFound: 'هذه الفرصة غير متاحة حالياً أو تم إغلاقها' },
  en: { back: 'Back to all opportunities', notFound: 'This opportunity is unavailable or closed' },
  fr: { back: 'Retour aux opportunités', notFound: "Cette opportunité n'est plus disponible" },
  es: { back: 'Volver a las oportunidades', notFound: 'Esta oportunidad no está disponible' },
  pt: { back: 'Voltar às oportunidades', notFound: 'Esta oportunidade não está disponível' },
};

export default function OpportunityPublicDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';
  const { locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [isApplied, setIsApplied] = useState(false);
  const [autoOpenApply, setAutoOpenApply] = useState(false);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('apply') === '1') setAutoOpenApply(true);
    } catch {}
  }, []);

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
    if (!id) return;
    let guestApplied = false;
    try {
      const raw = localStorage.getItem(GUEST_APPLIED_STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.includes(id)) guestApplied = true;
      }
    } catch {}
    if (guestApplied) setIsApplied(true);

    if (!user?.id) return;
    getPlayerApplications(user.id)
      .then((apps) => {
        if (apps.some((a) => a.opportunityId === id)) setIsApplied(true);
      })
      .catch(() => {});
  }, [user?.id, id]);

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const copy = BACK_COPY[locale.slice(0, 2).toLowerCase()] || BACK_COPY.en;

  return (
    <WebsiteShell title={opportunity?.title || 'El7lm'}>
      <div dir={isRTL ? 'rtl' : 'ltr'} className="bg-slate-50 py-3 pb-12 px-3 sm:px-4">
        <div className="max-w-3xl mx-auto space-y-2.5">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600 hover:text-emerald-700 transition-colors py-1"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{copy.back}</span>
          </Link>

          {loading ? (
            <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : !opportunity ? (
            <div className="bg-white rounded-2xl border border-slate-200 py-14 px-6 text-center space-y-3">
              <Compass className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-base font-extrabold text-slate-900">{copy.notFound}</div>
              <Link
                href="/explore"
                className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
              >
                {copy.back}
              </Link>
            </div>
          ) : (
            <OpportunityDossier
              key={`${opportunity.id}_${autoOpenApply ? '1' : '0'}`}
              opportunity={opportunity}
              mode="page"
              locale={locale}
              isRTL={isRTL}
              user={user}
              userData={userData}
              isApplied={isApplied}
              defaultOpenApply={autoOpenApply}
              onAppliedSuccess={() => setIsApplied(true)}
            />
          )}
        </div>
      </div>
    </WebsiteShell>
  );
}
