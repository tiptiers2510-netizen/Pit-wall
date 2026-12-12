'use client';

import { Badge, EmptyState, Label, Meter, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { ErrorBanner } from '@/components/ErrorBanner';
import { NoRoom } from '@/components/NoRoom';
import { PitActions } from '@/components/PitActions';
import { RadioPanel } from '@/components/RadioPanel';
import { EventFeed } from '@/components/EventFeed';
import { COMPOUND_STYLES } from '@/lib/domain/presets';
import {
  formatAgo,
  formatClock,
  formatGap,
  formatInt,
  formatWear,
  pitLabel,
  wearTone,
} from '@/lib/domain/format';
import { useRoom } from '@/lib/clients/useRoom';
import { useNow } from '@/lib/clients/usePitWall';

const TONE_TEXT = {
  ok: 'text-ok',
  caution: 'text-caution',
  critical: 'text-critical',
  neutral: 'text-ink',
} as const;

export default function RacePage() {
  const { ready, membership, pit } = useRoom();
  const now = useNow(1000);
  const state = pit.state;
  const session = state?.session ?? null;
  const telemetry = session?.telemetry ?? null;
  const live = session?.status === 'live';
  const compound = telemetry?.compound ?? null;
  const style = compound ? COMPOUND_STYLES[compound] : null;
  const tone = wearTone(telemetry?.wearPct ?? null);

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Live session"
        title="Race"
        description="Single-screen view of the session. Big numbers, latest radio, pit controls."
        actions={
          state?.lifecycle ? (
            <Badge tone={live ? 'ok' : 'muted'} dot>
              {live ? 'SESSION LIVE' : session ? 'SESSION ENDED' : 'NO SESSION'}
            </Badge>
          ) : null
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
              <ConnectionStatus status={pit.status} participants={state?.participants ?? []} role={membership.role} />
              <div className="flex items-center gap-2">
                <Label>Room</Label>
                <span className="tnum font-mono text-sm font-semibold tracking-[0.2em] text-ink">
                  {membership.code}
                </span>
              </div>
            </PanelBody>
          </Panel>

          <ErrorBanner message={pit.error} onDismiss={pit.clearError} />
          {pit.status === 'offline' || pit.status === 'reconnecting' ? (
            <ErrorBanner
              tone="caution"
              message={
                pit.status === 'offline'
                  ? 'Offline. No live sync. This page shows the last received values.'
                  : 'Link lost. Reconnecting — values may be stale until the link returns.'
              }
            />
          ) : null}

          {!session ? (
            <Panel>
              <PanelBody>
                <EmptyState
                  title="No session started"
                  description={
                    membership.role === 'driver'
                      ? 'Start a session from the cockpit to see the live race view.'
                      : 'The driver has not started a session yet. This page will fill in automatically.'
                  }
                  action={
                    <LinkButton
                      href={membership.role === 'driver' ? '/driver' : '/engineer'}
                      variant="primary"
                      size="sm"
                    >
                      {membership.role === 'driver' ? 'GO TO COCKPIT' : 'GO TO PIT WALL'}
                    </LinkButton>
                  }
                />
              </PanelBody>
            </Panel>
          ) : (
            <>
              <Panel accent={live ? 'racing' : 'none'}>
                <PanelHeader
                  label="Live telemetry"
                  meta={live ? `STARTED ${formatClock(session.startedAt)}` : `ENDED ${formatClock(session.endedAt)}`}
                  action={<Badge tone="caution">MANUAL</Badge>}
                />
                <div className="grid grid-cols-2 divide-x divide-line border-b border-line">
                  <BigStat
                    label="LAP"
                    value={formatInt(telemetry?.lap ?? null)}
                    sub={telemetry?.totalLaps ? `OF ${telemetry.totalLaps}` : 'TOTAL N/A'}
                  />
                  <BigStat
                    label="POSITION"
                    value={formatInt(telemetry?.position ?? null)}
                    sub="CLASS"
                  />
                </div>
                <div className="grid grid-cols-2 divide-x divide-line border-b border-line">
                  <div className="px-3 py-2.5">
                    <Label>Tyre</Label>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${style?.dot ?? 'bg-line-strong'}`} />
                      <span className={`text-lg font-semibold uppercase tracking-label ${style?.text ?? 'text-dim'}`}>
                        {style?.label ?? 'N/A'}
                      </span>
                    </div>
                    <div className="mt-2">
                      <Meter percent={telemetry?.wearPct ?? 0} tone={tone === 'neutral' ? 'dim' : tone} />
                      <p className={`tnum mt-1 font-mono text-2xs ${TONE_TEXT[tone]}`}>
                        {formatWear(telemetry?.wearPct ?? null)} WEAR
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-rows-2 divide-y divide-line">
                    <div className="px-3 py-1.5">
                      <Label>Gap ahead</Label>
                      <p className="tnum font-mono text-base text-ink">{formatGap(telemetry?.gapAheadS ?? null)}</p>
                    </div>
                    <div className="px-3 py-1.5">
                      <Label>Gap leader</Label>
                      <p className="tnum font-mono text-base text-ink">
                        {formatGap(telemetry?.gapLeaderS ?? null, true)}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Label>Pit</Label>
                    <span className="text-2xs font-semibold uppercase tracking-label text-caution">
                      {pitLabel(session.pitStatus)}
                    </span>
                  </div>
                  <span className="tnum font-mono text-2xs text-dim">
                    UPDATED {telemetry ? formatAgo(telemetry.recordedAt, now) : 'N/A'}
                  </span>
                </div>
              </Panel>

              {live && membership.role === 'driver' ? (
                <Panel>
                  <PanelHeader label="Pit control" meta="DRIVER" />
                  <PanelBody>
                    <PitActions
                      compact
                      pitStatus={session.pitStatus}
                      live={live}
                      onAction={pit.dispatch}
                      disabled={pit.pending}
                    />
                  </PanelBody>
                </Panel>
              ) : null}

              <RadioPanel
                messages={state?.radio ?? []}
                role={membership.role}
                onSend={pit.dispatch}
                sendDisabled={pit.pending}
                compact
              />

              <EventFeed events={state?.events ?? []} limit={8} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function BigStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-3 py-3">
      <Label>{label}</Label>
      <p className="tnum mt-1 font-mono text-4xl font-bold leading-none text-ink">{value}</p>
      <p className="mt-1 text-2xs uppercase tracking-label text-dim">{sub}</p>
    </div>
  );
}
