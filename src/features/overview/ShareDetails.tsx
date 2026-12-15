import { useId, useState, type ReactNode } from 'react';
import { Button, Flex } from '@jfrader/ui';
import { wrappingControlText } from '../../components/control-styles';
import { Mono } from '../../components/text';
import { formatMsat } from '../../lib/money';
import { formatRatio } from '../../lib/ratio';
import { useDisplayUnit } from '../display/unit-context';
import { useControlSize } from '../shell/use-shell-layout';

interface Part {
  label: string;
  msat: bigint;
  share?: string;
}

export function ShareDetails({ total, parts, children }: { total: bigint; parts: Part[]; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const { unit } = useDisplayUnit();
  const size = useControlSize();
  if (!total) return null;
  const amount = (msat: bigint) => formatMsat(msat, unit);
  return (
    <div onPointerEnter={() => setOpen(true)}
      onPointerLeave={event => { if (!event.currentTarget.matches(':focus-within')) setOpen(false); }}>
      <Flex align="center" gap="sm">
        {children}
        <Button size={size} variant="ghost" aria-expanded={open} sx={{ ...wrappingControlText(size), flexShrink: 0 }}
          aria-controls={id} aria-describedby={id}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
          onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
          Shares
        </Button>
      </Flex>
      <div id={id} hidden={!open}>
        {parts.map(part => (
          <div key={part.label}>
            <Mono size="sm" wrap>{part.label} · {amount(part.msat)} · {part.share ?? formatRatio(part.msat, total)} of {amount(total)}</Mono>
          </div>
        ))}
      </div>
    </div>
  );
}
