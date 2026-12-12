'use client';

import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { ErrorBanner } from '@/components/ErrorBanner';
import { NoRoom } from '@/components/NoRoom';
import { TelemetryGrid } from '@/components/TelemetryGrid';
import { TyrePanel } from '@/components/TyrePanel';
import { StrategyPanel } from '@/components/StrategyPanel';
import { RadioPanel } from '@/components/RadioPanel';
import { EventFeed } from '@/components/EventFeed';
import { useRoom } from '@/lib/clients/useRoom';
import { useNow } from '@/lib/clients/usePitWall';
import { formatAgo, formatClock, lifecycleLabel, pitLabel } from '@/lib/domain/format';

export default function EngineerPage() {
  const { ready, membership, pit, unbind } = useRoom();
  const now = useNow(1000);
  const state = pit.state;
  const telemetry = state?.session?.telemetry ?? null;
  const driverOnline = Boolean(state?.participants.find((item) => item.role === 'driver')?.online);

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Race engineer"
        title="Pit wall"
        description="Monitor the car, watch the tyres and talk to the driver."
        actions={
          membership ? (
            <Button variant="ghost" size="sm" onClick={unbind}>
              LEAVE ROOM
            </Button>
          ) : (
            <LinkButton href="/room/join" variant="primary" size="sm">
              JOIN ROOM
            </LinkButton>
          )
        }
      />

      {!ready ? (
        <Panel><PanelBody><p className="text-xs text-dim">Loading device state…</p></PanelBody></Panel>
      ) : !membership ? (
        <NoRoom role="engineer" />
      ) : membership.role !== 'engineer' ? (
        <Panel>
          <PanelHeader label="Wrong seat" meta="DRIVER DEVICE" />
          <PanelBody className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              This device is bound to room{' '}
              <span className="tnum font-mono text-ink">{membership.code}</span> as the driver. Use a second
              device or tab for the engineer dashboard.
            </p>
            <div className="flex gap-1.5">
              <LinkButton href="/driver" variant="primary" size="sm">OPEN DRIVER VIEW</LinkButton>
              <LinkButton href="/room/join" variant="secondary" size="sm">JOIN AS ENGINEER</LinkButton>
            </div>
          </PanelBody>
        </Panel>
      ) : (
        <>
          <Panel>
            <PanelBody className="flex flex-wrap items-center justify-between gap-3">
              <ConnectionStatus
                status={pit.status}
                participants={state?.participants ?? []}
                role="engineer"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Label>Room</Label>
                <span className="tnum font-mono text-sm font-semibold tracking-[0.2em] text-ink">
                  {membership.code}
                </span>
                <Badge tone="racing">ENGINEER</Badge>
              </div>
            </PanelBody>
          </Panel>

          {pit.status === 'offline' || pit.status === 'reconnecting' ? (
            <ErrorBanner
              tone="caution"
              message={
                pit.status === 'offline'
                  ? 'Offline. No live sync. Values on screen are the last received ones.'
                  : 'Link lost. Reconnecting — values may be stale until the link returns.'
              }
            />
          ) : null}
          {pit.status === 'unauthorized' ? (
            <ErrorBanner tone="caution" message="Access denied. Sign in again to reopen the room." />
          ) : null}
          <ErrorBanner message={pit.error} onDismiss={pit.clearError} />

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <Panel>
                <PanelHeader
                  label="Car"
                  meta={state ? lifecycleLabel(state.lifecycle) : 'NO ROOM'}
                  action={<Badge tone={driverOnline ? 'ok' : 'critical'} dot>{driverOnline ? 'DRIVER ON' : 'DRIVER OFF'}</Badge>}
                />
                <TelemetryGrid telemetry={telemetry} source={telemetry?.source ?? 'MANUAL'} />
                <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
                  <MiniStat label="LAST TELEMETRY" value={telemetry ? formatAgo(telemetry.recordedAt, now) : 'N/A'} />
                  <MiniStat label="PIT" value={pitLabel(state?.session?.pitStatus ?? 'none')} />
                  <MiniStat
                    label="SESSION"
                    value={state?.session ? (state.session.status === 'live' ? 'LIVE' : 'ENDED') : 'NONE'}
                  />
                </div>
                {telemetry ? (
                  <div className="border-t border-line px-3 py-1.5 text-2xs uppercase tracking-label text-dim">
                    Recorded {formatClock(telemetry.recordedAt)} · source {telemetry.source}
                  </div>
                ) : null}
              </Panel>

              {state ? (
                <TyrePanel telemetry={telemetry} snapshots={state.snapshots} events={state.events} />
              ) : null}

              <StrategyPanel
                strategy={state?.strategy ?? []}
                onLog={pit.dispatch}
                disabled={pit.pending}
                canLog
              />
            </div>

            <div className="space-y-3">
              <RadioPanel
                messages={state?.radio ?? []}
                role="engineer"
                onSend={pit.dispatch}
                sendDisabled={pit.pending}
              />
              <EventFeed events={state?.events ?? []} title="Session log" limit={20} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-2">
      <Label>{label}</Label>
      <p className="tnum mt-0.5 font-mono text-[11px] uppercase text-ink">{value}</p>
    </div>
  );
}
