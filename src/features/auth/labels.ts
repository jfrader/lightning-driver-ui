import type { AuthMethod } from '../../api/types';

export const AUTH_METHOD_LABEL: Record<AuthMethod, string> = { passkey: 'Passkey', nostr: 'Nostr', password: 'Password' };
