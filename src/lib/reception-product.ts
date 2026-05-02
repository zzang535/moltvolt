import type { ReceptionSizeMm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeMm, number> = {
  '150': 39000,
  '220': 59000,
  '325': 89000,
};

export function getReceptionPrice(sizeMm: ReceptionSizeMm): number {
  return RECEPTION_PRICE_MAP[sizeMm];
}

export function formatReceptionPrice(price: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(price);
}
