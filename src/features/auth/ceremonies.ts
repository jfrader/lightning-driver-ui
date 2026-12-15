import type { CsrfSource } from '../../api/client';
import { setSessionCsrfToken } from '../../api/csrf';
import { errorCode } from '../../api/errors';
import { NostrIdentityResponse, NostrRemoved, Session as isSession, type ContractValidator } from '../../api/generated/validators';
import type { AuthMethod, NostrIdentity, NostrStart, Session } from '../../api/types';
import {
  finishEnrollment,
  finishLogin,
  finishNostr,
  getBootstrap,
  loginWithPassword,
  startEnrollment,
  startLogin,
  startNostr,
} from './api';
import { signNostrEvent } from './nostr';
import { requestPasskeyAssertion, requestPasskeyRegistration } from './passkey';
import { SIGN_IN_COPY } from './sign-in-problem';
import { ReauthenticationRequiredError } from './reauthentication-required';

/** Fresh preauth context, server challenge, passkey assertion, then a new session. */
export async function signInWithPasskey(): Promise<Session> {
  const { csrf_token: preauthToken } = await getBootstrap();
  const challenge = await startLogin(preauthToken);
  const credential = await requestPasskeyAssertion(challenge.options);
  return finishLogin(preauthToken, challenge.challenge_id, credential);
}

export async function signInWithPassword(password: string): Promise<Session> {
  const { csrf_token: preauthToken } = await getBootstrap();
  return loginWithPassword(preauthToken, password);
}

/** Registers a passkey with a one-use enrollment token issued on the host. */
export async function enrollPasskey(enrollmentToken: string): Promise<Session> {
  const { csrf_token: preauthToken } = await getBootstrap();
  const challenge = await startEnrollment(preauthToken, enrollmentToken);
  const credential = await requestPasskeyRegistration(challenge.options);
  return finishEnrollment(preauthToken, challenge.challenge_id, credential);
}

/** Server challenge, signer signature over its event template, then the purpose's answer. */
async function nostrCeremony<T>(csrf: CsrfSource, start: NostrStart, response: ContractValidator<T>): Promise<T> {
  const challenge = await startNostr(csrf, start);
  const event = await signNostrEvent(challenge.event);
  return finishNostr(csrf, challenge.challenge_id, event, response);
}

async function preauth(): Promise<CsrfSource> {
  const { csrf_token: token } = await getBootstrap();
  return { kind: 'preauth', token };
}

export async function signInWithNostr(): Promise<Session> {
  return nostrCeremony(await preauth(), { purpose: 'login' }, isSession);
}

/** Enrolls the signer's key with the host token; a failed signature leaves the token usable. */
export async function enrollNostr(enrollmentToken: string): Promise<Session> {
  return nostrCeremony(await preauth(), { purpose: 'enrollment', token: enrollmentToken }, isSession);
}

/** Signs in again with the method that owns this session, replacing it with a fresh one. */
async function proveCurrentMethod(method: AuthMethod): Promise<Session> {
  if (method === 'password') throw new ReauthenticationRequiredError(SIGN_IN_COPY.passwordReauthentication);
  return method === 'passkey' ? signInWithPasskey() : signInWithNostr();
}

export interface NostrLink {
  identity: NostrIdentity;
  /** The session the step-up replaced, when the server asked for one; the caller installs it. */
  replaced: Session | null;
}

/**
 * Adds the signer's key to the signed-in operator. The server requires a session that
 * proved its own method moments ago, so a stale session signs in again first and the link
 * is retried once on the rotated session.
 */
export async function linkNostr(method: AuthMethod): Promise<NostrLink> {
  const link = async () => {
    const { identity } = await nostrCeremony({ kind: 'session' }, { purpose: 'link' }, NostrIdentityResponse);
    return identity;
  };
  try {
    return { identity: await link(), replaced: null };
  } catch (error) {
    if (errorCode(error) !== 'reauth_required') throw error;
    const replaced = await proveCurrentMethod(method);
    // The retry must carry the rotated session's token; the previous one died with the old session.
    setSessionCsrfToken(replaced.csrf_token);
    return { identity: await link(), replaced };
  }
}

/** Removes an identity with a signature from that key. The server then ends this session. */
export async function unlinkNostr(pubkey: string): Promise<void> {
  await nostrCeremony({ kind: 'session' }, { purpose: 'unlink', pubkey }, NostrRemoved);
}
