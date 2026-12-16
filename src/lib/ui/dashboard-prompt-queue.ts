export type DashboardPromptKind = 'modal' | 'nudge';

export interface ActivePromptState {
  id: string;
  kind: DashboardPromptKind;
}

const EVENT_NAME = 'el7lm:prompt-queue';

declare global {
  interface Window {
    __el7lmActivePrompt?: ActivePromptState | null;
  }
}

export function getActiveDashboardPrompt(): ActivePromptState | null {
  if (typeof window === 'undefined') return null;
  return window.__el7lmActivePrompt ?? null;
}

function emitPromptChange(state: ActivePromptState | null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: state }));
}

/**
 * Claim exclusive display rights for a dashboard prompt or modal.
 * Returns true if the caller owns the slot, or false if another prompt is active.
 */
export function claimDashboardPrompt(id: string, kind: DashboardPromptKind): boolean {
  if (typeof window === 'undefined') return false;
  const current = window.__el7lmActivePrompt;
  if (current && current.id !== id) {
    return false;
  }
  const next: ActivePromptState = { id, kind };
  window.__el7lmActivePrompt = next;
  emitPromptChange(next);
  return true;
}

export function releaseDashboardPrompt(id: string): void {
  if (typeof window === 'undefined') return;
  if (window.__el7lmActivePrompt?.id === id) {
    window.__el7lmActivePrompt = null;
    emitPromptChange(null);
  }
}

export function subscribeDashboardPrompt(
  listener: (state: ActivePromptState | null) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const customEvent = event as CustomEvent<ActivePromptState | null>;
    listener(customEvent.detail ?? getActiveDashboardPrompt());
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
