import { useState, type ReactNode } from 'react';
import { Button, Flex, styled } from '@jfrader/ui';
import { wrappingControlText } from '../../components/control-styles';
import { formatMsat } from '../../lib/money';
import { formatRatio } from '../../lib/ratio';
import { useDisplayUnit } from '../display/unit-context';
import { useControlSize } from '../shell/use-shell-layout';

interface Part {
  label: string;
  msat: bigint;
  share?: string;
}

const Legend = styled.div(({ theme }) => ({
  position: 'absolute', insetInline: 0, insetBlockEnd: '100%', padding: theme.space[2],
  display: 'flex', flexDirection: 'column', gap: theme.space[1], pointerEvents: 'none',
  backgroundColor: theme.color.surface, border: `1px solid ${theme.color.border}`,
}));

export function ShareDetails({ total, parts, children }: { total: bigint; parts: Part[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { unit } = useDisplayUnit();
  const size = useControlSize();
  if (!total) return null;
  const amount = (msat: bigint) => formatMsat(msat, unit);
  return (
    <Flex direction="column" sx={{ position: 'relative' }}>
      <Flex align="center" gap="sm">
        {children}
        <Button size={size} variant="ghost" aria-expanded={open} sx={{ ...wrappingControlText(size), flexShrink: 0 }}
          onPointerEnter={() => setOpen(true)}
          onPointerLeave={event => { if (!event.currentTarget.matches(':focus')) setOpen(false); }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
          onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
          Shares
        </Button>
      </Flex>
      {open && <Legend>
        {parts.map(part => (
          <small key={part.label}>
            {part.label} · {amount(part.msat)} · {part.share ?? formatRatio(part.msat, total)} of {amount(total)}
          </small>
        ))}
      </Legend>}
    </Flex>
  );
}
