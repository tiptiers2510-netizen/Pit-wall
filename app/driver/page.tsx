'use client';

import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { ErrorBanner } from '@/components/ErrorBanner';
import { NoRoom } from '@/components/NoRoom';
import { RoomCodeCard } from '@/components/RoomCodeCard';
import { SessionControl } from '@/components/SessionControl';
import { DriverControls } from '@/components/DriverControls';
import { PitActions } from '@/components/PitActions';
import { RadioPanel } from '@/components/RadioPanel';
import { EventFeed } from '@/components/EventFeed';
import { useRoom } from '@/lib/clients/useRoom';
import { formatAgo, formatClock, pitLabel } from '@/lib/domain/format';
import { useNow } from '@/lib/clients/usePitWall';

export default function DriverPage() {
  const { ready, membership, pit, unbind } = useRoom();
  const now = useNow(1000);
  const state = pit.state;

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Driver"
        title="Cockpit"
        description="Enter the car's numbers. Every update is stamped MANUAL and sent to the pit wall."
        actions={
          membership ? (
            <Button variant="ghost" size="sm" onClick={unbind}>
              LEAVE ROOM
            </Button>
          ) : (
            <LinkButton href="/room/create" variant="primary" size="sm">
              CREATE ROOM
            </LinkButton>
          )
        }
      />

      {!ready ? (
        <Panel><PanelBody><p className="text-xs text-dim">Loading device state…</p></PanelBody></Panel>
      ) : !membership ? (
        <NoRoom role="driver" />
      ) : (
        <>
          <Panel>
            <PanelBody className="flex flex-wrap items-center justify-between gap-2">
              <ConnectionStatus
                status={pit.status}
                participants={state?.participants ?? []}
                role="driver"
              />
              <div className="flex items-center gap-2">
                <Label>Room</Label>
                <span className="tnum font-mono text-sm font-semibold tracking-[0.2em] text-ink">
                  {membership.code}
                </span>
                <Badge tone="racing">{membership.role.toUpperCase()}</Badge>
              </div>
            </PanelBody>
          </Panel>

          {pit.status === 'offline' || pit.status === 'reconnecting' ? (
            <ErrorBanner
              tone="caution"
              message={
                pit.status === 'offline'
                  ? 'Offline. No live sync. Shown values are the last known ones. Updates are not queued.'
                  : 'Link lost. Reconnecting. Shown values may be stale until the link returns.'
              }
            />
          ) : null}
          {pit.status === 'unauthorized' ? (
            <ErrorBanner tone="caution" message="Access denied. Sign in again to reopen the room." />
          ) : null}
          <ErrorBanner message={pit.error} onDismiss={pit.clearError} />

          {state?.lifecycle === 'waiting' ? <RoomCodeCard code={state.code} /> : null}

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <Panel>
                <PanelHeader
                  label="Session state"
                  meta={state?.session ? `UPDATED ${formatClock(state.session.telemetry.recordedAt)}` : 'NO SESSION'}
                />
                <PanelBody className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Label>Pit status</Label>
                    <p className="mt-0.5 text-sm font-semibold uppercase tracking-label text-ink">
                      {pitLabel(state?.session?.pitStatus ?? 'none')}
                    </p>
                  </div>
                  <div className="text-right">
                    <Label>Last telemetry</Label>
                    <p className="tnum mt-0.5 font-mono text-sm text-muted">
                      {state?.session ? formatAgo(state.session.telemetry.recordedAt, now) : 'N/A'}
                    </p>
                  </div>
                </PanelBody>
              </Panel>

              {state ? (
                <SessionControl state={state} onAction={pit.dispatch} disabled={pit.pending} />
              ) : (
                <Panel><PanelBody><p className="text-xs text-dim">Waiting for the room state…</p></PanelBody></Panel>
              )}

              {state ? (
                <DriverControls state={state} onAction={pit.dispatch} disabled={pit.pending} />
              ) : null}

              <PitActions
                pitStatus={state?.session?.pitStatus ?? null}
                live={state?.session?.status === 'live'}
                onAction={pit.dispatch}
                disabled={pit.pending}
              />
            </div>

            <div className="space-y-3">
              <RadioPanel
                messages={state?.radio ?? []}
                role="driver"
                onSend={pit.dispatch}
                sendDisabled={pit.pending}
              />
              <EventFeed events={state?.events ?? []} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
