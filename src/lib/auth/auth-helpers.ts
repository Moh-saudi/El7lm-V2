import { countries } from '@/lib/constants/countries';

export const GEO_COUNTRY_DIAL_MAP: Record<string, string> = {
  SA: '+966',
  AE: '+971',
  KW: '+965',
  QA: '+974',
  BH: '+973',
  OM: '+968',
  EG: '+20',
  JO: '+962',
  LB: '+961',
  IQ: '+964',
  SY: '+963',
  MA: '+212',
  DZ: '+213',
  TN: '+216',
  LY: '+218',
  SD: '+249',
  YE: '+967',
  SN: '+221',
  CI: '+225',
  DJ: '+253',
  ES: '+34',
  FR: '+33',
  GB: '+44',
  PT: '+351',
  IT: '+39',
  GR: '+30',
  CY: '+357',
  TR: '+90',
  TH: '+66',
};

export const ROLE_LABELS_KEYS: Record<string, string> = {
  player: 'auth.rolePlayer',
  club: 'auth.roleClub',
  academy: 'auth.roleAcademy',
  agent: 'auth.roleAgent',
  trainer: 'auth.roleTrainer',
  marketer: 'auth.roleMarketer',
  admin: 'auth.roleAdmin',
};

export function generateEmailFromPhone(fullPhone: string): string {
  const cleanPhone = fullPhone.replace(/[\s+]/g, '');
  return `${cleanPhone}@el7lm.com`;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ACCOUNT_DASHBOARD_ROUTES: Record<string, string> = {
  player: '/dashboard/player',
  club: '/dashboard/club',
  agent: '/dashboard/agent',
  academy: '/dashboard/academy',
  trainer: '/dashboard/trainer',
  admin: '/dashboard/admin',
  marketer: '/dashboard/marketer',
  parent: '/dashboard/player',
};

export function getBaseDashboardRoute(
  accountType?: string,
  fallback = '/auth/login'
): string {
  if (!accountType) return fallback;
  if (accountType === 'unknown') return '/auth/select-role';
  return ACCOUNT_DASHBOARD_ROUTES[accountType] || fallback;
}

export function getDashboardRoute(accountType?: string): string {
  const base = getBaseDashboardRoute(accountType, '/auth/login');
  if (!accountType || accountType === 'unknown') return base;

  const pendingPromo =
    typeof window !== 'undefined' ? localStorage.getItem('pendingPromoCode') : null;

  if (
    pendingPromo &&
    ['player', 'club', 'agent', 'academy', 'trainer', 'marketer', 'parent'].includes(accountType)
  ) {
    return `${base}/bulk-payment?promo=${encodeURIComponent(pendingPromo)}`;
  }

  return base;
}

export async function detectCountryDialCode(): Promise<string | null> {
  try {
    const response = await fetch('/api/geo');
    if (!response.ok) return null;
    const data = await response.json();
    const dialCode = data?.country_code ? GEO_COUNTRY_DIAL_MAP[data.country_code] : null;
    if (!dialCode) return null;
    return countries.some((c) => c.code === dialCode) ? dialCode : null;
  } catch {
    return null;
  }
}
