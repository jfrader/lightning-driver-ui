import type { ComponentProps, ReactNode } from 'react';
import { Flex } from '@jfrader/ui';
import { ReviewSubmit } from './ReviewSubmit';

interface ActionFormProps extends ComponentProps<typeof ReviewSubmit> {
  children: ReactNode;
  onSubmit: () => void;
}

export function ActionForm({ children, onSubmit, ...action }: ActionFormProps) {
  return (
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      if (!action.pending) onSubmit();
    }}>
      <Flex direction="column" gap="md">
        {children}
        <ReviewSubmit {...action} />
      </Flex>
    </form>
  );
}
