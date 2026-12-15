import { Section } from '../../components/Section';
import { TextLink } from '../../components/TextLink';

export function MempoolUnavailable() {
  return (
    <Section title="Mempool">
      Mempool unavailable on this node · <TextLink to="/fleet">Find a Bitcoin node</TextLink>
    </Section>
  );
}
