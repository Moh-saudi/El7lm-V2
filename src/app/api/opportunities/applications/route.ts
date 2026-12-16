import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeUser } from '@/lib/api/user-auth';
import { authorizeAdmin } from '@/lib/api/admin-auth';

async function resolveCaller(request: NextRequest): Promise<{
  ok: true;
  userId: string;
  isAdmin: boolean;
} | {
  ok: false;
  response: NextResponse;
}> {
  const adminAuth = await authorizeAdmin(request);
  if (adminAuth.ok) {
    return { ok: true, userId: adminAuth.user.id, isAdmin: true };
  }
  const userAuth = await authorizeUser(request);
  if (!userAuth.ok) return { ok: false, response: userAuth.response };
  return { ok: true, userId: userAuth.user.id, isAdmin: false };
}

export async function GET(request: NextRequest) {
  const caller = await resolveCaller(request);
  if ('response' in caller) return caller.response;

  const { searchParams } = new URL(request.url);
  const opportunityId = searchParams.get('opportunityId');
  const playerId = searchParams.get('playerId');
  const status = searchParams.get('status');
  const all = searchParams.get('all') === 'true';

  try {
    const db = getSupabaseAdmin();
    let query = db
      .from('opportunity_applications')
      .select('*')
      .order('appliedAt', { ascending: false });

    if (opportunityId) {
      if (!caller.isAdmin) {
        const { data: opportunity } = await db
          .from('opportunities')
          .select('organizerId')
          .eq('id', opportunityId)
          .maybeSingle();
        if (opportunity?.organizerId !== caller.userId) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
      query = query.eq('opportunityId', opportunityId) as typeof query;
    } else if (playerId) {
      if (!caller.isAdmin && playerId !== caller.userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      query = query.eq('playerId', playerId) as typeof query;
    } else if (all && caller.isAdmin) {
      query = query.limit(200) as typeof query;
    } else {
      return NextResponse.json({ error: 'opportunityId or playerId required' }, { status: 400 });
    }

    if (status) query = query.eq('status', status) as typeof query;

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data: data ?? [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const caller = await resolveCaller(request);
  if ('response' in caller) return caller.response;

  try {
    const {
      id,
      playerId: _ignoredPlayerId,
      opportunityId: _ignoredOpportunityId,
      ...updates
    } = await request.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const db = getSupabaseAdmin();
    const { data: application } = await db
      .from('opportunity_applications')
      .select('opportunityId, playerId, playerName, opportunityTitle, organizerName, status, customAnswers')
      .eq('id', id)
      .maybeSingle();

    if (!application?.opportunityId) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    if (!caller.isAdmin) {
      const { data: opportunity } = await db
        .from('opportunities')
        .select('organizerId')
        .eq('id', application.opportunityId)
        .maybeSingle();
      if (opportunity?.organizerId !== caller.userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const { error } = await db
      .from('opportunity_applications')
      .update({ ...updates, updatedAt: new Date().toISOString() })
      .eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const nextStatus = typeof updates.status === 'string' ? updates.status : '';
    if (
      (nextStatus === 'accepted' || nextStatus === 'rejected' || nextStatus === 'waitlisted') &&
      nextStatus !== application.status
    ) {
      try {
        const [{ sendEmail, isRealEmail }, { generateApplicationStatusEmail }] = await Promise.all([
          import('@/lib/email/sender'),
          import('@/lib/email/opportunity-emails'),
        ]);

        const customAnswers = (application.customAnswers || {}) as Record<string, any>;
        let recipientEmail = typeof customAnswers._playerEmail === 'string' ? customAnswers._playerEmail.trim() : '';
        let playerName = application.playerName || '';

        if (!isRealEmail(recipientEmail) && application.playerId) {
          const { data: playerRow } = await db
            .from('players')
            .select('email, full_name, name')
            .eq('id', application.playerId)
            .maybeSingle();
          if (playerRow?.email && isRealEmail(playerRow.email)) {
            recipientEmail = String(playerRow.email).trim();
          }
          if (!playerName && (playerRow?.full_name || playerRow?.name)) {
            playerName = String(playerRow.full_name || playerRow.name);
          }
        }

        if (isRealEmail(recipientEmail)) {
          const emailPayload = generateApplicationStatusEmail({
            playerName: playerName || 'اللاعب الكريم',
            opportunityTitle: application.opportunityTitle || 'فرصة منصة الحلم',
            opportunityId: application.opportunityId,
            organizerName: application.organizerName || 'منصة الحلم',
            status: nextStatus,
            reviewNote: updates.reviewNote ?? updates.reviewNotes ?? updates.notes ?? null,
            recipientEmail,
          });
          await sendEmail({
            to: recipientEmail,
            subject: emailPayload.subject,
            html: emailPayload.html,
            text: emailPayload.text,
            type: 'notification',
            userId: application.playerId || undefined,
            userName: playerName || undefined,
            headers: { 'List-Unsubscribe': `<${emailPayload.unsubscribeUrl}>` },
            metadata: {
              source: 'opportunity_application_status',
              applicationId: id,
              opportunityId: application.opportunityId,
              status: nextStatus,
            },
          });
        }
      } catch (emailErr) {
        console.warn('⚠️ [Applications PATCH] Decision email failed (non-blocking):', emailErr);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
