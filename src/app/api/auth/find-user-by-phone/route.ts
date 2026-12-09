import { NextRequest, NextResponse } from 'next/server';
import { findAccountByPhone } from '@/lib/auth/phone-account-lookup';

export async function GET(req: NextRequest) {
  try {
    const phone = new URL(req.url).searchParams.get('phone') || '';
    if (!phone) return NextResponse.json({ error: 'phone is required' }, { status: 400 });

    const result = await findAccountByPhone(phone);
    if (!result.found) return NextResponse.json({ found: false }, { status: 404 });
    return NextResponse.json({ found: true, accountType: result.accountType });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Internal error' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const phone = String(body?.phone ?? body?.phoneNumber ?? '').trim();
    if (!phone) return NextResponse.json({ error: 'phone is required' }, { status: 400 });

    const result = await findAccountByPhone(phone);
    if (!result.found) return NextResponse.json({ found: false }, { status: 404 });
    return NextResponse.json({ found: true, accountType: result.accountType });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Internal error' },
      { status: 500 },
    );
  }
}
