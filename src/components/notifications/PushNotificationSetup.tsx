'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/supabase/auth-provider';
import {
  getFCMToken,
  getNotificationPermission,
  isNotificationSupported,
  setupForegroundNotifications,
  testLocalNotification,
} from '@/lib/supabase/push-notifications';
import {
  claimDashboardPrompt,
  getActiveDashboardPrompt,
  releaseDashboardPrompt,
  subscribeDashboardPrompt,
} from '@/lib/ui/dashboard-prompt-queue';

const PROMPT_ID = 'push-notifications';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const INITIAL_DELAY_MS = 6000;
const AUTO_CLOSE_MS = 14000;

export default function PushNotificationSetup() {
  const { user } = useAuth();
  const { t, isRTL } = useTranslation();
  const [isSupported, setIsSupported] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isLoading, setIsLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDismiss = useCallback(() => {
    setShowPrompt(false);
    releaseDashboardPrompt(PROMPT_ID);
    try {
      localStorage.setItem('notification-prompt-dismissed', Date.now().toString());
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const supported = isNotificationSupported();
    setIsSupported(supported);
    if (typeof navigator !== 'undefined') {
      setIsAndroid(/Android/i.test(navigator.userAgent));
    }

    if (!supported || !user) return;

    const currentPermission = getNotificationPermission();
    setPermission(currentPermission);

    if (currentPermission !== 'default') return;

    const dismissedAt = Number(localStorage.getItem('notification-prompt-dismissed') || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) return;

    let cancelled = false;

    const scheduleShow = (delayMs: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (cancelled) return;
        const claimed = claimDashboardPrompt(PROMPT_ID, 'nudge');
        if (claimed) {
          setShowPrompt(true);
        }
      }, delayMs);
    };

    if (!getActiveDashboardPrompt()) {
      scheduleShow(INITIAL_DELAY_MS);
    }

    const unsubscribe = subscribeDashboardPrompt((active) => {
      if (cancelled || showPrompt) return;
      if (!active) {
        scheduleShow(3000);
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
  }, [user, showPrompt]);

  // Auto-close after 14s when not hovered/focused
  useEffect(() => {
    if (!showPrompt || isPaused || isLoading) return;
    const autoClose = setTimeout(() => {
      handleDismiss();
    }, AUTO_CLOSE_MS);
    return () => clearTimeout(autoClose);
  }, [showPrompt, isPaused, isLoading, handleDismiss]);

  useEffect(() => {
    if (user && permission === 'granted') {
      const unsubscribe = setupForegroundNotifications((payload) => {
        console.log('New notification received:', payload);
      });
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, [user, permission]);

  const handleEnableNotifications = async () => {
    if (!user) {
      toast.error(t('sharedComponents.pushNotifications.loginRequired'));
      return;
    }

    setIsLoading(true);
    try {
      const token = await getFCMToken(user.id);
      if (token) {
        setPermission('granted');
        setShowPrompt(false);
        releaseDashboardPrompt(PROMPT_ID);
        toast.success(t('sharedComponents.pushNotifications.enabled'), {
          description: t('sharedComponents.pushNotifications.enabledDescription'),
        });
        await testLocalNotification();
      } else {
        toast.error(t('sharedComponents.pushNotifications.enableFailed'), {
          description: t('sharedComponents.pushNotifications.permissionHint'),
        });
      }
    } catch (error) {
      console.error('Error enabling notifications:', error);
      toast.error(t('sharedComponents.pushNotifications.unexpectedError'));
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupported || !user || permission === 'granted' || permission === 'denied' || !showPrompt) {
    return null;
  }

  return (
    <div
      className="fixed bottom-[88px] inset-x-4 md:inset-x-auto md:bottom-5 md:end-5 md:w-[360px] z-[10020] animate-in slide-in-from-bottom-4 duration-300"
      dir={isRTL ? 'rtl' : 'ltr'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0b1426] text-white px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                {t('sharedComponents.pushNotifications.title')}
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                {t('sharedComponents.pushNotifications.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t('sharedComponents.otp.close')}
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4">
          <ul className="text-xs text-slate-600 mb-4 space-y-2">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{t('sharedComponents.pushNotifications.newMessages')}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{t('sharedComponents.pushNotifications.accountUpdates')}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{t('sharedComponents.pushNotifications.newOffers')}</span>
            </li>
          </ul>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={isLoading}
              className="flex-1 h-10 bg-[#0b1426] hover:bg-[#13203b] text-white px-4 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
                  <span>{t('sharedComponents.pushNotifications.enabling')}</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('sharedComponents.pushNotifications.enableNow')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="h-10 px-3.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              {t('sharedComponents.pushNotifications.later')}
            </button>
          </div>

          {isAndroid && (
            <p className="text-[11px] text-slate-400 mt-2.5 text-center">
              {t('sharedComponents.pushNotifications.androidOnly')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
