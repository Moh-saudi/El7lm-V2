// قائمة الدول مع أكوادها والعملات وأطوال أرقام الهاتف
// مصدر البيانات: صفحة التسجيل (أصدق مصدر للبيانات)
export interface Country {
  name: string;           // الاسم العربي
  iso?: string;           // كود ISO-2 للدولة (مثل SA)
  code: string;           // كود الدولة (مثل +966)
  currency: string;       // العملة
  currencySymbol: string; // رمز العملة
  phoneLength: number;    // طول الرقم المحلي
  phonePattern: string;   // نمط الرقم المحلي
}

export const countries: Country[] = [
  { name: 'السعودية', iso: 'SA', code: '+966', currency: 'SAR', currencySymbol: 'ر.س', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'الإمارات', iso: 'AE', code: '+971', currency: 'AED', currencySymbol: 'د.إ', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'الكويت', iso: 'KW', code: '+965', currency: 'KWD', currencySymbol: 'د.ك', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'قطر', iso: 'QA', code: '+974', currency: 'QAR', currencySymbol: 'ر.ق', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'البحرين', iso: 'BH', code: '+973', currency: 'BHD', currencySymbol: 'د.ب', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'عمان', iso: 'OM', code: '+968', currency: 'OMR', currencySymbol: 'ر.ع', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'مصر', iso: 'EG', code: '+20', currency: 'EGP', currencySymbol: 'ج.م', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'الأردن', iso: 'JO', code: '+962', currency: 'JOD', currencySymbol: 'د.أ', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'لبنان', iso: 'LB', code: '+961', currency: 'LBP', currencySymbol: 'ل.ل', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'العراق', iso: 'IQ', code: '+964', currency: 'IQD', currencySymbol: 'د.ع', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'سوريا', iso: 'SY', code: '+963', currency: 'SYP', currencySymbol: 'ل.س', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'المغرب', iso: 'MA', code: '+212', currency: 'MAD', currencySymbol: 'د.م', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'الجزائر', iso: 'DZ', code: '+213', currency: 'DZD', currencySymbol: 'د.ج', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'تونس', iso: 'TN', code: '+216', currency: 'TND', currencySymbol: 'د.ت', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'ليبيا', iso: 'LY', code: '+218', currency: 'LYD', currencySymbol: 'د.ل', phoneLength: 9, phonePattern: '[0-9]{9}' },
  // مضافة حديثاً
  { name: 'السودان', iso: 'SD', code: '+249', currency: 'SDG', currencySymbol: 'ج.س', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'السنغال', iso: 'SN', code: '+221', currency: 'XOF', currencySymbol: 'Fr', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'ساحل العاج', iso: 'CI', code: '+225', currency: 'XOF', currencySymbol: 'Fr', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'جيبوتي', iso: 'DJ', code: '+253', currency: 'DJF', currencySymbol: 'Fr', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'إسبانيا', iso: 'ES', code: '+34', currency: 'EUR', currencySymbol: '€', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'فرنسا', iso: 'FR', code: '+33', currency: 'EUR', currencySymbol: '€', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'إنجلترا', iso: 'GB', code: '+44', currency: 'GBP', currencySymbol: '£', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'البرتغال', iso: 'PT', code: '+351', currency: 'EUR', currencySymbol: '€', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'إيطاليا', iso: 'IT', code: '+39', currency: 'EUR', currencySymbol: '€', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'اليونان', iso: 'GR', code: '+30', currency: 'EUR', currencySymbol: '€', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'قبرص', iso: 'CY', code: '+357', currency: 'EUR', currencySymbol: '€', phoneLength: 8, phonePattern: '[0-9]{8}' },
  { name: 'تركيا', iso: 'TR', code: '+90', currency: 'TRY', currencySymbol: '₺', phoneLength: 10, phonePattern: '[0-9]{10}' },
  { name: 'تايلاند', iso: 'TH', code: '+66', currency: 'THB', currencySymbol: '฿', phoneLength: 9, phonePattern: '[0-9]{9}' },
  { name: 'اليمن', iso: 'YE', code: '+967', currency: 'YER', currencySymbol: 'ر.ي', phoneLength: 9, phonePattern: '[0-9]{9}' },
];

// دالة للحصول على دولة من كود الدولة
export const getCountryByCode = (code: string): Country | undefined => {
  return countries.find(country => country.code === code);
};

// دالة للحصول على دولة من الاسم
export const getCountryByName = (name: string): Country | undefined => {
  return countries.find(country => country.name === name);
};

