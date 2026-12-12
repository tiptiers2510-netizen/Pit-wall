'use client';

import { Panel, PanelHeader, cn } from '@/components/ui';
import { formatShortTime } from '@/lib/domain/format';
import type { RaceEvent, RaceEventType } from '@/lib/domain/types';

const TONE: Record<RaceEventType, string> = {
  room_created: 'bg-line-strong',
  member_joined: 'bg-ok',
  session_started: 'bg-ok',
  session_ended: 'bg-muted',
  pit_requested: 'bg-caution',
  pit_stop_recorded: 'bg-racing',
  pit_status_changed: 'bg-caution',
  compound_changed: 'bg-racing',
  radio_sent: 'bg-line-strong',
  strategy_logged: 'bg-ok',
};

export function EventFeed({
  events,
  limit = 14,
  title = 'Race log',
}: {
  events: RaceEvent[];
  limit?: number;
  title?: string;
}) {
  const shown = events.slice(0, limit);
  return (
    <Panel>
      <PanelHeader label={title} meta={`${events.length} entries`} />
      {shown.length === 0 ? (
        <p className="px-3 py-4 text-xs text-dim">No events yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((event) => (
            <li key={event.id} className="flex items-start gap-2 px-3 py-1.5">
              <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', TONE[event.type])} />
              <div className="min-w-0 flex-1">
                <p className="text-xs leading-snug text-muted">{event.message}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-label text-dim">
                  {event.type.replace(/_/g, ' ')} · {event.actorRole}
                </p>
              </div>
              <span className="tnum shrink-0 font-mono text-[10px] text-dim">
                {formatShortTime(event.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
