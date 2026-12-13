'use client';

import React, { useState } from 'react';
import {
  X,
  ImagePlus,
  Loader2,
  Globe,
  Sparkles,
  Check,
  BedDouble,
  Utensils,
  Bus,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  OPPORTUNITY_TYPE_VALUES,
  Opportunity,
  OpportunityFeeBasis,
  OpportunityFeeStatus,
  OpportunityType,
  OrganizerType,
} from '@/types/opportunities';
import { FOOTBALL_POSITIONS } from '@/lib/opportunities/config';
import { storageManager } from '@/lib/storage';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { broadcastNewOpportunity } from '@/lib/opportunities/notifications';
import {
  OPPORTUNITY_CURRENCIES,
  OPPORTUNITY_FEE_BASES,
  formatFeeBadge,
  getFeeBasisLabel,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
  resolveFeeInfo,
} from './opportunity-utils';
import { OPPORTUNITY_COUNTRIES, resolveCountryIso } from './countries';
import { OpportunityCountryFlag } from './OpportunityCountryFlag';

export interface OpportunityEditorProps {
  role: 'admin' | 'organizer';
  mode?: 'modal' | 'page';
  initialOpportunity?: Opportunity | null;
  defaultOrganizer?: {
    id: string;
    name: string;
    type: OrganizerType | 'admin';
  };
  onSaved?: (saved: Opportunity) => void;
  onCancel?: () => void;
}

const LANG_TABS = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
] as const;

function compressImage(file: File, maxWidth = 1280, quality = 0.84): Promise<File> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) =>
            resolve(
              blob
                ? new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
                    type: 'image/jpeg',
                  })
                : file,
            ),
          'image/jpeg',
          quality,
        );
      };
      img.onerror = () => resolve(file);
    };
    reader.onerror = () => resolve(file);
  });
}

