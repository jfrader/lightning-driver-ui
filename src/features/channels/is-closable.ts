import type { Channel } from '../../api/types';

/** Only active and inactive channels offer a cooperative close. */
export function isClosable({ state }: Channel): boolean {
  return state === 'active' || state === 'inactive';
}
