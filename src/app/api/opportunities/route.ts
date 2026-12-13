/**
 * Opportunities API — uses admin client to bypass RLS
 */
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeUser } from '@/lib/api/user-auth';
import { translateOpportunityFields } from '@/lib/services/translation-service';
import { getCountryMatchVariants } from '@/components/opportunities/countries';
import {
  OpportunityValidationError,
  isValidOpportunityTypeValue,
  sanitizeOpportunityPayload,
} from '@/lib/opportunities/sanitize';

// الأعمدة الموجودة فعلاً في الجدول
const DB_COLUMNS = new Set([
  'id', 'organizerId', 'organizerName', 'organizerType', 'organizerAvatar',
  'title', 'description', 'opportunityType', 'country', 'city', 'salary',
  'contractDuration', 'requirements', 'positions', 'ageRange', 'deadline',
  'status', 'isActive', 'isFeatured', 'viewCount', 'currentApplicants',
  'maxApplicants', 'tags', 'metadata', 'createdAt', 'updatedAt',
  'ageMax', 'ageMin', 'applicationDeadline', 'durationDays',
]);

function buildPayload(data: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const metadata: Record<string, unknown> = (data.metadata as Record<string, unknown>) || {};

  for (const [key, value] of Object.entries(data)) {
    if (key === 'metadata') continue;
    if (DB_COLUMNS.has(key)) {
      payload[key] = value;
    } else {
      // تحويل targetPositions → positions
      if (key === 'targetPositions') {
        payload['positions'] = value;
      } else {
        metadata[key] = value;
      }
    }
  }

  if (Object.keys(metadata).length > 0) {
    payload['metadata'] = metadata;
  }

  return payload;
}

