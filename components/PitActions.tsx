'use client';

import { Button, Label, Panel, PanelBody, PanelHeader, Segmented, cn } from '@/components/ui';
import { PIT_STATUS_LABEL } from '@/lib/domain/presets';
import type { PitStatus, PitWallAction } from '@/lib/domain/types';

const STATUS_OPTIONS: { value: PitStatus; label: string }[] = [
  { value: 'none', label: 'NONE' },
  { value: 'requested', label: 'REQUEST' },
  { value: 'in_pit', label: 'IN PIT' },
  { value: 'done', label: 'DONE' },
];

export function PitActions({
  pitStatus,
  live,
  onAction,
  disabled,
  compact = false,
}: {
  pitStatus: PitStatus | null;
  live: boolean;
  onAction: (action: PitWallAction) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const canUse = live && !disabled;
  const status = pitStatus ?? 'none';

  const body = (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Pit status</Label>
        <span
          className={cn(
            'text-2xs font-semibold uppercase tracking-label',
            status === 'none' ? 'text-muted' : 'text-caution',
          )}
        >
          {PIT_STATUS_LABEL[status]}
        </span>
      </div>
      <Segmented
        options={STATUS_OPTIONS}
        value={status}
        onChange={(next) => onAction({ type: 'set_pit_status', status: next })}
        ariaLabel="Pit status"
        columns={4}
        disabled={!canUse}
      />
      <div className={cn('grid gap-1.5', compact ? 'grid-cols-1' : 'grid-cols-2')}>
        <Button
          variant="primary"
          size="md"
          full
          disabled={!canUse}
          onClick={() => onAction({ type: 'request_pit' })}
        >
          REQUEST PIT
        </Button>
        <Button
          variant="warn"
          size="md"
          full
          disabled={!canUse}
          onClick={() => onAction({ type: 'record_pit_stop' })}
        >
          RECORD STOP
        </Button>
      </div>
    </div>
  );

  if (compact) {
    return <div className="space-y-2">{body}</div>;
  }

  return (
    <Panel>
      <PanelHeader label="Pit control" meta={live ? 'LIVE' : 'NO SESSION'} />
      <PanelBody>{body}</PanelBody>
    </Panel>
  );
}
