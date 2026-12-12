'use client';

import { cn } from '@/components/ui';

export function ErrorBanner({
  message,
  onDismiss,
  tone = 'critical',
}: {
  message: string | null;
  onDismiss?: () => void;
  tone?: 'critical' | 'caution';
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start justify-between gap-2 rounded border px-2.5 py-1.5 text-xs',
        tone === 'critical'
          ? 'border-critical/50 bg-critical/10 text-critical'
          : 'border-caution/40 bg-caution/10 text-caution',
      )}
    >
      <span className="min-w-0 flex-1 leading-snug">{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-2xs uppercase tracking-label opacity-70 hover:opacity-100"
          aria-label="Dismiss"
        >
          DISMISS
        </button>
      ) : null}
    </div>
  );
}
