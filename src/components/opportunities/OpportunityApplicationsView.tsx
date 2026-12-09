'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Loader2,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApplicationStatus, Opportunity, OpportunityApplication } from '@/types/opportunities';
import {
  getOpportunityApplications,
  updateApplicationStatus,
} from '@/lib/supabase/opportunities';
import {
  notifyApplicationAccepted,
  notifyApplicationRejected,
} from '@/lib/opportunities/notifications';
import { formatShortDate, buildWhatsAppUrl } from './opportunity-utils';

const STATUS_BADGES: Record<ApplicationStatus, { label: string; cls: string }> = {
  pending: { label: 'قيد المراجعة', cls: 'bg-amber-100 text-amber-900' },
  reviewed: { label: 'تمت المراجعة', cls: 'bg-blue-100 text-blue-800' },
  accepted: { label: 'مقبول', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'مرفوض', cls: 'bg-rose-100 text-rose-800' },
  waitlisted: { label: 'قائمة انتظار', cls: 'bg-purple-100 text-purple-800' },
};

export interface OpportunityApplicationsViewProps {
  opportunityId: string;
  opportunity?: Opportunity | null;
  reviewerId?: string;
  mode?: 'drawer' | 'page';
  onClose?: () => void;
}

export function OpportunityApplicationsView({
  opportunityId,
  opportunity,
  reviewerId = 'admin',
  mode = 'drawer',
  onClose,
}: OpportunityApplicationsViewProps) {
  const [applications, setApplications] = useState<OpportunityApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!opportunityId) return;
    setLoading(true);
    getOpportunityApplications(opportunityId)
      .then((list) => setApplications(list))
      .catch(() => toast.error('تعذر تحميل المتقدمين'))
      .finally(() => setLoading(false));
  }, [opportunityId]);

  const handleStatusChange = async (
    app: OpportunityApplication,
    nextStatus: ApplicationStatus,
  ) => {
    setUpdatingId(app.id);
    try {
      await updateApplicationStatus(app.id, nextStatus, reviewerId);
      setApplications((prev) =>
        prev.map((item) => (item.id === app.id ? { ...item, status: nextStatus } : item)),
      );

      const oppTitle = opportunity?.title || app.opportunityTitle || 'الفرصة الرياضية';
      const orgName = opportunity?.organizerName || app.organizerName || 'منصة الحلم';
      if (nextStatus === 'accepted' && app.playerId) {
        notifyApplicationAccepted(app.playerId, oppTitle, orgName).catch(() => {});
      } else if (nextStatus === 'rejected' && app.playerId) {
        notifyApplicationRejected(app.playerId, oppTitle, orgName).catch(() => {});
      }

      toast.success('تم تحديث حالة المتقدم');
    } catch {
      toast.error('فشل تحديث الحالة');
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered =
    filter === 'all' ? applications : applications.filter((a) => a.status === filter);

  const panel = (
    <div
      dir="rtl"
      onClick={(e) => e.stopPropagation()}
      className={
        mode === 'drawer'
          ? 'w-full max-w-2xl bg-white shadow-2xl flex flex-col h-full overflow-hidden'
          : 'w-full max-w-4xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-6 py-4 bg-[#0B1426] text-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-emerald-300 font-bold">
            طلبات المتقدمين ({applications.length})
          </p>
          <h2 className="text-base sm:text-lg font-extrabold truncate">
            {opportunity?.title || 'المتقدمون على الفرصة'}
          </h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 p-4 border-b border-slate-200 overflow-x-auto bg-slate-50">
        {(
          [
            ['all', 'الكل'],
            ['pending', 'قيد المراجعة'],
            ['accepted', 'مقبول'],
            ['waitlisted', 'انتظار'],
            ['rejected', 'مرفوض'],
          ] as const
        ).map(([key, label]) => {
          const count =
            key === 'all'
              ? applications.length
              : applications.filter((a) => a.status === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                filter === key
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400 space-y-2">
            <Users className="w-12 h-12 mx-auto opacity-30" />
            <p className="text-sm font-bold">لا توجد طلبات تقديم في هذا التصنيف</p>
          </div>
        ) : (
          filtered.map((app) => {
            const badge = STATUS_BADGES[app.status] || STATUS_BADGES.pending;
            const busy = updatingId === app.id;
            const oppTitle = opportunity?.title || app.opportunityTitle || 'فرصة منصة الحلم';
            const waHref = buildWhatsAppUrl(
              app.playerPhone,
              `مرحباً ${app.playerName}، بخصوص تقديمك في "${oppTitle}" عبر منصة الحلم الرياضية.`,
            );
            const isGuest = Boolean(app.playerId?.startsWith('guest_'));
            return (
              <div
                key={app.id}
                className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {app.playerAvatarUrl ? (
                      <img
                        src={app.playerAvatarUrl}
                        alt={app.playerName}
                        className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-slate-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {app.playerName?.charAt(0) || 'P'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 truncate">
                          {app.playerName}
                        </h3>
                        {isGuest && (
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                            تقديم سريع
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                        {app.playerPosition && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-mono font-bold">
                            {app.playerPosition}
                          </span>
                        )}
                        {app.playerAge && <span>{app.playerAge} سنة</span>}
                        {app.playerCountry && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" />
                            {app.playerCountry}
                          </span>
                        )}
                        {app.playerPhone && <span dir="ltr">{app.playerPhone}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(app.appliedAt, 'ar')}
                    </span>
                  </div>
                </div>

                {app.message && (
                  <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl leading-relaxed">
                    {app.message}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy || app.status === 'accepted'}
                    onClick={() => handleStatusChange(app, 'accepted')}
                    className="min-h-[36px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>قبول</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || app.status === 'waitlisted'}
                    onClick={() => handleStatusChange(app, 'waitlisted')}
                    className="min-h-[36px] px-3.5 rounded-xl bg-purple-50 hover:bg-purple-100 disabled:opacity-40 text-purple-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>انتظار</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || app.status === 'rejected'}
                    onClick={() => handleStatusChange(app, 'rejected')}
                    className="min-h-[36px] px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>رفض</span>
                  </button>

                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ms-auto min-h-[36px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>إرسال واتساب</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  if (mode === 'page') return panel;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs" onClick={onClose}>
      {panel}
    </div>
  );
}
