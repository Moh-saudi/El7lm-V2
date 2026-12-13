import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeAdmin } from '@/lib/api/admin-auth';
import { checkResendEmailStatus } from '@/lib/email/sender';

export const maxDuration = 60;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const TERMINAL_STATUSES = new Set(['delivered', 'bounced', 'complained']);

function mapLastEventToStatus(lastEvent: string | null): string {
  if (!lastEvent) return 'sent';
  if (lastEvent === 'delivery_delayed') return 'delayed';
  return lastEvent;
}

async function handleStatusQuery(request: NextRequest, syncWithResend: boolean) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) {
    return 'response' in auth
      ? auth.response
      : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getSupabaseAdmin();
  const typeFilter = request.nextUrl.searchParams.get('type') || 'all';

  let query = db
    .from('email_logs')
    .select('id, to, subject, type, status, sentAt, error, resendId, userName, metadata')
    .order('sentAt', { ascending: false })
    .limit(40);

  if (typeFilter !== 'all') {
    query = query.eq('type', typeFilter);
  } else {
    query = query.in('type', [
      'opportunity-confirmation',
      'daily-digest',
      'marketing',
      'notification',
      'verification',
      'system',
    ]);
  }

  const { data: rows, error } = await query;
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const items = (rows || []) as Array<Record<string, any>>;
  let checkedCount = 0;

  if (syncWithResend) {
    const toCheck = items
      .filter((r) => {
        if (!r.resendId || r.status !== 'success') return false;
        const current = String(r.metadata?.deliveryStatus || '').toLowerCase();
        return !TERMINAL_STATUSES.has(current);
      })
      .slice(0, 15);

    for (let i = 0; i < toCheck.length; i += 1) {
      const row = toCheck[i];
      const check = await checkResendEmailStatus(String(row.resendId));
      if (check.ok && check.lastEvent) {
        checkedCount += 1;
        const mapped = mapLastEventToStatus(check.lastEvent);
        const existingMeta =
          row.metadata && typeof row.metadata === 'object' ? row.metadata : {};
        const nextDeliveryStatus =
          (mapped === 'opened' || mapped === 'clicked') &&
          existingMeta.deliveryStatus === 'delivered'
            ? 'delivered'
            : mapped;

        const nextMeta = {
          ...existingMeta,
          deliveryStatus: nextDeliveryStatus,
          lastEvent: check.lastEvent,
          checkedAt: new Date().toISOString(),
        };

        await db.from('email_logs').update({ metadata: nextMeta }).eq('id', row.id);
        row.metadata = nextMeta;
      }
      if (i < toCheck.length - 1) {
        await sleep(550);
      }
    }
  }

  const summary = {
    total: items.length,
    delivered: 0,
    sent: 0,
    delayed: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
  };

  for (const row of items) {
    if (row.status === 'failed') {
      summary.failed += 1;
      continue;
    }
    const ds = String(row.metadata?.deliveryStatus || 'sent').toLowerCase();
    if (ds === 'delivered' || ds === 'opened' || ds === 'clicked') summary.delivered += 1;
    else if (ds === 'bounced') summary.bounced += 1;
    else if (ds === 'complained') summary.complained += 1;
    else if (ds === 'delayed') summary.delayed += 1;
    else summary.sent += 1;
  }

  return NextResponse.json({
    ok: true,
    checkedCount,
    summary,
    items: items.slice(0, 20).map((r) => ({
      id: r.id,
      to: r.to,
      subject: r.subject,
      type: r.type,
      status: r.status,
      resendId: r.resendId || null,
      sentAt: r.sentAt,
      deliveryStatus:
        r.status === 'failed'
          ? 'failed'
          : String(r.metadata?.deliveryStatus || 'sent').toLowerCase(),
      lastEvent: r.metadata?.lastEvent || null,
      error: r.error || r.metadata?.bounceReason || null,
    })),
  });
}

export async function GET(request: NextRequest) {
  const sync = request.nextUrl.searchParams.get('sync') === '1';
  return handleStatusQuery(request, sync);
}

export async function POST(request: NextRequest) {
  return handleStatusQuery(request, true);
}
