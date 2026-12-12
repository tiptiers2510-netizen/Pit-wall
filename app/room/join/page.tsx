'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ErrorBanner } from '@/components/ErrorBanner';
import { joinRoom } from '@/lib/clients';
import { useRoom } from '@/lib/clients/useRoom';
import { BACKEND_MODE } from '@/lib/config';

export default function JoinRoomPage() {
  return (
    <Suspense fallback={<div className="rounded-panel border border-line bg-panel px-3 py-4 text-xs text-dim">Loading…</div>}>
      <JoinForm />
    </Suspense>
  );
}

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, membership, bind, unbind } = useRoom();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const preset = params?.get('code');
    if (preset) setCode(preset.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
  }, [params]);

  const valid = /^[A-Z0-9]{6}$/.test(code);

  const onJoin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) {
      setError('Enter the six-character room code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await joinRoom(code);
      bind(next);
      router.push('/engineer');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not join the room.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Room"
        title="Join room"
        description="Enter the six-character code your driver created. One engineer seat per room."
        actions={<LinkButton href="/room/create" variant="ghost" size="sm">CREATE INSTEAD</LinkButton>}
      />

      {!ready ? (
        <Panel><PanelBody><p className="text-xs text-dim">Loading…</p></PanelBody></Panel>
      ) : membership ? (
        <Panel>
          <PanelHeader label="Active room" meta={membership.role.toUpperCase()} />
          <PanelBody className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              This device is already bound to room{' '}
              <span className="tnum font-mono text-ink">{membership.code}</span>.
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
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <Panel accent="racing">
            <PanelHeader label="Engineer link" meta={BACKEND_MODE === 'supabase' ? 'SUPABASE' : 'LOCAL DEV'} />
            <PanelBody>
              <form onSubmit={onJoin} className="space-y-3">
                <div className="space-y-1">
                  <Label>Room code</Label>
                  <input
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    }
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={6}
                    placeholder="ABC123"
                    aria-label="Room code"
                    className="tnum h-14 w-full rounded border border-line bg-panel-2 px-3 text-center font-mono text-2xl font-bold tracking-[0.4em] text-ink placeholder:text-dim focus:border-racing focus:outline-none"
                  />
                </div>
                <ErrorBanner message={error} onDismiss={() => setError(null)} />
                {error && error.toLowerCase().includes('sign in') ? (
                  <LinkButton href="/signin" variant="primary" size="sm">
                    SIGN IN
                  </LinkButton>
                ) : null}
                <Button type="submit" variant="primary" full size="lg" disabled={busy || !valid}>
                  {busy ? 'LINKING…' : 'JOIN ROOM'}
                </Button>
                <p className="text-2xs uppercase tracking-label text-dim">
                  REJECTED: UNKNOWN CODE · FULL ROOM · DUPLICATE ENGINEER
                </p>
              </form>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader label="Engineer seat" />
            <PanelBody className="space-y-2">
              <p className="text-xs leading-relaxed text-muted">
                Joining gives you read access to the car&apos;s telemetry and write access to radio and
                strategy. You cannot change telemetry values.
              </p>
              <ul className="space-y-1.5 text-xs text-muted">
                <li className="flex gap-2"><span className="text-ok">▪</span> Live lap, position, tyre and gaps</li>
                <li className="flex gap-2"><span className="text-ok">▪</span> Tyre wear history and compound changes</li>
                <li className="flex gap-2"><span className="text-ok">▪</span> Radio presets and custom messages</li>
                <li className="flex gap-2"><span className="text-ok">▪</span> Strategy recommendations and pit requests</li>
              </ul>
              {BACKEND_MODE === 'local' ? (
                <Badge tone="caution">LOCAL DEV MODE · SAME SERVER ONLY</Badge>
              ) : (
                <Badge tone="ok">SUPABASE AUTH REQUIRED</Badge>
              )}
            </PanelBody>
          </Panel>
        </div>
      )}
    </div>
  );
}
