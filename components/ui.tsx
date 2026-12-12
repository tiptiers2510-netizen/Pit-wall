import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/* ── Panel ───────────────────────────────────────────────────────────── */

export function Panel({
  children,
  className,
  accent,
}: {
  children: ReactNode;
  className?: string;
  accent?: 'none' | 'racing' | 'ok' | 'caution' | 'critical';
}) {
  const accentClass =
    accent === 'racing'
      ? 'border-t-racing'
      : accent === 'ok'
        ? 'border-t-ok'
        : accent === 'caution'
          ? 'border-t-caution'
          : accent === 'critical'
            ? 'border-t-critical'
            : '';
  return (
    <section
      className={cn(
        'rounded-panel border border-line bg-panel shadow-panel',
        accent && accent !== 'none' && 'border-t-2',
        accentClass,
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  label,
  meta,
  action,
}: {
  label: string;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
      <div className="flex items-baseline gap-2">
        <h2 className="text-2xs font-semibold uppercase tracking-label text-muted">{label}</h2>
        {meta ? <span className="text-2xs text-dim">{meta}</span> : null}
      </div>
      {action}
    </header>
  );
}

export function PanelBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('p-3', className)}>{children}</div>;
}

/* ── Label ───────────────────────────────────────────────────────────── */

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('text-2xs font-medium uppercase tracking-label text-dim', className)}>
      {children}
    </span>
  );
}

/* ── Badge ───────────────────────────────────────────────────────────── */

export type BadgeTone = 'neutral' | 'ok' | 'caution' | 'critical' | 'racing' | 'muted';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'border-line-strong bg-panel-2 text-ink',
  muted: 'border-line bg-panel text-muted',
  ok: 'border-ok/40 bg-ok/10 text-ok',
  caution: 'border-caution/40 bg-caution/10 text-caution',
  critical: 'border-critical/50 bg-critical/10 text-critical',
  racing: 'border-racing/50 bg-racing/10 text-racing',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  dot?: boolean;
}) {
  const dotColor: Record<BadgeTone, string> = {
    neutral: 'bg-muted',
    muted: 'bg-dim',
    ok: 'bg-ok',
    caution: 'bg-caution',
    critical: 'bg-critical',
    racing: 'bg-racing',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-label',
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', dotColor[tone])} /> : null}
      {children}
    </span>
  );
}

/* ── Button ──────────────────────────────────────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warn';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-racing text-white border-racing hover:bg-[#c80500] active:bg-[#a90400]',
  secondary: 'bg-panel-2 text-ink border-line-strong hover:bg-panel-3 active:bg-line',
  ghost: 'bg-transparent text-muted border-transparent hover:text-ink hover:bg-panel-2',
  danger: 'bg-critical/10 text-critical border-critical/40 hover:bg-critical/20',
  success: 'bg-ok/10 text-ok border-ok/40 hover:bg-ok/20',
  warn: 'bg-caution/10 text-caution border-caution/40 hover:bg-caution/20',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-2xs',
  md: 'h-10 px-3 text-xs',
  lg: 'h-12 px-4 text-sm',
};

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  full,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded border font-semibold uppercase tracking-label transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        buttonVariants[variant],
        buttonSizes[size],
        full && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ── Stat ────────────────────────────────────────────────────────────── */

export function Stat({
  label,
  value,
  unit,
  tone = 'default',
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  tone?: 'default' | 'ok' | 'caution' | 'critical' | 'racing' | 'dim';
  hint?: ReactNode;
  className?: string;
}) {
  const toneClass =
    tone === 'ok'
      ? 'text-ok'
      : tone === 'caution'
        ? 'text-caution'
        : tone === 'critical'
          ? 'text-critical'
          : tone === 'racing'
            ? 'text-racing'
            : tone === 'dim'
              ? 'text-dim'
              : 'text-ink';
  return (
    <div className={cn('flex flex-col justify-between gap-1 px-3 py-2.5', className)}>
      <Label>{label}</Label>
      <div className="flex items-baseline gap-1">
        <span className={cn('tnum font-mono text-2xl font-semibold leading-none', toneClass)}>
          {value}
        </span>
        {unit ? <span className="tnum font-mono text-2xs text-dim">{unit}</span> : null}
      </div>
      {hint ? <span className="text-2xs text-dim">{hint}</span> : null}
    </div>
  );
}

