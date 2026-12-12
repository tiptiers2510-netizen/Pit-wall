'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader, Divider } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { useRoom } from '@/lib/clients/useRoom';
import { BACKEND_MODE, SUPABASE_URL } from '@/lib/config';
import { isAutomaticTelemetryAvailable } from '@/lib/telemetry/provider';
import { currentUserEmail, signOut } from '@/lib/clients/supabase';

export default function SettingsPage() {
  const { ready, membership, unbind } = useRoom();
  const [email, setEmail] = useState<string | null>(null);
  const automatic = isAutomaticTelemetryAvailable();

  useEffect(() => {
    if (BACKEND_MODE !== 'supabase') return;
    let active = true;
    void currentUserEmail()
      .then((value) => {
        if (active) setEmail(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const projectHost = SUPABASE_URL ? SUPABASE_URL.replace(/^https?:\/\//, '').split('.')[0] : null;

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Application"
        title="Settings"
        description="Backend, data integrity and device state."
      />

      <div className="grid gap-3 md:grid-cols-2">
        <Panel>
          <PanelHeader label="Backend" meta={BACKEND_MODE === 'supabase' ? 'SUPABASE' : 'LOCAL DEV'} />
          <PanelBody className="space-y-2">
            <Row label="Mode">
              <Badge tone={BACKEND_MODE === 'supabase' ? 'ok' : 'caution'}>
                {BACKEND_MODE === 'supabase' ? 'SUPABASE' : 'LOCAL DEV MODE'}
              </Badge>
            </Row>
            <Row label="Database">
              <span className="text-2xs uppercase tracking-label text-muted">
                {BACKEND_MODE === 'supabase' ? 'POSTGRES (RLS ACTIVE)' : 'SERVER MEMORY ONLY'}
              </span>
            </Row>
            <Row label="Transport">
              <span className="text-2xs uppercase tracking-label text-muted">
                {BACKEND_MODE === 'supabase' ? 'REALTIME CHANNELS' : 'SERVER-SENT EVENTS'}
              </span>
            </Row>
            {projectHost ? (
              <Row label="Project">
                <span className="font-mono text-2xs text-muted">{projectHost}</span>
              </Row>
            ) : null}
            {BACKEND_MODE === 'local' ? (
              <p className="rounded border border-caution/40 bg-caution/10 px-2 py-1.5 text-2xs leading-relaxed text-caution">
                No Supabase credentials are set. Rooms exist only in this server process and are lost on
                restart. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to switch to the real
                backend. See README for the setup steps.
              </p>
            ) : null}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader label="Telemetry integrity" />
          <PanelBody className="space-y-2">
            <Row label="Active source">
              <Badge tone="caution">MANUAL</Badge>
            </Row>
            <Row label="Automatic feed">
              <Badge tone={automatic ? 'ok' : 'muted'}>{automatic ? 'CONNECTED' : 'NOT AVAILABLE'}</Badge>
            </Row>
            <Row label="Timestamps">
              <span className="text-2xs uppercase tracking-label text-muted">STORED PER SAMPLE</span>
            </Row>
            <Divider />
            <p className="text-2xs leading-relaxed text-muted">
              Monoposto has no verified integration in this project. The app never calculates or invents tyre
              wear, gaps, positions or lap times. Missing values show as N/A. A telemetry provider interface
              exists in <span className="font-mono text-ink">lib/telemetry/provider.ts</span> for a future
              verified source.
            </p>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader label="Room on this device" meta={ready ? (membership ? 'BOUND' : 'NONE') : '…'} />
          <PanelBody className="space-y-2">
            {membership ? (
              <>
                <Row label="Code">
                  <span className="tnum font-mono text-sm tracking-[0.2em] text-ink">{membership.code}</span>
                </Row>
                <Row label="Seat">
                  <Badge tone="racing">{membership.role.toUpperCase()}</Badge>
                </Row>
                <div className="flex flex-wrap gap-1.5">
                  <LinkButton
                    href={membership.role === 'driver' ? '/driver' : '/engineer'}
                    variant="secondary"
                    size="sm"
                  >
                    OPEN DASHBOARD
                  </LinkButton>
                  <Button variant="danger" size="sm" onClick={unbind}>
                    RELEASE ROOM
                  </Button>
                </div>
                <p className="text-2xs leading-relaxed text-dim">
                  Releasing clears the stored seat on this device. The room and its history stay intact for the
                  other participant.
                </p>
              </>
            ) : (
              <p className="text-xs text-muted">
                No room on this device. Create one as driver or join one as engineer.
              </p>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader label="Install & device" />
          <PanelBody className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">Android Chrome:</span> open the menu, then choose
              &quot;Install app&quot; or &quot;Add to Home screen&quot;. The shell loads offline; live data needs
              a connection.
            </p>
            <Divider />
            <p className="text-xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">Voice:</span> not implemented. Use Discord in a separate
              call. A two-way WebRTC voice and push-to-talk interface is planned for a later milestone.
            </p>
            <p className="text-xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">Screen sharing:</span> platform dependent and not
              implemented. Monoposto screen capture is out of scope for Milestone 1.
            </p>
          </PanelBody>
        </Panel>

        {BACKEND_MODE === 'supabase' ? (
          <Panel>
            <PanelHeader label="Account" />
            <PanelBody className="space-y-2">
              <Row label="Email">
                <span className="font-mono text-2xs text-muted">{email ?? 'LOADING…'}</span>
              </Row>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void signOut().then(() => window.location.assign('/'));
                }}
              >
                SIGN OUT
              </Button>
            </PanelBody>
          </Panel>
        ) : (
          <Panel>
            <PanelHeader label="Account" meta="NOT REQUIRED" />
            <PanelBody>
              <p className="text-xs leading-relaxed text-muted">
                Local dev mode has no accounts. Each browser tab holds a server-issued seat token; the room code
                plus token is what authorises every request.
              </p>
            </PanelBody>
          </Panel>
        )}

        <Panel>
          <PanelHeader label="Milestone 1 scope" />
          <PanelBody>
            <ul className="space-y-1.5 text-xs text-muted">
              <li className="flex gap-2"><span className="text-ok">IMPLEMENTED</span> rooms, telemetry, radio, strategy, tyre history, PWA</li>
              <li className="flex gap-2"><span className="text-caution">PLANNED</span> automatic telemetry, voice, screen share, historical race browser</li>
              <li className="flex gap-2"><span className="text-dim">OUT OF SCOPE</span> game screen capture, third participant, cloud recording</li>
            </ul>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5 last:border-0 last:pb-0">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
