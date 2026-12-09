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
  CheckCircle2,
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
      featured: opportunities.filter((o) => o.isFeatured).length,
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
    <div dir="rtl" className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Command Header */}
        <header className="rounded-3xl bg-[#0B1426] text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Compass className="w-4 h-4" />
              <span>إدارة الفرص والبطولات المعتمدة</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black">مركز إدارة الفرص الرياضية</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              إنشاء وتعديل وترجمة الفرص ومراجعة المتقدمين مع معاينة مباشرة على الموقع العام
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore"
              target="_blank"
              className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح الصفحة العامة</span>
            </Link>
            <button
              type="button"
              onClick={() => loadAll(true)}
              disabled={refreshing}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorTarget('create')}
              className="min-h-[42px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة فرصة جديدة</span>
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'إجمالي الفرص', value: stats.total, icon: Compass, cls: 'text-slate-900 bg-slate-100' },
            { label: 'نشطة ومتاحة الآن', value: stats.active, icon: CheckCircle2, cls: 'text-emerald-700 bg-emerald-50' },
            { label: 'فرص مميزة', value: stats.featured, icon: Star, cls: 'text-amber-700 bg-amber-50' },
            { label: 'إجمالي المتقدمين', value: stats.applicants, icon: Users, cls: 'text-blue-700 bg-blue-50' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{kpi.value}</p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${kpi.cls}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث بالعنوان أو المنظم أو الدولة..."
              className="w-full h-10 pr-10 pl-8 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشطة</option>
            <option value="draft">مسودة</option>
            <option value="closed">مغلقة</option>
            <option value="disabled">معطّلة</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
          >
            <option value="all">كل الأنواع</option>
            {(Object.keys(OPPORTUNITY_TYPE_VISUALS) as OpportunityType[]).map((k) => (
              <option key={k} value={k}>
                {getOpportunityTypeLabel(k, 'ar')}
              </option>
            ))}
          </select>

          <span className="text-xs font-bold text-slate-400 mr-auto">
            {filtered.length} فرصة معروضة
          </span>
        </div>

        {/* Clean Table */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-20 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-16 text-center space-y-3">
            <Compass className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-base font-bold text-slate-700">لا توجد فرص مطابقة للفلتر</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4">الفرصة</th>
                    <th className="py-3.5 px-4">النوع والمنظم</th>
                    <th className="py-3.5 px-4">التواريخ وآخر موعد</th>
                    <th className="py-3.5 px-4 text-center">المتقدمون</th>
                    <th className="py-3.5 px-4">الحالة</th>
                    <th className="py-3.5 px-4 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((opp) => {
                    const badgeKey = !opp.isActive ? 'disabled' : opp.status;
                    const st = STATUS_BADGES[badgeKey] || STATUS_BADGES.active;
                    const dl = getDeadlineInfo(opp.applicationDeadline);
                    return (
                      <tr key={opp.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {opp.coverImage ? (
                              <img
                                src={opp.coverImage}
                                alt={opp.title}
                                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                                <Compass className="w-5 h-5 text-emerald-400" />
                              </div>
                            )}
                            <div className="min-w-0 max-w-xs">
                              <p className="font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                                {opp.isFeatured && (
                                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                )}
                                <span className="truncate">{opp.title}</span>
                              </p>
                              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>
                                  {[opp.city, opp.country].filter(Boolean).join(' · ') || '—'}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="text-xs font-bold text-emerald-800">
                            {getOpportunityTypeLabel(opp.opportunityType, 'ar')}
                          </p>
                          <p className="text-xs text-slate-500 truncate max-w-[150px]">
                            {opp.organizerName}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          <p className="text-slate-700 font-semibold">
                            {formatShortDate(opp.startDate, 'ar') || '—'}
                          </p>
                          <p
                            className={`mt-0.5 flex items-center gap-1 font-bold ${
                              dl.isExpired ? 'text-rose-600' : 'text-slate-500'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            <span>
                              إغلاق: {formatShortDate(opp.applicationDeadline, 'ar') || '—'}
                            </span>
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setAppsTarget(opp)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-extrabold transition-colors"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>{opp.currentApplicants || 0}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              title="معاينة فورية"
                              onClick={() => setPreviewTarget(opp)}
                              className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            <Link
                              href={`/explore/${opp.id}`}
                              target="_blank"
                              title="فتح الرابط العام"
                              className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 flex items-center justify-center transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>

                            <button
                              type="button"
                              title="تعديل"
                              onClick={() => setEditorTarget(opp)}
                              className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              title={opp.isFeatured ? 'إلغاء التمييز' : 'تمييز الفرصة'}
                              onClick={() =>
                                patchQuick(
                                  opp,
                                  { isFeatured: !opp.isFeatured },
                                  opp.isFeatured ? 'تم إلغاء التمييز' : 'تم تمييز الفرصة',
                                )
                              }
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                                opp.isFeatured
                                  ? 'bg-amber-50 border-amber-300 text-amber-600'
                                  : 'border-slate-200 hover:bg-slate-100 text-slate-400'
                              }`}
                            >
                              <Star className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              title={opp.isActive ? 'إخفاء مؤقت' : 'إظهار وتفعيل'}
                              onClick={() =>
                                patchQuick(
                                  opp,
                                  { isActive: !opp.isActive },
                                  opp.isActive ? 'تم إخفاء الفرصة' : 'تم تفعيل الفرصة',
                                )
                              }
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                                opp.isActive
                                  ? 'border-slate-200 text-emerald-700 hover:bg-emerald-50'
                                  : 'bg-rose-50 border-rose-200 text-rose-600'
                              }`}
                            >
                              <Power className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              title="حذف نهائي"
                              onClick={() => handleDelete(opp)}
                              className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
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

      {/* Unified Create / Edit Modal */}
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

      {/* Unified Applications Drawer */}
      {appsTarget && (
        <OpportunityApplicationsView
          opportunityId={appsTarget.id}
          opportunity={appsTarget}
          reviewerId={user?.id || 'admin'}
          mode="drawer"
          onClose={() => setAppsTarget(null)}
        />
      )}

      {/* Instant Inline Preview Modal */}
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
