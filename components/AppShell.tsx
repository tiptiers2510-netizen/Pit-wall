'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/components/ui';
import { BACKEND_MODE } from '@/lib/config';
import { PWARegister } from '@/components/PWARegister';

const NAV = [
  { href: '/', label: 'PIT WALL' },
  { href: '/driver', label: 'DRIVER' },
  { href: '/engineer', label: 'ENGINEER' },
  { href: '/race', label: 'RACE' },
  { href: '/settings', label: 'SETTINGS' },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';

  return (
    <div id="app-root" className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-base/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center gap-3 px-3 sm:px-5">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Monoposto Pit Wall home">
            <span className="flex h-7 items-center gap-[3px]">
              <span className="h-7 w-[3px] bg-racing" />
              <span className="h-4 w-[3px] bg-racing/70" />
              <span className="h-2 w-[3px] bg-racing/40" />
            </span>
            <span className="leading-none">
              <span className="block text-[13px] font-bold tracking-[0.16em] text-ink">MONOPOSTO</span>
              <span className="mt-0.5 block text-2xs tracking-[0.28em] text-muted">PIT WALL</span>
            </span>
          </Link>

          <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'rounded px-2.5 py-1.5 text-2xs font-semibold uppercase tracking-label transition-colors',
                  isActive(pathname, item.href)
                    ? 'bg-panel-2 text-ink'
                    : 'text-muted hover:text-ink',
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <span className="ml-auto flex items-center gap-2 md:ml-0">
            <span className="hidden text-2xs uppercase tracking-label text-dim sm:inline">
              {BACKEND_MODE === 'supabase' ? 'SUPABASE' : 'LOCAL DEV'}
            </span>
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                BACKEND_MODE === 'supabase' ? 'bg-ok' : 'bg-caution',
              )}
              aria-hidden="true"
            />
          </span>
        </div>
      </header>

      <ModeRibbon />

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-28 pt-4 sm:px-5 md:pb-10">
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-base/95 backdrop-blur md:hidden"
        aria-label="Main"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto grid max-w-[520px] grid-cols-5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-14 flex-col items-center justify-center gap-1 border-t-2 text-[10px] font-semibold uppercase tracking-label',
                  active
                    ? 'border-racing text-ink'
                    : 'border-transparent text-dim active:text-muted',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <PWARegister />
    </div>
  );
}

function ModeRibbon() {
  const local = BACKEND_MODE === 'local';
  return (
    <div
      className={cn(
        'border-b px-3 py-1 text-center text-[10px] font-semibold uppercase tracking-label sm:px-5',
        local
          ? 'border-caution/25 bg-caution/[0.07] text-caution'
          : 'border-ok/20 bg-ok/[0.05] text-ok',
      )}
      role="status"
    >
      {local
        ? 'Local dev mode — in-memory backend, two tabs on this server, data is lost on restart'
        : 'Supabase backend — authenticated, persistent and realtime'}
    </div>
  );
}
