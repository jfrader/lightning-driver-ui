import type { StateLabel } from '../display/StateWord';
import type {
  AuthMethod,
  Operation,
  OperationKind,
  OperationListState,
  OperationStage,
  OperationState,
} from '../../api/types';

export const OPERATION_KIND: Record<OperationKind, string> = {
  create_invoice: 'Create invoice',
  pay_invoice: 'Pay invoice',
  connect_peer: 'Connect peer',
  disconnect_peer: 'Disconnect peer',
  open_channel: 'Open channel',
  close_channel: 'Close channel',
  new_address: 'New address',
  send_onchain: 'Send on-chain',
};

export const NODE_OBSERVED_KINDS: Record<OperationKind, boolean> = {
  create_invoice: false,
  pay_invoice: true,
  connect_peer: true,
  disconnect_peer: true,
  open_channel: true,
  close_channel: true,
  new_address: false,
  send_onchain: true,
};

export const OPERATION_STATE: Record<OperationState, StateLabel> = {
  awaiting_confirmation: { label: 'Awaiting confirmation', tone: 'warning' },
  dispatching: { label: 'Sending to node', tone: 'info' },
  pending: { label: 'Pending', tone: 'warning' },
  unknown: { label: 'Outcome unknown', tone: 'unknown' },
  succeeded: { label: 'Succeeded', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  expired: { label: 'Review expired', tone: 'unknown' },
};

export const OPERATION_LIST_STATE: Record<OperationListState, string> = {
  nonterminal: 'Unresolved',
  awaiting_confirmation: OPERATION_STATE.awaiting_confirmation.label,
  dispatching: OPERATION_STATE.dispatching.label,
  pending: OPERATION_STATE.pending.label,
  unknown: OPERATION_STATE.unknown.label,
  succeeded: OPERATION_STATE.succeeded.label,
  failed: OPERATION_STATE.failed.label,
  expired: OPERATION_STATE.expired.label,
};

export const OPERATION_STAGE: Record<OperationStage, string> = {
  not_dispatched: 'Not sent',
  submitted: 'Submitted to node',
  reconciling: 'Checking with node',
  broadcast: 'Broadcast, not confirmed',
  confirmed: 'Confirmed on chain',
  settled: 'Settled',
  channel_active: 'Channel active',
  channel_closed: 'Channel closed',
  completed: 'Completed',
};

/** Operation screen title: `{noun} operation`. */
export const OPERATION_NOUN: Record<OperationKind, string> = {
  create_invoice: 'Invoice',
  pay_invoice: 'Payment',
  connect_peer: 'Connect peer',
  disconnect_peer: 'Disconnect peer',
  open_channel: 'Channel open',
  close_channel: 'Channel close',
  new_address: 'Address',
  send_onchain: 'On-chain send',
};

export const AUTHORIZATION_STATUS: Record<Operation['authorization']['status'], string> = {
  not_required: 'Not required',
  required: 'Authorization required',
  authorized: 'Authorized, not yet used',
  consumed: 'Authorized and used',
};

const SUCCESS_LABEL: Record<OperationKind, string> = {
  create_invoice: 'Invoice created',
  pay_invoice: 'Paid',
  connect_peer: 'Peer connected',
  disconnect_peer: 'Peer disconnected',
  open_channel: 'Channel active',
  close_channel: 'Channel closed',
  new_address: 'Address created',
  send_onchain: 'Broadcast',
};

const CONFIRM_VERB: Record<OperationKind, string> = {
  create_invoice: 'Create invoice',
  pay_invoice: 'Pay',
  connect_peer: 'Connect',
  disconnect_peer: 'Disconnect',
  open_channel: 'Open channel',
  close_channel: 'Close channel',
  new_address: 'New address',
  send_onchain: 'Send',
};

const STEP_UP_NAME: Record<AuthMethod, string> = { passkey: 'passkey', nostr: 'Nostr', password: 'password' };

export const PASSWORD_APPROVAL_REQUIRES_SIGN_IN = 'Sign in again to approve this operation.';

/** A sensitive review's action names the step-up it starts: "Pay with passkey", "Pay with Nostr". */
export function confirmLabel(operation: Operation, method: AuthMethod): string {
  const verb = CONFIRM_VERB[operation.request.kind];
  return operation.review.sensitive ? `${verb} with ${STEP_UP_NAME[method]}` : verb;
}

/** What is known about an unresolved operation, and what not to do (copy deck §11.4). */
export const UNRESOLVED_SENTENCE: Record<OperationKind, { unknown: string; pending: string }> = {
  pay_invoice: {
    unknown: 'The node may have sent this payment. Do not pay this invoice again until the outcome resolves.',
    pending: 'In flight. The node has not reported a final outcome.',
  },
  send_onchain: {
    unknown: 'Do not send these funds again until the outcome resolves.',
    pending: 'Sent to the node. Not yet reported as broadcast.',
  },
  open_channel: {
    unknown: 'Do not open another channel with this peer until the outcome resolves.',
    pending: 'Funding started. Channel not active yet.',
  },
  close_channel: {
    unknown: 'Do not close this channel again until the outcome resolves.',
    pending: 'Closing. Channel not closed yet.',
  },
  create_invoice: {
    unknown: 'Do not create another invoice for this request until the outcome resolves.',
    pending: 'Sent to the node. No invoice reported yet.',
  },
  new_address: {
    unknown: 'Do not request another address until the outcome resolves.',
    pending: 'Sent to the node. No address reported yet.',
  },
  connect_peer: {
    unknown: 'Do not connect again until the outcome resolves.',
    pending: 'Sent to the node.',
  },
  disconnect_peer: {
    unknown: 'Do not disconnect again until the outcome resolves.',
    pending: 'Sent to the node.',
  },
};

const IN_FLIGHT: ReadonlySet<OperationState> = new Set(['dispatching', 'pending', 'unknown']);

/** Possibly sent to the node and not final: only status reads may follow. */
export function isInFlight(state: OperationState): boolean {
  return IN_FLIGHT.has(state);
}

/** Headline for an operation: success wording depends on the kind and evidenced stage. */
export function outcomeLabel(operation: Operation): StateLabel {
  if (operation.state !== 'succeeded') return OPERATION_STATE[operation.state];
  if (operation.result?.kind === 'connect_peer' && !operation.result.connected) {
    return { label: 'Not connected', tone: 'warning' };
  }
  if (operation.request.kind === 'send_onchain' && operation.stage === 'confirmed') {
    return { label: OPERATION_STAGE.confirmed, tone: 'success' };
  }
  const label = SUCCESS_LABEL[operation.request.kind];
  return { label: operation.stage === 'broadcast' ? OPERATION_STAGE.broadcast : label, tone: 'success' };
}
