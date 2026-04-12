import type { ReceptionSizeCm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeCm, number> = {
  '15': 39000,
  '21.5': 59000,
  '30': 89000,
};

export function getReceptionPrice(sizeCm: ReceptionSizeCm): number {
  return RECEPTION_PRICE_MAP[sizeCm];
}

export function formatReceptionPrice(price: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(price);
}
