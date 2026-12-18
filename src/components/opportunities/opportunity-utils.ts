import {
  Compass,
  FlaskConical,
  GraduationCap,
  FileSignature,
  Briefcase,
  Tent,
  Radar,
  Globe2,
  type LucideIcon,
} from 'lucide-react';
import {
  OPPORTUNITY_TYPE_VALUES,
  Opportunity,
  OpportunityFeeBasis,
  OpportunityFeeStatus,
  OpportunityType,
} from '@/types/opportunities';
import { normalizeCanonicalE164Phone } from '@/lib/validation/phone-validation';
import { resolveCountryIso } from './countries';

export const EL7LM_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.el7lm.el7lm_mobile&pcampaignid=web_share';
export const GUEST_APPLIED_STORAGE_KEY = 'el7lm_guest_applied_opps';

export const OPPORTUNITY_CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'NOK',
  'SEK',
  'DKK',
  'CHF',
  'SAR',
  'AED',
  'QAR',
  'EGP',
  'KWD',
  'MAD',
] as const;

export const OPPORTUNITY_FEE_BASES: OpportunityFeeBasis[] = [
  'per_player',
  'per_team',
  'per_person',
];

export function isValidOpportunityType(val: unknown): val is OpportunityType {
  return (
    typeof val === 'string' &&
    (OPPORTUNITY_TYPE_VALUES as readonly string[]).includes(val)
  );
}

export interface OpportunityTypeVisual {
  icon: LucideIcon;
  ar: string;
  en: string;
  fr: string;
  es: string;
  pt: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  accentHex: string;
}

export const OPPORTUNITY_TYPE_VISUALS: Record<OpportunityType, OpportunityTypeVisual> = {
  trial: {
    icon: Compass,
    ar: 'معايشة رياضية',
    en: 'Club Trial',
    fr: 'Stage en club',
    es: 'Prueba en club',
    pt: 'Estágio em clube',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-200',
    accentHex: '#0F723C',
  },
  tryout: {
    icon: FlaskConical,
    ar: 'جلسة اختبار',
    en: 'Tryout Session',
    fr: 'Session de détection',
    es: 'Sesión de prueba',
    pt: 'Sessão de avaliação',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-800',
    badgeBorder: 'border-sky-200',
    accentHex: '#0284C7',
  },
  training: {
    icon: GraduationCap,
    ar: 'برنامج تدريبي',
    en: 'Training Program',
    fr: 'Programme de formation',
    es: 'Programa de entrenamiento',
    pt: 'Programa de treino',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-800',
    badgeBorder: 'border-indigo-200',
    accentHex: '#4F46E5',
  },
  loan: {
    icon: FileSignature,
    ar: 'إعارة مؤقتة',
    en: 'Club Loan',
    fr: 'Prêt temporaire',
    es: 'Cesión temporal',
    pt: 'Empréstimo',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-200',
    accentHex: '#D97706',
  },
  job: {
    icon: Briefcase,
    ar: 'وظيفة رياضية',
    en: 'Sports Role',
    fr: 'Emploi sportif',
    es: 'Empleo deportivo',
    pt: 'Carreira desportiva',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-800',
    badgeBorder: 'border-orange-200',
    accentHex: '#EA580C',
  },
  camp: {
    icon: Tent,
    ar: 'معسكر تدريبي',
    en: 'Training Camp',
    fr: "Camp d'entraînement",
    es: 'Campamento deportivo',
    pt: 'Campo de treino',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    badgeBorder: 'border-teal-200',
    accentHex: '#0D9488',
  },
  scout: {
    icon: Radar,
    ar: 'كشف مواهب',
    en: 'Talent Scouting',
    fr: 'Détection de talents',
    es: 'Captación de talentos',
    pt: 'Prospeção de talentos',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-800',
    badgeBorder: 'border-blue-200',
    accentHex: '#2563EB',
  },
  intl: {
    icon: Globe2,
    ar: 'بطولة / فرصة دولية',
    en: 'International Tournament',
    fr: 'Tournoi international',
    es: 'Torneo internacional',
    pt: 'Torneio internacional',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-300',
    accentHex: '#DB9B2C',
  },
};

