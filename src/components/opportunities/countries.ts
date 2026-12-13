export interface OpportunityCountry {
  code: string;
  ar: string;
  en: string;
  fr: string;
  es: string;
  pt: string;
  aliases?: string[];
}

export const OPPORTUNITY_COUNTRIES: OpportunityCountry[] = [
  // Arab World / MENA
  { code: 'EG', ar: 'مصر', en: 'Egypt', fr: 'Égypte', es: 'Egipto', pt: 'Egito', aliases: ['جمهورية مصر العربية'] },
  { code: 'SA', ar: 'السعودية', en: 'Saudi Arabia', fr: 'Arabie saoudite', es: 'Arabia Saudita', pt: 'Arábia Saudita', aliases: ['المملكة العربية السعودية', 'ksa'] },
  { code: 'AE', ar: 'الإمارات', en: 'UAE', fr: 'Émirats arabes unis', es: 'Emiratos Árabes Unidos', pt: 'Emirados Árabes Unidos', aliases: ['الامارات', 'دبي', 'أبوظبي', 'united arab emirates', 'dubai'] },
  { code: 'QA', ar: 'قطر', en: 'Qatar', fr: 'Qatar', es: 'Catar', pt: 'Catar', aliases: ['الدوحة', 'doha'] },
  { code: 'KW', ar: 'الكويت', en: 'Kuwait', fr: 'Koweït', es: 'Kuwait', pt: 'Kuwait' },
  { code: 'BH', ar: 'البحرين', en: 'Bahrain', fr: 'Bahreïn', es: 'Baréin', pt: 'Bahrein' },
  { code: 'OM', ar: 'عمان', en: 'Oman', fr: 'Oman', es: 'Omán', pt: 'Omã', aliases: ['سلطنة عمان'] },
  { code: 'JO', ar: 'الأردن', en: 'Jordan', fr: 'Jordanie', es: 'Jordania', pt: 'Jordânia', aliases: ['الاردن'] },
  { code: 'MA', ar: 'المغرب', en: 'Morocco', fr: 'Maroc', es: 'Marruecos', pt: 'Marrocos' },
  { code: 'TN', ar: 'تونس', en: 'Tunisia', fr: 'Tunisie', es: 'Túnez', pt: 'Tunísia' },
  { code: 'DZ', ar: 'الجزائر', en: 'Algeria', fr: 'Algérie', es: 'Argelia', pt: 'Argélia', aliases: ['الجزاير'] },
  { code: 'LY', ar: 'ليبيا', en: 'Libya', fr: 'Libye', es: 'Libia', pt: 'Líbia' },
  { code: 'SD', ar: 'السودان', en: 'Sudan', fr: 'Soudan', es: 'Sudán', pt: 'Sudão' },
  { code: 'LB', ar: 'لبنان', en: 'Lebanon', fr: 'Liban', es: 'Líbano', pt: 'Líbano' },
  { code: 'IQ', ar: 'العراق', en: 'Iraq', fr: 'Irak', es: 'Irak', pt: 'Iraque' },
  { code: 'PS', ar: 'فلسطين', en: 'Palestine', fr: 'Palestine', es: 'Palestina', pt: 'Palestina' },
  { code: 'SY', ar: 'سوريا', en: 'Syria', fr: 'Syrie', es: 'Siria', pt: 'Síria' },
  { code: 'YE', ar: 'اليمن', en: 'Yemen', fr: 'Yémen', es: 'Yemen', pt: 'Iémen' },

  // Europe
  { code: 'ES', ar: 'إسبانيا', en: 'Spain', fr: 'Espagne', es: 'España', pt: 'Espanha', aliases: ['اسبانيا', 'madrid', 'barcelona'] },
  { code: 'PT', ar: 'البرتغال', en: 'Portugal', fr: 'Portugal', es: 'Portugal', pt: 'Portugal', aliases: ['برتغال', 'cascais', 'lisbon'] },
  { code: 'GB', ar: 'المملكة المتحدة', en: 'United Kingdom', fr: 'Royaume-Uni', es: 'Reino Unido', pt: 'Reino Unido', aliases: ['إنجلترا', 'انجلترا', 'بريطانيا', 'england', 'uk'] },
  { code: 'FR', ar: 'فرنسا', en: 'France', fr: 'France', es: 'Francia', pt: 'França' },
  { code: 'DE', ar: 'ألمانيا', en: 'Germany', fr: 'Allemagne', es: 'Alemania', pt: 'Alemanha', aliases: ['المانيا'] },
  { code: 'IT', ar: 'إيطاليا', en: 'Italy', fr: 'Italie', es: 'Italia', pt: 'Itália', aliases: ['ايطاليا'] },
  { code: 'NL', ar: 'هولندا', en: 'Netherlands', fr: 'Pays-Bas', es: 'Países Bajos', pt: 'Países Baixos' },
  { code: 'BE', ar: 'بلجيكا', en: 'Belgium', fr: 'Belgique', es: 'Bélgica', pt: 'Bélgica' },
  { code: 'CH', ar: 'سويسرا', en: 'Switzerland', fr: 'Suisse', es: 'Suiza', pt: 'Suíça' },
  { code: 'SE', ar: 'السويد', en: 'Sweden', fr: 'Suède', es: 'Suecia', pt: 'Suécia', aliases: ['سويد'] },
  { code: 'NO', ar: 'النرويج', en: 'Norway', fr: 'Norvège', es: 'Noruega', pt: 'Noruega', aliases: ['نرويج'] },
  { code: 'DK', ar: 'الدنمارك', en: 'Denmark', fr: 'Danemark', es: 'Dinamarca', pt: 'Dinamarca', aliases: ['دنمارك'] },
  { code: 'FI', ar: 'فنلندا', en: 'Finland', fr: 'Finlande', es: 'Finlandia', pt: 'Finlândia' },
  { code: 'TR', ar: 'تركيا', en: 'Turkey', fr: 'Turquie', es: 'Turquía', pt: 'Turquia', aliases: ['turkiye', 'türkiye'] },
  { code: 'GR', ar: 'اليونان', en: 'Greece', fr: 'Grèce', es: 'Grecia', pt: 'Grécia' },
  { code: 'AT', ar: 'النمسا', en: 'Austria', fr: 'Autriche', es: 'Austria', pt: 'Áustria' },
  { code: 'PL', ar: 'بولندا', en: 'Poland', fr: 'Pologne', es: 'Polonia', pt: 'Polónia' },
  { code: 'HR', ar: 'كرواتيا', en: 'Croatia', fr: 'Croatie', es: 'Croacia', pt: 'Croácia' },
  { code: 'IE', ar: 'أيرلندا', en: 'Ireland', fr: 'Irlande', es: 'Irlanda', pt: 'Irlanda', aliases: ['ايرلندا'] },

  // Africa, Americas & Asia
  { code: 'SN', ar: 'السنغال', en: 'Senegal', fr: 'Sénégal', es: 'Senegal', pt: 'Senegal' },
  { code: 'NG', ar: 'نيجيريا', en: 'Nigeria', fr: 'Nigeria', es: 'Nigeria', pt: 'Nigéria' },
  { code: 'GH', ar: 'غانا', en: 'Ghana', fr: 'Ghana', es: 'Ghana', pt: 'Gana' },
  { code: 'CM', ar: 'الكاميرون', en: 'Cameroon', fr: 'Cameroun', es: 'Camerún', pt: 'Camarões' },
  { code: 'CI', ar: 'ساحل العاج', en: 'Ivory Coast', fr: "Côte d'Ivoire", es: 'Costa de Marfil', pt: 'Costa do Marfim' },
  { code: 'ZA', ar: 'جنوب أفريقيا', en: 'South Africa', fr: 'Afrique du Sud', es: 'Sudáfrica', pt: 'África do Sul' },
  { code: 'US', ar: 'الولايات المتحدة', en: 'United States', fr: 'États-Unis', es: 'Estados Unidos', pt: 'Estados Unidos', aliases: ['أمريكا', 'امريكا', 'usa'] },
  { code: 'CA', ar: 'كندا', en: 'Canada', fr: 'Canadá', es: 'Canadá', pt: 'Canadá' },
  { code: 'BR', ar: 'البرازيل', en: 'Brazil', fr: 'Brésil', es: 'Brasil', pt: 'Brasil' },
  { code: 'AR', ar: 'الأرجنتين', en: 'Argentina', fr: 'Argentine', es: 'Argentina', pt: 'Argentina', aliases: ['الارجنتين'] },
  { code: 'MX', ar: 'المكسيك', en: 'Mexico', fr: 'Mexique', es: 'México', pt: 'México' },
  { code: 'JP', ar: 'اليابان', en: 'Japan', fr: 'Japon', es: 'Japón', pt: 'Japão' },
  { code: 'KR', ar: 'كوريا الجنوبية', en: 'South Korea', fr: 'Corée du Sud', es: 'Corea del Sur', pt: 'Coreia do Sul' },
  { code: 'AU', ar: 'أستراليا', en: 'Australia', fr: 'Australie', es: 'Australia', pt: 'Austrália', aliases: ['استراليا'] },
];

