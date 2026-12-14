import { styled } from '@jfrader/ui';
import { Muted } from '../../components/text';
import type { Invoice } from '../../api/types';
import { ListTime } from '../../components/ListTime';
import { formatAgeShort } from '../../lib/time';
import { useNow } from '../../lib/use-now';
import { NotReported } from '../display/NotReported';
import { invoiceExpiry } from './labels';

const Passed = styled.span(({ theme }) => ({ color: theme.color.warning }));

/** Time and age on two lines: a dense cell otherwise breaks "in 59 minutes" mid-phrase. */
const Stack = styled.span({ display: 'grid', justifyItems: 'start' });

const Description = styled.span({
  whiteSpace: 'normal',
  maxInlineSize: '18rem',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflow: 'hidden',
  overflowWrap: 'anywhere',
});

/** Expiry per §1.4: remaining time for an open invoice, "Expiry passed" for an unpaid one past it. */
export function InvoiceExpiryText({ invoice }: { invoice: Invoice }) {
  const now = useNow();
  const expiry = invoiceExpiry(invoice, now);
  switch (expiry.kind) {
    case 'none':
      return <NotReported />;
    case 'remaining':
      return (
        <Stack>
          <ListTime at={expiry.at} />
          <Muted>{formatAgeShort(expiry.at, now)}</Muted>
        </Stack>
      );
    case 'passed':
      return (
        <Stack>
          <Passed>Expiry passed</Passed>
          <Muted>
            <ListTime at={expiry.at} />
          </Muted>
        </Stack>
      );
    case 'recorded':
      return <ListTime at={expiry.at} />;
  }
}

export function InvoiceDescription({ invoice }: { invoice: Invoice }) {
  if (!invoice.description?.trim()) return <>Invoice</>;
  return (
    <Description title={invoice.description}>
      {invoice.description}
    </Description>
  );
}
