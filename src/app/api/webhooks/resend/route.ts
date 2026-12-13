import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
): boolean {
  const svixId = headers.get('svix-id');
  const svixTimestamp = headers.get('svix-timestamp');
  const svixSignature = headers.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const rawSecret = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  const secretBytes = Buffer.from(rawSecret, 'base64');
  const signedPayload = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac('sha256', secretBytes)
    .update(signedPayload)
    .digest('base64');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const candidates = svixSignature.split(/\s+/);
  for (const part of candidates) {
    const [, sigValue] = part.split(',');
    if (!sigValue) continue;
    const providedBuf = Buffer.from(sigValue, 'utf8');
    if (
      providedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return true;
    }
  }
  return false;
}

const EVENT_STATUS_MAP: Record<string, string> = {
  'email.sent': 'sent',
  'email.delivered': 'delivered',
  'email.delivery_delayed': 'delayed',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.opened': 'opened',
  'email.clicked': 'clicked',
};

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;

    if (webhookSecret && !verifySvixSignature(rawBody, request.headers, webhookSecret)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || '{}') as {
      type?: string;
      created_at?: string;
      data?: Record<string, any>;
    };

    const eventType = String(payload?.type || '');
    const emailId = String(payload?.data?.email_id || '').trim();
    if (!eventType.startsWith('email.') || !emailId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const db = getSupabaseAdmin();
    const { data: logRow } = await db
      .from('email_logs')
      .select('id, metadata')
      .eq('resendId', emailId)
      .limit(1)
      .maybeSingle();

    if (!logRow) {
      return NextResponse.json({ received: true, updated: false });
    }

    const existingMeta =
      logRow.metadata && typeof logRow.metadata === 'object'
        ? (logRow.metadata as Record<string, any>)
        : {};
    const mappedStatus = EVENT_STATUS_MAP[eventType] || existingMeta.deliveryStatus || 'sent';

    // Preserve terminal 'delivered' state even when opened/clicked events arrive afterwards
    const nextDeliveryStatus =
      (eventType === 'email.opened' || eventType === 'email.clicked') &&
      existingMeta.deliveryStatus === 'delivered'
        ? 'delivered'
        : mappedStatus;

    const nextMetadata: Record<string, any> = {
      ...existingMeta,
      deliveryStatus: nextDeliveryStatus,
      lastEvent: eventType,
      webhookUpdatedAt: new Date().toISOString(),
    };

    if (eventType === 'email.delivered') {
      nextMetadata.deliveredAt = payload.created_at || new Date().toISOString();
    }
    if (eventType === 'email.opened') {
      nextMetadata.openedAt = payload.created_at || new Date().toISOString();
    }
    if (eventType === 'email.bounced' || eventType === 'email.complained') {
      nextMetadata.bounceReason =
        payload.data?.bounce?.message || payload.data?.reason || eventType;
    }

    await db
      .from('email_logs')
      .update({
        metadata: nextMetadata,
        ...(eventType === 'email.bounced' || eventType === 'email.complained'
          ? { error: String(nextMetadata.bounceReason || eventType) }
          : {}),
      })
      .eq('id', logRow.id);

    return NextResponse.json({
      received: true,
      updated: true,
      resendId: emailId,
      deliveryStatus: nextDeliveryStatus,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Webhook error' }, { status: 400 });
  }
}
