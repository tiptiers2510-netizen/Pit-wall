'use client';

import { Badge, SignalBars, cn } from '@/components/ui';
import type { ConnectionStatus as Status, ParticipantState, Role } from '@/lib/domain/types';

const LABEL: Record<Status, string> = {
  connecting: 'CONNECTING',
  online: 'CONNECTED',
  reconnecting: 'RECONNECTING',
  offline: 'DISCONNECTED',
  unauthorized: 'ACCESS DENIED',
};

function toneOf(status: Status): 'ok' | 'caution' | 'critical' {
  if (status === 'online') return 'ok';
  if (status === 'connecting' || status === 'reconnecting') return 'caution';
  return 'critical';
}

export function ConnectionStatus({
  status,
  participants,
  role,
}: {
  status: Status;
  participants: ParticipantState[];
  role: Role;
}) {
  const driver = participants.find((item) => item.role === 'driver');
  const engineer = participants.find((item) => item.role === 'engineer');
  const otherRole: Role = role === 'driver' ? 'engineer' : 'driver';
  const other = otherRole === 'engineer' ? engineer : driver;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="inline-flex items-center gap-1.5">
        <SignalBars
          level={status === 'online' ? 3 : status === 'offline' || status === 'unauthorized' ? 1 : 2}
          tone={toneOf(status)}
        />
        <Badge tone={toneOf(status)} dot>
          {LABEL[status]}
        </Badge>
      </span>

      <ParticipantChip label="DRIVER" online={Boolean(driver?.online)} highlight={role === 'driver'} />
      <ParticipantChip
        label="ENGINEER"
        online={Boolean(engineer?.online)}
        highlight={role === 'engineer'}
        missing={!engineer?.joinedAt}
      />

      <span className="text-2xs uppercase tracking-label text-dim">
        {other?.online ? 'PEER CONNECTED' : other?.joinedAt ? 'PEER OFFLINE' : 'PEER NOT JOINED'}
      </span>
    </div>
  );
}

function ParticipantChip({
  label,
  online,
  highlight,
  missing,
}: {
  label: string;
  online: boolean;
  highlight: boolean;
  missing?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-label',
        highlight ? 'border-line-strong bg-panel-2 text-ink' : 'border-line bg-panel text-muted',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          missing ? 'bg-line-strong' : online ? 'bg-ok' : 'bg-critical',
        )}
      />
      {label}
      <span className="text-dim">{missing ? 'EMPTY' : online ? 'ON' : 'OFF'}</span>
    </span>
  );
}
