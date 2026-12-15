import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fixture } from '../../test/fixtures';
import { mockJournal, operation } from '../../test/operation-journal';
import { renderApp } from '../../test/render-app';
import { api, server } from '../../test/server';

const webauthn = vi.hoisted(() => ({ startAuthentication: vi.fn(), startRegistration: vi.fn() }));
vi.mock('@simplewebauthn/browser', async (importOriginal) =>
  (await import('../../test/webauthn-mock')).webauthnModule(importOriginal, webauthn),
);

const PAY = operation('pay_invoice');
const GRANT = { ...fixture('operation_authorization'), operation_id: PAY.id, node_id: PAY.node_id, review_digest: PAY.review.digest };

beforeEach(() => {
  server.use(http.get(api('/session'), () => HttpResponse.json({ ...fixture('session'), auth_method: 'password' })));
});

describe('authorization for a password session', () => {
  it('uses a recent-auth grant without requesting a passkey or Nostr proof', async () => {
    const journal = mockJournal({ created: PAY });
    let requested: unknown;
    server.use(http.post(api('/nodes/:nodeId/operations/:operationId/authorize'), async ({ request }) => {
      requested = await request.json();
      return HttpResponse.json({ status: 'authorized', authorization: GRANT });
    }));
    const view = renderApp(`/nodes/lnd-lab/operations/${PAY.id}`);
    await view.user.click(await screen.findByRole('button', { name: 'Pay with password' }));
    await waitFor(() => expect(journal.confirms).toHaveLength(1));
    expect(requested).toEqual({ review_digest: PAY.review.digest });
    expect(journal.confirms[0].body).toEqual({ review_digest: PAY.review.digest, authorization_id: GRANT.authorization_id });
    expect(journal.finishes).toEqual([]);
    expect(webauthn.startAuthentication).not.toHaveBeenCalled();
  });

  it('asks the operator to sign in again rather than falling back to a passkey challenge', async () => {
    const journal = mockJournal({ created: PAY });
    const view = renderApp(`/nodes/lnd-lab/operations/${PAY.id}`);
    await view.user.click(await screen.findByRole('button', { name: 'Pay with password' }));
    expect(await screen.findByText('Sign in again to approve this operation.')).toBeInTheDocument();
    expect(journal.authorizes).toHaveLength(1);
    expect(journal.finishes).toEqual([]);
    expect(journal.confirms).toEqual([]);
    expect(webauthn.startAuthentication).not.toHaveBeenCalled();
  });

  it('rejects a grant bound to another review', async () => {
    const journal = mockJournal({ created: PAY });
    server.use(http.post(api('/nodes/:nodeId/operations/:operationId/authorize'), () =>
      HttpResponse.json({ status: 'authorized', authorization: { ...GRANT, review_digest: 'f'.repeat(64) } }),
    ));
    const view = renderApp(`/nodes/lnd-lab/operations/${PAY.id}`);
    await view.user.click(await screen.findByRole('button', { name: 'Pay with password' }));
    expect(await screen.findByText('Unexpected response')).toBeInTheDocument();
    expect(journal.confirms).toEqual([]);
  });
});
