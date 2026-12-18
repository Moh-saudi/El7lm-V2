'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, CheckCircle2, ChevronDown, Loader2, Search, UserCheck } from 'lucide-react';
import { countries, getTranslatedCountryName } from '@/lib/constants/countries';
import type { BrandingData } from '@/lib/content/branding-service';
import type { Locale } from '@/lib/i18n';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { OpportunityCountryFlag } from '@/components/opportunities/OpportunityCountryFlag';

export function GoogleMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function WhatsAppMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.003 5.219 5.221 0 11.64 0 14.755.001 17.67 1.21 19.87 3.412c2.202 2.2 3.41 5.114 3.411 8.23 0 6.422-5.218 11.64-11.637 11.64-1.994-.001-3.957-.515-5.694-1.492L0 24zm6.59-4.846c1.6.95 3.197 1.451 4.985 1.452 5.378 0 9.754-4.374 9.756-9.754a9.71 9.71 0 0 0-2.848-6.895A9.711 9.711 0 0 0 11.64 1.887c-5.38 0-9.755 4.377-9.757 9.756-.001 1.774.462 3.51 1.342 5.043l-.97 3.546 3.633-.953zm11.238-6.195c-.3-.15-1.774-.875-2.046-.974-.272-.1-.47-.15-.668.15-.198.3-.768.974-.942 1.173-.173.2-.347.225-.648.075-.3-.15-1.263-.465-2.403-1.485-.888-.79-1.487-1.77-1.661-2.07-.174-.3-.019-.462.13-.61.135-.133.3-.35.45-.525.15-.175.2-.3.3-.5.1-.2.05-.375-.025-.525-.075-.15-.668-1.61-.915-2.205-.24-.58-.48-.5-.668-.51-.173-.01-.371-.01-.57-.01-.197 0-.52.075-.792.375-.272.3-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.2 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.774-.725 2.02-1.425.247-.699.247-1.299.173-1.425-.073-.125-.27-.2-.57-.35z" />
    </svg>
  );
}

interface PhoneInputGroupProps {
  countryCode: string;
  onCountryChange: (code: string) => void;
  phone: string;
  onPhoneChange: (val: string) => void;
  locale: Locale;
  placeholder?: string;
  required?: boolean;
  statusState?: 'idle' | 'checking' | 'valid' | 'invalid' | 'error';
  feedback?: React.ReactNode;
  label: string;
  searchPlaceholder?: string;
  emptySearchLabel?: string;
}

