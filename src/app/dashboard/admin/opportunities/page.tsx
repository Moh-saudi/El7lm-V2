'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  Plus,
  RefreshCw,
  Search,
  Star,
  Users,
  Eye,
  Edit3,
  Trash2,
  Power,
  ExternalLink,
  Clock,
  X,
  MessageSquare,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/supabase/auth-provider';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { updateApplicationStatus } from '@/lib/supabase/opportunities';
import {
  notifyApplicationAccepted,
  notifyApplicationRejected,
} from '@/lib/opportunities/notifications';
import {
  ApplicationStatus,
  Opportunity,
  OpportunityApplication,
  OpportunityType,
} from '@/types/opportunities';
import {
  OPPORTUNITY_TYPE_VISUALS,
  formatFeeBadge,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
  formatShortDate,
  getDeadlineInfo,
  buildWhatsAppUrl,
} from '@/components/opportunities/opportunity-utils';
import { OpportunityCountryFlag } from '@/components/opportunities/OpportunityCountryFlag';
import { OpportunityEditor } from '@/components/opportunities/OpportunityEditor';
import { OpportunityApplicationsView } from '@/components/opportunities/OpportunityApplicationsView';
import { OpportunityDossier } from '@/components/opportunities/OpportunityModals';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  active: { label: 'نشطة', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  draft: { label: 'مسودة', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  closed: { label: 'مغلقة', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  disabled: { label: 'معطّلة', cls: 'bg-rose-100 text-rose-700 border-rose-200' },
};

const APP_STATUS_BADGES: Record<ApplicationStatus, { label: string; cls: string }> = {
  pending: { label: 'قيد المراجعة', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  reviewed: { label: 'تمت المراجعة', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
  accepted: { label: 'مقبول', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  rejected: { label: 'مرفوض', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  waitlisted: { label: 'انتظار', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
};

export default function AdminOpportunitiesPage() {
  const { user, userData } = useAuth();
  const [activeTab, setActiveTab] = useState<'opportunities' | 'applicants'>('opportunities');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [allApplications, setAllApplications] = useState<OpportunityApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  const [editorTarget, setEditorTarget] = useState<Opportunity | 'create' | null>(null);
  const [appsTarget, setAppsTarget] = useState<Opportunity | null>(null);
  const [previewTarget, setPreviewTarget] = useState<Opportunity | null>(null);

  const loadAll = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const [oppsRes, appsRes] = await Promise.all([
        authenticatedFetch('/api/admin/opportunities', { cache: 'no-store' }),
        authenticatedFetch('/api/opportunities/applications?all=true', { cache: 'no-store' }),
      ]);
      const oppsJson = await oppsRes.json();
      if (!oppsRes.ok) throw new Error(oppsJson?.error || 'فشل جلب الفرص');
      const items = Array.isArray(oppsJson?.items)
        ? oppsJson.items.map((r: Record<string, any>) => normalizeOpportunityRecord(r, 'ar'))
        : [];
      setOpportunities(items);

      if (appsRes.ok) {
        const appsJson = await appsRes.json();
        setAllApplications(Array.isArray(appsJson?.data) ? appsJson.data : []);
      }
    } catch (err: any) {
      toast.error(err?.message || 'تعذر تحميل الفرص');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const patchQuick = async (opp: Opportunity, patch: Record<string, any>, msg: string) => {
    try {
      const res = await authenticatedFetch('/api/admin/opportunities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: opp.id, ...patch }),
      });
      if (!res.ok) throw new Error();
      setOpportunities((prev) =>
        prev.map((item) => (item.id === opp.id ? ({ ...item, ...patch } as Opportunity) : item)),
      );
      toast.success(msg);
    } catch {
      toast.error('فشل تحديث الفرصة');
    }
  };

  const handleDelete = async (opp: Opportunity) => {
    if (!confirm(`حذف الفرصة "${opp.title}" نهائياً؟`)) return;
    try {
      const res = await authenticatedFetch(`/api/admin/opportunities?id=${opp.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      setOpportunities((prev) => prev.filter((item) => item.id !== opp.id));
      toast.success('تم حذف الفرصة');
    } catch {
      toast.error('تعذر حذف الفرصة');
    }
  };

  const handleAppStatusChange = async (
    app: OpportunityApplication,
    nextStatus: ApplicationStatus,
  ) => {
    setUpdatingAppId(app.id);
    try {
      await updateApplicationStatus(app.id, nextStatus, user?.id || 'admin');
      setAllApplications((prev) =>
        prev.map((item) => (item.id === app.id ? { ...item, status: nextStatus } : item)),
      );

      const oppTitle = app.opportunityTitle || 'فرصة منصة الحلم';
      const orgName = app.organizerName || 'منصة الحلم';
      if (nextStatus === 'accepted' && app.playerId && !app.playerId.startsWith('guest_')) {
        notifyApplicationAccepted(app.playerId, oppTitle, orgName).catch(() => {});
      } else if (nextStatus === 'rejected' && app.playerId && !app.playerId.startsWith('guest_')) {
        notifyApplicationRejected(app.playerId, oppTitle, orgName).catch(() => {});
      }
      toast.success('تم تحديث حالة المتقدم');
    } catch {
      toast.error('تعذر تحديث حالة المتقدم');
    } finally {
      setUpdatingAppId(null);
    }
  };

  const stats = useMemo(
    () => ({
      total: opportunities.length,
      active: opportunities.filter((o) => o.isActive && o.status === 'active').length,
      draft: opportunities.filter((o) => o.status === 'draft').length,
      applicants: allApplications.length,
    }),
    [opportunities, allApplications.length],
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (q) {
        const hay = `${o.title} ${o.organizerName} ${o.country || ''} ${o.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'disabled' && o.isActive) return false;
      if (statusFilter !== 'all' && statusFilter !== 'disabled' && o.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== 'all' && o.opportunityType !== typeFilter) return false;
      return true;
    });
  }, [opportunities, searchTerm, statusFilter, typeFilter]);

  const filteredApplications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allApplications.filter((a) => {
      if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
      if (q) {
        const hay = [
          a.playerName,
          a.playerPhone,
          a.playerPosition,
          a.opportunityTitle,
          a.organizerName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allApplications, appStatusFilter, searchTerm]);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-3 sm:p-5">
      <div className="max-w-7xl mx-auto space-y-3">
        {/* Single Compact Command Bar */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2 shadow-2xs">
          {/* Segmented View Toggle: الفرص | المسجلون */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('opportunities')}
              className={`h-7 px-3 rounded-md text-xs font-extrabold transition-colors ${
                activeTab === 'opportunities'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الفرص ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('applicants')}
              className={`h-7 px-3 rounded-md text-xs font-extrabold inline-flex items-center gap-1 transition-colors ${
                activeTab === 'applicants'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>المسجلون ({stats.applicants})</span>
            </button>
          </div>

          {/* Contextual Status Chips */}
          {activeTab === 'opportunities' ? (
            <div className="flex items-center gap-1">
              {[
                { key: 'all', label: 'الكل', count: stats.total },
                { key: 'active', label: 'نشطة', count: stats.active },
                { key: 'draft', label: 'مسودة', count: stats.draft },
              ].map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setStatusFilter(chip.key)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    statusFilter === chip.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {chip.label} ({chip.count})
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1 overflow-x-auto">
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
                    ? allApplications.length
                    : allApplications.filter((a) => a.status === key).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAppStatusFilter(key)}
                    className={`shrink-0 h-8 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                      appStatusFilter === key
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline Search */}
          <div className="relative flex-1 min-w-[170px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                activeTab === 'opportunities'
                  ? 'بحث بالعنوان، المنظم، الدولة...'
                  : 'بحث بالاسم، الهاتف، المركز، الفرصة...'
              }
              className="w-full h-9 pr-8 pl-7 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {activeTab === 'opportunities' && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
            >
              <option value="all">كل الأنواع</option>
              {(Object.keys(OPPORTUNITY_TYPE_VISUALS) as OpportunityType[]).map((k) => (
                <option key={k} value={k}>
                  {getOpportunityTypeLabel(k, 'ar')}
                </option>
              ))}
            </select>
          )}

          <Link
            href="/explore"
            target="_blank"
            title="فتح صفحة الفرص العامة"
            className="h-9 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">العامة</span>
          </Link>

          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            title="تحديث"
            className="h-9 w-9 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center justify-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setEditorTarget('create')}
            className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة فرصة</span>
          </button>
        </div>

        {/* Content Table */}
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-16 rounded-xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'applicants' ? (
          filteredApplications.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 py-12 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">لا يوجد مسجلون مطابقون للبحث</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3.5">المتقدم</th>
                      <th className="py-2.5 px-3.5">المركز والعمر</th>
                      <th className="py-2.5 px-3.5">رقم الهاتف</th>
                      <th className="py-2.5 px-3.5">الفرصة</th>
                      <th className="py-2.5 px-3.5">التاريخ والحالة</th>
                      <th className="py-2.5 px-3.5 text-left">التواصل والإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredApplications.map((app) => {
                      const badge = APP_STATUS_BADGES[app.status] || APP_STATUS_BADGES.pending;
                      const isGuest = Boolean(app.playerId?.startsWith('guest_'));
                      const busy = updatingAppId === app.id;
                      const waUrl = buildWhatsAppUrl(
                        app.playerPhone,
                        `مرحباً ${app.playerName}، بخصوص تقديمك في "${app.opportunityTitle || 'فرصة منصة الحلم'}" عبر منصة الحلم الرياضية.`,
                      );

                      return (
                        <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3.5">
                            <div className="flex items-center gap-2.5">
                              {app.playerAvatarUrl ? (
                                <img
                                  src={app.playerAvatarUrl}
                                  alt={app.playerName}
                                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                  {app.playerName?.charAt(0) || 'P'}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                                  {app.playerName}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  {isGuest && (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                                      تقديم سريع
                                    </span>
                                  )}
                                  {app.playerCountry && (
                                    <span className="text-[11px] text-slate-500">
                                      {app.playerCountry}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-3.5 text-xs">
                            <div className="flex items-center gap-1.5">
                              {app.playerPosition ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-mono font-bold">
                                  {app.playerPosition}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              {app.playerAge && (
                                <span className="text-slate-600 font-semibold">
                                  {app.playerAge} سنة
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-3.5 text-xs font-mono text-slate-800">
                            {app.playerPhone ? (
                              <span dir="ltr">{app.playerPhone}</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3.5 max-w-[220px]">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {app.opportunityTitle || '—'}
                            </p>
                            {app.organizerName && (
                              <p className="text-[11px] text-slate-500 truncate">
                                {app.organizerName}
                              </p>
                            )}
                          </td>

                          <td className="py-2.5 px-3.5 text-xs">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <p className="text-[11px] text-slate-400 mt-1">
                              {formatShortDate(app.appliedAt, 'ar')}
                            </p>
                          </td>

                          <td className="py-2.5 px-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>إرسال واتساب</span>
                                </a>
                              ) : (
                                <span className="text-[11px] text-slate-400 px-2">بدون هاتف</span>
                              )}

                              <button
                                type="button"
                                title="قبول"
                                disabled={busy || app.status === 'accepted'}
                                onClick={() => handleAppStatusChange(app, 'accepted')}
                                className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-emerald-50 text-emerald-700 disabled:opacity-35 flex items-center justify-center"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                title="قائمة انتظار"
                                disabled={busy || app.status === 'waitlisted'}
                                onClick={() => handleAppStatusChange(app, 'waitlisted')}
                                className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-purple-50 text-purple-700 disabled:opacity-35 flex items-center justify-center"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                title="رفض"
                                disabled={busy || app.status === 'rejected'}
                                onClick={() => handleAppStatusChange(app, 'rejected')}
                                className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600 disabled:opacity-35 flex items-center justify-center"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-12 text-center space-y-2">
            <Compass className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">لا توجد فرص مطابقة</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3.5">الفرصة</th>
                    <th className="py-2.5 px-3.5">النوع والمنظم</th>
                    <th className="py-2.5 px-3.5">التواريخ</th>
                    <th className="py-2.5 px-3.5 text-center">المتقدمون</th>
                    <th className="py-2.5 px-3.5">الحالة</th>
                    <th className="py-2.5 px-3.5 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((opp) => {
                    const badgeKey = !opp.isActive ? 'disabled' : opp.status;
                    const st = STATUS_BADGES[badgeKey] || STATUS_BADGES.active;
                    const dl = getDeadlineInfo(opp.applicationDeadline);
                    const feeBadge = formatFeeBadge(opp, 'ar');
                    return (
                      <tr key={opp.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center gap-2.5">
                            {opp.coverImage ? (
                              <img
                                src={opp.coverImage}
                                alt={opp.title}
                                className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                                <Compass className="w-4 h-4 text-emerald-400" />
                              </div>
                            )}
                            <div className="min-w-0 max-w-xs">
                              <p className="font-bold text-slate-900 text-xs sm:text-sm truncate flex items-center gap-1">
                                {opp.isFeatured && (
                                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                )}
                                <span className="truncate">{opp.title}</span>
                              </p>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate mt-0.5">
                                <OpportunityCountryFlag
                                  country={opp.countryCode || opp.country}
                                  locale="ar"
                                  showName
                                  size="xs"
                                />
                                {opp.city && <span className="truncate">· {opp.city}</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3.5">
                          <p className="text-xs font-bold text-emerald-800">
                            {getOpportunityTypeLabel(opp.opportunityType, 'ar')}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                            {opp.organizerName}
                          </p>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${feeBadge.badgeCls}`}
                          >
                            {feeBadge.shortText}
                          </span>
                        </td>

                        <td className="py-2.5 px-3.5 text-xs">
                          <p className="text-slate-700 font-semibold">
                            {formatShortDate(opp.startDate, 'ar') || '—'}
                          </p>
                          <p
                            className={`text-[11px] flex items-center gap-1 font-bold ${
                              dl.isExpired ? 'text-rose-600' : 'text-slate-500'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            <span>{formatShortDate(opp.applicationDeadline, 'ar') || '—'}</span>
                          </p>
                        </td>

                        <td className="py-2.5 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => setAppsTarget(opp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-extrabold transition-colors"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>{opp.currentApplicants || 0}</span>
                          </button>
                        </td>

                        <td className="py-2.5 px-3.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </td>

                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title="معاينة فورية"
                              onClick={() => setPreviewTarget(opp)}
                              className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <Link
                              href={`/explore/${opp.id}`}
                              target="_blank"
                              title="فتح الرابط العام"
                              className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 flex items-center justify-center"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>

                            <button
                              type="button"
                              title="تعديل"
                              onClick={() => setEditorTarget(opp)}
                              className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title={opp.isFeatured ? 'إلغاء التمييز' : 'تمييز'}
                              onClick={() =>
                                patchQuick(
                                  opp,
                                  { isFeatured: !opp.isFeatured },
                                  opp.isFeatured ? 'تم إلغاء التمييز' : 'تم تمييز الفرصة',
                                )
                              }
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                                opp.isFeatured
                                  ? 'bg-amber-50 border-amber-300 text-amber-600'
                                  : 'border-slate-200 hover:bg-slate-100 text-slate-400'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title={opp.isActive ? 'إخفاء' : 'إظهار'}
                              onClick={() =>
                                patchQuick(
                                  opp,
                                  { isActive: !opp.isActive },
                                  opp.isActive ? 'تم إخفاء الفرصة' : 'تم تفعيل الفرصة',
                                )
                              }
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                                opp.isActive
                                  ? 'border-slate-200 text-emerald-700 hover:bg-emerald-50'
                                  : 'bg-rose-50 border-rose-200 text-rose-600'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title="حذف"
                              onClick={() => handleDelete(opp)}
                              className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {editorTarget && (
        <OpportunityEditor
          role="admin"
          mode="modal"
          initialOpportunity={editorTarget === 'create' ? null : editorTarget}
          defaultOrganizer={{
            id: user?.id || 'admin',
            name: (userData as any)?.full_name || 'إدارة منصة الحلم',
            type: 'admin',
          }}
          onCancel={() => setEditorTarget(null)}
          onSaved={(saved) => {
            setOpportunities((prev) => {
              const exists = prev.some((o) => o.id === saved.id);
              return exists
                ? prev.map((o) => (o.id === saved.id ? saved : o))
                : [saved, ...prev];
            });
            setEditorTarget(null);
          }}
        />
      )}

      {appsTarget && (
        <OpportunityApplicationsView
          opportunityId={appsTarget.id}
          opportunity={appsTarget}
          reviewerId={user?.id || 'admin'}
          mode="drawer"
          onClose={() => setAppsTarget(null)}
        />
      )}

      {previewTarget && (
        <OpportunityDossier
          opportunity={previewTarget}
          mode="modal"
          locale="ar"
          isRTL={true}
          user={user}
          userData={userData}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
}
