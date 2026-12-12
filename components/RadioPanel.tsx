'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader, cn } from '@/components/ui';
import { RADIO_PRESETS } from '@/lib/domain/presets';
import { formatShortTime } from '@/lib/domain/format';
import type { PitWallAction, PresetCode, RadioMessage, Role } from '@/lib/domain/types';

export function RadioPanel({
  messages,
  role,
  onSend,
  sendDisabled,
  compact = false,
}: {
  messages: RadioMessage[];
  role: Role;
  onSend: (action: Extract<PitWallAction, { type: 'radio' }>) => void;
  sendDisabled?: boolean;
  compact?: boolean;
}) {
  const [text, setText] = useState('');
  const [preset, setPreset] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const lastIdRef = useRef<string | null>(null);

  useEffect(() => {
    const newest = messages[0];
    if (newest && lastIdRef.current && newest.id !== lastIdRef.current && newest.senderRole !== role) {
      setFlashId(newest.id);
      const timer = setTimeout(() => setFlashId(null), 4000);
      return () => clearTimeout(timer);
    }
    if (newest) lastIdRef.current = newest.id;
    return undefined;
  }, [messages, role]);

  const sendCustom = () => {
    const body = text.trim();
    if (!body) return;
    onSend({ type: 'radio', preset: null, text: body });
    setText('');
    setPreset(null);
  };

  const sendPreset = (code: string, body: string) => {
    setPreset(code);
    onSend({ type: 'radio', preset: code as PresetCode, text: body });
  };

  const label = role === 'engineer' ? 'ENGINEER RADIO — TRANSMIT' : 'RADIO — SEND TO ENGINEER';
  const newest = messages[0] ?? null;

  return (
    <Panel accent="racing">
      <PanelHeader
        label="Radio"
        meta={`${messages.length} msg`}
        action={<Badge tone={role === 'engineer' ? 'racing' : 'muted'}>{role.toUpperCase()}</Badge>}
      />

      {newest ? (
        <div
          className={cn(
            'border-b border-line px-3 py-2',
            flashId === newest.id ? 'bg-racing/10' : 'bg-panel-2',
          )}
        >
          <div className="flex items-center justify-between">
            <Label className={newest.senderRole === 'engineer' ? 'text-racing' : 'text-ink'}>
              {newest.senderRole === 'engineer' ? 'ENGINEER' : 'DRIVER'}
              {newest.preset ? ` · ${newest.preset.replace(/_/g, ' ')}` : ' · CUSTOM'}
            </Label>
            <span className="tnum font-mono text-2xs text-dim">{formatShortTime(newest.createdAt)}</span>
          </div>
          <p className="mt-1 text-sm leading-snug text-ink">{newest.body}</p>
        </div>
      ) : (
        <div className="border-b border-line px-3 py-2 text-xs text-dim">No radio traffic yet.</div>
      )}

      <PanelBody className="space-y-2">
        <Label>{label}</Label>
        <div className={cn('grid gap-1', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3')}>
          {RADIO_PRESETS.map((item) => (
            <button
              key={item.code}
              type="button"
              disabled={sendDisabled}
              onClick={() => sendPreset(item.code, item.body)}
              className={cn(
                'h-9 rounded border text-2xs font-semibold uppercase tracking-label transition-colors disabled:opacity-40',
                preset === item.code
                  ? 'border-racing bg-racing/15 text-racing'
                  : 'border-line bg-panel-2 text-muted hover:border-line-strong hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') sendCustom();
            }}
            maxLength={240}
            placeholder="Custom message…"
            aria-label="Custom radio message"
            className="h-10 min-w-0 flex-1 rounded border border-line bg-panel-2 px-2 text-xs text-ink placeholder:text-dim focus:border-line-strong focus:outline-none"
          />
          <Button variant="primary" onClick={sendCustom} disabled={sendDisabled || text.trim().length === 0}>
            SEND
          </Button>
        </div>
      </PanelBody>

      <ul className="max-h-56 divide-y divide-line overflow-y-auto border-t border-line">
        {messages.slice(0, 20).map((message) => (
          <li key={message.id} className="flex items-start gap-2 px-3 py-1.5">
            <span
              className={cn(
                'mt-0.5 shrink-0 rounded px-1 text-[9px] font-bold uppercase tracking-label',
                message.senderRole === 'engineer'
                  ? 'bg-racing/15 text-racing'
                  : 'bg-panel-3 text-ink',
              )}
            >
              {message.senderRole === 'engineer' ? 'ENG' : 'DRV'}
            </span>
            <p className="min-w-0 flex-1 text-xs leading-snug text-muted">{message.body}</p>
            <span className="tnum shrink-0 font-mono text-[10px] text-dim">
              {formatShortTime(message.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
