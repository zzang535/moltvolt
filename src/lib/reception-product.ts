import type { ReceptionProductType, ReceptionSizeCm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeCm, Record<ReceptionProductType, number>> = {
  '15': { object: 29000, framed: 39000 },
  '20': { object: 39000, framed: 59000 },
  '30': { object: 59000, framed: 89000 },
};

export function getReceptionPrice(sizeCm: ReceptionSizeCm, productType: ReceptionProductType): number {
  return RECEPTION_PRICE_MAP[sizeCm][productType];
}

export function formatReceptionPrice(price: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(price);
}

export function getReceptionProductTypeLabel(productType: ReceptionProductType): 'Object' | 'Framed' {
  return productType === 'object' ? 'Object' : 'Framed';
}