// دالة لتطبيع رقم الهاتف
export const normalizePhone = (countryCode: string, phone: string): string => {
  // إزالة أي صفر في بداية الرقم المحلي
  let local = phone.replace(/^0+/, '');
  // إزالة أي رموز أو فراغات
  local = local.replace(/\D/g, '');
  // دمج كود الدولة مع الرقم المحلي (بدون +)
  return `${countryCode.replace(/\D/g, '')}${local}`;
};

// دالة للتحقق من صحة رقم الهاتف مع البلد
export const validatePhoneWithCountry = (phone: string, countryCode: string): { isValid: boolean; error?: string } => {
  const country = getCountryByCode(countryCode);
  if (!country) {
    return { isValid: false, error: 'البلد غير موجود' };
  }

  // تطبيع الرقم
  const normalizedPhone = normalizePhone(countryCode, phone);

  // التحقق من أن الرقم يبدأ بكود الدولة
  const expectedCountryCode = countryCode.replace(/\D/g, '');
  if (!normalizedPhone.startsWith(expectedCountryCode)) {
    return { isValid: false, error: `الرقم يجب أن يبدأ بكود الدولة ${countryCode}` };
  }

  // استخراج الرقم المحلي
  const localNumber = normalizedPhone.substring(expectedCountryCode.length);

  // التحقق من طول الرقم المحلي
  if (localNumber.length !== country.phoneLength) {
    return { isValid: false, error: `الرقم المحلي يجب أن يكون ${country.phoneLength} أرقام` };
  }

  // التحقق من نمط الرقم
  const pattern = new RegExp(`^${country.phonePattern}$`);
  if (!pattern.test(localNumber)) {
    return { isValid: false, error: `الرقم لا يطابق النمط المطلوب للبلد` };
  }

  return { isValid: true };
};

// دالة لاستخراج الرقم المحلي من الرقم الكامل
export const extractLocalNumber = (fullPhone: string, countryCode: string): string => {
  const country = getCountryByCode(countryCode);
  if (!country) return fullPhone;

  const expectedCountryCode = countryCode.replace(/\D/g, '');
  const cleanPhone = fullPhone.replace(/\D/g, '');

  if (cleanPhone.startsWith(expectedCountryCode)) {
    return cleanPhone.substring(expectedCountryCode.length);
  }

  return cleanPhone;
};

// دالة لتحديد البلد من رقم الهاتف
export const detectCountryFromPhone = (phone: string): Country | undefined => {
  const cleanPhone = phone.replace(/\D/g, '');

  for (const country of countries) {
    const countryCode = country.code.replace(/\D/g, '');
    if (cleanPhone.startsWith(countryCode)) {
      return country;
    }
  }

  return undefined;
};

// تحليل ذكي للرقم لفهم حالته
export interface PhoneAnalysis {
  originalPhone: string;
  countryCode: string;
  localNumber: string;           // الرقم المحلي (بدون كود البلد)
  fullNumber: string;            // الرقم الكامل (كود + محلي)
  isValid: boolean;
  hasCountryCodeInPhone: boolean; // هل الرقم يحتوي على كود البلد في بدايته؟
  issues: string[];              // قائمة المشاكل
  suggestions: string[];         // اقتراحات الإصلاح
  status: 'valid' | 'fixable' | 'invalid';
}

