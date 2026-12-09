'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  Target,
  Plus,
  Eye,
  Trash2,
  Edit3,
  Users,
  Star,
  MapPin,
  Calendar,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/lib/supabase/auth-provider';
import { getMyOpportunities, deleteOpportunity } from '@/lib/supabase/opportunities';
import { OPPORTUNITY_TYPES } from '@/lib/opportunities/config';
import { Opportunity, OpportunityType } from '@/types/opportunities';
import { useTranslation } from '@/lib/i18n';
import { OpportunitiesExplorer } from '@/components/opportunities/OpportunitiesExplorer';

function getTypeConfig(type: OpportunityType) {
  return OPPORTUNITY_TYPES[type] ?? { label: type, emoji: '', color: '#0F723C' };
}

function statusLabel(status: string, labels: Record<string, string>) {
  const map: Record<string, { text: string; bg: string; text2: string }> = {
    active: { text: labels.active, bg: 'bg-green-100', text2: 'text-green-700' },
    draft: { text: labels.draft, bg: 'bg-yellow-100', text2: 'text-yellow-700' },
    closed: { text: labels.closed, bg: 'bg-gray-100', text2: 'text-gray-600' },
    cancelled: { text: labels.cancelled, bg: 'bg-red-100', text2: 'text-red-700' },
  };
  return map[status] ?? { text: status, bg: 'bg-gray-100', text2: 'text-gray-600' };
}

function formatDate(iso: string, locale: string) {
  try {
    return new Date(iso).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function LoadingSpinner() {
  const { isRTL } = useTranslation();
  return (
    <div
      className="flex items-center justify-center min-h-[60vh] bg-slate-50"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
    </div>
  );
}

function PublisherView({ user }: { user: any }) {
  const router = useRouter();
  const { locale, isRTL, getTranslations } = useTranslation();
  const copy = getTranslations<any>('opportunitiesPage');
  const typeLabels = getTranslations<any>('opportunityTypes');
  const dateLocale =
    ({ ar: 'ar-EG', en: 'en-US', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR' } as Record<
      string,
      string
    >)[locale] || 'ar-EG';

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'draft' | 'closed'>('active');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadOpportunities = async () => {
    try {
      setLoading(true);
      const data = await getMyOpportunities(user.id);
      setOpportunities(data);
    } catch {
      toast.error(copy.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOpportunities();
  }, [user.id]);

  const activeCount = opportunities.filter((o) => o.status === 'active').length;
  const draftCount = opportunities.filter((o) => o.status === 'draft').length;
  const closedCount = opportunities.filter((o) => o.status === 'closed').length;
  const filtered = opportunities.filter((o) => o.status === activeTab);

  const handleDelete = async (id: string) => {
    if (!confirm(copy.confirmDelete)) return;
    try {
      setDeletingId(id);
      await deleteOpportunity(id);
      toast.success(copy.deleted);
      await loadOpportunities();
    } catch {
      toast.error(copy.deleteFailed);
    } finally {
      setDeletingId(null);
    }
  };

  const tabs: { key: 'active' | 'draft' | 'closed'; label: string; count: number }[] = [
    { key: 'active', label: copy.tabs.active, count: activeCount },
    { key: 'draft', label: copy.tabs.draft, count: draftCount },
    { key: 'closed', label: copy.tabs.closed, count: closedCount },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-3 pb-12" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-6xl mx-auto px-3 sm:px-5 space-y-3">
        {/* Single Compact Toolbar */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 pe-1">
              {copy.manageTitle}
            </h1>
            <div className="flex items-center gap-1">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === t.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label} ({t.count})
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href="/dashboard/opportunities?view=explore"
              className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center"
            >
              {locale.startsWith('ar') ? 'تصفح كل الفرص' : 'Explore All'}
            </Link>
            <button
              type="button"
              onClick={() => router.push('/dashboard/opportunities/create')}
              className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.publishNew}</span>
            </button>
          </div>
        </div>

        {/* Immediate Grid */}
        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="w-7 h-7 text-emerald-600 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 text-center py-12 px-4">
            <Target className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-sm text-slate-700">{copy.emptyStatus}</p>
            <button
              type="button"
              onClick={() => router.push('/dashboard/opportunities/create')}
              className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 bg-emerald-700 text-white rounded-lg text-xs font-bold hover:bg-emerald-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {copy.publishNew}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((opp) => {
              const cfg = getTypeConfig(opp.opportunityType);
              const status = statusLabel(opp.status, copy.statuses);

              return (
                <div
                  key={opp.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between p-3.5 space-y-3 shadow-2xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: cfg.color }}
                      >
                        {typeLabels[opp.opportunityType]}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${status.bg} ${status.text2}`}
                      >
                        {status.text}
                      </span>
                      {opp.isFeatured && (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                      )}
                      <Link
                        href={`/explore/${opp.id}`}
                        target="_blank"
                        className="ms-auto inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{locale.startsWith('ar') ? 'معاينة' : 'Preview'}</span>
                      </Link>
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug line-clamp-2">
                      {opp.title}
                    </h3>

                    <div className="flex flex-wrap gap-2.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(opp.applicationDeadline, dateLocale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" />
                        {opp.viewCount || 0}
                      </span>
                      {opp.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {opp.city}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/dashboard/opportunities/${opp.id}/applications`)
                      }
                      className="flex items-center justify-center gap-1 h-8 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-100"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>({opp.currentApplicants || 0})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/dashboard/opportunities/create?edit=${opp.id}`)
                      }
                      className="flex items-center justify-center gap-1 h-8 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{copy.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(opp.id)}
                      disabled={deletingId === opp.id}
                      className="flex items-center justify-center gap-1 h-8 bg-rose-50 text-rose-600 rounded-lg text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                    >
                      {deletingId === opp.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{copy.delete}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function OpportunitiesRouteContent() {
  const { user, userData } = useAuth();
  const searchParams = useSearchParams();
  const accountType = String((userData as any)?.accountType || '');
  const viewParam = searchParams.get('view');
  const publisherAccountTypes = new Set([
    'club',
    'academy',
    'agent',
    'trainer',
    'marketer',
    'admin',
    'parent',
  ]);

  if (!userData || !user) return <LoadingSpinner />;

  if (accountType === 'player' || viewParam === 'explore') {
    return <OpportunitiesExplorer variant="dashboard" />;
  }

  if (publisherAccountTypes.has(accountType) || viewParam === 'manage') {
    return <PublisherView user={user} />;
  }

  return <OpportunitiesExplorer variant="dashboard" />;
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <OpportunitiesRouteContent />
    </Suspense>
  );
}
