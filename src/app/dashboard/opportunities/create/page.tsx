'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { getOpportunityById } from '@/lib/supabase/opportunities';
import { Opportunity, OrganizerType } from '@/types/opportunities';
import { normalizeOpportunityRecord } from '@/components/opportunities/opportunity-utils';
import { OpportunityEditor } from '@/components/opportunities/OpportunityEditor';

function OrganizerEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const { user, userData } = useAuth();

  const [initialOpp, setInitialOpp] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(Boolean(editId));

  useEffect(() => {
    if (!editId) return;
    setLoading(true);
    getOpportunityById(editId)
      .then((opp) => {
        if (opp) setInitialOpp(normalizeOpportunityRecord(opp as any, 'ar'));
      })
      .finally(() => setLoading(false));
  }, [editId]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }

  const u = (userData || {}) as Record<string, any>;
  const organizerName =
    u.club_name || u.academy_name || u.full_name || u.name || 'منظم معتمد';
  const organizerType = (u.accountType || 'club') as OrganizerType;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <OpportunityEditor
        role="organizer"
        mode="page"
        initialOpportunity={initialOpp}
        defaultOrganizer={{
          id: user.id,
          name: organizerName,
          type: organizerType,
        }}
        onCancel={() => router.push('/dashboard/opportunities')}
        onSaved={() => router.push('/dashboard/opportunities')}
      />
    </div>
  );
}

export default function OrganizerCreateOrEditOpportunityPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        </div>
      }
    >
      <OrganizerEditorContent />
    </Suspense>
  );
}
