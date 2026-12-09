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
  MapPin,
  Clock,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/supabase/auth-provider';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { Opportunity, OpportunityType } from '@/types/opportunities';
import {
  OPPORTUNITY_TYPE_VISUALS,
  getOpportunityTypeLabel,
  normalizeOpportunityRecord,
  formatShortDate,
  getDeadlineInfo,
} from '@/components/opportunities/opportunity-utils';
import { OpportunityEditor } from '@/components/opportunities/OpportunityEditor';
import { OpportunityApplicationsView } from '@/components/opportunities/OpportunityApplicationsView';
import { OpportunityDossier } from '@/components/opportunities/OpportunityModals';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  active: { label: 'نشطة', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  draft: { label: 'مسودة', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  closed: { label: 'مغلقة', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  disabled: { label: 'معطّلة', cls: 'bg-rose-100 text-rose-700 border-rose-200' },
};

export default function AdminOpportunitiesPage() {
  const { user, userData } = useAuth();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [editorTarget, setEditorTarget] = useState<Opportunity | 'create' | null>(null);
  const [appsTarget, setAppsTarget] = useState<Opportunity | null>(null);
  const [previewTarget, setPreviewTarget] = useState<Opportunity | null>(null);

  const loadAll = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await authenticatedFetch('/api/admin/opportunities', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'فشل جلب الفرص');
      const items = Array.isArray(json?.items)
        ? json.items.map((r: Record<string, any>) => normalizeOpportunityRecord(r, 'ar'))
        : [];
      setOpportunities(items);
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

  const stats = useMemo(
    () => ({
      total: opportunities.length,
      active: opportunities.filter((o) => o.isActive && o.status === 'active').length,
      draft: opportunities.filter((o) => o.status === 'draft').length,
      applicants: opportunities.reduce((s, o) => s + (o.currentApplicants || 0), 0),
    }),
    [opportunities],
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

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-3 sm:p-5">
      <div className="max-w-7xl mx-auto space-y-3">
        {/* Single Compact Command Bar — Title + Inline Filter Chips + Search + Actions */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2 shadow-2xs">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 whitespace-nowrap pe-1">
            الفرص
          </h1>

          {/* Clickable Inline Status Chips (replaces bulky KPI cards + status dropdown) */}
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
            <span className="hidden md:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold">
              <Users className="w-3.5 h-3.5" />
              <span>{stats.applicants} متقدم</span>
            </span>
          </div>

          {/* Inline Search */}
          <div className="relative flex-1 min-w-[170px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالعنوان، المنظم، الدولة..."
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

          {/* Type Select */}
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

        {/* Immediate Table */}
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-16 rounded-xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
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
                              <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>
                                  {[opp.city, opp.country].filter(Boolean).join(' · ') || '—'}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3.5">
                          <p className="text-xs font-bold text-emerald-800">
                            {getOpportunityTypeLabel(opp.opportunityType, 'ar')}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[140px]">
                            {opp.organizerName}
                          </p>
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