export function PhoneInputGroup({
  countryCode,
  onCountryChange,
  phone,
  onPhoneChange,
  locale,
  placeholder = '1012345678',
  required = true,
  statusState = 'idle',
  feedback,
  label,
  searchPlaceholder,
  emptySearchLabel,
}: PhoneInputGroupProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isRTL = locale === 'ar';

  const selectedCountry = useMemo(
    () => countries.find((c) => c.code === countryCode) || countries[0],
    [countryCode]
  );

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter((c) => {
      const translated = getTranslatedCountryName(c.code, locale).toLowerCase();
      return (
        translated.includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.iso || '').toLowerCase().includes(q)
      );
    });
  }, [query, locale]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 40);
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const resolvedSearchPlaceholder =
    searchPlaceholder ||
    (isRTL ? 'ابحث عن الدولة أو الكود...' : 'Search country or code...');
  const resolvedEmptyLabel =
    emptySearchLabel || (isRTL ? 'لا توجد نتائج مطابقة' : 'No countries found');

  const borderClass =
    statusState === 'valid'
      ? 'border-emerald-500 focus-within:ring-emerald-500/20 focus-within:border-emerald-600'
      : statusState === 'invalid' || statusState === 'error'
        ? 'border-rose-400 focus-within:ring-rose-500/15 focus-within:border-rose-500'
        : 'border-slate-200 hover:border-slate-300 focus-within:border-[#0b1426] focus-within:ring-[#0b1426]/10';

  return (
    <div>
      <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">{label}</label>
      <div className="relative flex items-center gap-2" dir="ltr" ref={containerRef}>
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setQuery('');
          }}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Country dial code"
          className={`h-12 min-w-[116px] shrink-0 rounded-xl border bg-slate-50 hover:bg-slate-100/80 px-3 flex items-center justify-between gap-2 transition-all focus:outline-none focus:ring-2 ${borderClass}`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <OpportunityCountryFlag
              country={selectedCountry.iso || selectedCountry.name}
              locale={locale}
              size="sm"
            />
            <span className="text-sm font-semibold tabular-nums text-slate-900">
              {selectedCountry.code}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>

        <input
          type="tel"
          inputMode="numeric"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value.replace(/[^0-9]/g, ''))}
          placeholder={placeholder}
          required={required}
          className={`flex-1 min-w-0 h-12 rounded-xl border bg-white px-3.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${borderClass}`}
        />

        {open && (
          <div
            role="listbox"
            dir={isRTL ? 'rtl' : 'ltr'}
            className="absolute top-full mt-1.5 left-0 z-50 w-[290px] max-w-[calc(100vw-2.5rem)] rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            <div className="p-2 border-b border-slate-100 bg-slate-50/70">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute start-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={resolvedSearchPlaceholder}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white ps-8 pe-3 text-base sm:text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0b1426]"
                />
              </div>
            </div>

            <div className="max-h-[240px] overflow-y-auto p-1">
              {filteredCountries.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  {resolvedEmptyLabel}
                </div>
              ) : (
                filteredCountries.map((c) => {
                  const isSelected = c.code === selectedCountry.code;
                  const localizedName = getTranslatedCountryName(c.code, locale);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onCountryChange(c.code);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full min-h-[44px] px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-start transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-950 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <OpportunityCountryFlag
                          country={c.iso || c.name}
                          locale={locale}
                          size="sm"
                        />
                        <span className="text-xs sm:text-[13px] truncate">{localizedName}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="text-xs font-mono tabular-nums text-slate-500"
                          dir="ltr"
                        >
                          {c.code}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
      {feedback && <div className="mt-1.5 text-xs">{feedback}</div>}
    </div>
  );
}

interface AlreadyLoggedInCardProps {
  title: string;
  subtitle: string;
  primaryLabel: string;
  secondaryLabel: string;
  onPrimary: () => void;
  onSecondary: () => void;
  isRTL: boolean;
}

export function AlreadyLoggedInCard({
  title,
  subtitle,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  isRTL,
}: AlreadyLoggedInCardProps) {
  return (
    <div
      className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4 font-cairo"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-[400px] bg-white rounded-2xl border border-slate-200/90 shadow-sm p-7 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#0b1426] text-emerald-400 flex items-center justify-center mx-auto mb-4">
          <UserCheck className="w-5 h-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500 mt-1 mb-6">{subtitle}</p>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onPrimary}
            className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors"
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            onClick={onSecondary}
            className="w-full h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
          >
            {secondaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuthShellProps {
  branding: BrandingData | null;
  title: string;
  subtitle: string;
  isRTL: boolean;
  asideBadge: string;
  asideTitle: string;
  asideDescription: string;
  asidePoints: string[];
  headerMeta?: React.ReactNode;
  children: React.ReactNode;
  footer: React.ReactNode;
  maxWidthClass?: string;
}

export function AuthShell({
  branding,
  title,
  subtitle,
  isRTL,
  asideBadge,
  asideTitle,
  asideDescription,
  asidePoints,
  headerMeta,
  children,
  footer,
  maxWidthClass = 'max-w-[960px]',
}: AuthShellProps) {
  const logoSrc = branding?.logoUrl || '/assets/img/logo-emblem.png';

  return (
    <div
      className="auth-portal min-h-[100dvh] w-full bg-[#f4f6f9] flex flex-col items-center py-6 px-3.5 sm:py-10 sm:px-6 font-cairo overflow-y-auto"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div
        className={`my-auto w-full ${maxWidthClass} bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_44px_-18px_rgba(11,20,38,0.14)] overflow-visible grid grid-cols-1 lg:grid-cols-12`}
      >
        {/* Brand Architectural Anchor (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-5 lg:rounded-s-2xl bg-[#0b1426] text-white p-8 xl:p-10 flex-col justify-between relative overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 520"
            className="absolute inset-0 w-full h-full opacity-[0.08] pointer-events-none"
            preserveAspectRatio="none"
          >
            <circle cx="200" cy="260" r="145" fill="none" stroke="#10b981" strokeWidth="1.5" />
            <line x1="0" y1="260" x2="400" y2="260" stroke="#10b981" strokeWidth="1.5" />
            <rect x="65" y="0" width="270" height="72" fill="none" stroke="#94a3b8" strokeWidth="1" />
            <rect x="65" y="448" width="270" height="72" fill="none" stroke="#94a3b8" strokeWidth="1" />
          </svg>

          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                <Image
                  src={logoSrc}
                  alt={branding?.siteName || 'El7lm'}
                  width={36}
                  height={36}
                  className="object-contain w-full h-full"
                />
              </div>
              <div>
                <span className="block text-base font-bold tracking-tight text-white">
                  {branding?.siteName || 'El7lm'}
                </span>
                <span className="block text-[11px] text-emerald-400 font-medium">
                  {asideBadge}
                </span>
              </div>
            </Link>

            <div className="mt-12 space-y-3">
              <h2 className="text-2xl font-bold leading-snug text-white">{asideTitle}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{asideDescription}</p>
            </div>
          </div>

          <div className="relative z-10 pt-8 border-t border-white/10 space-y-3">
            {asidePoints.map((point, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 text-[13px] text-slate-200 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{point}</span>
              </div>
            ))}
          </div>
        </aside>

        {/* Interactive Form Workspace */}
        <main className="lg:col-span-7 p-5 sm:p-8 xl:p-10 flex flex-col justify-center bg-white rounded-2xl lg:rounded-s-none overflow-visible">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="inline-flex items-center gap-2 lg:hidden shrink-0"
              >
                <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center p-1.5">
                  <Image
                    src={logoSrc}
                    alt={branding?.siteName || 'El7lm'}
                    width={28}
                    height={28}
                    className="object-contain w-full h-full"
                  />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {branding?.siteName || 'El7lm'}
                </span>
              </Link>
              {headerMeta}
            </div>
            <LanguageSwitcher variant="light" />
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
          </div>

          {children}
        </main>
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
        {footer}
      </footer>
    </div>
  );
}

export function AuthLoadingScreen({ isRTL = true }: { isRTL?: boolean }) {
  return (
    <div
      className="min-h-screen bg-[#f4f6f9] flex items-center justify-center"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <Loader2 className="w-7 h-7 text-slate-400 animate-spin" />
    </div>
  );
}

interface OtpCodeBoxesProps {
  value: string[];
  onChange: (next: string[]) => void;
  onComplete: (code: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Six-digit verification code input row supporting paste, keyboard navigation, and auto-submit.
 */
export function OtpCodeBoxes({
  value,
  onChange,
  onComplete,
  disabled = false,
  autoFocus = true,
}: OtpCodeBoxesProps) {
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  React.useEffect(() => {
    if (autoFocus) {
      const timer = setTimeout(() => inputRefs.current[0]?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...value];
      next[index] = '';
      onChange(next);
      return;
    }

    if (clean.length > 1) {
      const digits = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      digits.forEach((d, i) => {
        next[i] = d;
      });
      onChange(next);
      if (digits.length === 6) {
        onComplete(digits.join(''));
      } else {
        inputRefs.current[digits.length]?.focus();
      }
      return;
    }

    const next = [...value];
    next[index] = clean;
    onChange(next);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d !== '')) {
      onComplete(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2 max-w-[330px] mx-auto" dir="ltr">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={digit}
          onChange={(e) => handleDigitChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          disabled={disabled}
          aria-label={`Digit ${index + 1}`}
          className="w-full h-12 rounded-xl border border-slate-200 bg-white text-center text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/15 focus:border-[#0b1426] transition-all disabled:opacity-50"
        />
      ))}
    </div>
  );
}