/* ── Segmented control ───────────────────────────────────────────────── */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  tone?: 'default' | 'racing' | 'ok' | 'caution' | 'critical';
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  columns,
  ariaLabel,
  disabled,
}: {
  options: SegmentedOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  columns?: number;
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const toneText =
          option.tone === 'racing'
            ? 'text-racing'
            : option.tone === 'ok'
              ? 'text-ok'
              : option.tone === 'caution'
                ? 'text-caution'
                : option.tone === 'critical'
                  ? 'text-critical'
                  : 'text-ink';
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-9 rounded border text-2xs font-semibold uppercase tracking-label transition-colors disabled:opacity-40',
              selected
                ? 'border-racing bg-racing/15 ' + toneText
                : 'border-line bg-panel-2 text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Stepper ─────────────────────────────────────────────────────────── */

export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  format,
  disabled,
}: {
  label: string;
  value: number | null;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (value: number) => string;
  disabled?: boolean;
}) {
  const current = value ?? min;
  const clamp = (next: number) => Math.max(min, Math.min(max, next));
  return (
    <div className="flex flex-col gap-1">
      <Label>{label}</Label>
      <div className="flex items-stretch overflow-hidden rounded border border-line bg-panel-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={disabled}
          onClick={() => onChange(clamp(current - step))}
          className="w-10 shrink-0 border-r border-line text-lg font-semibold text-muted hover:bg-panel-3 hover:text-ink disabled:opacity-40"
        >
          −
        </button>
        <div className="tnum flex min-w-0 flex-1 items-center justify-center px-1 font-mono text-lg font-semibold">
          {value === null ? 'N/A' : format ? format(value) : value}
        </div>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={disabled}
          onClick={() => onChange(clamp(current + step))}
          className="w-10 shrink-0 border-l border-line text-lg font-semibold text-muted hover:bg-panel-3 hover:text-ink disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}

/* ── Meter ───────────────────────────────────────────────────────────── */

export function Meter({
  percent,
  tone = 'ok',
  className,
}: {
  percent: number;
  tone?: 'ok' | 'caution' | 'critical' | 'dim';
  className?: string;
}) {
  const fill =
    tone === 'critical'
      ? 'bg-critical'
      : tone === 'caution'
        ? 'bg-caution'
        : tone === 'dim'
          ? 'bg-line-strong'
          : 'bg-ok';
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-sm bg-panel-3', className)}
      role="presentation"
    >
      <div
        className={cn('h-full transition-[width] duration-200', fill)}
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
}

/* ── States ──────────────────────────────────────────────────────────── */

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-panel border border-dashed border-line-strong bg-panel/60 px-4 py-6">
      {icon ? <div className="text-muted">{icon}</div> : null}
      <div className="space-y-1">
        <p className="text-sm font-semibold uppercase tracking-label text-ink">{title}</p>
        <p className="max-w-prose text-xs leading-relaxed text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} />;
}

export function SignalBars({ level = 3, tone = 'ok' }: { level?: 1 | 2 | 3; tone?: 'ok' | 'caution' | 'critical' }) {
  const color = tone === 'critical' ? 'bg-critical' : tone === 'caution' ? 'bg-caution' : 'bg-ok';
  return (
    <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
      {[1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={cn('w-[3px] rounded-sm', bar <= level ? color : 'bg-line-strong')}
          style={{ height: `${3 + bar * 2}px` }}
        />
      ))}
    </span>
  );
}
