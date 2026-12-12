'use client';

import { Badge, Label, Panel, PanelBody, PanelHeader, Segmented, Stepper, cn } from '@/components/ui';
import { NumberField, SliderField } from '@/components/fields';
import { COMPOUND_STYLES } from '@/lib/domain/presets';
import { wearTone } from '@/lib/domain/format';
import { COMPOUNDS } from '@/lib/domain/types';
import type { PitWallAction, RoomSnapshot, TelemetryPatch } from '@/lib/domain/types';

export function DriverControls({
  state,
  onAction,
  disabled,
}: {
  state: RoomSnapshot;
  onAction: (action: PitWallAction) => void;
  disabled?: boolean;
}) {
  const session = state.session;
  const live = session?.status === 'live';
  const telemetry = session?.telemetry ?? null;
  const canEdit = live && !disabled;

  const send = (patch: TelemetryPatch) => onAction({ type: 'telemetry', patch });

  const stepGap = (field: 'gapAheadS' | 'gapLeaderS') => (delta: number) => {
    const current = telemetry?.[field] ?? 0;
    send({ [field]: Math.max(0, Math.round((current + delta) * 10) / 10) });
  };

  return (
    <Panel accent={live ? 'racing' : 'none'}>
      <PanelHeader
        label="Car telemetry"
        meta={live ? 'LIVE' : 'NO SESSION'}
        action={<Badge tone="caution">MANUAL</Badge>}
      />
      <PanelBody className="space-y-3">
        {!live ? (
          <p className="rounded border border-line bg-panel-2 px-2 py-1.5 text-2xs leading-relaxed text-dim">
            Start the session to unlock telemetry entry. Every value is stored with source MANUAL and a
            timestamp.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Stepper
            label="Lap"
            value={telemetry?.lap ?? null}
            min={0}
            max={999}
            onChange={(lap) => send({ lap })}
            disabled={!canEdit}
          />
          <Stepper
            label="Position"
            value={telemetry?.position ?? null}
            min={1}
            max={99}
            onChange={(position) => send({ position })}
            disabled={!canEdit}
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label>Tyre compound</Label>
            <span className="text-2xs text-dim">
              {telemetry?.compound ? COMPOUND_STYLES[telemetry.compound].label : 'N/A'}
            </span>
          </div>
          <Segmented
            ariaLabel="Tyre compound"
            columns={5}
            value={telemetry?.compound ?? null}
            disabled={!canEdit}
            onChange={(compound) => send({ compound })}
            options={COMPOUNDS.map((compound) => ({
              value: compound,
              label: COMPOUND_STYLES[compound].label,
              tone: compound === 'SOFT' ? 'racing' : compound === 'MEDIUM' ? 'caution' : 'default',
            }))}
          />
        </div>

        <SliderField
          label="Tyre wear"
          value={telemetry?.wearPct ?? null}
          onCommit={(wearPct) => send({ wearPct })}
          disabled={!canEdit}
          tone={wearTone(telemetry?.wearPct ?? null) === 'critical' ? 'critical' : wearTone(telemetry?.wearPct ?? null) === 'caution' ? 'caution' : 'ok'}
        />

        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Gap ahead"
            value={telemetry?.gapAheadS ?? null}
            unit="s"
            step={0.5}
            max={3600}
            onCommit={(gapAheadS) => send({ gapAheadS })}
            onStep={stepGap('gapAheadS')}
            disabled={!canEdit}
          />
          <NumberField
            label="Gap to leader"
            value={telemetry?.gapLeaderS ?? null}
            unit="s"
            step={0.5}
            max={3600}
            onCommit={(gapLeaderS) => send({ gapLeaderS })}
            onStep={stepGap('gapLeaderS')}
            disabled={!canEdit}
          />
        </div>

        <div className={cn('flex items-center justify-between border-t border-line pt-2')}>
          <span className="text-2xs uppercase tracking-label text-dim">Source</span>
          <span className="text-2xs uppercase tracking-label text-caution">
            MANUAL INPUT · NO AUTOMATIC FEED
          </span>
        </div>
      </PanelBody>
    </Panel>
  );
}
