'use client';

import { Badge, Stat, cn } from '@/components/ui';
import { COMPOUND_STYLES } from '@/lib/domain/presets';
import { formatGap, formatInt, formatWear, wearTone } from '@/lib/domain/format';
import type { TelemetryFrame } from '@/lib/domain/types';

const toneClass = {
  ok: 'text-ok',
  caution: 'text-caution',
  critical: 'text-critical',
  neutral: 'text-ink',
} as const;

export function TelemetryGrid({
  telemetry,
  source = 'MANUAL',
}: {
  telemetry: TelemetryFrame | null;
  source?: TelemetryFrame['source'];
}) {
  const compound = telemetry?.compound ?? null;
  const style = compound ? COMPOUND_STYLES[compound] : null;
  const wear = telemetry?.wearPct ?? null;
  const wearToneValue = wearTone(wear);
  const wearStatTone: 'ok' | 'caution' | 'critical' | 'default' =
    wearToneValue === 'neutral' ? 'default' : wearToneValue;

  return (
    <div>
      <div className="grid grid-cols-3 divide-x divide-line">
        <Stat
          label="LAP"
          value={formatInt(telemetry?.lap ?? null)}
          unit={telemetry?.totalLaps ? `/ ${telemetry.totalLaps}` : undefined}
        />
        <Stat
          label="POS"
          value={formatInt(telemetry?.position ?? null)}
          unit={telemetry?.position != null ? 'P' : undefined}
        />
        <div className="flex flex-col justify-between gap-1 px-3 py-2.5">
          <span className="text-2xs font-medium uppercase tracking-label text-dim">TYRE</span>
          <span className="flex items-center gap-1.5">
            <span className={cn('h-2 w-2 rounded-full', style?.dot ?? 'bg-line-strong')} />
            <span className={cn('text-sm font-semibold uppercase tracking-label', style?.text ?? 'text-dim')}>
              {style?.label ?? 'N/A'}
            </span>
          </span>
          <span className="text-2xs text-dim">COMPOUND</span>
        </div>
      </div>
      <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
        <Stat
          label="WEAR"
          value={formatWear(wear)}
          tone={wearStatTone}
          hint="OF LIFE USED"
        />
        <Stat
          label="GAP AHEAD"
          value={formatGap(telemetry?.gapAheadS ?? null)}
          unit={telemetry?.gapAheadS != null ? 's' : undefined}
          hint="TO CAR AHEAD"
        />
        <Stat
          label="GAP LEADER"
          value={formatGap(telemetry?.gapLeaderS ?? null, true)}
          unit={telemetry?.gapLeaderS != null ? 's' : undefined}
          hint="TO P1"
        />
      </div>
      <div className="flex items-center justify-between border-t border-line px-3 py-1.5">
        <span className="text-2xs uppercase tracking-label text-dim">SOURCE</span>
        <Badge tone={source === 'MANUAL' ? 'caution' : 'ok'}>{source}</Badge>
      </div>
    </div>
  );
}
