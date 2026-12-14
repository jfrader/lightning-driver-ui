import { useState } from 'react';
import { hashKey } from '@tanstack/react-query';
import type { Operation } from '../../api/types';

function commitment({ id, node_id, request, review }: Operation) {
  return hashKey([id, node_id, request, review]);
}

/** The review route keys each mount by operation id. Only a tighter deadline may take effect in place. */
export function useReviewSnapshot(current: Operation, context: readonly unknown[] | null) {
  const [operation, setOperation] = useState(current);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const key = context && hashKey(context);
  if (baseline === null && key !== null) setBaseline(key);

  const expires = current.review.expires_at;
  if (Date.parse(expires) < Date.parse(operation.review.expires_at)) {
    setOperation({ ...operation, review: { ...operation.review, expires_at: expires } });
  } else if (!invalid && (
    commitment(operation) !== commitment(current) ||
    (baseline !== null && key !== baseline)
  )) {
    setInvalid(true);
  }
  return { operation, invalid };
}
