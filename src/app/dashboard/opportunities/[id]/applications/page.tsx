'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { getOpportunityById } from '@/lib/supabase/opportunities';
import { Opportunity } from '@/types/opportunities';
import { normalizeOpportunityRecord } from '@/components/opportunities/opportunity-utils';
import { OpportunityApplicationsView } from '@/components/opportunities/OpportunityApplicationsView';

export default function OpportunityApplicationsPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';
  const { user } = useAuth();
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);

  useEffect(() => {
    if (!id) return;
    getOpportunityById(id)
      .then((opp) => {
        if (opp) setOpportunity(normalizeOpportunityRecord(opp as any, 'ar'));
      })
      .catch(() => {});
  }, [id]);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 py-6 px-4 space-y-4">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/dashboard/opportunities"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-600 hover:text-emerald-700 min-h-[36px]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى إدارة فرصي</span>
        </Link>
      </div>

      <OpportunityApplicationsView
        opportunityId={id}
        opportunity={opportunity}
        reviewerId={user?.id || 'organizer'}
        mode="page"
      />
    </div>
  );
}
