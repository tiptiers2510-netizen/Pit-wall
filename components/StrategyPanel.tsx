'use client';

import { useState } from 'react';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader, cn } from '@/components/ui';
import { STRATEGY_OPTIONS } from '@/lib/domain/presets';
import { formatShortTime } from '@/lib/domain/format';
import type { PitWallAction, StrategyAction, StrategyRecommendation } from '@/lib/domain/types';

export function StrategyPanel({
  strategy,
  onLog,
  disabled,
  canLog,
}: {
  strategy: StrategyRecommendation[];
  onLog: (action: Extract<PitWallAction, { type: 'strategy' }>) => void;
  disabled?: boolean;
  canLog: boolean;
}) {
  const [action, setAction] = useState<StrategyAction>('PIT_NOW');
  const [note, setNote] = useState('');

  const pitRequests = strategy.filter(
    (item) => item.authorRole === 'driver' && item.action === 'PIT_NOW' && item.status === 'open',
  );

  return (
    <Panel>
      <PanelHeader label="Strategy" meta={`${strategy.length} calls`} />
      <div className="space-y-2 border-b border-line px-3 py-2">
        <div className="flex items-center justify-between">
          <Label>Pit requests</Label>
          <Badge tone={pitRequests.length > 0 ? 'caution' : 'muted'} dot={pitRequests.length > 0}>
            {pitRequests.length > 0 ? `${pitRequests.length} OPEN` : 'NONE'}
          </Badge>
        </div>
        {pitRequests.length === 0 ? (
          <p className="text-xs text-dim">The driver has not requested a pit stop.</p>
        ) : (
          <ul className="space-y-1">
            {pitRequests.slice(0, 3).map((request) => (
              <li
                key={request.id}
                className="rounded border border-caution/40 bg-caution/10 px-2 py-1.5 text-xs text-caution"
              >
                <span className="tnum mr-1.5 font-mono text-[10px]">{formatShortTime(request.createdAt)}</span>
                {request.note}
              </li>
            ))}
          </ul>
        )}
      </div>

      <PanelBody className="space-y-2">
        <Label>Strategy recommendation</Label>
        <div className="grid grid-cols-3 gap-1">
          {STRATEGY_OPTIONS.map((option) => (
            <button
              key={option.action}
              type="button"
              disabled={disabled || !canLog}
              onClick={() => setAction(option.action)}
              className={cn(
                'h-9 rounded border text-2xs font-semibold uppercase tracking-label disabled:opacity-40',
                action === option.action
                  ? 'border-racing bg-racing/15 text-racing'
                  : 'border-line bg-panel-2 text-muted hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={240}
            placeholder="Note (optional)…"
            aria-label="Strategy note"
            disabled={!canLog}
            className="h-10 min-w-0 flex-1 rounded border border-line bg-panel-2 px-2 text-xs text-ink placeholder:text-dim focus:border-line-strong focus:outline-none disabled:opacity-40"
          />
          <Button
            variant="secondary"
            disabled={disabled || !canLog}
            onClick={() => {
              onLog({ type: 'strategy', action, note });
              setNote('');
            }}
          >
            LOG
          </Button>
        </div>
        {!canLog ? (
          <p className="text-2xs uppercase tracking-label text-dim">
            Only the engineer can log strategy calls.
          </p>
        ) : null}
      </PanelBody>

      <ul className="max-h-52 divide-y divide-line overflow-y-auto border-t border-line">
        {strategy.length === 0 ? (
          <li className="px-3 py-3 text-xs text-dim">No strategy calls recorded.</li>
        ) : (
          strategy.slice(0, 12).map((item) => (
            <li key={item.id} className="flex items-start gap-2 px-3 py-1.5">
              <span className="tnum shrink-0 font-mono text-[10px] text-dim">
                {formatShortTime(item.createdAt)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-label text-ink">
                  {item.action.replace(/_/g, ' ')}
                  <span className="ml-1.5 font-normal text-dim">{item.authorRole}</span>
                </p>
                {item.note ? <p className="text-xs leading-snug text-muted">{item.note}</p> : null}
              </div>
            </li>
          ))
        )}
      </ul>
    </Panel>
  );
}
