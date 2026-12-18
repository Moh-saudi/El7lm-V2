'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/firebase/auth-provider';
import { supabase } from '@/lib/supabase/config';
import { MessageSquare, Settings, CheckCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS, es, ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';

interface ConversationItem {
    id: string;
    senderName: string;
    senderAvatar?: string;
    lastMessage: string;
    updatedAt: Date;
    unread: boolean;
    participantId: string;
}

export default function UnifiedMessagesButton() {
    const { t, locale } = useTranslation();
    const { user } = useAuth();
    const router = useRouter();
    const [conversations, setConversations] = useState<ConversationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
    const [loading, setLoading] = useState(true);

    const loadConversations = async () => {
        if (!user?.id) return;

        const { data } = await supabase
            .from('conversations')
            .select('id, participants, participantNames, participantAvatars, lastMessage, updatedAt, unreadCount')
            .filter('participants', 'cs', `["${user.id}"]`)
            .order('updatedAt', { ascending: false })
            .limit(10);

        if (!data) { setLoading(false); return; }

        const items: ConversationItem[] = data.map((row: any) => {
            const otherParticipantId = (row.participants || []).find((id: string) => id !== user.id);
            return {
                id: row.id,
                senderName: row.participantNames?.[otherParticipantId] || t('sharedComponents.messages.defaultUser'),
                senderAvatar: row.participantAvatars?.[otherParticipantId],
                lastMessage: row.lastMessage || t('sharedComponents.messages.noMessages'),
                updatedAt: row.updatedAt ? new Date(row.updatedAt) : new Date(),
                unread: (row.unreadCount?.[user.id] || 0) > 0,
                participantId: otherParticipantId
            };
        });

        setConversations(items);
        setUnreadCount(items.filter(c => c.unread).length);
        setLoading(false);
    };

    useEffect(() => {
        if (!user?.id) return;

        loadConversations();

        const channel = supabase
            .channel(`conversations-${user.id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `receiverId=eq.${user.id}` }, () => {
                loadConversations();
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [user?.id]);

    const handleMarkRead = async (convId: string) => {
        if (!user?.id) return;
        try {
            const { data: conv } = await supabase.from('conversations').select('unreadCount').eq('id', convId).single();
            if (conv) {
                const updatedUnreadCount = { ...(conv.unreadCount || {}), [user.id]: 0 };
                await supabase.from('conversations').update({ unreadCount: updatedUnreadCount }).eq('id', convId);
            }
        } catch (e) {
            console.error('Error marking message as read:', e);
        }
    };

    const handleConversationClick = (conv: ConversationItem) => {
        handleMarkRead(conv.id);
        setIsOpen(false);
        router.push('/dashboard/messages');
    };

    const filtered = conversations.filter(c => activeTab === 'all' || c.unread);

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('sharedComponents.messages.title')}
                    className={cn(
                        "relative h-9 w-9 shrink-0 rounded-lg transition-colors",
                        isOpen
                            ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    )}
                >
                    <MessageSquare className={cn("h-[19px] w-[19px] transition-all", isOpen && "fill-blue-600/20")} />

                    <AnimatePresence>
                        {unreadCount > 0 && (
                            <motion.span
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                className="pointer-events-none absolute top-0.5 end-0.5 flex h-[16px] min-w-[16px] px-1 bg-blue-600 rounded-full border-[1.5px] border-white dark:border-slate-900 items-center justify-center text-[9px] leading-none font-bold tabular-nums text-white shadow-sm"
                            >
                                {unreadCount > 9 ? '9+' : unreadCount}
                            </motion.span>
                        )}
                    </AnimatePresence>
                </Button>
            </PopoverTrigger>

            <PopoverContent
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                className="w-[calc(100vw-24px)] max-w-[360px] sm:w-[360px] p-0 shadow-2xl border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 z-[90]"
                align="end"
                sideOffset={8}
                collisionPadding={12}
            >
                <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
                            <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{t('sharedComponents.messages.title')}</h3>
                    </div>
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
                        {t('sharedComponents.messages.conversations')}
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
                        {t('sharedComponents.messages.unread')} ({unreadCount})
                    </button>
                </div>

                <ScrollArea className="max-h-[58vh] sm:max-h-[340px]">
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
                            <h4 className="text-slate-900 dark:text-white font-bold text-sm mb-1">{t('sharedComponents.messages.noMessages')}</h4>
                            <p className="text-xs text-slate-500 max-w-[240px] leading-relaxed">
                                {activeTab === 'unread' ? t('sharedComponents.messages.allRead') : t('sharedComponents.messages.startConversation')}
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            <AnimatePresence initial={false}>
                                {filtered.map((conv) => (
                                    <motion.div
                                        layout
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0 }}
                                        key={conv.id}
                                        className={cn(
                                            "group relative flex items-start gap-2.5 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer",
                                            conv.unread && "bg-blue-50/60 dark:bg-blue-950/20"
                                        )}
                                        onClick={() => handleConversationClick(conv)}
                                    >
                                        <div className="relative shrink-0">
                                            <Avatar className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700">
                                                <AvatarImage src={conv.senderAvatar} />
                                                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs">
                                                    {conv.senderName?.[0] || 'E'}
                                                </AvatarFallback>
                                            </Avatar>

                                            {conv.unread && (
                                                <span className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-950" />
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-baseline gap-2 mb-0.5">
                                                <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">{conv.senderName}</span>
                                                <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0 whitespace-nowrap">
                                                    {formatDistanceToNow(conv.updatedAt, { locale: { ar, en: enUS, es, pt: ptBR }[locale], addSuffix: true })}
                                                </span>
                                            </div>
                                            <p className={cn(
                                                "text-xs truncate",
                                                conv.unread ? "text-blue-600 dark:text-blue-400 font-semibold" : "text-slate-500 dark:text-slate-400"
                                            )}>
                                                {conv.lastMessage}
                                            </p>
                                        </div>

                                        {!conv.unread && (
                                            <div className="ms-auto flex self-center">
                                                <CheckCheck className="w-4 h-4 text-blue-500 opacity-50" />
                                            </div>
                                        )}
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </ScrollArea>

                <div className="p-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                        onClick={() => { setIsOpen(false); router.push('/dashboard/messages'); }}
                        variant="ghost"
                        size="sm"
                        className="w-full flex items-center justify-center gap-2 h-8 rounded-lg text-xs font-bold text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all"
                    >
                        <span>{t('sharedComponents.messages.viewAll')}</span>
                        <MessageSquare className="w-3 h-3" />
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
