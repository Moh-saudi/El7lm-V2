'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/config';
import { AlertCircle, ArrowLeft, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  claimDashboardPrompt,
  getActiveDashboardPrompt,
  releaseDashboardPrompt,
  subscribeDashboardPrompt,
} from '@/lib/ui/dashboard-prompt-queue';

const REQUIRED_FIELDS: Record<string, { key: string; label: string; columns?: string[] }[]> = {
  academy: [
    { key: 'academy_name', label: 'اسم الأكاديمية' },
    { key: 'academy_type', label: 'نوع الأكاديمية' },
    { key: 'country', label: 'الدولة' },
    { key: 'city', label: 'المدينة' },
    { key: 'phone', label: 'رقم الهاتف' },
    { key: 'email', label: 'البريد الإلكتروني' },
    { key: 'description', label: 'نبذة عن الأكاديمية' },
    { key: 'founding_year', label: 'سنة التأسيس' },
  ],
  club: [
    { key: 'club_name', label: 'اسم النادي' },
    { key: 'country', label: 'الدولة' },
    { key: 'city', label: 'المدينة' },
    { key: 'phone', label: 'رقم الهاتف' },
    { key: 'email', label: 'البريد الإلكتروني' },
    { key: 'description', label: 'نبذة عن النادي' },
  ],
  player: [
    { key: 'name', label: 'الاسم', columns: ['name', 'full_name'] },
    { key: 'nationality', label: 'الجنسية', columns: ['nationality', 'country'] },
    { key: 'position', label: 'المركز', columns: ['position', 'primary_position', 'playing_position'] },
    { key: 'phone', label: 'رقم الهاتف', columns: ['phone', 'whatsapp'] },
    { key: 'dateOfBirth', label: 'تاريخ الميلاد', columns: ['birth_date', 'dateOfBirth'] },
  ],
  trainer: [
    { key: 'name', label: 'الاسم' },
    { key: 'country', label: 'الدولة' },
    { key: 'phone', label: 'رقم الهاتف' },
    { key: 'email', label: 'البريد الإلكتروني' },
    { key: 'specialization', label: 'التخصص' },
  ],
  agent: [
    { key: 'name', label: 'الاسم' },
    { key: 'country', label: 'الدولة' },
    { key: 'phone', label: 'رقم الهاتف' },
    { key: 'email', label: 'البريد الإلكتروني' },
  ],
  marketer: [
    { key: 'name', label: 'الاسم' },
    { key: 'country', label: 'الدولة' },
    { key: 'phone', label: 'رقم الهاتف' },
    { key: 'email', label: 'البريد الإلكتروني' },
  ],
};

const COLLECTION_MAP: Record<string, string> = {
  academy: 'academies',
  club: 'clubs',
  player: 'players',
  trainer: 'trainers',
  agent: 'agents',
  marketer: 'marketers',
};

const PROFILE_PATH: Record<string, string> = {
  academy: '/dashboard/academy/profile',
  club: '/dashboard/club/profile',
  player: '/dashboard/player/profile',
  trainer: '/dashboard/trainer/profile',
  agent: '/dashboard/agent/profile',
  marketer: '/dashboard/marketer/profile',
};

const REMINDER_INTERVAL_MS = 3 * 60 * 60 * 1000;
const PROMPT_ID = 'profile-reminder';
const AUTO_CLOSE_MS = 14000;

interface Props {
  uid: string;
  accountType: string;
}

export default function ProfileCompletionReminder({ uid, accountType }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, isRTL } = useTranslation();
  const isPlayerHome = pathname === '/dashboard/player';
  const [visible, setVisible] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const storageKey = `profile_reminder_${uid}`;

  const handleClose = useCallback(() => {
    try {
      localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
    releaseDashboardPrompt(PROMPT_ID);
  }, [storageKey]);

  useEffect(() => {
    if (!uid || isPlayerHome) return;
    const requiredFields = REQUIRED_FIELDS[accountType];
    const tableName = COLLECTION_MAP[accountType];
    if (!requiredFields || !tableName) return;

    const lastShown = localStorage.getItem(storageKey);
    if (lastShown && Date.now() - Number(lastShown) < REMINDER_INTERVAL_MS) return;

    let cancelled = false;
    let missingList: string[] = [];

    const tryDisplay = (delayMs: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (cancelled || missingList.length === 0) return;
        if (claimDashboardPrompt(PROMPT_ID, 'nudge')) {
          setVisible(true);
        }
      }, delayMs);
    };

    supabase
      .from(tableName)
      .select('*')
      .or(`uid.eq.${uid},id.eq.${uid}`)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const row = data as unknown as Record<string, unknown>;
        missingList = requiredFields
          .filter((field) => {
            const cols = field.columns || [field.key];
            return !cols.some((col) => {
              const val = row[col];
              return Boolean(val) && !(typeof val === 'string' && !val.trim());
            });
          })
          .map(({ key }) => key);

        if (missingList.length > 0) {
          setMissingFields(missingList);
          if (!getActiveDashboardPrompt()) {
            tryDisplay(16000);
          }
        }
      })
      .then(undefined, () => {});

    const unsubscribe = subscribeDashboardPrompt((active) => {
      if (cancelled || visible || missingList.length === 0) return;
      if (!active) {
        tryDisplay(4000);
      } else if (active.id !== PROMPT_ID && timerRef.current) {
        clearTimeout(timerRef.current);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
      releaseDashboardPrompt(PROMPT_ID);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, accountType]);

  useEffect(() => {
    if (!visible || isPaused) return;
    const autoClose = setTimeout(() => {
      handleClose();
    }, AUTO_CLOSE_MS);
    return () => clearTimeout(autoClose);
  }, [visible, isPaused, handleClose]);

  const handleGoToProfile = () => {
    handleClose();
    router.push(PROFILE_PATH[accountType] || '/dashboard');
  };

  if (!visible || isPlayerHome) return null;

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="fixed bottom-[88px] inset-x-4 md:inset-x-auto md:bottom-5 md:end-5 md:w-[350px] z-[10010] rounded-2xl shadow-2xl border border-slate-200 bg-white overflow-hidden animate-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[#0b1426]">
        <div className="flex items-center gap-2 text-white">
          <AlertCircle className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-bold">{t('sharedComponents.profileReminder.title')}</span>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="text-slate-300 hover:text-white transition"
          aria-label={t('sharedComponents.otp.close')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4">
        <p className="text-xs text-slate-600 mb-3">
          {t('sharedComponents.profileReminder.description')}
        </p>

        <div className="flex flex-wrap gap-1.5 mb-4">
          {missingFields.slice(0, 4).map((field) => (
            <span
              key={field}
              className="px-2 py-0.5 text-xs bg-amber-50 text-amber-800 border border-amber-200 rounded-full"
            >
              {t(`sharedComponents.profileReminder.fields.${field}`)}
            </span>
          ))}
          {missingFields.length > 4 && (
            <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded-full">
              +{missingFields.length - 4} {t('sharedComponents.profileReminder.more')}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleGoToProfile}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0b1426] rounded-xl hover:bg-[#13203b] transition"
          >
            {t('sharedComponents.profileReminder.completeNow')}
            <ArrowLeft className={`w-3.5 h-3.5 ${isRTL ? '' : 'rotate-180'}`} />
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="text-xs text-slate-500 hover:text-slate-800 transition-colors"
          >
            {t('sharedComponents.profileReminder.remindLater')}
          </button>
        </div>
      </div>
    </div>
  );
}
