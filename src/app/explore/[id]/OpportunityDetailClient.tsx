'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { WebsiteShell } from '@/components/website/WebsiteShell';
import { useAuth } from '@/lib/supabase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { getPlayerApplications } from '@/lib/supabase/opportunities';
import {
  GUEST_APPLIED_STORAGE_KEY,
  normalizeOpportunityRecord,
} from '@/components/opportunities/opportunity-utils';
import { OpportunityDossier } from '@/components/opportunities/OpportunityModals';
import { OpportunitiesAuthGate } from '@/components/opportunities/OpportunitiesAuthGate';

const BACK_COPY: Record<string, { back: string }> = {
  ar: { back: 'العودة إلى جميع الفرص' },
  en: { back: 'Back to all opportunities' },
  fr: { back: 'Retour aux opportunités' },
  es: { back: 'Volver a las oportunidades' },
  pt: { back: 'Voltar às oportunidades' },
};

export interface OpportunityDetailClientProps {
  initialOpportunity: Record<string, any>;
}

export function OpportunityDetailClient({ initialOpportunity }: OpportunityDetailClientProps) {
  const { locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();
  const [isApplied, setIsApplied] = useState(false);
  const [autoOpenApply, setAutoOpenApply] = useState(false);
  const [gateLocked, setGateLocked] = useState(false);

  const opportunity = normalizeOpportunityRecord(initialOpportunity, locale);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('apply') === '1') setAutoOpenApply(true);
    } catch {}
  }, []);

  useEffect(() => {
    if (!opportunity.id) return;
    let guestApplied = false;
    try {
      const raw = localStorage.getItem(GUEST_APPLIED_STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.includes(opportunity.id)) guestApplied = true;
      }
    } catch {}
    if (guestApplied) setIsApplied(true);

    if (!user?.id) return;
    getPlayerApplications(user.id)
      .then((apps) => {
        if (apps.some((a) => a.opportunityId === opportunity.id)) setIsApplied(true);
      })
      .catch(() => {});
  }, [user?.id, opportunity.id]);

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const copy = BACK_COPY[locale.slice(0, 2).toLowerCase()] || BACK_COPY.en;

  return (
    <WebsiteShell title={opportunity.title || 'El7lm'}>
      <OpportunitiesAuthGate
        active={false}
        locale={locale}
        isRTL={isRTL}
        onUnlockStateChange={setGateLocked}
      />

      <div
        dir={isRTL ? 'rtl' : 'ltr'}
        className={`bg-slate-50 py-3 pb-12 px-3 sm:px-4 transition-all duration-300 ${
          gateLocked ? 'blur-[3px] pointer-events-none select-none' : ''
        }`}
      >
        <div className="max-w-3xl mx-auto space-y-2.5">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600 hover:text-emerald-700 transition-colors py-1"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{copy.back}</span>
          </Link>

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
        </div>
      </div>
    </WebsiteShell>
  );
}
