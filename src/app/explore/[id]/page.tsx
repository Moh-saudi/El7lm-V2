import type { Metadata } from 'next';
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

async function getPublishedOpportunity(id: string): Promise<Record<string, any> | null> {
  if (!id || typeof id !== 'string') return null;

  const db = getSupabaseAdmin();
  const { data: row, error } = await db
    .from('opportunities')
    .select(PUBLIC_DETAIL_COLUMNS)
    .eq('id', id)
    .eq('status', 'active')
    .eq('isActive', true)
    .maybeSingle();

  if (error || !row) return null;

  const rawRow = row as Record<string, any>;
  return {
    ...(rawRow.metadata && typeof rawRow.metadata === 'object' ? rawRow.metadata : {}),
    ...rawRow,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const opp = await getPublishedOpportunity(id);
  const canonicalUrl = `https://www.el7lm.com/explore/${encodeURIComponent(id)}`;

  if (!opp) {
    return {
      title: 'الفرصة غير متاحة',
      robots: { index: false, follow: false },
    };
  }

  const title = String(opp.title || 'فرصة رياضية').trim();
  const rawDesc = String(opp.description || '').replace(/\s+/g, ' ').trim();
  const locationParts = [opp.city, opp.country, opp.organizerName].filter(Boolean).join(' · ');
  const fullDesc =
    rawDesc ||
    `${title}${locationParts ? ` — ${locationParts}` : ''} عبر منصة الحلم El7lm.`;
  const description =
    fullDesc.length > 155
      ? `${fullDesc.slice(0, fullDesc.lastIndexOf(' ', 155) > 80 ? fullDesc.lastIndexOf(' ', 155) : 155).trim()}…`
      : fullDesc;

  const candidateImage = [
    opp.coverImage,
    opp.promoImage,
    opp.image,
    opp.bannerImage,
    opp.organizerLogo,
  ].find((v) => typeof v === 'string' && v.trim().length > 0) as string | undefined;

  const ogImage = candidateImage
    ? candidateImage.startsWith('http://') || candidateImage.startsWith('https://')
      ? candidateImage
      : `https://www.el7lm.com${candidateImage.startsWith('/') ? '' : '/'}${candidateImage}`
    : 'https://www.el7lm.com/assets/img/logo-emblem.png';

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | El7lm`,
      description,
      url: canonicalUrl,
      siteName: 'El7lm',
      type: 'article',
      images: [{ url: ogImage, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | El7lm`,
      description,
      images: [ogImage],
    },
  };
}

export default async function OpportunityPublicDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const merged = await getPublishedOpportunity(id);

  if (!merged) {
    notFound();
  }

  return <OpportunityDetailClient initialOpportunity={merged} />;
}
