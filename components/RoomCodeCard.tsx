'use client';

import { useState } from 'react';
import { Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';

export function RoomCodeCard({ code }: { code: string }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const copy = async (kind: 'code' | 'link') => {
    const value = kind === 'code' ? code : `${window.location.origin}/room/join?code=${code}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  };

  return (
    <Panel accent="racing">
      <PanelHeader label="Room code" meta="SHARE WITH ENGINEER" />
      <PanelBody className="space-y-2">
        <div className="flex items-center justify-between rounded border border-line bg-panel-2 px-3 py-2">
          <span className="tnum font-mono text-3xl font-bold tracking-[0.3em] text-ink">{code}</span>
          <span className="text-[10px] uppercase tracking-label text-dim">6 CHARS</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => void copy('code')}>
            {copied === 'code' ? 'COPIED' : 'COPY CODE'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void copy('link')}>
            {copied === 'link' ? 'COPIED' : 'COPY LINK'}
          </Button>
        </div>
        <p className="text-2xs leading-relaxed text-dim">
          <Label className="mr-1">SECURITY</Label>
          The code is generated on the server. Only two participants can hold a seat in this room.
        </p>
      </PanelBody>
    </Panel>
  );
}
