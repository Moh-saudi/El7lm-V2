'use client';

import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import {
  resolveCountryIso,
  getCountryDisplayName,
  getCountryFlagUrl,
  getCountryFlagUrl2x,
  isoToFlagEmoji,
} from './countries';

export interface OpportunityCountryFlagProps {
  country?: string | null;
  locale?: string;
  showName?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  nameClassName?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-4 h-3',
  sm: 'w-5 h-3.5',
  md: 'w-6 h-4',
};

export function OpportunityCountryFlag({
  country,
  locale = 'ar',
  showName = false,
  size = 'sm',
  className = '',
  nameClassName = '',
}: OpportunityCountryFlagProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const iso = resolveCountryIso(country);
  const displayName = getCountryDisplayName(country, locale);

  if (!country && !iso) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 shrink-0 ${className}`}
      title={displayName || iso || ''}
    >
      {iso ? (
        !imgFailed ? (
          <img
            src={getCountryFlagUrl(iso)}
            srcSet={`${getCountryFlagUrl2x(iso)} 2x`}
            alt={displayName || iso}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className={`${SIZE_CLASSES[size]} object-cover rounded-[2px] border border-slate-300/80 shadow-2xs shrink-0`}
          />
        ) : (
          <span className="text-xs leading-none select-none">{isoToFlagEmoji(iso)}</span>
        )
      ) : (
        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      )}

      {showName && displayName && (
        <span className={`truncate ${nameClassName}`}>{displayName}</span>
      )}
    </span>
  );
}
