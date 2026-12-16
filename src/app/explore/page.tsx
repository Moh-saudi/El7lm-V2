import React, { Suspense } from 'react';
import WebsiteShell from '@/components/website/WebsiteShell';
import { OpportunitiesExplorer } from '@/components/opportunities/OpportunitiesExplorer';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export const revalidate = 120;

const PUBLIC_EXPLORE_COLUMNS = [
  'id',
  'organizerId',
  'organizerName',
  'organizerType',
  'organizerAvatar',
  'title',
  'description',
  'opportunityType',
  'country',
  'city',
  'salary',
  'contractDuration',
  'requirements',
  'positions',
  'ageRange',
  'deadline',
  'ageMin',
  'ageMax',
  'applicationDeadline',
  'durationDays',
  'status',
  'isActive',
  'isFeatured',
  'viewCount',
  'currentApplicants',
  'maxApplicants',
  'tags',
  'metadata',
  'createdAt',
  'updatedAt',
].join(',');

async function getInitialPublicOpportunities(): Promise<Record<string, any>[]> {
  try {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('opportunities')
      .select(PUBLIC_EXPLORE_COLUMNS)
      .eq('status', 'active')
      .eq('isActive', true)
      .order('createdAt', { ascending: false, nullsFirst: false })
      .limit(50);

    if (error || !Array.isArray(data)) return [];
    return data.map((row: any) => ({
      ...(row.metadata && typeof row.metadata === 'object' ? row.metadata : {}),
      ...row,
    }));
  } catch {
    return [];
  }
}

export default async function PublicExploreOpportunitiesPage() {
  const initialOpportunities = await getInitialPublicOpportunities();

  return (
    <WebsiteShell title="الفرص والمعايشات الرياضية">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-700 border-t-transparent animate-spin" />
          </div>
        }
      >
        <OpportunitiesExplorer
          variant="public"
          initialOpportunities={initialOpportunities}
        />
      </Suspense>
    </WebsiteShell>
  );
}
