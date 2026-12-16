import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { resolveLegacyAuthUser } from '@/lib/auth/phone-account-lookup';

const ACCOUNT_TABLES = [
  'players',
  'clubs',
  'academies',
  'agents',
  'trainers',
  'marketers',
  'users',
] as const;

export const ROLE_COLLECTION_MAP: Record<string, string> = {
  player: 'players',
  club: 'clubs',
  agent: 'agents',
  academy: 'academies',
  trainer: 'trainers',
  marketer: 'marketers',
};

const TABLE_ACCOUNT_TYPE: Record<(typeof ACCOUNT_TABLES)[number], string> = {
  players: 'player',
  clubs: 'club',
  academies: 'academy',
  agents: 'agent',
  trainers: 'trainer',
  marketers: 'marketer',
  users: 'player',
};

export interface EmailAccountRecord {
  found: true;
  table: (typeof ACCOUNT_TABLES)[number];
  id: string;
  uid: string | null;
  email: string;
  name: string;
  accountType: string;
}

export type EmailAccountLookup = EmailAccountRecord | { found: false };

function isUnavailable(row: Record<string, unknown>): boolean {
  return (
    row.isDeleted === true ||
    row.isDeleted === 'true' ||
    row.isActive === false ||
    Boolean(row.deletedAt || row.deletedBy)
  );
}

/**
 * Look up an active user account across role tables and legacy Supabase Auth by email.
 */
export async function findAccountByEmail(email: string): Promise<EmailAccountLookup> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return { found: false };

  const db = getSupabaseAdmin();

  const queries = ACCOUNT_TABLES.map(async (table) => {
    const { data, error } = await db
      .from(table)
      .select('id, uid, email, name, full_name, displayName, accountType, isActive, isDeleted, deletedAt, deletedBy')
      .ilike('email', normalized)
      .limit(1)
      .maybeSingle();

    return { table, data, error };
  });

  const results = await Promise.all(queries);

  for (const { table, data, error } of results) {
    if (error || !data) continue;
    const row = data as Record<string, unknown>;
    if (isUnavailable(row)) continue;

    const id = String(row.id ?? '').trim();
    if (!id) continue;

    const rawType = String(row.accountType ?? '').trim().toLowerCase();
    const accountType = rawType || TABLE_ACCOUNT_TYPE[table];

    return {
      found: true,
      table,
      id,
      uid: String(row.uid ?? '').trim() || null,
      email: String(row.email ?? normalized).trim(),
      name: String(row.full_name ?? row.displayName ?? row.name ?? '').trim(),
      accountType,
    };
  }

  // Fallback to Auth table lookup for accounts created directly in Supabase Auth
  const authMatch = await resolveLegacyAuthUser({ profileEmail: normalized });
  if (authMatch) {
    return {
      found: true,
      table: 'users',
      id: authMatch.id,
      uid: authMatch.id,
      email: authMatch.email || normalized,
      name: '',
      accountType: 'player',
    };
  }

  return { found: false };
}