export function getOpportunityTypeLabel(type: string, locale = 'ar'): string {
  const visual = OPPORTUNITY_TYPE_VISUALS[type as OpportunityType] ?? OPPORTUNITY_TYPE_VISUALS.trial;
  const code = locale.slice(0, 2).toLowerCase() as 'ar' | 'en' | 'fr' | 'es' | 'pt';
  return visual[code] || visual.en || visual.ar;
}

const FEE_TRANSLATIONS: Record<
  string,
  {
    free: string;
    unknown: string;
    shortUnknown: string;
    from: string;
    per_player: string;
    per_team: string;
    per_person: string;
  }
> = {
  ar: {
    free: 'مجانية (Free)',
    unknown: 'الرسوم تحددها الجهة المنظمة',
    shortUnknown: 'حسب المنظم',
    from: 'تبدأ من',
    per_player: 'لكل لاعب',
    per_team: 'لكل فريق',
    per_person: 'لكل شخص',
  },
  en: {
    free: 'Free',
    unknown: 'Fees set by organizer',
    shortUnknown: 'TBD',
    from: 'From',
    per_player: 'per player',
    per_team: 'per team',
    per_person: 'per person',
  },
  fr: {
    free: 'Gratuit',
    unknown: "Frais fixés par l'organisateur",
    shortUnknown: 'À définir',
    from: 'À partir de',
    per_player: 'par joueur',
    per_team: 'par équipe',
    per_person: 'par personne',
  },
  es: {
    free: 'Gratis',
    unknown: 'Tarifas fijadas por el organizador',
    shortUnknown: 'A confirmar',
    from: 'Desde',
    per_player: 'por jugador',
    per_team: 'por equipo',
    per_person: 'por persona',
  },
  pt: {
    free: 'Grátis',
    unknown: 'Taxas definidas pelo organizador',
    shortUnknown: 'A definir',
    from: 'A partir de',
    per_player: 'por jogador',
    per_team: 'por equipa',
    per_person: 'por pessoa',
  },
};

export function getFeeBasisLabel(basis: OpportunityFeeBasis | undefined, locale = 'ar'): string {
  if (!basis) return '';
  const t = FEE_TRANSLATIONS[locale.slice(0, 2).toLowerCase()] || FEE_TRANSLATIONS.en;
  return t[basis] || '';
}

export interface ResolvedFeeInfo {
  status: OpportunityFeeStatus;
  amount?: number;
  currency: string;
  basis?: OpportunityFeeBasis;
  isFrom: boolean;
}

export function resolveFeeInfo(raw: Partial<Opportunity> & Record<string, any>): ResolvedFeeInfo {
  const rawAmount: unknown = raw.feeAmount ?? raw.fee;
  const parsedAmount =
    rawAmount !== null && rawAmount !== undefined && String(rawAmount).trim() !== ''
      ? Number(rawAmount)
      : NaN;
  const hasPositiveAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const currency = String(raw.feeCurrency || raw.currency || 'EUR').trim().toUpperCase() || 'EUR';
  const basisRaw = String(raw.feeBasis || '').trim();
  const basis: OpportunityFeeBasis | undefined =
    basisRaw === 'per_team' || basisRaw === 'per_person' || basisRaw === 'per_player'
      ? basisRaw
      : undefined;
  const isFrom = Boolean(raw.isFrom);

  if (raw.feeStatus === 'free') {
    return { status: 'free', currency, isFrom: false };
  }
  if (raw.feeStatus === 'paid' && hasPositiveAmount) {
    return { status: 'paid', amount: parsedAmount, currency, basis, isFrom };
  }
  if (!raw.feeStatus && raw.isPaid === true && hasPositiveAmount) {
    return { status: 'paid', amount: parsedAmount, currency, basis, isFrom };
  }
  return { status: 'unknown', currency, isFrom: false };
}

