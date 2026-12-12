'use client';

import { Badge, Label, Meter, Panel, PanelBody, PanelHeader, cn } from '@/components/ui';
import { COMPOUND_STYLES } from '@/lib/domain/presets';
import { formatShortTime, formatWear, wearTone } from '@/lib/domain/format';
import type { RaceEvent, TelemetryFrame } from '@/lib/domain/types';

const toneMap = {
  ok: 'text-ok',
  caution: 'text-caution',
  critical: 'text-critical',
  neutral: 'text-ink',
} as const;

export function TyrePanel({
  telemetry,
  snapshots,
  events,
}: {
  telemetry: TelemetryFrame | null;
  snapshots: TelemetryFrame[];
  events: RaceEvent[];
}) {
  const compound = telemetry?.compound ?? null;
  const style = compound ? COMPOUND_STYLES[compound] : null;
  const wear = telemetry?.wearPct ?? null;
  const tone = wearTone(wear);
  const changes = events.filter((event) => event.type === 'compound_changed').slice(0, 6);

  const history = dedupeSnapshots(snapshots).slice(0, 10);

  return (
    <Panel>
      <PanelHeader label="Tyre monitoring" meta={`${snapshots.length} snapshots`} />
      <PanelBody className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <Label>Current set</Label>
            <div className="mt-1 flex items-center gap-2">
              <span className={cn('h-2.5 w-2.5 rounded-full', style?.dot ?? 'bg-line-strong')} />
              <span className={cn('text-lg font-semibold uppercase tracking-label', style?.text ?? 'text-dim')}>
                {compound ?? 'N/A'}
              </span>
            </div>
          </div>
          <div className="text-right">
            <Label>Wear</Label>
            <p className={cn('tnum font-mono text-2xl font-semibold leading-none', toneMap[tone])}>
              {formatWear(wear)}
            </p>
          </div>
        </div>

        <Meter
          percent={wear ?? 0}
          tone={tone === 'neutral' ? 'dim' : tone}
          className={cn(wear === null && 'opacity-40')}
        />

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded border border-line bg-panel-2 px-2 py-1.5">
            <Label>Snapshots</Label>
            <p className="tnum font-mono text-sm text-ink">{snapshots.length}</p>
          </div>
          <div className="rounded border border-line bg-panel-2 px-2 py-1.5">
            <Label>Changes</Label>
            <p className="tnum font-mono text-sm text-ink">{changes.length}</p>
          </div>
        </div>
      </PanelBody>

      <div className="border-t border-line">
        <div className="flex items-center justify-between px-3 py-1.5">
          <Label>Wear history</Label>
          <span className="text-2xs text-dim">RECENT FIRST</span>
        </div>
        {history.length === 0 ? (
          <p className="px-3 pb-3 text-xs text-dim">No telemetry recorded yet.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-y border-line text-2xs uppercase tracking-label text-dim">
                <th className="px-3 py-1 text-left font-medium">Time</th>
                <th className="px-2 py-1 text-right font-medium">Lap</th>
                <th className="px-2 py-1 text-left font-medium">Tyre</th>
                <th className="px-3 py-1 text-right font-medium">Wear</th>
              </tr>
            </thead>
            <tbody>
              {history.map((frame, index) => (
                <tr key={`${frame.recordedAt}-${index}`} className="border-b border-line/60">
                  <td className="tnum px-3 py-1 font-mono text-[11px] text-muted">
                    {formatShortTime(frame.recordedAt)}
                  </td>
                  <td className="tnum px-2 py-1 text-right font-mono text-[11px] text-ink">
                    {frame.lap ?? 'N/A'}
                  </td>
                  <td className="px-2 py-1 text-[11px] uppercase tracking-label text-muted">
                    {frame.compound ?? 'N/A'}
                  </td>
                  <td
                    className={cn(
                      'tnum px-3 py-1 text-right font-mono text-[11px]',
                      toneMap[wearTone(frame.wearPct)],
                    )}
                  >
                    {formatWear(frame.wearPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="border-t border-line px-3 py-2">
        <div className="flex items-center justify-between">
          <Label>Tyre changes</Label>
          <Badge tone="muted">{changes.length}</Badge>
        </div>
        {changes.length === 0 ? (
          <p className="mt-1 text-xs text-dim">No tyre changes logged in this session.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {changes.map((event) => (
              <li key={event.id} className="flex items-start gap-2 text-[11px] text-muted">
                <span className="tnum font-mono text-dim">{formatShortTime(event.createdAt)}</span>
                <span className="min-w-0 flex-1">{event.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function dedupeSnapshots(snapshots: TelemetryFrame[]): TelemetryFrame[] {
  const result: TelemetryFrame[] = [];
  for (const frame of snapshots) {
    const previous = result[result.length - 1];
    if (
      previous &&
      previous.wearPct === frame.wearPct &&
      previous.compound === frame.compound &&
      previous.lap === frame.lap &&
      previous.position === frame.position
    ) {
      continue;
    }
    result.push(frame);
  }
  return result;
}
