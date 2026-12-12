import type { Metadata } from 'next';
import { Badge, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { APP_TAGLINE, BACKEND_MODE } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Monoposto Pit Wall — Driver connected. Engineer ready.',
};

const CAPABILITIES = [
  {
    title: 'Private two-seat room',
    body: 'A server-generated six-character code links exactly one driver and one engineer.',
  },
  {
    title: 'Realtime telemetry sync',
    body: 'Lap, position, tyre, wear and gaps move from the car to the pit wall without a refresh.',
  },
  {
    title: 'Engineer radio',
    body: 'Seven standard calls plus custom text, delivered to the driver instantly.',
  },
  {
    title: 'Tyre and strategy log',
    body: 'Wear snapshots, compound changes, pit requests and strategy calls kept per session.',
  },
  {
    title: 'Honest data',
    body: 'Every value is stamped MANUAL with a timestamp. Nothing is invented or simulated.',
  },
  {
    title: 'Installable on Android',
    body: 'Add to home screen, dark pit-wall layout built for 360–430 px, tap targets for gloves.',
  },
];

export default function LandingPage() {
  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-panel border border-line bg-panel px-4 py-6 shadow-panel sm:px-6">
        <div className="pointer-events-none absolute inset-y-0 right-0 flex w-1/2 items-stretch justify-end opacity-[0.07]">
          <div className="flex items-end gap-2 pr-6">
            {[30, 46, 62, 82, 100].map((height) => (
              <span key={height} className="w-6 bg-racing" style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
        <div className="relative max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="racing" dot>
              MILESTONE 1 · CONNECTED PIT WALL
            </Badge>
            <Badge tone={BACKEND_MODE === 'supabase' ? 'ok' : 'caution'}>
              {BACKEND_MODE === 'supabase' ? 'SUPABASE BACKEND' : 'LOCAL DEV MODE'}
            </Badge>
          </div>
          <div>
            <h1 className="text-3xl font-bold uppercase leading-none tracking-[0.04em] text-ink sm:text-5xl">
              Monoposto
              <span className="block text-racing">Pit Wall</span>
            </h1>
            <p className="mt-3 font-mono text-xs uppercase tracking-[0.32em] text-muted sm:text-sm">
              {APP_TAGLINE}
            </p>
          </div>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            A two-person race engineering console. The driver feeds the car&apos;s numbers from a phone; the
            engineer watches the same screen from the pit wall and answers on the radio.
          </p>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/driver" variant="primary" size="lg">
              I AM THE DRIVER
            </LinkButton>
            <LinkButton href="/engineer" variant="secondary" size="lg">
              I AM THE ENGINEER
            </LinkButton>
          </div>
          <p className="text-2xs uppercase tracking-label text-dim">
            OFFICIAL MONOPOSTO INTEGRATION: NOT CONNECTED · TELEMETRY: MANUAL
          </p>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid content-start gap-2 sm:grid-cols-2">
          {CAPABILITIES.map((item) => (
            <div key={item.title} className="rounded-panel border border-line bg-panel px-3 py-2.5">
              <p className="text-2xs font-semibold uppercase tracking-label text-racing">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <Panel>
            <PanelHeader label="System status" meta="MILESTONE 1" />
            <PanelBody className="space-y-2">
              <StatusRow label="Backend" value={BACKEND_MODE === 'supabase' ? 'SUPABASE (AUTH + RT)' : 'LOCAL DEV (MEMORY)'} tone={BACKEND_MODE === 'supabase' ? 'ok' : 'caution'} />
              <StatusRow label="Transport" value={BACKEND_MODE === 'supabase' ? 'REALTIME CHANNELS' : 'SERVER-SENT EVENTS'} tone="ok" />
              <StatusRow label="Telemetry source" value="MANUAL ONLY" tone="caution" />
              <StatusRow label="Automatic feed" value="NOT AVAILABLE" tone="muted" />
              <StatusRow label="Voice" value="EXTERNAL (DISCORD)" tone="muted" />
              <StatusRow label="Room capacity" value="1 DRIVER + 1 ENGINEER" tone="ok" />
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader label="Quick start" />
            <PanelBody className="space-y-2">
              <ol className="space-y-1.5 text-xs leading-relaxed text-muted">
                <li>
                  <span className="mr-1.5 font-mono text-racing">01</span>
                  Driver opens <span className="text-ink">Create room</span> and reads out the code.
                </li>
                <li>
                  <span className="mr-1.5 font-mono text-racing">02</span>
                  Engineer opens <span className="text-ink">Join room</span> and enters it.
                </li>
                <li>
                  <span className="mr-1.5 font-mono text-racing">03</span>
                  Driver starts the session and updates telemetry from the car.
                </li>
                <li>
                  <span className="mr-1.5 font-mono text-racing">04</span>
                  Engineer sends calls on the radio and logs strategy.
                </li>
              </ol>
              <div className="flex gap-1.5 pt-1">
                <LinkButton href="/room/create" variant="secondary" size="sm">
                  CREATE ROOM
                </LinkButton>
                <LinkButton href="/room/join" variant="secondary" size="sm">
                  JOIN ROOM
                </LinkButton>
              </div>
            </PanelBody>
          </Panel>

          <div className="rounded-panel border border-line bg-panel px-3 py-2.5">
            <Label>Project</Label>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Monoposto Pit Wall is an independent community tool. It is not affiliated with Monoposto or any
              game studio. No data is captured from the game in this milestone.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'ok' | 'caution' | 'muted';
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5 last:border-0 last:pb-0">
      <span className="text-2xs uppercase tracking-label text-dim">{label}</span>
      <Badge tone={tone}>{value}</Badge>
    </div>
  );
}