export function formatFeeBadge(
  opp: Partial<Opportunity> & Record<string, any>,
  locale = 'ar',
): {
  status: OpportunityFeeStatus;
  text: string;
  shortText: string;
  badgeCls: string;
} {
  const code = locale.slice(0, 2).toLowerCase();
  const t = FEE_TRANSLATIONS[code] || FEE_TRANSLATIONS.en;
  const info = resolveFeeInfo(opp);

  if (info.status === 'free') {
    return {
      status: 'free',
      text: code === 'ar' ? 'Free · مجانية' : t.free,
      shortText: code === 'ar' ? 'مجانية' : t.free,
      badgeCls: 'bg-emerald-600 text-white border border-emerald-500',
    };
  }

  if (info.status === 'paid' && info.amount) {
    const formattedAmount = Number.isInteger(info.amount)
      ? info.amount.toLocaleString('en-US')
      : String(info.amount);
    const core = `${formattedAmount} ${info.currency}`;
    const withPrefix = info.isFrom ? `${t.from} ${core}` : core;
    const basisText = info.basis ? ` · ${t[info.basis]}` : '';
    return {
      status: 'paid',
      text: `${withPrefix}${basisText}`,
      shortText: withPrefix,
      badgeCls: 'bg-slate-900/90 text-amber-300 border border-amber-400/40',
    };
  }

  return {
    status: 'unknown',
    text: t.unknown,
    shortText: t.shortUnknown,
    badgeCls: 'bg-slate-100 text-slate-600 border border-slate-200',
  };
}

export function normalizeOpportunityRecord(raw: Record<string, any>, locale = 'ar'): Opportunity {
  const meta = (raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {}) as Record<string, any>;
  const merged: Record<string, any> = { ...meta, ...raw };

  const langCode = locale.slice(0, 2).toLowerCase();
  const translations = merged.translations || meta.translations;
  if (langCode !== 'ar' && translations && typeof translations === 'object') {
    const tr = translations[langCode] || translations.en;
    if (tr) {
      if (tr.title && !/QUERY LENGTH LIMIT/i.test(tr.title)) merged.title = tr.title;
      if (tr.description && !/QUERY LENGTH LIMIT/i.test(tr.description)) merged.description = tr.description;
      if (tr.requirements && !/QUERY LENGTH LIMIT/i.test(tr.requirements)) merged.requirements = tr.requirements;
    }
  }

  const positions = Array.isArray(merged.targetPositions)
    ? merged.targetPositions
    : Array.isArray(merged.positions)
      ? merged.positions
      : [];

  const deadline = String(merged.applicationDeadline || merged.deadline || meta.applicationDeadline || '');
  const organizerFallback = langCode === 'ar' ? 'منصة الحلم' : 'El7lm Platform';
  const resolvedIso = resolveCountryIso(merged.countryCode || merged.country);
  const feeInfo = resolveFeeInfo(merged);

  return {
    ...merged,
    id: String(merged.id || ''),
    organizerId: String(merged.organizerId || ''),
    organizerType: (merged.organizerType || 'club') as Opportunity['organizerType'],
    organizerName: String(merged.organizerName || '').trim() || organizerFallback,
    organizerSocialUrl: merged.organizerSocialUrl
      ? String(merged.organizerSocialUrl).trim()
      : undefined,
    organizerLogo: merged.organizerLogo ? String(merged.organizerLogo).trim() : undefined,
    opportunityType: (isValidOpportunityType(merged.opportunityType)
      ? merged.opportunityType
      : 'trial') as OpportunityType,
    title: String(merged.title || '').trim(),
    description: String(merged.description || '').trim(),
    startDate: String(merged.startDate || meta.startDate || ''),
    endDate: String(merged.endDate || meta.endDate || ''),
    durationDays: Number(merged.durationDays || meta.durationDays || 0),
    applicationDeadline: deadline,
    maxApplicants: Number(merged.maxApplicants || 0),
    currentApplicants: Number(merged.currentApplicants || 0),
    targetPositions: positions,
    ageMin: merged.ageMin ? Number(merged.ageMin) : undefined,
    ageMax: merged.ageMax ? Number(merged.ageMax) : undefined,
    requirements: merged.requirements ? String(merged.requirements).trim() : undefined,
    location: merged.location ? String(merged.location).trim() : undefined,
    country: resolvedIso || (merged.country ? String(merged.country).trim() : undefined),
    countryCode: resolvedIso || undefined,
    city: merged.city ? String(merged.city).trim() : undefined,
    feeStatus: feeInfo.status,
    feeAmount: feeInfo.amount,
    feeCurrency: feeInfo.currency,
    feeBasis: feeInfo.basis,
    isFrom: feeInfo.isFrom,
    isPaid: feeInfo.status === 'paid',
    fee: feeInfo.amount,
    currency: feeInfo.currency,
    providesAccommodation: Boolean(merged.providesAccommodation ?? meta.providesAccommodation),
    providesMeals: Boolean(merged.providesMeals ?? meta.providesMeals),
    providesTransport: Boolean(merged.providesTransport ?? meta.providesTransport),
    compensation: merged.compensation ? String(merged.compensation) : undefined,
    coverImage: merged.coverImage ? String(merged.coverImage) : undefined,
    promoVideo: merged.promoVideo ? String(merged.promoVideo) : undefined,
    status: (merged.status || 'active') as Opportunity['status'],
    isActive: merged.isActive !== false,
    isFeatured: Boolean(merged.isFeatured),
    viewCount: Number(merged.viewCount || 0),
    createdAt: String(merged.createdAt || ''),
    updatedAt: String(merged.updatedAt || ''),
    customFields: Array.isArray(merged.customFields) ? merged.customFields : undefined,
  };
}

