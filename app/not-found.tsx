import { Badge, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';

export default function NotFound() {
  return (
    <Panel>
      <PanelHeader label="Route" meta="404" />
      <PanelBody className="space-y-3">
        <Badge tone="caution">NO SUCH SCREEN</Badge>
        <p className="text-sm text-ink">This page is not part of the pit wall.</p>
        <div className="flex flex-wrap gap-1.5">
          <LinkButton href="/" variant="primary" size="sm">
            HOME
          </LinkButton>
          <LinkButton href="/driver" variant="secondary" size="sm">
            DRIVER
          </LinkButton>
          <LinkButton href="/engineer" variant="secondary" size="sm">
            ENGINEER
          </LinkButton>
        </div>
      </PanelBody>
    </Panel>
  );
}
