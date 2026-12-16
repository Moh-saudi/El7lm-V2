import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeAdmin } from '@/lib/api/admin-auth';
import { isRealEmail, sendEmail } from '@/lib/email/sender';
import {
  buildUnsubscribeUrl,
  DailyDigestOpportunityItem,
  generateDailyDigestEmail,
} from '@/lib/email/opportunity-emails';
import {
  formatFeeBadge,
  formatShortDate,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
} from '@/components/opportunities/opportunity-utils';
import { getCountryDisplayName } from '@/components/opportunities/countries';

export const maxDuration = 60;

async function isAuthorized(request: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Vercel Cron invokes GET with User-Agent: vercel-cron/1.0 and x-vercel-cron-schedule (or x-vercel-cron: 1)
  const ua = request.headers.get('user-agent') || '';
  const hasVercelSchedule = Boolean(request.headers.get('x-vercel-cron-schedule'));
  if (!cronSecret && ((request.headers.get('x-vercel-cron') === '1') || (hasVercelSchedule && ua.includes('vercel-cron')))) {
    return true;
  }

  const adminAuth = await authorizeAdmin(request);
  return Boolean(adminAuth.ok);
}

function isBasicEmailSyntax(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim().toLowerCase());
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function runDailyDigest(params: {
  testEmail?: string;
  dryRun?: boolean;
  limit?: number;
}) {
  const db = getSupabaseAdmin();
  const digestDate = new Date().toISOString().slice(0, 10);
  const clampedLimit = Math.min(95, Math.max(1, Number(params.limit) || 80));

  // 1. Fetch active published opportunities (featured & latest first)
  const { data: oppRows, error: oppErr } = await db
    .from('opportunities')
    .select(
      'id, title, organizerName, opportunityType, country, city, applicationDeadline, deadline, isFeatured, createdAt, status, isActive, metadata',
    )
    .eq('status', 'active')
    .eq('isActive', true)
    .order('isFeatured', { ascending: false })
    .order('createdAt', { ascending: false })
    .limit(6);

  if (oppErr) {
    return NextResponse.json({ success: false, error: oppErr.message }, { status: 500 });
  }

  const digestOpps: DailyDigestOpportunityItem[] = (oppRows || []).map((raw: Record<string, any>) => {
    const opp = normalizeOpportunityRecord(raw, 'ar');
    return {
      id: opp.id,
      title: opp.title,
      organizerName: opp.organizerName,
      countryLabel: getCountryDisplayName(opp.countryCode || opp.country, 'ar') || 'دولي',
      countryCode: opp.countryCode || undefined,
      city: opp.city || undefined,
      typeLabel: getOpportunityTypeLabel(opp.opportunityType, 'ar'),
      feeText: formatFeeBadge(opp, 'ar').shortText,
      deadlineText: opp.applicationDeadline
        ? formatShortDate(opp.applicationDeadline, 'ar')
        : undefined,
      coverImage: opp.coverImage || null,
      organizerLogo: opp.organizerLogo || null,
      url: `https://www.el7lm.com/explore/${opp.id}`,
    };
  });

  if (digestOpps.length === 0) {
    return NextResponse.json({
      success: true,
      digestDate,
      skipped: 'no_active_opportunities',
      opportunitiesCount: 0,
      sent: 0,
    });
  }

  // 2. Single Test Email mode (allows admin self-test e.g. info@el7lm.com)
  if (params.testEmail) {
    const targetEmail = params.testEmail.trim().toLowerCase();
    if (!isBasicEmailSyntax(targetEmail)) {
      return NextResponse.json(
        { success: false, error: 'صيغة البريد الإلكتروني غير صحيحة' },
        { status: 400 },
      );
    }

    const unsubscribeUrl = buildUnsubscribeUrl(targetEmail);
    const { subject, html, text } = generateDailyDigestEmail({
      recipientName: 'فريق منصة الحلم',
      opportunities: digestOpps,
      unsubscribeUrl,
    });

    const res = await sendEmail({
      to: targetEmail,
      subject,
      html,
      text,
      type: 'daily-digest',
      userName: 'Test Digest',
      headers: {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
      metadata: {
        source: 'daily-opportunities-digest-test',
        digestDate,
        deliveryStatus: 'sent',
        opportunitiesCount: digestOpps.length,
      },
    });

    return NextResponse.json({
      success: res.success,
      mode: 'test',
      digestDate,
      to: targetEmail,
      resendId: res.id || null,
      logId: res.logId || null,
      error: res.error?.message || null,
      opportunitiesCount: digestOpps.length,
    });
  }

  // 3. Collect verified real email recipients (applicants prioritized first, then players & users)
  const recipientsMap = new Map<
    string,
    { email: string; name: string; userId?: string; priority: number }
  >();

  const [{ data: appRows }, { data: playerRows }, { data: userRows }] = await Promise.all([
    db.from('opportunity_applications').select('playerId, playerName, customAnswers').limit(2000),
    db.from('players').select('id, uid, email, full_name, name').limit(3000),
    db.from('users').select('id, email, full_name, name').limit(3000),
  ]);

  for (const row of (appRows || []) as Array<Record<string, any>>) {
    const email = String(row.customAnswers?._playerEmail || '')
      .trim()
      .toLowerCase();
    if (!isRealEmail(email)) continue;
    if (!recipientsMap.has(email)) {
      recipientsMap.set(email, {
        email,
        name: String(row.playerName || '').trim() || 'كابتن',
        userId: row.playerId ? String(row.playerId) : undefined,
        priority: 1,
      });
    }
  }

  for (const row of (playerRows || []) as Array<Record<string, any>>) {
    const email = String(row.email || '').trim().toLowerCase();
    if (!isRealEmail(email)) continue;
    if (!recipientsMap.has(email)) {
      recipientsMap.set(email, {
        email,
        name: String(row.full_name || row.name || '').trim() || 'كابتن',
        userId: String(row.uid || row.id || '') || undefined,
        priority: 2,
      });
    }
  }

  for (const row of (userRows || []) as Array<Record<string, any>>) {
    const email = String(row.email || '').trim().toLowerCase();
    if (!isRealEmail(email)) continue;
    if (!recipientsMap.has(email)) {
      recipientsMap.set(email, {
        email,
        name: String(row.full_name || row.name || '').trim() || 'كابتن',
        userId: row.id ? String(row.id) : undefined,
        priority: 3,
      });
    }
  }

  // 4. Filter out unsubscribed, bounced/complained, and already-sent-today recipients
  const startOfUtcDayMs = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
  );

  const [{ data: unsubLogs }, { data: digestLogs }, { data: recentLogs }] = await Promise.all([
    db.from('email_logs').select('to').eq('type', 'unsubscribe').limit(2000),
    db
      .from('email_logs')
      .select('to, status, sentAt, metadata')
      .eq('type', 'daily-digest')
      .gte('sentAt', startOfUtcDayMs)
      .limit(1000),
    db
      .from('email_logs')
      .select('to, metadata')
      .not('metadata', 'is', null)
      .order('sentAt', { ascending: false })
      .limit(2000),
  ]);

  const unsubscribedSet = new Set<string>(
    (unsubLogs || []).map((r: any) => String(r.to || '').trim().toLowerCase()).filter(Boolean),
  );

  const bouncedSet = new Set<string>();
  const lastDigestSentMap = new Map<string, number>();
  for (const r of (recentLogs || []) as Array<Record<string, any>>) {
    const em = String(r.to || '').trim().toLowerCase();
    if (!em) continue;
    const ds = String(r.metadata?.deliveryStatus || '').toLowerCase();
    if (ds === 'bounced' || ds === 'complained') {
      bouncedSet.add(em);
    }
    if (r.metadata?.source === 'daily-opportunities-digest' && typeof r.sentAt === 'number') {
      const prev = lastDigestSentMap.get(em) || 0;
      if (r.sentAt > prev) lastDigestSentMap.set(em, r.sentAt);
    }
  }

  const sentTodaySet = new Set<string>();
  for (const r of (digestLogs || []) as Array<Record<string, any>>) {
    if (r.status === 'success' && r.metadata?.source === 'daily-opportunities-digest') {
      const em = String(r.to || '').trim().toLowerCase();
      if (em) sentTodaySet.add(em);
    }
  }

  let skippedSuppressed = 0;
  let skippedAlreadySent = 0;

  // Fair rotation: prioritize never-sent first, then oldest sent, then applicants before passive profiles
  const eligible = Array.from(recipientsMap.values())
    .filter((rec) => {
      if (unsubscribedSet.has(rec.email) || bouncedSet.has(rec.email)) {
        skippedSuppressed += 1;
        return false;
      }
      if (sentTodaySet.has(rec.email)) {
        skippedAlreadySent += 1;
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const lastA = lastDigestSentMap.get(a.email) || 0;
      const lastB = lastDigestSentMap.get(b.email) || 0;
      if (lastA !== lastB) return lastA - lastB;
      return a.priority - b.priority;
    });

  const targets = eligible.slice(0, clampedLimit);

  if (params.dryRun) {
    return NextResponse.json({
      success: true,
      dryRun: true,
      digestDate,
      opportunitiesCount: digestOpps.length,
      totalCandidates: recipientsMap.size,
      skippedSuppressed,
      skippedAlreadySent,
      totalEligible: eligible.length,
      wouldSend: targets.length,
      sampleRecipients: targets.slice(0, 5).map((t) => ({
        email: t.email,
        name: t.name,
        source: t.priority === 1 ? 'applicant' : t.priority === 2 ? 'player' : 'user',
      })),
    });
  }

  // 5. Send sequentially with 550ms pacing to respect Resend 2 req/sec limit
  let sent = 0;
  let failed = 0;
  const resendIds: string[] = [];

  for (let i = 0; i < targets.length; i += 1) {
    const recipient = targets[i];
    const unsubscribeUrl = buildUnsubscribeUrl(recipient.email);
    const { subject, html, text } = generateDailyDigestEmail({
      recipientName: recipient.name,
      opportunities: digestOpps,
      unsubscribeUrl,
    });

    const result = await sendEmail({
      to: recipient.email,
      subject,
      html,
      text,
      type: 'daily-digest',
      userId: recipient.userId,
      userName: recipient.name,
      headers: {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
      metadata: {
        source: 'daily-opportunities-digest',
        digestDate,
        deliveryStatus: 'sent',
        opportunitiesCount: digestOpps.length,
      },
    });

    if (result.success) {
      sent += 1;
      if (result.id) resendIds.push(result.id);
    } else {
      failed += 1;
    }

    if (i < targets.length - 1) {
      await sleep(550);
    }
  }

  return NextResponse.json({
    success: true,
    digestDate,
    opportunitiesCount: digestOpps.length,
    totalCandidates: recipientsMap.size,
    skippedSuppressed,
    skippedAlreadySent,
    totalEligible: eligible.length,
    attempted: targets.length,
    sent,
    failed,
    resendIds,
  });
}

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  return runDailyDigest({
    testEmail: sp.get('testEmail') || undefined,
    dryRun: sp.get('dryRun') === 'true' || sp.get('dryRun') === '1',
    limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
  });
}

export async function POST(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, any>;
  return runDailyDigest({
    testEmail: typeof body.testEmail === 'string' ? body.testEmail : undefined,
    dryRun: Boolean(body.dryRun),
    limit: body.limit ? Number(body.limit) : undefined,
  });
}
