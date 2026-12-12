'use client';

import { useState } from 'react';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { formatClock, formatInt } from '@/lib/domain/format';
import type { PitWallAction, RoomSnapshot } from '@/lib/domain/types';

export function SessionControl({
  state,
  onAction,
  disabled,
}: {
  state: RoomSnapshot;
  onAction: (action: PitWallAction) => void;
  disabled?: boolean;
}) {
  const [totalLaps, setTotalLaps] = useState('20');
  const session = state.session;
  const live = session?.status === 'live';

  const start = () => {
    const parsed = Number(totalLaps);
    const laps = Number.isFinite(parsed) && parsed >= 1 && parsed <= 999 ? Math.round(parsed) : null;
    onAction({ type: 'start_session', totalLaps: laps });
  };

  return (
    <Panel accent={live ? 'ok' : 'none'}>
      <PanelHeader
        label="Session"
        meta={live ? `STARTED ${formatClock(session.startedAt)}` : session ? 'FINISHED' : 'NOT STARTED'}
        action={<Badge tone={live ? 'ok' : session ? 'muted' : 'caution'} dot>{state.lifecycle.toUpperCase()}</Badge>}
      />
      <PanelBody className="space-y-2">
        {live && session ? (
          <>
            <div className="grid grid-cols-3 divide-x divide-line rounded border border-line bg-panel-2">
              <Cell label="LAPS DONE" value={formatInt(session.telemetry.lap)} />
              <Cell label="PLANNED" value={formatInt(session.telemetry.totalLaps)} />
              <Cell label="START" value={formatClock(session.startedAt)} mono />
            </div>
            <Button variant="danger" full size="md" disabled={disabled} onClick={() => onAction({ type: 'end_session' })}>
              END SESSION
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Label>Total laps (optional)</Label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  value={totalLaps}
                  onChange={(event) => setTotalLaps(event.target.value)}
                  className="tnum mt-1 h-10 w-full rounded border border-line bg-panel-2 px-2 font-mono text-sm text-ink focus:border-line-strong focus:outline-none"
                  aria-label="Total laps"
                />
              </div>
              <Button variant="primary" size="md" disabled={disabled || !state.participants.find((p) => p.role === 'engineer')?.joinedAt} onClick={start}>
                START RACE
              </Button>
            </div>
            <p className="text-2xs uppercase tracking-label text-dim">
              {state.participants.find((p) => p.role === 'engineer')?.joinedAt
                ? 'Engineer linked. Start when the car is on the grid.'
                : 'Waiting for the engineer to join before the session can start.'}
            </p>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

function Cell({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="px-2 py-1.5">
      <Label>{label}</Label>
      <p className={`text-sm ${mono ? 'tnum font-mono' : 'tnum font-mono'} font-semibold text-ink`}>{value}</p>
    </div>
  );
}