const PUBLIC_COLUMNS = [
  'id', 'organizerId', 'organizerName', 'organizerType', 'organizerAvatar',
  'title', 'description', 'opportunityType', 'country', 'city', 'salary',
  'contractDuration', 'requirements', 'positions', 'ageRange', 'deadline',
  'ageMin', 'ageMax', 'applicationDeadline', 'durationDays',
  'status', 'isActive', 'isFeatured', 'viewCount', 'currentApplicants',
  'maxApplicants', 'tags', 'metadata', 'createdAt'
].join(',');

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const organizerId = searchParams.get('organizerId');
  const explore = searchParams.get('explore') === 'true';
  const status = searchParams.get('status');
  const type = searchParams.get('type');
  const country = searchParams.get('country');
  const id = searchParams.get('id');
  const targetLang = (searchParams.get('locale') || searchParams.get('lang') || request.headers.get('accept-language')?.slice(0, 2) || '').toLowerCase();

  // Safe pagination
  const limitParam = parseInt(searchParams.get('limit') || '30', 10);
  const limit = Math.min(Math.max(isNaN(limitParam) ? 30 : limitParam, 1), 50);
  const offsetParam = parseInt(searchParams.get('offset') || '0', 10);
  const offset = Math.max(isNaN(offsetParam) ? 0 : offsetParam, 0);

  try {
    const db = getSupabaseAdmin();
    let query = db.from('opportunities').select(PUBLIC_COLUMNS);

    if (id) {
      // Public detail lookup: strictly active + published only (draft/hidden NEVER returned)
      query = query.eq('id', id).eq('status', 'active').eq('isActive', true) as typeof query;
    } else if (explore || !organizerId) {
      // Public explore: only active opportunities
      query = query.eq('status', 'active').eq('isActive', true) as typeof query;
    } else if (organizerId) {
      // Organizer view: if requesting non-active status, verify caller authorization
      let isOwnerOrAdmin = false;
      try {
        const auth = await authorizeUser(request);
        if (auth.ok && (auth.user.id === organizerId || (auth.user as any).accountType === 'admin')) {
          isOwnerOrAdmin = true;
        }
      } catch {
        // Not authenticated
      }

      query = query.eq('organizerId', organizerId) as typeof query;
      if (isOwnerOrAdmin && status) {
        query = query.eq('status', status) as typeof query;
      } else {
        query = query.eq('status', 'active').eq('isActive', true) as typeof query;
      }
    }

    if (type) {
      if (!isValidOpportunityTypeValue(type)) {
        return NextResponse.json(
          { error: 'Invalid opportunityType', data: [] },
          { status: 400 },
        );
      }
      query = query.eq('opportunityType', type) as typeof query;
    }
    if (country) {
      const variants = getCountryMatchVariants(country);
      if (variants.length > 0) {
        query = query.in('country', variants) as typeof query;
      } else {
        query = query.eq('country', country) as typeof query;
      }
    }

    // Apply ordering and pagination limit
    const { data, error } = await query
      .order('createdAt', { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[/api/opportunities GET] error:', error);
      if (explore && !id) {
        return NextResponse.json({ data: [] });
      }
      return NextResponse.json({ error: error.message, code: error.code }, { status: 500 });
    }

    // دمج metadata مع root لتوافق الـ UI وتطبيق الترجمة المطلوبة
    const merged = (data ?? []).map((row: any) => {
      const item = { ...(row.metadata || {}), ...row };
      if (targetLang && targetLang !== 'ar' && item.translations) {
        const tr = item.translations[targetLang] || item.translations['en'];
        if (tr) {
          if (tr.title) item.title = tr.title;
          if (tr.description) item.description = tr.description;
          if (tr.requirements) item.requirements = tr.requirements;
        }
      }
      return item;
    });

    if (id && merged.length === 0) {
      return NextResponse.json(
        { error: 'Opportunity not found', data: [] },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const cacheHeaders = id
      ? { 'Cache-Control': 'no-store' }
      : explore
        ? { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' }
        : { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' };

    return NextResponse.json(
      { data: merged, pagination: { limit, offset, count: merged.length } },
      { headers: cacheHeaders }
    );
  } catch (err: any) {
    if (explore) {
      return NextResponse.json({ data: [] });
    }
    console.error('[/api/opportunities] unexpected error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authorization = await authorizeUser(request);
  if (!authorization.ok) return authorization.response;
  try {
    const rawBody = await request.json();
    const body = sanitizeOpportunityPayload(rawBody, { isPatch: false });
    const db = getSupabaseAdmin();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    // Auto-generate translations for non-Arabic locales
    let translations = (body.metadata as any)?.translations || body.translations;
    if (!translations && body.title) {
      try {
        translations = await translateOpportunityFields(
          String(body.title),
          body.description ? String(body.description) : undefined,
          body.requirements ? String(body.requirements) : undefined,
        );
      } catch (tErr) {
        console.warn('[/api/opportunities POST] auto-translate error:', tErr);
      }
    }

    const metadata = {
      ...((body.metadata as Record<string, unknown>) || {}),
      ...(translations ? { translations } : {}),
    };

    const raw = {
      id,
      ...body,
      metadata,
      organizerId: authorization.user.id,
      currentApplicants: 0,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const payload = buildPayload(raw);
    const { error } = await db.from('opportunities').insert(payload);
    if (error) {
      console.error('[/api/opportunities POST] Supabase error:', JSON.stringify(error));
      return NextResponse.json({ error: error.message, code: error.code, hint: error.hint }, { status: 500 });
    }
    return NextResponse.json({ id });
  } catch (err: any) {
    const status = err instanceof OpportunityValidationError ? err.status : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function PATCH(request: NextRequest) {
  const authorization = await authorizeUser(request);
  if (!authorization.ok) return authorization.response;
  try {
    const { id, organizerId: _ignoredOrganizerId, ...rawUpdates } = await request.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const updates = sanitizeOpportunityPayload(rawUpdates, { isPatch: true });
    const db = getSupabaseAdmin();

    const { data: existingRow } = await db
      .from('opportunities')
      .select('organizerId, metadata, title, description, requirements')
      .eq('id', id)
      .maybeSingle();

    if (!existingRow || existingRow.organizerId !== authorization.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existingMeta =
      existingRow.metadata && typeof existingRow.metadata === 'object'
        ? (existingRow.metadata as Record<string, unknown>)
        : {};

    // Auto-generate translations if title/description changed
    let translations = (updates.metadata as any)?.translations || updates.translations;
    const textChanged =
      ('title' in updates && updates.title !== existingRow.title) ||
      ('description' in updates && updates.description !== existingRow.description) ||
      ('requirements' in updates && updates.requirements !== existingRow.requirements);

    if (!translations && textChanged) {
      try {
        translations = await translateOpportunityFields(
          String(updates.title ?? existingRow.title ?? ''),
          String(updates.description ?? existingRow.description ?? ''),
          String(updates.requirements ?? existingRow.requirements ?? ''),
        );
      } catch (tErr) {
        console.warn('[/api/opportunities PATCH] auto-translate error:', tErr);
      }
    }

    const metadata = {
      ...existingMeta,
      ...(updates.metadata && typeof updates.metadata === 'object' ? (updates.metadata as Record<string, unknown>) : {}),
      ...(translations ? { translations } : {}),
    };

    const payload = buildPayload({ ...updates, metadata, updatedAt: new Date().toISOString() });
    const { error } = await db
      .from('opportunities')
      .update(payload)
      .eq('id', id)
      .eq('organizerId', authorization.user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    const status = err instanceof OpportunityValidationError ? err.status : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function DELETE(request: NextRequest) {
  const authorization = await authorizeUser(request);
  if (!authorization.ok) return authorization.response;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('opportunities')
      .delete()
      .eq('id', id)
      .eq('organizerId', authorization.user.id)
      .select('id');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data?.length) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
