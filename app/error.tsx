'use client';

import { Button, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Panel accent="critical">
      <PanelHeader label="System fault" meta="UNRECOVERED ERROR" />
      <PanelBody className="space-y-3">
        <p className="text-sm text-ink">This screen stopped unexpectedly.</p>
        <p className="rounded border border-line bg-panel-2 px-2 py-1.5 font-mono text-2xs text-muted">
          {error.message || 'Unknown error'}
          {error.digest ? ` · ${error.digest}` : ''}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="primary" onClick={reset}>
            RETRY
          </Button>
          <LinkButton href="/" variant="secondary">
            PIT WALL HOME
          </LinkButton>
        </div>
      </PanelBody>
    </Panel>
  );
}
