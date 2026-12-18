export const OPPORTUNITY_TYPES = {
  trial:    { label: 'معايشة',        labelEn: 'Trial Stay',       emoji: '🏕️', color: '#00DC6C' },
  tryout:   { label: 'جلسة اختبار',   labelEn: 'Tryout Session',   emoji: '🧪', color: '#00C4EE' },
  training: { label: 'برنامج تدريبي', labelEn: 'Training Program', emoji: '🎓', color: '#9870E4' },
  loan:     { label: 'إعارة مؤقتة',   labelEn: 'Temporary Loan',   emoji: '📋', color: '#F0C438' },
  job:      { label: 'وظيفة رياضية',  labelEn: 'Sports Job',       emoji: '💼', color: '#EE6432' },
  camp:     { label: 'معسكر تدريبي',  labelEn: 'Training Camp',    emoji: '⛺', color: '#E85888' },
  scout:    { label: 'كشف مواهب',     labelEn: 'Talent Scout',     emoji: '🔍', color: '#3B82F6' },
  intl:     { label: 'فرصة دولية',    labelEn: 'International',    emoji: '🌍', color: '#9870E4' },
} as const;

export const FOOTBALL_POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];

export const POSITION_LABELS: Record<string, Record<string, string>> = {
  GK:  { ar: 'حارس مرمى',   en: 'Goalkeeper',        fr: 'Gardien',           es: 'Portero',           pt: 'Guarda-redes' },
  CB:  { ar: 'قلب دفاع',    en: 'Center Back',       fr: 'Défenseur central', es: 'Defensa central',   pt: 'Defesa central' },
  RB:  { ar: 'ظهير أيمن',   en: 'Right Back',        fr: 'Arrière droit',     es: 'Lateral derecho',   pt: 'Lateral direito' },
  LB:  { ar: 'ظهير أيسر',   en: 'Left Back',         fr: 'Arrière gauche',    es: 'Lateral izquierdo', pt: 'Lateral esquerdo' },
  CDM: { ar: 'وسط دفاعي',   en: 'Defensive Mid',     fr: 'Milieu défensif',   es: 'Pivote',            pt: 'Médio defensivo' },
  CM:  { ar: 'وسط ملعب',    en: 'Central Mid',       fr: 'Milieu central',    es: 'Mediocentro',       pt: 'Médio centro' },
  CAM: { ar: 'وسط هجومي',   en: 'Attacking Mid',     fr: 'Milieu offensif',   es: 'Mediapunta',        pt: 'Médio ofensivo' },
  RW:  { ar: 'جناح أيمن',   en: 'Right Winger',      fr: 'Ailier droit',      es: 'Extremo derecho',   pt: 'Extremo direito' },
  LW:  { ar: 'جناح أيسر',   en: 'Left Winger',       fr: 'Ailier gauche',     es: 'Extremo izquierdo', pt: 'Extremo esquerdo' },
  ST:  { ar: 'مهاجم صريح',  en: 'Striker',           fr: 'Buteur',            es: 'Delantero',         pt: 'Avançado' },
};

export function getPositionLabel(code: string, locale = 'ar'): string {
  const lang = locale.slice(0, 2).toLowerCase();
  const entry = POSITION_LABELS[code];
  if (!entry) return code;
  return entry[lang] || entry.en || code;
}

export const PUBLISHER_TYPES: string[] = ['club', 'academy', 'agent', 'trainer', 'marketer'];
