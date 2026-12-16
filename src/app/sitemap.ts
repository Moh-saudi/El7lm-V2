import type { MetadataRoute } from 'next';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export const revalidate = 3600;

const BASE_URL = 'https://www.el7lm.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE_URL}/explore`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${BASE_URL}/nisr`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/clubs`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/academies`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/agents`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/coaches`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/tournaments`, lastModified: now, changeFrequency: 'daily', priority: 0.85 },
    { url: `${BASE_URL}/offices`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/platform`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/success-stories`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/careers`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const db = getSupabaseAdmin();

    const [{ data: opps }, { data: tournaments }] = await Promise.all([
      db
        .from('opportunities')
        .select('id, updatedAt, createdAt')
        .eq('isActive', true)
        .in('status', ['active', 'published'])
        .order('createdAt', { ascending: false })
        .limit(200),
      db
        .from('tournament_new')
        .select('slug, start_date')
        .not('slug', 'is', null)
        .limit(100),
    ]);

    const oppRoutes: MetadataRoute.Sitemap = (opps || [])
      .filter((row) => row?.id)
      .map((row) => ({
        url: `${BASE_URL}/explore/${encodeURIComponent(String(row.id))}`,
        lastModified: row.updatedAt
          ? new Date(String(row.updatedAt))
          : row.createdAt
            ? new Date(String(row.createdAt))
            : now,
        changeFrequency: 'daily',
        priority: 0.8,
      }));

    const tournamentRoutes: MetadataRoute.Sitemap = (tournaments || [])
      .filter((row) => row?.slug)
      .map((row) => ({
        url: `${BASE_URL}/tournaments/${encodeURIComponent(String(row.slug))}`,
        lastModified: row.start_date ? new Date(String(row.start_date)) : now,
        changeFrequency: 'weekly',
        priority: 0.75,
      }));

    return [...staticRoutes, ...oppRoutes, ...tournamentRoutes];
  } catch {
    return staticRoutes;
  }
}
