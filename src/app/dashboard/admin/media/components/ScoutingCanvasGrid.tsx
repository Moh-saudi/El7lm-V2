'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Trash2,
  MessageCircle,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Film,
  PlaySquare,
  Music2,
  Target,
  User,
} from 'lucide-react';
import { MediaItem, MediaStatus, detectMediaSource, DetectedSource } from '../types';
import { CountryFlag } from './CountryFlag';
import { normalizeCanonicalE164Phone } from '@/lib/validation/phone-validation';

interface Props {
  items: MediaItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onItemClick: (item: MediaItem) => void;
  onQuickApprove: (item: MediaItem) => void;
  onQuickDelete: (item: MediaItem) => void;
  isDeleting?: boolean;
}

const STATUS_CONFIG: Record<
  MediaStatus,
  { label: string; badgeCls: string; dotCls: string; icon: React.ElementType }
> = {
  pending: {
    label: 'قيد المراجعة',
    badgeCls: 'bg-amber-500/95 text-white border-amber-400',
    dotCls: 'bg-amber-400',
    icon: Clock,
  },
  approved: {
    label: 'معتمد',
    badgeCls: 'bg-emerald-600/95 text-white border-emerald-500',
    dotCls: 'bg-emerald-400',
    icon: CheckCircle2,
  },
  flagged: {
    label: 'تنبيه',
    badgeCls: 'bg-orange-500/95 text-white border-orange-400',
    dotCls: 'bg-orange-400',
    icon: AlertTriangle,
  },
  rejected: {
    label: 'مرفوض',
    badgeCls: 'bg-rose-600/95 text-white border-rose-500',
    dotCls: 'bg-rose-400',
    icon: XCircle,
  },
};

