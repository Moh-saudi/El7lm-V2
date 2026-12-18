'use client';

/**
 * AppHeader — Sticky header spanning the content area (not behind sidebar).
 * Left:   hamburger (mobile) / page greeting
 * Right:  HeaderActions (notifications, messages, avatar)
 *
 * Margin-inline-start is driven by CSS classes (see layout-tokens.css).
 */

import UnifiedNotificationsButton from '@/components/shared/UnifiedNotificationsButton';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { cn } from '@/lib/utils';
import { LogOut, Menu } from 'lucide-react';
import React from 'react';
import { useAppShell } from './AppShellContext';
import HeaderActions from './HeaderActions';
import { useTranslation } from '@/lib/i18n';

// ─── Props ────────────────────────────────────────────────────────────────────

interface AppHeaderProps {
  greeting?: string;
  displayName: string;
  avatarUrl?: string | null;
  roleName: string;
  profileHref: string;
  settingsHref?: string;
  onLogout: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AppHeader({
  greeting,
  displayName,
  avatarUrl,
  roleName,
  profileHref,
  settingsHref,
  onLogout,
}: AppHeaderProps) {
  const { isCollapsed, isMobile, toggleMobile } = useAppShell();
  const { t } = useTranslation();

  const collapsed = !isMobile && isCollapsed;

  // ── Mobile header: simplified (hamburger + logo + notifications only) ──
  if (isMobile) {
    return (
      <header className="app-header">
        <div className="flex items-center justify-between w-full px-3">
          {/* Hamburger */}
          <button
            onClick={toggleMobile}
            className="header-action-btn flex-shrink-0"
            aria-label={t('sidebar.open')}
          >
            <Menu size={22} />
          </button>

          {/* Brand name — centered */}
          <span
            className="font-bold text-base tracking-tight"
            style={{ color: 'var(--header-text)' }}
          >
            EL7LM
          </span>

          {/* Notifications + Logout */}
          <div className="flex items-center gap-1.5">
            <LanguageSwitcher variant="light" compact />
            <div className="flex items-center justify-center">
              <UnifiedNotificationsButton />
            </div>
            <button
              onClick={onLogout}
              className="header-action-btn flex-shrink-0 text-red-500"
              aria-label={t('common.logout')}
              title={t('common.logout')}
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>
    );
  }

  // ── Desktop header: full ──
  return (
    <header
      className={cn(
        'app-header',
        collapsed && 'collapsed',
      )}
    >
      <div className="flex items-center justify-between w-full px-4 gap-3">

        {/* ── Left side ─────────────────────────────────── */}
        <div className="flex items-center gap-3 min-w-0">
          {greeting && (
            <p
              className="text-sm font-medium truncate hidden sm:block"
              style={{ color: 'var(--header-text-muted)' }}
            >
              {greeting}
            </p>
          )}
        </div>

        {/* ── Right side: actions ───────────────────────── */}
        <HeaderActions
          displayName={displayName}
          avatarUrl={avatarUrl}
          roleName={roleName}
          profileHref={profileHref}
          settingsHref={settingsHref}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
