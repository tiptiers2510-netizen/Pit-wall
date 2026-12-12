'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ErrorBanner } from '@/components/ErrorBanner';
import { RoomCodeCard } from '@/components/RoomCodeCard';
import { createRoom } from '@/lib/clients';
import { useRoom } from '@/lib/clients/useRoom';
import { BACKEND_MODE } from '@/lib/config';

export default function CreateRoomPage() {
  const router = useRouter();
  const { ready, membership, bind, unbind } = useRoom();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await createRoom();
      bind(next);
      router.push('/driver');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the room.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Room"
        title="Create room"
        description="Open a private two-seat room. The server generates the code; share it with your engineer."
        actions={<LinkButton href="/room/join" variant="ghost" size="sm">JOIN INSTEAD</LinkButton>}
      />

      {!ready ? (
        <Panel><PanelBody><p className="text-xs text-dim">Loading…</p></PanelBody></Panel>
      ) : membership ? (
        <div className="space-y-3">
          <Panel>
            <PanelHeader label="Active room" meta={membership.role.toUpperCase()} />
            <PanelBody className="space-y-2">
              <p className="text-xs leading-relaxed text-muted">
                You are already bound to a room on this device. Only one room per browser is kept.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <LinkButton href={membership.role === 'driver' ? '/driver' : '/engineer'} variant="primary" size="sm">
                  OPEN DASHBOARD
                </LinkButton>
                <Button variant="secondary" size="sm" onClick={unbind}>
                  RELEASE ROOM
                </Button>
              </div>
            </PanelBody>
          </Panel>
          <RoomCodeCard code={membership.code} />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <Panel accent="racing">
            <PanelHeader label="New room" meta={BACKEND_MODE === 'supabase' ? 'SUPABASE' : 'LOCAL DEV'} />
            <PanelBody className="space-y-3">
              <p className="text-xs leading-relaxed text-muted">
                You become the driver seat. The engineer gets the second seat only. A third person cannot join
                the room.
              </p>
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              {error && error.toLowerCase().includes('sign in') ? (
                <LinkButton href="/signin" variant="primary" size="sm">
                  SIGN IN
                </LinkButton>
              ) : null}
              <Button variant="primary" full size="lg" disabled={busy} onClick={() => void onCreate()}>
                {busy ? 'CREATING…' : 'CREATE PRIVATE ROOM'}
              </Button>
              <p className="text-2xs uppercase tracking-label text-dim">
                ROOM CODE · 6 CHARACTERS · UNIQUE
              </p>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader label="What happens next" />
            <PanelBody className="space-y-2">
              <Step index="01" text="A six-character code is generated on the server and stored with the room." />
              <Step index="02" text="Your dashboard shows the code. Read it out to the engineer." />
              <Step index="03" text="When the engineer is online, the START RACE control unlocks." />
              <Step index="04" text="Telemetry you enter is stamped MANUAL and broadcast to the pit wall." />
              {BACKEND_MODE === 'local' ? (
                <div className="rounded border border-caution/40 bg-caution/10 px-2 py-1.5">
                  <Label className="text-caution">Local dev mode</Label>
                  <p className="mt-1 text-2xs leading-relaxed text-caution">
                    No Supabase credentials are set. Rooms live in this server&apos;s memory and are lost on
                    restart. Open the join page in a second tab to simulate the engineer.
                  </p>
                </div>
              ) : (
                <Badge tone="ok">AUTHENTICATED · ROW LEVEL SECURITY ACTIVE</Badge>
              )}
            </PanelBody>
          </Panel>
        </div>
      )}
    </div>
  );
}

function Step({ index, text }: { index: string; text: string }) {
  return (
    <div className="flex gap-2">
      <span className="tnum font-mono text-2xs text-racing">{index}</span>
      <p className="text-xs leading-relaxed text-muted">{text}</p>
    </div>
  );
}
