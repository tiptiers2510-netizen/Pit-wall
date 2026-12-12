'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Label, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { LinkButton } from '@/components/LinkButton';
import { PageHeader } from '@/components/PageHeader';
import { ErrorBanner } from '@/components/ErrorBanner';
import { BACKEND_MODE } from '@/lib/config';
import { currentUserEmail, signInWithEmail, signOut } from '@/lib/clients/supabase';

export default function SignInPage() {
  const [email, setEmail] = useState('');
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (BACKEND_MODE !== 'supabase') return;
    let active = true;
    void currentUserEmail()
      .then((value) => {
        if (active) setSignedInAs(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signInWithEmail(email.trim());
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Access"
        title="Sign in"
        description="Supabase mode requires an account so Row Level Security can protect each room."
      />

      {BACKEND_MODE === 'local' ? (
        <Panel>
          <PanelHeader label="Not required" meta="LOCAL DEV" />
          <PanelBody className="space-y-2">
            <Badge tone="caution">LOCAL DEV MODE</Badge>
            <p className="text-xs leading-relaxed text-muted">
              This build has no Supabase credentials, so there are no accounts. Create a room and the server
              issues a seat token for this browser.
            </p>
            <div className="flex gap-1.5">
              <LinkButton href="/room/create" variant="primary" size="sm">CREATE ROOM</LinkButton>
              <LinkButton href="/room/join" variant="secondary" size="sm">JOIN ROOM</LinkButton>
            </div>
          </PanelBody>
        </Panel>
      ) : signedInAs ? (
        <Panel>
          <PanelHeader label="Session" meta="SIGNED IN" />
          <PanelBody className="space-y-2">
            <p className="text-xs text-muted">
              Signed in as <span className="font-mono text-ink">{signedInAs}</span>.
            </p>
            <div className="flex gap-1.5">
              <LinkButton href="/room/create" variant="primary" size="sm">CREATE ROOM</LinkButton>
              <LinkButton href="/room/join" variant="secondary" size="sm">JOIN ROOM</LinkButton>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void signOut().then(() => setSignedInAs(null));
                }}
              >
                SIGN OUT
              </Button>
            </div>
          </PanelBody>
        </Panel>
      ) : sent ? (
        <Panel>
          <PanelHeader label="Check your email" />
          <PanelBody className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              A sign-in link was sent to <span className="text-ink">{email}</span>. Open it on this device. The
              link returns you to the join page.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setSent(false)}>
              USE ANOTHER EMAIL
            </Button>
          </PanelBody>
        </Panel>
      ) : (
        <Panel>
          <PanelHeader label="Email magic link" />
          <PanelBody>
            <form onSubmit={submit} className="space-y-3">
              <div className="space-y-1">
                <Label>Email</Label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="driver@team.example"
                  className="h-11 w-full rounded border border-line bg-panel-2 px-2 text-sm text-ink placeholder:text-dim focus:border-line-strong focus:outline-none"
                  aria-label="Email"
                />
              </div>
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              <Button type="submit" variant="primary" full size="lg" disabled={busy || email.trim().length === 0}>
                {busy ? 'SENDING…' : 'SEND SIGN-IN LINK'}
              </Button>
              <p className="text-2xs leading-relaxed text-dim">
                No password is stored. Enable email auth in your Supabase project. For fast testing you may also
                enable anonymous sign-ins, but magic links are the supported path.
              </p>
            </form>
          </PanelBody>
        </Panel>
      )}
    </div>
  );
}
