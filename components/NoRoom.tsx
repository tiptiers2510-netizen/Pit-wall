'use client';

import Link from 'next/link';
import { Button, EmptyState, Panel, PanelBody, PanelHeader } from '@/components/ui';
import type { Role } from '@/lib/domain/types';

export function NoRoom({ role }: { role: Role }) {
  const isDriver = role === 'driver';
  return (
    <Panel>
      <PanelHeader label={isDriver ? 'Driver' : 'Engineer'} meta="NO ACTIVE ROOM" />
      <PanelBody>
        <EmptyState
          title={isDriver ? 'No room yet' : 'Not linked to a room'}
          description={
            isDriver
              ? 'Create a private room to get a six-character code. Give the code to your engineer, then start the session.'
              : 'Enter the six-character code from your driver to link to the pit wall.'
          }
          action={
            <div className="flex flex-wrap gap-1.5">
              <Link href={isDriver ? '/room/create' : '/room/join'}>
                <Button variant="primary">{isDriver ? 'CREATE ROOM' : 'JOIN ROOM'}</Button>
              </Link>
              <Link href="/settings">
                <Button variant="ghost">SETTINGS</Button>
              </Link>
            </div>
          }
        />
      </PanelBody>
    </Panel>
  );
}
