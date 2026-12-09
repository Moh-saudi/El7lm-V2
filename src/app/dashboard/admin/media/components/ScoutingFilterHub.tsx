'use client';

import React, { useState } from 'react';
import {
  Search,
  X,
  RotateCcw,
  LayoutGrid,
  Table,
  SlidersHorizontal,
  Globe,
  Shield,
  Sparkles,
  Target,
  ArrowUpDown,
  Film,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MediaStatus, MediaStats, MediaSortKey, MediaSourceFilter } from '../types';

export type TacticalPositionFilter = 'all' | 'gk' | 'def' | 'mid' | 'fwd';
export type AiOvrFilter = 'all' | 'elite' | 'advanced' | 'promising' | 'pending';
export type SkillTagFilter = 'all' | 'dribble' | 'goals' | 'speed' | 'passing' | 'saves' | 'defending';
export type TimeframeFilter = 'all' | 'today' | 'week' | 'month';

interface Props {
  searchTerm: string;
  onSearchChange: (q: string) => void;
  activeStatus: MediaStatus | 'all';
  onStatusChange: (status: MediaStatus | 'all') => void;
  stats: MediaStats;

  positionFilter: TacticalPositionFilter;
  onPositionChange: (pos: TacticalPositionFilter) => void;
  aiOvrFilter: AiOvrFilter;
  onAiOvrChange: (ovr: AiOvrFilter) => void;
  countryFilter: string;
  onCountryChange: (c: string) => void;
  availableCountries: { name: string; count: number }[];
  skillFilter: SkillTagFilter;
  onSkillChange: (skill: SkillTagFilter) => void;
  sourceFilter: MediaSourceFilter;
  onSourceChange: (source: MediaSourceFilter) => void;
  sortKey: MediaSortKey;
  onSortChange: (sort: MediaSortKey) => void;

  viewMode: 'canvas' | 'table';
  onViewModeChange: (mode: 'canvas' | 'table') => void;
  onResetFilters: () => void;
  totalFiltered: number;
  totalAll: number;
  loading: boolean;
  onRefresh: () => void;
}

const STATUS_PILLS: {
  key: MediaStatus | 'all';
  label: string;
  countKey: keyof MediaStats;
  idleCls: string;
  activeCls: string;
}[] = [
  {
    key: 'all',
    label: 'الكل',
    countKey: 'videos',
    idleCls: 'text-slate-600 hover:bg-slate-100',
    activeCls: 'bg-slate-900 text-white shadow-2xs',
  },
  {
    key: 'pending',
    label: 'قيد المراجعة',
    countKey: 'pending',
    idleCls: 'text-amber-800 hover:bg-amber-50',
    activeCls: 'bg-amber-600 text-white shadow-2xs',
  },
  {
    key: 'approved',
    label: 'معتمد',
    countKey: 'approved',
    idleCls: 'text-emerald-800 hover:bg-emerald-50',
    activeCls: 'bg-emerald-700 text-white shadow-2xs',
  },
  {
    key: 'flagged',
    label: 'تنبيه',
    countKey: 'flagged',
    idleCls: 'text-orange-800 hover:bg-orange-50',
    activeCls: 'bg-orange-600 text-white shadow-2xs',
  },
  {
    key: 'rejected',
    label: 'مرفوض',
    countKey: 'rejected',
    idleCls: 'text-rose-800 hover:bg-rose-50',
    activeCls: 'bg-rose-600 text-white shadow-2xs',
  },
];