export function OpportunityEditor({
  role,
  mode = 'modal',
  initialOpportunity,
  defaultOrganizer,
  onSaved,
  onCancel,
}: OpportunityEditorProps) {
  const isEditing = Boolean(initialOpportunity?.id);
  const rawTrans =
    (initialOpportunity as any)?.translations ||
    (initialOpportunity as any)?.metadata?.translations ||
    {};

  const initialFee = initialOpportunity
    ? resolveFeeInfo(initialOpportunity)
    : { status: 'unknown' as OpportunityFeeStatus, currency: 'EUR', isFrom: false };

  const [form, setForm] = useState({
    title: initialOpportunity?.title || '',
    opportunityType: (initialOpportunity?.opportunityType || 'intl') as OpportunityType,
    organizerName:
      initialOpportunity?.organizerName ||
      defaultOrganizer?.name ||
      'إدارة منصة الحلم',
    organizerType: (initialOpportunity?.organizerType ||
      (defaultOrganizer?.type && defaultOrganizer.type !== 'admin'
        ? defaultOrganizer.type
        : 'club')) as OrganizerType,
    organizerSocialUrl: initialOpportunity?.organizerSocialUrl || '',
    organizerLogo: initialOpportunity?.organizerLogo || '',
    description: initialOpportunity?.description || '',
    requirements: initialOpportunity?.requirements || '',
    coverImage: initialOpportunity?.coverImage || '',
    promoVideo: initialOpportunity?.promoVideo || '',
    country: resolveCountryIso(initialOpportunity?.countryCode || initialOpportunity?.country) || '',
    city: initialOpportunity?.city || '',
    location: initialOpportunity?.location || '',
    startDate: initialOpportunity?.startDate ? initialOpportunity.startDate.slice(0, 10) : '',
    endDate: initialOpportunity?.endDate ? initialOpportunity.endDate.slice(0, 10) : '',
    applicationDeadline: initialOpportunity?.applicationDeadline
      ? initialOpportunity.applicationDeadline.slice(0, 10)
      : '',
    maxApplicants: initialOpportunity?.maxApplicants || 50,
    ageMin: initialOpportunity?.ageMin ? String(initialOpportunity.ageMin) : '',
    ageMax: initialOpportunity?.ageMax ? String(initialOpportunity.ageMax) : '',
    gender: (initialOpportunity?.gender || 'male') as 'male' | 'female' | 'both',
    targetPositions: initialOpportunity?.targetPositions || ([] as string[]),
    providesAccommodation: Boolean(initialOpportunity?.providesAccommodation),
    providesMeals: Boolean(initialOpportunity?.providesMeals),
    providesTransport: Boolean(initialOpportunity?.providesTransport),
    feeStatus: initialFee.status as OpportunityFeeStatus,
    feeAmount: initialFee.amount !== undefined ? String(initialFee.amount) : '',
    feeCurrency: initialFee.currency || 'EUR',
    feeBasis: (initialFee.basis || 'per_player') as OpportunityFeeBasis,
    isFrom: Boolean(initialFee.isFrom),
    status: (initialOpportunity?.status || 'active') as Opportunity['status'],
    isActive: initialOpportunity ? initialOpportunity.isActive !== false : true,
    isFeatured: Boolean(initialOpportunity?.isFeatured),
    translations: rawTrans as Record<
      string,
      { title?: string; description?: string; requirements?: string }
    >,
  });

  const [uploading, setUploading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeLang, setActiveLang] = useState<'en' | 'fr' | 'es' | 'pt'>('en');

  const setField = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const togglePosition = (pos: string) => {
    setForm((prev) => ({
      ...prev,
      targetPositions: prev.targetPositions.includes(pos)
        ? prev.targetPositions.filter((p) => p !== pos)
        : [...prev.targetPositions, pos],
    }));
  };

  const handleImageUpload = async (file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const safeName = `${Date.now()}_${compressed.name.replace(/\s+/g, '_')}`;
      const uploaded = await storageManager.upload(
        'content',
        `opportunities/${safeName}`,
        compressed,
        { contentType: 'image/jpeg', upsert: true },
      );
      if (!uploaded?.publicUrl) throw new Error('تعذر رفع الصورة');
      setField('coverImage', uploaded.publicUrl);
      toast.success('تم رفع صورة الغلاف');
    } catch (err: any) {
      toast.error(err?.message || 'فشل رفع الصورة');
    } finally {
      setUploading(false);
    }
  };

  const handleAutoTranslate = async () => {
    if (!form.title.trim()) {
      toast.error('اكتب عنوان الفرصة أولاً');
      return;
    }
    setTranslating(true);
    try {
      const res = await authenticatedFetch('/api/admin/opportunities/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          requirements: form.requirements,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذرت الترجمة');
      setField('translations', json.translations || {});
      toast.success('تم توليد الترجمات (EN / FR / ES / PT) بنجاح');
    } catch (err: any) {
      toast.error(err?.message || 'حدث خطأ أثناء الترجمة');
    } finally {
      setTranslating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('يرجى إدخال عنوان الفرصة');
      return;
    }
    if (!form.country.trim()) {
      toast.error('يرجى اختيار الدولة');
      return;
    }
    if (form.feeStatus === 'paid' && (!form.feeAmount || Number(form.feeAmount) <= 0)) {
      toast.error('يرجى إدخال قيمة رسوم أكبر من صفر أو اختيار مجانية / تحددها الجهة المنظمة');
      return;
    }

    setSaving(true);
    try {
      const durationDays =
        form.startDate && form.endDate
          ? Math.max(
              1,
              Math.ceil(
                (new Date(form.endDate).getTime() - new Date(form.startDate).getTime()) /
                  86_400_000,
              ) + 1,
            )
          : 0;

      const isPaid = form.feeStatus === 'paid';
      const numericFee = isPaid ? Number(form.feeAmount) : null;
      const deadlineClean = form.applicationDeadline.trim() || null;

      const payload: Record<string, any> = {
        ...(isEditing ? { id: initialOpportunity!.id } : {}),
        title: form.title.trim(),
        opportunityType: form.opportunityType,
        organizerId:
          initialOpportunity?.organizerId || defaultOrganizer?.id || 'admin',
        organizerName: form.organizerName.trim() || 'إدارة منصة الحلم',
        organizerType: form.organizerType,
        organizerSocialUrl: form.organizerSocialUrl.trim() || null,
        organizerLogo: form.organizerLogo.trim() || null,
        description: form.description.trim(),
        requirements: form.requirements.trim(),
        country: form.country.trim(),
        countryCode: form.country.trim(),
        city: form.city.trim(),
        location: form.location.trim(),
        startDate: form.startDate.trim() || null,
        endDate: form.endDate.trim() || null,
        durationDays,
        applicationDeadline: deadlineClean,
        deadline: deadlineClean,
        maxApplicants: Math.max(1, Number(form.maxApplicants) || 50),
        ageMin: form.ageMin ? Number(form.ageMin) : null,
        ageMax: form.ageMax ? Number(form.ageMax) : null,
        gender: form.gender,
        targetPositions: form.targetPositions,
        providesAccommodation: form.providesAccommodation,
        providesMeals: form.providesMeals,
        providesTransport: form.providesTransport,
        feeStatus: form.feeStatus,
        feeAmount: numericFee,
        feeCurrency: isPaid ? form.feeCurrency : null,
        feeBasis: isPaid ? form.feeBasis : null,
        isFrom: isPaid ? Boolean(form.isFrom) : false,
        isPaid,
        fee: numericFee,
        currency: isPaid ? form.feeCurrency : null,
        coverImage: form.coverImage.trim() || null,
        promoVideo: form.promoVideo.trim() || null,
        status: form.status,
        isActive: role === 'admin' ? form.isActive : form.status === 'active',
        isFeatured: role === 'admin' ? form.isFeatured : false,
        ...(Object.keys(form.translations || {}).length > 0
          ? { translations: form.translations }
          : {}),
      };

      const endpoint =
        role === 'admin' ? '/api/admin/opportunities' : '/api/opportunities';
      const method = isEditing ? 'PATCH' : 'POST';

      const res = await authenticatedFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'فشل حفظ الفرصة');

      const savedId = json?.item?.id || json?.id || initialOpportunity?.id;
      if (!isEditing && savedId && payload.status === 'active') {
        broadcastNewOpportunity({
          opportunityId: savedId,
          opportunityTitle: payload.title,
          opportunityType: payload.opportunityType,
          organizerName: payload.organizerName,
          organizerType: payload.organizerType,
        }).catch(() => {});
      }

      const normalized = normalizeOpportunityRecord(
        json?.item || { ...initialOpportunity, ...payload, id: savedId },
        'ar',
      );
      toast.success(isEditing ? 'تم تحديث الفرصة بنجاح' : 'تم نشر الفرصة بنجاح');
      onSaved?.(normalized);
    } catch (err: any) {
      toast.error(err?.message || 'حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600';

  const editorBody = (
    <form
      onSubmit={handleSubmit}
      dir="rtl"
      onClick={(e) => e.stopPropagation()}
      className={
        mode === 'modal'
          ? 'bg-white rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden'
          : 'bg-white rounded-2xl w-full max-w-3xl mx-auto shadow-sm border border-slate-200 overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-6 py-4 bg-[#0B1426] text-white flex items-center justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold">
            {isEditing ? 'تعديل بيانات الفرصة' : 'إضافة فرصة رياضية جديدة'}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            تظهر تلقائياً بـ 5 لغات في صفحة الفرص العامة وتطبيق الموبايل
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Form Body */}
      <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5">
        {/* 1. Core Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              عنوان الفرصة / البطولة *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="مثال: بطولة MADCUP الدولية في مدريد — يونيو 2026"
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">نوع الفرصة</label>
            <select
              value={form.opportunityType}
              onChange={(e) => setField('opportunityType', e.target.value as OpportunityType)}
              className={inputCls}
            >
              {OPPORTUNITY_TYPE_VALUES.map((k) => (
                <option key={k} value={k}>
                  {getOpportunityTypeLabel(k, 'ar')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">حالة النشر</label>
            <select
              value={form.status}
              onChange={(e) => setField('status', e.target.value as Opportunity['status'])}
              className={inputCls}
            >
              <option value="active">نشطة (متاحة للتقديم)</option>
              <option value="draft">مسودة (مخفية مؤقتاً)</option>
              <option value="closed">مغلقة (انتهى التقديم)</option>
            </select>
          </div>

          {role === 'admin' && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  اسم الجهة المنظمة الظاهر للاعبين
                </label>
                <input
                  type="text"
                  value={form.organizerName}
                  onChange={(e) => setField('organizerName', e.target.value)}
                  placeholder="مثال: MADCUP Madrid / إدارة منصة الحلم"
                  className={inputCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">تصنيف المنظم</label>
                <select
                  value={form.organizerType}
                  onChange={(e) => setField('organizerType', e.target.value as OrganizerType)}
                  className={inputCls}
                >
                  <option value="club">نادي</option>
                  <option value="academy">أكاديمية / بطولة</option>
                  <option value="agent">وكيل لاعبين</option>
                  <option value="trainer">مدرب</option>
                  <option value="marketer">مسوّق رياضي</option>
                </select>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              رابط السوشيال ميديا أو الموقع الرسمي لصاحب الفرصة
            </label>
            <input
              type="url"
              dir="ltr"
              value={form.organizerSocialUrl}
              onChange={(e) => setField('organizerSocialUrl', e.target.value)}
              placeholder="https://instagram.com/... أو https://..."
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              رابط شعار صاحب الفرصة (اختياري)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                dir="ltr"
                value={form.organizerLogo}
                onChange={(e) => setField('organizerLogo', e.target.value)}
                placeholder="https://..."
                className={inputCls}
              />
              {form.organizerLogo && (
                <img
                  src={form.organizerLogo}
                  alt="Organizer logo preview"
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                />
              )}
            </div>
          </div>
        </div>

        {/* 2. Cover Image (Upload or URL — preserved safely in metadata!) */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-bold text-slate-700">صورة الغلاف</label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors">
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5" />
              )}
              <span>{uploading ? 'جاري الرفع...' : 'رفع صورة من جهازك'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleImageUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          <input
            type="url"
            dir="ltr"
            value={form.coverImage}
            onChange={(e) => setField('coverImage', e.target.value)}
            placeholder="https://assets.el7lm.com/opportunities/..."
            className={inputCls}
          />

          {form.coverImage && (
            <div className="relative h-36 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              <img
                src={form.coverImage}
                alt="Cover preview"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setField('coverImage', '')}
                className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-bold"
              >
                إزالة الصورة
              </button>
            </div>
          )}
        </div>

        {/* 3. Location (ISO Country + Auto Flag) & Nullable Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">الدولة (ISO) *</label>
            <div className="flex items-center gap-2">
              {form.country && (
                <div className="h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                  <OpportunityCountryFlag country={form.country} locale="ar" size="md" />
                </div>
              )}
              <select
                required
                value={form.country}
                onChange={(e) => setField('country', e.target.value)}
                className={inputCls}
              >
                <option value="">اختر الدولة...</option>
                {OPPORTUNITY_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.ar} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">المدينة</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setField('city', e.target.value)}
              placeholder="مثال: مدريد / القاهرة"
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">الملعب / المقر</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setField('location', e.target.value)}
              placeholder="اختياري"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">تاريخ البداية (اختياري)</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setField('startDate', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">تاريخ النهاية (اختياري)</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setField('endDate', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-800 block">
                آخر موعد للتسجيل (اختياري)
              </label>
              {form.applicationDeadline && (
                <button
                  type="button"
                  onClick={() => setField('applicationDeadline', '')}
                  className="text-[11px] font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5"
                >
                  <X className="w-3 h-3" />
                  <span>مسح</span>
                </button>
              )}
            </div>
            <input
              type="date"
              value={form.applicationDeadline}
              onChange={(e) => setField('applicationDeadline', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {/* 4. Age, Capacity & Fee */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">العمر من</label>
            <input
              type="number"
              min={6}
              max={50}
              value={form.ageMin}
              onChange={(e) => setField('ageMin', e.target.value)}
              placeholder="14"
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">العمر إلى</label>
            <input
              type="number"
              min={6}
              max={50}
              value={form.ageMax}
              onChange={(e) => setField('ageMax', e.target.value)}
              placeholder="21"
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">العدد الأقصى</label>
            <input
              type="number"
              min={1}
              value={form.maxApplicants}
              onChange={(e) => setField('maxApplicants', Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">الفئة</label>
            <select
              value={form.gender}
              onChange={(e) => setField('gender', e.target.value as any)}
              className={inputCls}
            >
              <option value="male">شباب / رجال</option>
              <option value="female">سيدات</option>
              <option value="both">الجميع</option>
            </select>
          </div>
        </div>

        {/* 5. Positions & Included Benefits */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            المراكز المطلوبة (اتركها فارغة إذا كانت متاحة لجميع المراكز)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FOOTBALL_POSITIONS.map((pos) => {
              const selected = form.targetPositions.includes(pos);
              return (
                <button
                  key={pos}
                  type="button"
                  onClick={() => togglePosition(pos)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-mono font-bold border transition-colors ${
                    selected
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {pos}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setField('providesAccommodation', !form.providesAccommodation)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
              form.providesAccommodation
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <BedDouble className="w-4 h-4" />
            <span>تشمل إقامة</span>
          </button>

          <button
            type="button"
            onClick={() => setField('providesMeals', !form.providesMeals)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
              form.providesMeals
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>تشمل وجبات</span>
          </button>

          <button
            type="button"
            onClick={() => setField('providesTransport', !form.providesTransport)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
              form.providesTransport
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <Bus className="w-4 h-4" />
            <span>تشمل انتقالات</span>
          </button>

          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setField('isFeatured', !form.isFeatured)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                form.isFeatured
                  ? 'bg-amber-400 text-slate-950 border-amber-400'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <Star className="w-4 h-4" />
              <span>تمييز في المقدمة</span>
            </button>
          )}
        </div>

        {/* Structured Fee & Live Badge Preview */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-800">حالة الرسوم</label>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'unknown', label: 'تحددها الجهة المنظمة' },
                  { key: 'free', label: 'مجانية (Free)' },
                  { key: 'paid', label: 'مدفوعة (برسوم)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setField('feeStatus', opt.key)}
                  className={`h-9 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    form.feeStatus === opt.key
                      ? opt.key === 'free'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : opt.key === 'paid'
                          ? 'bg-slate-900 text-amber-300 border-slate-900'
                          : 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {form.feeStatus === 'paid' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">قيمة الرسوم *</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={form.feeAmount}
                  onChange={(e) => setField('feeAmount', e.target.value)}
                  placeholder="مثال: 250"
                  className={inputCls}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">العملة</label>
                <select
                  value={form.feeCurrency}
                  onChange={(e) => setField('feeCurrency', e.target.value)}
                  className={inputCls}
                >
                  {OPPORTUNITY_CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">نطاق الرسوم</label>
                <select
                  value={form.feeBasis}
                  onChange={(e) => setField('feeBasis', e.target.value as OpportunityFeeBasis)}
                  className={inputCls}
                >
                  {OPPORTUNITY_FEE_BASES.map((basis) => (
                    <option key={basis} value={basis}>
                      {getFeeBasisLabel(basis, 'ar')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setField('isFrom', !form.isFrom)}
                  className={`w-full h-11 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    form.isFrom
                      ? 'bg-amber-400 text-slate-950 border-amber-400'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {form.isFrom ? 'مفعل: تبدأ من' : 'تبدأ من (اختياري)'}
                </button>
              </div>
            </div>
          )}

          {/* Live Pre-Publish Badge Preview */}
          {(() => {
            const feeInput = {
              feeStatus: form.feeStatus,
              feeAmount: form.feeAmount ? Number(form.feeAmount) : undefined,
              feeCurrency: form.feeCurrency,
              feeBasis: form.feeBasis,
              isFrom: form.isFrom,
            };
            const arPreview = formatFeeBadge(feeInput, 'ar');
            const enPreview = formatFeeBadge(feeInput, 'en');
            return (
              <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-500">
                  معاينة الشارة قبل النشر:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {form.country && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800">
                      <OpportunityCountryFlag country={form.country} locale="ar" showName size="xs" />
                    </span>
                  )}
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${arPreview.badgeCls}`}>
                    {arPreview.text}
                  </span>
                  <span
                    dir="ltr"
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${enPreview.badgeCls}`}
                  >
                    {enPreview.text}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>

        {/* 6. Description & Requirements */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">تفاصيل ووصف الفرصة</label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="اكتب وصفاً واضحاً للاعبين حول برنامج البطولة أو المعايشة..."
            className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">
            شروط القبول والموعد النهائي (اختياري)
          </label>
          <textarea
            rows={2}
            value={form.requirements}
            onChange={(e) => setField('requirements', e.target.value)}
            placeholder="مثال: جواز سفر ساري وفيديو مهارات حديث..."
            className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        {/* 7. Multi-language Auto-Translation Review (Admin) */}
        {role === 'admin' && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-700" />
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    الترجمة للغات العالمية (EN / FR / ES / PT)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    تُترجم تلقائياً عند الحفظ أو يمكنك توليدها ومراجعتها الآن
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={translating}
                onClick={handleAutoTranslate}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 transition-colors"
              >
                {translating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>ترجمة تلقائية الآن</span>
              </button>
            </div>

            <div className="flex gap-1.5 flex-wrap">
              {LANG_TABS.map((lt) => {
                const filled = Boolean(form.translations?.[lt.code]?.title);
                return (
                  <button
                    key={lt.code}
                    type="button"
                    onClick={() => setActiveLang(lt.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                      activeLang === lt.code
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>{lt.label}</span>
                    {filled && <Check className="w-3 h-3 text-emerald-400" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2" dir="ltr">
              <input
                type="text"
                value={form.translations?.[activeLang]?.title || ''}
                onChange={(e) =>
                  setField('translations', {
                    ...form.translations,
                    [activeLang]: {
                      ...(form.translations?.[activeLang] || {}),
                      title: e.target.value,
                    },
                  })
                }
                placeholder={`Translated title (${activeLang.toUpperCase()})`}
                className={inputCls}
              />
              <textarea
                rows={2}
                value={form.translations?.[activeLang]?.description || ''}
                onChange={(e) =>
                  setField('translations', {
                    ...form.translations,
                    [activeLang]: {
                      ...(form.translations?.[activeLang] || {}),
                      description: e.target.value,
                    },
                  })
                }
                placeholder={`Translated description (${activeLang.toUpperCase()})`}
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-white transition-colors"
          >
            إلغاء
          </button>
        )}
        <button
          type="submit"
          disabled={saving || uploading}
          className="min-h-[44px] px-7 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isEditing ? 'حفظ التعديلات' : 'نشر الفرصة'}</span>
        </button>
      </div>
    </form>
  );

  if (mode === 'page') return editorBody;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onCancel}
    >
      {editorBody}
    </div>
  );
}