function formatUploadDate(date: Date): string {
  try {
    const diffDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
    if (diffDays === 0) return 'اليوم';
    if (diffDays === 1) return 'أمس';
    if (diffDays < 7) return `منذ ${diffDays} أيام`;
    return date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function getEffectiveOvr(item: MediaItem): number {
  if (typeof item.overallScore === 'number' && item.overallScore > 0) {
    return Math.round(item.overallScore);
  }
  if (typeof item.aiRating === 'number' && item.aiRating > 0) {
    return item.aiRating <= 10 ? Math.round(item.aiRating * 10) : Math.round(item.aiRating);
  }
  return 0;
}

function buildScoutWhatsAppUrl(item: MediaItem): string | null {
  const normalized = normalizeCanonicalE164Phone(String(item.userPhone || ''));
  const digits = normalized.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const text = `مرحباً ${item.userName || 'كابتن'}، تواصل إدارة الكشافة بمنصة الحلم بخصوص المقطع "${item.title}".`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// Limit concurrent metadata range requests against Cloudflare R2 to prevent browser ERR_CONNECTION_RESET
const MAX_CONCURRENT_VIDEO_PREVIEWS = 3;
let activeVideoPreviewLoads = 0;
const videoPreviewWaiters: Array<() => void> = [];

function pumpVideoPreviewQueue() {
  while (activeVideoPreviewLoads < MAX_CONCURRENT_VIDEO_PREVIEWS && videoPreviewWaiters.length > 0) {
    const next = videoPreviewWaiters.shift();
    if (next) {
      activeVideoPreviewLoads += 1;
      next();
    }
  }
}

function enqueueVideoPreview(onGrant: () => void): () => void {
  let granted = false;
  let released = false;

  const grant = () => {
    granted = true;
    onGrant();
  };

  if (activeVideoPreviewLoads < MAX_CONCURRENT_VIDEO_PREVIEWS) {
    activeVideoPreviewLoads += 1;
    grant();
  } else {
    videoPreviewWaiters.push(grant);
  }

  return () => {
    if (released) return;
    released = true;
    if (granted) {
      activeVideoPreviewLoads = Math.max(0, activeVideoPreviewLoads - 1);
      pumpVideoPreviewQueue();
    } else {
      const idx = videoPreviewWaiters.indexOf(grant);
      if (idx !== -1) videoPreviewWaiters.splice(idx, 1);
    }
  };
}

function CardMediaStage({
  item,
  source,
}: {
  item: MediaItem;
  source: DetectedSource;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [canMountVideo, setCanMountVideo] = useState(false);
  const releaseSlotRef = useRef<(() => void) | null>(null);

  const shouldUseVideoPreview =
    item.type === 'video' && source === 'direct' && Boolean(item.url) && !item.thumbnailUrl;

  // 1. Observe viewport visibility before requesting any video bytes
  useEffect(() => {
    if (!shouldUseVideoPreview) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '80px', threshold: 0.05 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldUseVideoPreview, item.id]);

  // 2. Acquire one of the 3 concurrent preview slots once visible
  useEffect(() => {
    if (!shouldUseVideoPreview || !isNearViewport || videoFailed) return;

    let cancelled = false;
    const cancelOrRelease = enqueueVideoPreview(() => {
      if (cancelled) return;
      setCanMountVideo(true);
    });
    releaseSlotRef.current = cancelOrRelease;

    // Safety fallback timer in case browser stalls metadata fetch
    const safetyTimer = setTimeout(() => {
      releaseSlotRef.current?.();
      releaseSlotRef.current = null;
    }, 4000);

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      releaseSlotRef.current?.();
      releaseSlotRef.current = null;
    };
  }, [shouldUseVideoPreview, isNearViewport, videoFailed, item.id]);

  const releaseSlot = () => {
    releaseSlotRef.current?.();
    releaseSlotRef.current = null;
  };

  if (item.thumbnailUrl && !thumbFailed) {
    return (
      <img
        src={item.thumbnailUrl}
        alt={item.title}
        loading="lazy"
        onError={() => setThumbFailed(true)}
        className="w-full h-full object-cover group-hover/screen:scale-105 transition-transform duration-300"
      />
    );
  }

  if (shouldUseVideoPreview && !videoFailed && canMountVideo) {
    return (
      <div ref={containerRef} className="w-full h-full">
        <video
          src={`${item.url}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          onLoadedData={releaseSlot}
          onError={() => {
            releaseSlot();
            setVideoFailed(true);
          }}
          className="w-full h-full object-cover pointer-events-none"
        />
      </div>
    );
  }

  if (item.type === 'image' && item.url && !thumbFailed) {
    return (
      <img
        src={item.url}
        alt={item.title}
        loading="lazy"
        onError={() => setThumbFailed(true)}
        className="w-full h-full object-cover group-hover/screen:scale-105 transition-transform duration-300"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1426] via-slate-900 to-emerald-950 text-slate-400 overflow-hidden"
    >
      {item.userImage && !thumbFailed && (
        <img
          src={item.userImage}
          alt={item.userName}
          loading="lazy"
          onError={() => setThumbFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-25 blur-[1px] scale-105 pointer-events-none"
        />
      )}
      <Film className="relative z-10 w-9 h-9 text-emerald-400/60" />
    </div>
  );
}

export function ScoutingCanvasGrid({
  items,
  selectedIds,
  onToggleSelect,
  onItemClick,
  onQuickApprove,
  onQuickDelete,
  isDeleting = false,
}: Props) {
  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-2xs">
        <Target className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-sm sm:text-base font-extrabold text-slate-800">
          لا توجد مقاطع مطابقة للفلاتر المحددة
        </p>
        <p className="text-xs text-slate-400 mt-1">
          جرّب تعديل المراكز أو التقييم أو مسح الفلاتر النشطة
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" dir="rtl">
      {items.map((item) => {
        const isSelected = selectedIds.has(item.id);
        const source = detectMediaSource(item);
        const statusMeta = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
        const StatusIcon = statusMeta.icon;
        const score = getEffectiveOvr(item);
        const isElite = score >= 85;
        const isAdvanced = score >= 75 && score < 85;
        const waUrl = buildScoutWhatsAppUrl(item);

        return (
          <article
            key={item.id}
            className={`group bg-white rounded-2xl border transition-all duration-200 flex flex-col overflow-hidden shadow-2xs hover:shadow-lg ${
              isSelected
                ? 'border-emerald-600 ring-2 ring-emerald-500/20'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            {/* 1. 16:9 Media Stage First */}
            <div
              onClick={() => onItemClick(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onItemClick(item);
                }
              }}
              className="relative aspect-video w-full bg-slate-950 cursor-pointer overflow-hidden group/screen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <CardMediaStage item={item} source={source} />

              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/25 pointer-events-none" />

              {/* Top Row: Selection + Source Pill (start) & Single OVR/Status Badge (end) */}
              <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-slate-900 backdrop-blur-xs border border-white/15 flex items-center justify-center cursor-pointer"
                    title="تحديد المقطع"
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(item.id)}
                      className="w-3.5 h-3.5 rounded border-white/40 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                    />
                  </label>

                  {source === 'direct' && (
                    <span className="inline-flex items-center gap-1 bg-emerald-700/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <Film className="w-3 h-3" />
                      <span>مباشر HD</span>
                    </span>
                  )}
                  {source === 'tiktok' && (
                    <span className="inline-flex items-center gap-1 bg-slate-950/85 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <Music2 className="w-3 h-3 text-pink-400" />
                      <span>TikTok</span>
                    </span>
                  )}
                  {source === 'youtube' && (
                    <span className="inline-flex items-center gap-1 bg-red-600/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <PlaySquare className="w-3 h-3" />
                      <span>YouTube</span>
                    </span>
                  )}
                  {source === 'external' && (
                    <span className="inline-flex items-center gap-1 bg-slate-800/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <ExternalLink className="w-3 h-3" />
                      <span>رابط خارجي</span>
                    </span>
                  )}
                </div>

                {score > 0 ? (
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-white font-black text-xs shadow-sm border ${
                      isElite
                        ? 'bg-amber-500 border-amber-300'
                        : isAdvanced
                          ? 'bg-emerald-600 border-emerald-400'
                          : 'bg-slate-800/95 border-slate-600'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotCls}`} />
                    <span className="font-mono">{score}</span>
                    <span className="text-[9px] font-bold opacity-90">OVR</span>
                  </div>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-xs ${statusMeta.badgeCls}`}
                  >
                    <StatusIcon className="w-3 h-3" />
                    <span>{statusMeta.label}</span>
                  </span>
                )}
              </div>

              {/* Center Play Button */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-11 h-11 rounded-full bg-white/90 text-emerald-700 flex items-center justify-center shadow-lg opacity-85 group-hover/screen:opacity-100 group-hover/screen:scale-110 transition-all">
                  <Play className="w-5 h-5 fill-current translate-x-0.5" />
                </div>
              </div>

              {/* Bottom Title + Date */}
              <div className="absolute bottom-2 inset-x-3 flex items-center justify-between gap-2 text-white text-[11px] pointer-events-none">
                <span className="font-bold truncate">{item.title || 'فيديو مهارات'}</span>
                <span className="text-[10px] text-slate-300 font-mono shrink-0">
                  {formatUploadDate(item.uploadDate)}
                </span>
              </div>
            </div>

            {/* 2. Clean Player Identity + Single Metadata Line */}
            <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                {item.userImage ? (
                  <img
                    src={item.userImage}
                    alt={item.userName}
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                    {item.userName ? item.userName.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {item.userName || 'لاعب مسجل'}
                    </h3>
                    {item.status === 'approved' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                    <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                      {item.position || 'لاعب'}
                    </span>
                    {item.country && (
                      <span className="inline-flex items-center gap-1 text-slate-700 font-semibold text-[10px]">
                        <CountryFlag country={item.country} size="xs" />
                        <span className="truncate max-w-[90px]">{item.country}</span>
                      </span>
                    )}
                    {item.age && (
                      <span className="text-[10px] text-slate-500 font-semibold">
                        · {item.age} سنة
                      </span>
                    )}
                    {item.fileSize && item.fileSize > 0 ? (
                      <span className="text-[10px] text-slate-400 font-mono">
                        · {(item.fileSize / (1024 * 1024)).toFixed(1)} MB
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* 3. Compact 6-Skill Strip (shown when evaluated) */}
              {item.skills && (
                <div className="grid grid-cols-6 gap-1 text-center font-mono text-[10px]">
                  {(
                    [
                      ['PAC', item.skills.pace],
                      ['SHO', item.skills.shooting],
                      ['PAS', item.skills.passing],
                      ['DRI', item.skills.dribbling],
                      ['DEF', item.skills.defending],
                      ['PHY', item.skills.physical],
                    ] as const
                  ).map(([lbl, val]) => (
                    <div
                      key={lbl}
                      className="bg-slate-50 rounded-lg py-1 border border-slate-200/80"
                    >
                      <div className="text-[9px] text-slate-400 font-semibold">{lbl}</div>
                      <div
                        className={`font-extrabold ${
                          val >= 80
                            ? 'text-emerald-700'
                            : val >= 65
                              ? 'text-slate-900'
                              : 'text-amber-700'
                        }`}
                      >
                        {val}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Clean Action Footer */}
            <div className="px-3 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onItemClick(item)}
                className="flex-1 h-9 px-3 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {item.skills || score > 0 ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>معاينة وتعديل</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>تحليل ومعاينة</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickApprove(item);
                }}
                disabled={item.status === 'approved'}
                title={item.status === 'approved' ? 'معتمد بالفعل' : 'اعتماد سريع'}
                aria-label="اعتماد سريع"
                className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center transition-colors ${
                  item.status === 'approved'
                    ? 'bg-emerald-100 border-emerald-200 text-emerald-700 opacity-65 cursor-default'
                    : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white cursor-pointer'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>

              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="مراسلة واتساب"
                  aria-label="مراسلة واتساب"
                  className="w-9 h-9 shrink-0 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  title="لا يتوفر رقم هاتف"
                  aria-label="لا يتوفر رقم هاتف"
                  className="w-9 h-9 shrink-0 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 opacity-55 flex items-center justify-center cursor-not-allowed"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickDelete(item);
                }}
                disabled={isDeleting}
                title="حذف المقطع"
                aria-label="حذف المقطع"
                className="w-9 h-9 shrink-0 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