// دالة التحليل الذكي للرقم
export const analyzePhoneNumber = (phone: string, countryCode: string): PhoneAnalysis => {
  const issues: string[] = [];
  const suggestions: string[] = [];

  // تنظيف المدخلات
  const cleanPhone = (phone || '').replace(/\D/g, '');
  const cleanCode = (countryCode || '').replace(/\D/g, '');

  // البحث عن البلد
  const country = getCountryByCode(countryCode);

  if (!cleanPhone) {
    return {
      originalPhone: phone,
      countryCode,
      localNumber: '',
      fullNumber: '',
      isValid: false,
      hasCountryCodeInPhone: false,
      issues: ['رقم الهاتف فارغ'],
      suggestions: ['يجب إدخال رقم هاتف'],
      status: 'invalid'
    };
  }

  if (!country) {
    return {
      originalPhone: phone,
      countryCode,
      localNumber: cleanPhone,
      fullNumber: cleanPhone,
      isValid: false,
      hasCountryCodeInPhone: false,
      issues: ['كود البلد غير معروف أو مفقود'],
      suggestions: ['يجب تحديد كود البلد الصحيح'],
      status: 'invalid'
    };
  }

  // فحص هل الرقم يبدأ بكود البلد
  const hasCountryCodeInPhone = cleanPhone.startsWith(cleanCode);

  // استخراج الرقم المحلي
  let localNumber: string;
  if (hasCountryCodeInPhone) {
    localNumber = cleanPhone.substring(cleanCode.length);
  } else {
    // إزالة الصفر البادئ إن وجد
    localNumber = cleanPhone.replace(/^0+/, '');
  }

  // التحقق من طول الرقم المحلي
  const expectedLength = country.phoneLength;
  const actualLength = localNumber.length;

  if (actualLength !== expectedLength) {
    issues.push(`طول الرقم المحلي ${actualLength} أرقام، المتوقع ${expectedLength} لـ${country.name}`);

    if (actualLength < expectedLength) {
      suggestions.push(`الرقم قصير، يجب أن يكون ${expectedLength} أرقام`);
    } else {
      suggestions.push(`الرقم طويل، يجب أن يكون ${expectedLength} أرقام`);
    }
  }

  // إنشاء الرقم الكامل
  const fullNumber = `${cleanCode}${localNumber}`;

  // تحديد الحالة
  let status: 'valid' | 'fixable' | 'invalid';
  let isValid = false;

  if (issues.length === 0) {
    status = 'valid';
    isValid = true;
  } else if (hasCountryCodeInPhone && actualLength === expectedLength) {
    // الرقم يحتوي على الكود لكن يمكن إصلاحه
    status = 'fixable';
    issues.push('كود البلد مكرر في الرقم');
    suggestions.push('سيتم إزالة كود البلد من بداية الرقم');
  } else if (Math.abs(actualLength - expectedLength) <= 2) {
    // فرق بسيط في الطول - قابل للمراجعة
    status = 'fixable';
  } else {
    status = 'invalid';
  }

  return {
    originalPhone: phone,
    countryCode,
    localNumber,
    fullNumber,
    isValid,
    hasCountryCodeInPhone,
    issues,
    suggestions,
    status
  };
};

// دالة التطبيع الذكي - تعيد الرقم المحلي الصحيح
export const smartNormalizePhone = (phone: string, countryCode: string): {
  localPhone: string;
  fullPhone: string;
  wasFixed: boolean;
  fixDescription?: string;
} => {
  const analysis = analyzePhoneNumber(phone, countryCode);

  const wasFixed = analysis.hasCountryCodeInPhone || analysis.originalPhone !== analysis.localNumber;

  return {
    localPhone: analysis.localNumber,
    fullPhone: analysis.fullNumber,
    wasFixed,
    fixDescription: wasFixed ?
      (analysis.hasCountryCodeInPhone ? 'تم إزالة كود البلد المكرر' : 'تم تطبيع الرقم') :
      undefined
  };
};

// دالة للحصول على تفاصيل التحقق للعرض في الواجهة
export const getPhoneValidationDetails = (phone: string, countryCode: string): {
  status: 'valid' | 'warning' | 'error';
  statusText: string;
  statusColor: string;
  details: string;
  canFix: boolean;
} => {
  const analysis = analyzePhoneNumber(phone, countryCode);

  if (analysis.status === 'valid') {
    return {
      status: 'valid',
      statusText: 'صحيح',
      statusColor: 'text-green-600 bg-green-50',
      details: `رقم ${getCountryByCode(countryCode)?.name || 'غير معروف'} صحيح`,
      canFix: false
    };
  }

  if (analysis.status === 'fixable') {
    return {
      status: 'warning',
      statusText: 'يحتاج إصلاح',
      statusColor: 'text-amber-600 bg-amber-50',
      details: analysis.issues.join('، '),
      canFix: true
    };
  }

  return {
    status: 'error',
    statusText: 'غير صالح',
    statusColor: 'text-red-600 bg-red-50',
    details: analysis.issues.join('، '),
    canFix: false
  };
};

// قائمة الدول العربية
export const arabicCountries = countries.filter(country =>
  ['+966', '+971', '+965', '+974', '+973', '+968', '+20', '+962', '+961', '+964', '+963', '+212', '+213', '+216', '+218', '+249', '+967'].includes(country.code)
);

// قائمة الدول غير العربية
export const nonArabicCountries = countries.filter(country =>
  !['+966', '+971', '+965', '+974', '+973', '+968', '+20', '+962', '+961', '+964', '+963', '+212', '+213', '+216', '+218', '+249', '+967'].includes(country.code)
);

