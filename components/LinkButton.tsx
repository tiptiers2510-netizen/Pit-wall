import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/components/ui';

const VARIANTS = {
  primary: 'bg-racing text-white border-racing hover:bg-[#c80500]',
  secondary: 'bg-panel-2 text-ink border-line-strong hover:bg-panel-3',
  ghost: 'bg-transparent text-muted border-transparent hover:text-ink hover:bg-panel-2',
  danger: 'bg-critical/10 text-critical border-critical/40 hover:bg-critical/20',
} as const;

const SIZES = {
  sm: 'h-8 px-2.5 text-2xs',
  md: 'h-10 px-3 text-xs',
  lg: 'h-12 px-4 text-sm',
} as const;

export function LinkButton({
  href,
  children,
  variant = 'secondary',
  size = 'md',
  full,
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  full?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded border font-semibold uppercase tracking-label transition-colors',
        VARIANTS[variant],
        SIZES[size],
        full && 'w-full',
        className,
      )}
    >
      {children}
    </Link>
  );
}
