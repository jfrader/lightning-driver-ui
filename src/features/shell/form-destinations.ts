import type { CapabilityKey } from '../../api/types';

/**
 * Palette navigation retains addressable route forms; page money CTAs use MoneyActionButton.
 * Opening a form never creates, authorizes or confirms anything.
 */
export const FORM_DESTINATIONS = [
  {
    label: 'Pay invoice…',
    to: '/nodes/$nodeId/payments/new',
    capability: 'pay_invoice',
    keywords: 'send lightning bolt11',
  },
  {
    label: 'Create invoice…',
    to: '/nodes/$nodeId/invoices/new',
    capability: 'create_invoice',
    keywords: 'receive request',
  },
  {
    label: 'New on-chain address…',
    to: '/nodes/$nodeId/onchain/receive',
    capability: 'new_address',
    keywords: 'receive deposit',
  },
  { label: 'Send on-chain…', to: '/nodes/$nodeId/onchain/send', capability: 'send_onchain', keywords: 'withdraw' },
  { label: 'Open channel…', to: '/nodes/$nodeId/channels/new', capability: 'open_channel', keywords: 'liquidity' },
  { label: 'Connect peer…', to: '/nodes/$nodeId/peers/new', capability: 'connect_peer', keywords: 'node' },
] as const satisfies readonly { label: string; to: string; capability: CapabilityKey; keywords: string }[];
