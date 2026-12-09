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
    return new Date(iso).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function OpportunityMediaPreview({
  opportunity,
  height = 'h-40',
}: {
  opportunity: Opportunity;
  height?: string;
}) {
  if (opportunity.coverImage) {
    return (
      <div className={`overflow-hidden rounded-xl border border-gray-100 bg-gray-50 ${height}`}>
        <img
          src={opportunity.coverImage}
          alt={opportunity.title}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  if (opportunity.promoVideo) {
    return (
      <div className={`overflow-hidden rounded-xl border border-gray-100 bg-black ${height}`}>
        <video
          src={opportunity.promoVideo}
          className="h-full w-full object-cover"
          muted
          playsInline
          preload="metadata"
        />
      </div>
    );
  }
  return null;
}

function LoadingSpinner() {
  const { isRTL, getTranslations } = useTranslation();
  const copy = getTranslations<any>('opportunitiesPage');
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
        <p className="text-gray-500 text-sm">{copy.loading}</p>
      </div>
    </div>
  );
}

function PublisherView({ user }: { user: any }) {
  const router = useRouter();
  const { locale, isRTL, getTranslations } = useTranslation();
  const copy = getTranslations<any>('opportunitiesPage');
  const typeLabels = getTranslations<any>('opportunityTypes');
  const dateLocale = ({ ar: 'ar-EG', en: 'en-US', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR' } as Record<string, string>)[locale] || 'ar-EG';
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
  const totalApplicants = opportunities.reduce((s, o) => s + (o.currentApplicants || 0), 0);
  const totalViews = opportunities.reduce((s, o) => s + (o.viewCount || 0), 0);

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

  const tabs: { key: 'active' | 'draft' | 'closed'; label: string }[] = [
    { key: 'active', label: copy.tabs.active },
    { key: 'draft', label: copy.tabs.draft },
    { key: 'closed', label: copy.tabs.closed },
  ];

  return (
    <div className="min-h-screen bg-gray-50 pb-10" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white border-b border-gray-100 sticky top-0 z-10 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-gray-900 truncate">{copy.manageTitle}</h1>
            <p className="text-xs text-gray-400 hidden sm:block">{copy.manageSubtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/opportunities?view=explore"
              className="px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold transition-colors"
            >
              {locale.startsWith('ar') ? 'تصفح كل الفرص' : 'Explore All'}
            </Link>
            <button
              onClick={() => router.push('/dashboard/opportunities/create')}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{copy.publishNew}</span>
              <span className="sm:hidden">{copy.newShort}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          {[
            { value: activeCount, label: copy.stats.active, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100' },
            { value: totalApplicants, label: copy.stats.applicants, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
            { value: totalViews, label: copy.stats.views, color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-100' },
            { value: draftCount, label: copy.stats.drafts, color: 'text-yellow-600', bg: 'bg-yellow-50', border: 'border-yellow-100' },
          ].map((s) => (
            <div key={s.label} className={`${s.bg} border ${s.border} rounded-xl p-3 sm:p-4 flex flex-col gap-0.5`}>
              <span className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.value}</span>
              <span className="text-xs text-gray-500">{s.label}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex-1 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
              {t.key === 'active' && activeCount > 0 && (
                <span className="mr-1 inline-flex items-center justify-center w-4 h-4 bg-emerald-600 text-white rounded-full text-[10px]">
                  {activeCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Target className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-sm">{copy.emptyStatus}</p>
            <button
              onClick={() => router.push('/dashboard/opportunities/create')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {copy.publishNew}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((opp) => {
              const cfg = getTypeConfig(opp.opportunityType);
              const status = statusLabel(opp.status, copy.statuses);
              const pct =
                opp.maxApplicants > 0
                  ? Math.min(100, Math.round((opp.currentApplicants / opp.maxApplicants) * 100))
                  : 0;

              return (
                <div
                  key={opp.id}
                  className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100"
                  style={{ borderRightWidth: '4px', borderRightColor: cfg.color }}
                >
                  <div className="p-3 sm:p-4 space-y-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-white"
                        style={{ backgroundColor: cfg.color }}
                      >
                        <span>{typeLabels[opp.opportunityType]}</span>
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${status.bg} ${status.text2}`}>
                        {status.text}
                      </span>
                      {opp.isFeatured && (
                        <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-400" />
                      )}
                      <Link
                        href={`/explore/${opp.id}`}
                        target="_blank"
                        className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{locale.startsWith('ar') ? 'معاينة' : 'Preview'}</span>
                      </Link>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
                      {opp.title}
                    </h3>

                    <OpportunityMediaPreview opportunity={opp} height="h-40" />

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>{copy.applicants}</span>
                        <span className="font-medium">
                          {opp.currentApplicants} / {opp.maxApplicants}
                        </span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 flex-shrink-0" />
                        {formatDate(opp.applicationDeadline, dateLocale)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3 flex-shrink-0" />
                        {opp.viewCount}
                      </span>
                      {opp.city && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 flex-shrink-0" />
                          {opp.city}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                      <button
                        onClick={() => router.push(`/dashboard/opportunities/${opp.id}/applications`)}
                        className="col-span-1 flex items-center justify-center gap-1 py-2 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors"
                      >
                        <Users className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="hidden sm:inline">{copy.applications} </span>
                        <span>({opp.currentApplicants})</span>
                      </button>
                      <button
                        onClick={() => router.push(`/dashboard/opportunities/create?edit=${opp.id}`)}
                        className="flex items-center justify-center gap-1 py-2 bg-gray-50 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-100 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{copy.edit}</span>
                      </button>
                      <button
                        onClick={() => handleDelete(opp.id)}
                        disabled={deletingId === opp.id}
                        className="flex items-center justify-center gap-1 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors disabled:opacity-50"
                      >
                        {deletingId === opp.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{copy.delete}</span>
                          </>
                        )}
                      </button>
                    </div>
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