// دالة للحصول على اسم الدولة مترجماً
export const getTranslatedCountryName = (code: string, locale: string): string => {
  const translations: Record<string, Record<string, string>> = {
    ar: {
      '+966': 'السعودية', '+971': 'الإمارات', '+965': 'الكويت', '+974': 'قطر',
      '+973': 'البحرين', '+968': 'عمان', '+20': 'مصر', '+962': 'الأردن',
      '+961': 'لبنان', '+964': 'العراق', '+963': 'سوريا', '+212': 'المغرب',
      '+213': 'الجزائر', '+216': 'تونس', '+218': 'ليبيا', '+249': 'السودان',
      '+221': 'السنغال', '+225': 'ساحل العاج', '+253': 'جيبوتي', '+34': 'إسبانيا',
      '+33': 'فرنسا', '+44': 'إنجلترا', '+351': 'البرتغال', '+39': 'إيطاليا',
      '+30': 'اليونان', '+357': 'قبرص', '+90': 'تركيا', '+66': 'تايلاند',
      '+967': 'اليمن'
    },
    en: {
      '+966': 'Saudi Arabia', '+971': 'UAE', '+965': 'Kuwait', '+974': 'Qatar',
      '+973': 'Bahrain', '+968': 'Oman', '+20': 'Egypt', '+962': 'Jordan',
      '+961': 'Lebanon', '+964': 'Iraq', '+963': 'Syria', '+212': 'Morocco',
      '+213': 'Algeria', '+216': 'Tunisia', '+218': 'Libya', '+249': 'Sudan',
      '+221': 'Senegal', '+225': 'Ivory Coast', '+253': 'Djibouti', '+34': 'Spain',
      '+33': 'France', '+44': 'England', '+351': 'Portugal', '+39': 'Italy',
      '+30': 'Greece', '+357': 'Cyprus', '+90': 'Turkey', '+66': 'Thailand',
      '+967': 'Yemen'
    },
    fr: {
      '+966': 'Arabie saoudite', '+971': 'Émirats arabes unis', '+965': 'Koweït', '+974': 'Qatar',
      '+973': 'Bahreïn', '+968': 'Oman', '+20': 'Égypte', '+962': 'Jordanie',
      '+961': 'Liban', '+964': 'Irak', '+963': 'Syrie', '+212': 'Maroc',
      '+213': 'Algérie', '+216': 'Tunisie', '+218': 'Libye', '+249': 'Soudan',
      '+221': 'Sénégal', '+225': "Côte d'Ivoire", '+253': 'Djibouti', '+34': 'Espagne',
      '+33': 'France', '+44': 'Royaume-Uni', '+351': 'Portugal', '+39': 'Italie',
      '+30': 'Grèce', '+357': 'Chypre', '+90': 'Turquie', '+66': 'Thaïlande',
      '+967': 'Yémen'
    },
    es: {
      '+966': 'Arabia Saudita', '+971': 'EAU', '+965': 'Kuwait', '+974': 'Catar',
      '+973': 'Baréin', '+968': 'Omán', '+20': 'Egipto', '+962': 'Jordania',
      '+961': 'Líbano', '+964': 'Irak', '+963': 'Siria', '+212': 'Marruecos',
      '+213': 'Argelia', '+216': 'Túnez', '+218': 'Libia', '+249': 'Sudán',
      '+221': 'Senegal', '+225': 'Costa de Marfil', '+253': 'Yibuti', '+34': 'España',
      '+33': 'Francia', '+44': 'Inglaterra', '+351': 'Portugal', '+39': 'Italia',
      '+30': 'Grecia', '+357': 'Chipre', '+90': 'Turquía', '+66': 'Tailandia',
      '+967': 'Yemen'
    },
    pt: {
      '+966': 'Arábia Saudita', '+971': 'EAU', '+965': 'Kuwait', '+974': 'Catar',
      '+973': 'Bahrein', '+968': 'Omã', '+20': 'Egito', '+962': 'Jordânia',
      '+961': 'Líbano', '+964': 'Iraque', '+963': 'Síria', '+212': 'Marrocos',
      '+213': 'Argélia', '+216': 'Tunísia', '+218': 'Líbia', '+249': 'Sudão',
      '+221': 'Senegal', '+225': 'Costa do Marfim', '+253': 'Djibuti', '+34': 'Espanha',
      '+33': 'França', '+44': 'Inglaterra', '+351': 'Portugal', '+39': 'Itália',
      '+30': 'Grécia', '+357': 'Chipre', '+90': 'Turquia', '+66': 'Tailândia',
      '+967': 'Iêmen'
    }
  };

  const localized = translations[locale] || translations['en'];
  return localized[code] || translations['ar'][code] || code;
};