export function getDeadlineInfo(deadlineIso?: string): {
  isExpired: boolean;
  isUrgent: boolean;
  daysLeft: number | null;
} {
  if (!deadlineIso) return { isExpired: false, isUrgent: false, daysLeft: null };
  const parsed = new Date(deadlineIso);
  if (Number.isNaN(parsed.getTime())) return { isExpired: false, isUrgent: false, daysLeft: null };

  // Treat date-only strings (YYYY-MM-DD) as end of that day
  const endOfDay = new Date(parsed);
  if (deadlineIso.length <= 10) {
    endOfDay.setHours(23, 59, 59, 999);
  }
  const diffMs = endOfDay.getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / 86_400_000);
  return {
    isExpired: diffMs < 0,
    isUrgent: diffMs >= 0 && daysLeft <= 7,
    daysLeft,
  };
}

export function formatShortDate(iso?: string, locale = 'ar'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    const tag = locale.startsWith('ar') ? 'ar-EG' : locale;
    return d.toLocaleDateString(tag, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso.slice(0, 10);
  }
}

export function getOpportunityPublicUrl(id: string): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/explore/${id}`;
  }
  return `https://www.el7lm.com/explore/${id}`;
}

export function normalizeExternalUrl(raw?: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return null;
  }
  const candidate =
    lower.startsWith('http://') || lower.startsWith('https://') ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const OFFICIAL_PAGE_LABELS: Record<string, string> = {
  ar: 'الموقع الرسمي للمنظم',
  en: 'Official Page',
  fr: 'Page officielle',
  es: 'Página oficial',
  pt: 'Página oficial',
};

export function getSocialPlatformLabel(url: string, locale = 'ar'): string {
  const code = locale.slice(0, 2).toLowerCase();
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('instagram.com')) return 'Instagram';
    if (host.includes('facebook.com') || host.includes('fb.com')) return 'Facebook';
    if (host.includes('tiktok.com')) return 'TikTok';
    if (host.includes('x.com') || host.includes('twitter.com')) return 'X';
    if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('linkedin.com')) return 'LinkedIn';
    if (host.includes('wa.me') || host.includes('whatsapp.com')) return 'WhatsApp';
  } catch {}
  return OFFICIAL_PAGE_LABELS[code] || OFFICIAL_PAGE_LABELS.en;
}

export function buildWhatsAppUrl(rawPhone?: string, message?: string): string | null {
  const normalized = normalizeCanonicalE164Phone(String(rawPhone || ''));
  const digits = normalized.replace(/\D/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
