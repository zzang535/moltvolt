import type { ReceptionProductType, ReceptionSizeCm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeCm, Record<ReceptionProductType, number>> = {
  '15': { card: 29000, card_frame: 39000 },
  '21.5': { card: 39000, card_frame: 59000 },
  '30': { card: 59000, card_frame: 89000 },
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

export function getReceptionProductTypeLabel(productType: ReceptionProductType): string {
  return productType === 'card' ? '오브제' : '오브제 + 프레임 세트';
}