export function ScoutingFilterHub({
  searchTerm,
  onSearchChange,
  activeStatus,
  onStatusChange,
  stats,
  positionFilter,
  onPositionChange,
  aiOvrFilter,
  onAiOvrChange,
  countryFilter,
  onCountryChange,
  availableCountries,
  skillFilter,
  onSkillChange,
  sourceFilter,
  onSourceChange,
  sortKey,
  onSortChange,
  viewMode,
  onViewModeChange,
  onResetFilters,
  totalFiltered,
  totalAll,
  loading,
  onRefresh,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeAdvancedCount = [
    positionFilter !== 'all',
    aiOvrFilter !== 'all',
    countryFilter !== 'all',
    skillFilter !== 'all',
    sourceFilter !== 'all',
    sortKey !== 'date_desc',
  ].filter(Boolean).length;

  const hasAnyFilter =
    searchTerm.trim() !== '' || activeStatus !== 'all' || activeAdvancedCount > 0;

  return (
    <div
      className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-3 sm:p-3.5 space-y-2.5 text-right"
      dir="rtl"
    >
      {/* Row 1: Compact Identity + Result Counter + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
              استوديو الكشافة
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-extrabold font-mono shrink-0">
              {totalFiltered}
              {totalFiltered !== totalAll ? ` / ${totalAll}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* View Toggle */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => onViewModeChange('canvas')}
              className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'canvas'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="عرض البطاقات"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="عرض الجدول"
            >
              <Table className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">جدول</span>
            </button>
          </div>

          {/* Collapsible Advanced Filters Toggle */}
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`h-9 px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
              filtersOpen || activeAdvancedCount > 0
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>فلاتر</span>
            {activeAdvancedCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-700 text-white text-[10px] font-black">
                {activeAdvancedCount}
              </span>
            )}
            {filtersOpen ? (
              <ChevronUp className="w-3.5 h-3.5 opacity-70" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            )}
          </button>

          {/* Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="تحديث البيانات"
            aria-label="تحديث البيانات"
            className="h-9 w-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-600' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Row 2: Search Input + Horizontal Status Chips */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث باللاعب، المركز، الدولة، النادي..."
            className="w-full h-9 text-xs pr-9 pl-8 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-800 placeholder-slate-400 font-medium"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {STATUS_PILLS.map((p) => {
            const count = stats[p.countKey] || 0;
            const active = activeStatus === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => onStatusChange(p.key)}
                className={`h-8 px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  active ? p.activeCls : `${p.idleCls} bg-slate-50 border border-slate-200/80`
                }`}
              >
                <span>{p.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold font-mono ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-8 px-2.5 rounded-xl text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>مسح</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Row 3: Tactical & Scouting Filters */}
      {filtersOpen && (
        <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5 pt-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-600" /> المركز التكتيكي
              </label>
              <select
                value={positionFilter}
                onChange={(e) => onPositionChange(e.target.value as TacticalPositionFilter)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="all">كل المراكز</option>
                <option value="gk">حراسة المرمى (GK)</option>
                <option value="def">خط الدفاع (DEF)</option>
                <option value="mid">خط الوسط (MID)</option>
                <option value="fwd">خط الهجوم (FWD)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" /> مستوى التقييم (OVR)
              </label>
              <select
                value={aiOvrFilter}
                onChange={(e) => onAiOvrChange(e.target.value as AiOvrFilter)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="all">كل التقييمات</option>
                <option value="elite">النخبة (85+ OVR)</option>
                <option value="advanced">متقدم (75 - 84 OVR)</option>
                <option value="promising">واعد (60 - 74 OVR)</option>
                <option value="pending">بانتظار التقييم</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <Globe className="w-3 h-3 text-sky-600" /> الدولة
              </label>
              <select
                value={countryFilter}
                onChange={(e) => onCountryChange(e.target.value)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="all">
                  جميع الدول ({availableCountries.reduce((a, b) => a + b.count, 0)})
                </option>
                {availableCountries.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <Target className="w-3 h-3 text-indigo-600" /> المهارة
              </label>
              <select
                value={skillFilter}
                onChange={(e) => onSkillChange(e.target.value as SkillTagFilter)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="all">كل المهارات</option>
                <option value="dribble">مراوغة وفنيات</option>
                <option value="goals">أهداف وتسديد</option>
                <option value="speed">سرعة وانطلاقات</option>
                <option value="passing">صناعة لعب وتمرير</option>
                <option value="saves">تصديات حراس</option>
                <option value="defending">مهارات دفاعية</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <Film className="w-3 h-3 text-rose-500" /> المصدر
              </label>
              <select
                value={sourceFilter}
                onChange={(e) => onSourceChange(e.target.value as MediaSourceFilter)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="all">كل المصادر</option>
                <option value="direct">فيديوهات مباشرة (R2)</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="external">روابط خارجية</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3 text-slate-600" /> الترتيب
              </label>
              <select
                value={sortKey}
                onChange={(e) => onSortChange(e.target.value as MediaSortKey)}
                className="w-full h-8 text-xs px-2 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="date_desc">الأحدث أولاً</option>
                <option value="date_asc">الأقدم أولاً</option>
                <option value="size_desc">الأعلى تقييماً</option>
                <option value="name_asc">اسم اللاعب (أ - ي)</option>
                <option value="status">الحالة الإدارية</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
