import React from 'react';
import { notFound } from 'next/navigation';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { OpportunityDetailClient } from './OpportunityDetailClient';

export const dynamic = 'force-dynamic';

const PUBLIC_DETAIL_COLUMNS = [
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

export default async function OpportunityPublicDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!id || typeof id !== 'string') {
    notFound();
  }

  const db = getSupabaseAdmin();
  const { data: row, error } = await db
    .from('opportunities')
    .select(PUBLIC_DETAIL_COLUMNS)
    .eq('id', id)
    .eq('status', 'active')
    .eq('isActive', true)
    .maybeSingle();

  if (error || !row) {
    notFound();
  }

  const rawRow = row as Record<string, any>;
  const merged = {
    ...(rawRow.metadata && typeof rawRow.metadata === 'object' ? rawRow.metadata : {}),
    ...rawRow,
  };

  return <OpportunityDetailClient initialOpportunity={merged} />;
}
