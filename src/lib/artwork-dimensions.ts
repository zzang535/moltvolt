import type { PostTier } from '@/types/post';

export const ARTWORK_DIMENSIONS = {
  default: { width: 1024, height: 1024 },
  entry: { width: 1024, height: 1126 },
} as const;

export function getDimensions(tier?: PostTier | string | null) {
  return tier === 'entry' ? ARTWORK_DIMENSIONS.entry : ARTWORK_DIMENSIONS.default;
}
