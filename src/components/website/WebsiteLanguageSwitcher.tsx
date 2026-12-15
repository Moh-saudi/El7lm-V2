'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { LANGUAGES, SupportedLang } from '@/lib/website-i18n';

export function WebsiteFlagIcon({
  code,
  className = 'w-5 h-3.5 rounded-[3px] shadow-2xs shrink-0',
}: {
  code: SupportedLang;
  className?: string;
}) {
  const common = {
    className,
    viewBox: '0 0 24 16',
    role: 'img' as const,
    'aria-hidden': true,
  };

  if (code === 'ar') {
    return (
      <svg {...common}>
        <rect width="24" height="16" rx="2" fill="#165b33" />
        <path d="M5.5 6.4h13" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M7.5 8.5h9" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
        <path d="M6.5 11h11" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
      </svg>
    );
  }
  if (code === 'en') {
    return (
      <svg {...common}>
        <rect width="24" height="16" rx="2" fill="#012169" />
        <path d="M0 0l24 16M24 0L0 16" stroke="#fff" strokeWidth="3.2" />
        <path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
        <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="4.8" />
        <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth="2.4" />
      </svg>
    );
  }
  if (code === 'fr') {
    return (
      <svg {...common}>
        <rect width="8" height="16" fill="#002395" />
        <rect x="8" width="8" height="16" fill="#ffffff" />
        <rect x="16" width="8" height="16" fill="#ED2939" />
      </svg>
    );
  }
  if (code === 'es') {
    return (
      <svg {...common}>
        <rect width="24" height="16" rx="2" fill="#AA151B" />
        <rect y="3.8" width="24" height="8.4" fill="#F1BF00" />
        <circle cx="7" cy="8" r="1.4" fill="#AA151B" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect width="24" height="16" rx="2" fill="#046A38" />
      <rect width="9" height="16" fill="#DA291C" />
      <circle cx="9" cy="8" r="3" fill="#FFDF00" />
      <circle cx="9" cy="8" r="1.5" fill="#002D72" />
    </svg>
  );
}

export interface WebsiteLanguageSwitcherProps {
  lang: SupportedLang;
  onSelect: (code: SupportedLang) => void;
  onMenuAction?: () => void;
}

export function WebsiteLanguageSwitcher({
  lang,
  onSelect,
  onMenuAction,
}: WebsiteLanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeItem = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[1];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        id="lgs"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${activeItem.label}`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-current/40 hover:border-current bg-white/10 backdrop-blur-xs text-xs font-extrabold uppercase tracking-wider transition-all"
      >
        <WebsiteFlagIcon code={activeItem.code} />
        <span>{activeItem.code.toUpperCase()}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-80 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Languages"
          dir="ltr"
          className="absolute top-full mt-2 end-0 w-44 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl p-1.5 z-[10050]"
        >
          {LANGUAGES.map((item) => {
            const isSelected = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect(item.code);
                  setOpen(false);
                  onMenuAction?.();
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <WebsiteFlagIcon code={item.code} />
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-[10px] font-mono text-slate-400 uppercase">
                    {item.code}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
