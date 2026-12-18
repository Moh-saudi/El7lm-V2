'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { supabase } from '@/lib/supabase/config';
import { Bell, Settings, MoreHorizontal, Check, Trash2, CheckCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS, es, ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { normalizeNotificationMetadata, resolveAvatarUrl, SenderContext } from '@/lib/notifications/sender-utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from '@/lib/i18n';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  senderName?: string;
  senderAvatar?: string;
  type: string;
  category: 'system' | 'interaction';
  actionUrl?: string;
}

export default function UnifiedNotificationsButton() {
  const { t, locale, isRTL } = useTranslation();
  const { user, userData } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const senderCache = useRef<Map<string, SenderContext>>(new Map());
  const prefetchSendersBatch = async (senderIds: string[]) => {
    const missing = [...new Set(senderIds.filter((id) => id && !senderCache.current.has(id)))];
    if (missing.length === 0) return;
    try {
      const results = await Promise.all(
        [
          supabase.from('users').select('id, name, full_name, profile_image, avatar').in('id', missing),
          supabase.from('clubs').select('id, name, logo, avatar').in('id', missing),
          supabase.from('academies').select('id, name, logo, avatar').in('id', missing),
          supabase.from('employees').select('id, name, avatar').in('id', missing),
        ]
      );
      for (const { data } of results) {
        for (const row of (data || []) as Record<string, any>[]) {
          const sid = String(row.id);
          if (senderCache.current.has(sid)) continue;
          const name = row.name || row.full_name;
          const avatar = row.profile_image || row.avatar || row.logo;
          if (name || avatar) {
            senderCache.current.set(sid, { senderId: sid, senderName: name, senderAvatar: avatar });
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const isBroadcastSeen = (id: string) =>
    typeof window !== 'undefined' && localStorage.getItem(`bc_seen_${id}_${user?.id}`) === '1';
  const markBroadcastSeen = (id: string) => {
    if (typeof window !== 'undefined' && user?.id)
      localStorage.setItem(`bc_seen_${id}_${user.id}`, '1');
  };

  const broadcastCacheRef = React.useRef<{ rows: any[]; fetchedAt: number }>({ rows: [], fetchedAt: 0 });

  const loadAndMerge = async (refreshBroadcasts = false) => {
    if (!user?.id) return;
    const NOTIF_LIMIT = 20;
    const BROADCAST_TTL_MS = 5 * 60 * 1000;
    const shouldFetchBroadcasts =
      refreshBroadcasts ||
      broadcastCacheRef.current.fetchedAt === 0 ||
      Date.now() - broadcastCacheRef.current.fetchedAt > BROADCAST_TTL_MS;

    const notifPromise = supabase
      .from('notifications')
      .select('id, title, message, isRead, read, createdAt, senderId, senderName, senderAvatar, type, actionUrl, link, metadata')
      .eq('userId', user.id)
      .order('createdAt', { ascending: false, nullsFirst: false })
      .limit(NOTIF_LIMIT);

    const broadcastPromise = shouldFetchBroadcasts
      ? supabase
          .from('broadcasts')
          .select('id, organizerName, opportunityTitle, createdAt, actionUrl')
          .order('createdAt', { ascending: false, nullsFirst: false })
          .limit(10)
      : Promise.resolve({ data: broadcastCacheRef.current.rows });

    const [{ data: notifRows }, { data: broadcastRows }] = await Promise.all([
      notifPromise,
      broadcastPromise,
    ]);

    if (shouldFetchBroadcasts && broadcastRows) {
      broadcastCacheRef.current = { rows: broadcastRows as any[], fetchedAt: Date.now() };
    }

    const broadcastItems = (broadcastRows || []).map((row: any) => ({
      id: `bc_${row.id}`,
      title: t('sharedComponents.notifications.newOpportunity'),
      message: t('sharedComponents.notifications.publishedOpportunity')
        .replace('{{organizer}}', row.organizerName || t('sharedComponents.notifications.system'))
        .replace('{{title}}', row.opportunityTitle || ''),
      isRead: isBroadcastSeen(row.id),
      createdAt: row.createdAt ? new Date(row.createdAt) : new Date(),
      senderName: row.organizerName || t('sharedComponents.notifications.system'),
      senderAvatar: undefined,
      type: 'opportunity',
      category: 'system' as const,
      actionUrl: row.actionUrl || '/dashboard/opportunities',
    }));

    const rawItems = (notifRows || []).map((r: any) => ({
      ...r,
      _parsedMeta: normalizeNotificationMetadata(r.metadata),
    }));

    const neededSenders = rawItems
      .filter((item: any) => !item.senderName || !item.senderAvatar)
      .map((item: any) => String(item.senderId || item._parsedMeta?.senderId || ''))
      .filter(Boolean);

    await prefetchSendersBatch(neededSenders);

    const processed = rawItems.map((item: any) => {
      const metadata = item._parsedMeta;
      const senderId = item.senderId || metadata?.senderId;
      let avatar = item.senderAvatar;
      let name = item.senderName;

      if (senderId && (!name || !avatar)) {
        const info = senderCache.current.get(String(senderId));
        if (info) {
          name = info.senderName || name;
          avatar = info.senderAvatar || avatar;
        }
      }
      if (!avatar && name) avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0D8ABC&color=fff`;

      return {
        id: item.id,
        title: item.title,
        message: item.message,
        isRead: item.isRead || item.read || false,
        createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
        senderName: name || 'System',
        senderAvatar: avatar,
        type: item.type || 'info',
        category: 'system' as const,
        actionUrl: item.actionUrl || item.link || metadata?.link
      };
    });

    const combined = [...processed, ...broadcastItems];
    combined.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    setNotifications(combined);
    setUnreadCount(combined.filter(n => !n.isRead).length);
    setLoading(false);
  };

  useEffect(() => {
    if (!user?.id) return;

    loadAndMerge();

    const channel = supabase
      .channel(`unified-notifs-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `userId=eq.${user.id}` }, () => loadAndMerge(false))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'broadcasts' }, () => loadAndMerge(true))
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const markAllRead = async () => {
    if (!user?.id) return;
    try {
      const notifIds = notifications.filter(n => !n.isRead && !n.id.startsWith('bc_')).map(n => n.id);
      const bcItems = notifications.filter(n => !n.isRead && n.id.startsWith('bc_'));

      if (notifIds.length) {
        await supabase.from('notifications').update({ isRead: true, read: true }).in('id', notifIds);
      }
      // تحديد broadcasts كمقروءة في localStorage
      bcItems.forEach(n => markBroadcastSeen(n.id.slice(3)));

      // تحديث الـ state محلياً فوراً للاستجابة السريعة
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);

      // ثم إعادة التحميل من الـ DB لضمان الدقة
      await loadAndMerge();
    } catch (e) { console.error(e); }
  };

  const markRead = async (id: string, _category: string) => {
    try {
      if (id.startsWith('bc_')) {
        markBroadcastSeen(id.slice(3));
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      } else {
        // تحديث محلي فوري
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
        // ثم تحديث DB
        await supabase.from('notifications').update({ isRead: true, read: true }).eq('id', id);
      }
    } catch (e) { console.error(e); }
  };

  const filtered = notifications.filter(n => activeTab === 'all' || !n.isRead);
  const dashboardPath = userData?.accountType === 'admin' ? '/dashboard/admin' :
    userData?.accountType === 'player' ? '/dashboard/player' :
      userData?.accountType === 'club' ? '/dashboard/club' :
        userData?.accountType === 'academy' ? '/dashboard/academy' : '/dashboard/trainer';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('sharedComponents.notifications.title')}
          className={cn(
            "relative h-9 w-9 shrink-0 rounded-lg transition-colors",
            isOpen
              ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <Bell className={cn("h-[19px] w-[19px] transition-all", isOpen && "fill-blue-600/20")} />

          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="pointer-events-none absolute top-0.5 end-0.5 flex h-[16px] min-w-[16px] px-1 bg-rose-600 rounded-full border-[1.5px] border-white dark:border-slate-900 items-center justify-center text-[9px] leading-none font-bold tabular-nums text-white shadow-sm"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        dir={isRTL ? 'rtl' : 'ltr'}
        className="w-[calc(100vw-24px)] max-w-[380px] sm:w-[380px] p-0 shadow-2xl border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 z-[90]"
        align="end"
        sideOffset={8}
        collisionPadding={12}
      >
        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {t('sharedComponents.notifications.title')}
            </h3>
          </div>
          {unreadCount > 0 && (
            <Button
              onClick={markAllRead}
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-[11px] font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg px-2 shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{t('sharedComponents.notifications.markAllRead')}</span>
            </Button>
          )}
        </div>

        <div className="flex gap-1 p-1.5 mx-3 my-2.5 bg-slate-100 dark:bg-slate-800/70 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={cn(
              "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all",
              activeTab === 'all'
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            )}
          >
            {t('sharedComponents.notifications.all')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unread')}
            className={cn(
              "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all",
              activeTab === 'unread'
                ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            )}
          >
            {t('sharedComponents.notifications.unread')} ({unreadCount})
          </button>
        </div>

        <ScrollArea className="max-h-[58vh] sm:max-h-[360px]">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse shrink-0" />
                  <div className="space-y-2 flex-1 pt-0.5">
                    <div className="h-3.5 w-3/4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
              <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center mb-3">
                <Sparkles className="w-6 h-6 text-blue-400 dark:text-blue-500" />
              </div>
              <h4 className="text-slate-900 dark:text-white font-bold text-sm mb-1">
                {t('sharedComponents.notifications.emptyTitle')}
              </h4>
              <p className="text-xs text-slate-500 max-w-[240px] leading-relaxed">
                {activeTab === 'unread' ? t('sharedComponents.notifications.allCaughtUp') : t('sharedComponents.notifications.emptyDescription')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              <AnimatePresence initial={false}>
                {filtered.map((notif) => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    key={notif.id}
                    className={cn(
                      "group relative flex items-start gap-2.5 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors",
                      !notif.isRead && "bg-blue-50/60 dark:bg-blue-950/20"
                    )}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700">
                        <AvatarImage src={notif.senderAvatar} />
                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs">
                          {notif.senderName?.[0] || 'E'}
                        </AvatarFallback>
                      </Avatar>
                      {!notif.isRead && (
                        <span className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-950" />
                      )}
                      {notif.type === 'success' && (
                        <div className="absolute -bottom-1 -end-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-950 flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-white" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline gap-2 mb-0.5">
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                          {notif.title}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0 whitespace-nowrap">
                          {formatDistanceToNow(notif.createdAt, { locale: { ar, en: enUS, es, pt: ptBR }[locale], addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mb-1.5">
                        {notif.message}
                      </p>

                      <div className="flex items-center gap-2">
                        {notif.actionUrl && (
                          <Link
                            href={notif.actionUrl}
                            onClick={() => { setIsOpen(false); markRead(notif.id, notif.category); }}
                            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md transition-colors"
                          >
                            {t('sharedComponents.notifications.viewDetails')}
                          </Link>
                        )}
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(notif.id, notif.category)}
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-1 py-0.5 transition-colors"
                          >
                            {t('sharedComponents.notifications.markRead')}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <Link href={`${dashboardPath}/notifications`} onClick={() => setIsOpen(false)}>
            <Button variant="outline" className="w-full h-10 rounded-xl font-bold text-xs border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 justify-center gap-2">
              <Bell className="w-3.5 h-3.5" />
              <span>{t('sharedComponents.notifications.viewAll')}</span>
            </Button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