const BY_CODE = new Map<string, OpportunityCountry>();
const LOOKUP = new Map<string, string>();

function normalizeToken(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

for (const c of OPPORTUNITY_COUNTRIES) {
  BY_CODE.set(c.code, c);
  LOOKUP.set(c.code.toLowerCase(), c.code);
  for (const label of [c.ar, c.en, c.fr, c.es, c.pt, ...(c.aliases || [])]) {
    LOOKUP.set(normalizeToken(label), c.code);
  }
}

export function resolveCountryIso(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z]{2}$/.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    return BY_CODE.has(upper) ? upper : upper;
  }

  const key = normalizeToken(trimmed);
  if (LOOKUP.has(key)) return LOOKUP.get(key)!;

  for (const [alias, code] of LOOKUP.entries()) {
    if (alias.length >= 3 && key.includes(alias)) return code;
  }
  return null;
}

export function getCountryByIso(code?: string | null): OpportunityCountry | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.toUpperCase());
}

export function getCountryDisplayName(isoOrRaw?: string | null, locale = 'ar'): string {
  if (!isoOrRaw) return '';
  const iso = resolveCountryIso(isoOrRaw);
  const entry = iso ? BY_CODE.get(iso) : undefined;
  if (!entry) return String(isoOrRaw).trim();
  const lang = locale.slice(0, 2).toLowerCase() as 'ar' | 'en' | 'fr' | 'es' | 'pt';
  return entry[lang] || entry.en || entry.ar;
}

export function getCountryMatchVariants(isoOrRaw?: string | null): string[] {
  if (!isoOrRaw) return [];
  const raw = String(isoOrRaw).trim();
  const iso = resolveCountryIso(raw);
  if (!iso) return [raw];
  const entry = BY_CODE.get(iso);
  if (!entry) return [iso, raw];
  return Array.from(
    new Set([
      iso,
      iso.toLowerCase(),
      entry.ar,
      entry.en,
      entry.fr,
      entry.es,
      entry.pt,
      ...(entry.aliases || []),
      raw,
    ]),
  );
}

export function getCountryFlagUrl(isoCode: string): string {
  return `https://flagcdn.com/w40/${isoCode.toLowerCase()}.png`;
}

export function getCountryFlagUrl2x(isoCode: string): string {
  return `https://flagcdn.com/w80/${isoCode.toLowerCase()}.png`;
}

export function isoToFlagEmoji(isoCode: string): string {
  const code = isoCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '';
  const A = 0x1f1e6;
  return String.fromCodePoint(A + code.charCodeAt(0) - 65, A + code.charCodeAt(1) - 65);
}
