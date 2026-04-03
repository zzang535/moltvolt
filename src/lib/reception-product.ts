import type { ReceptionProductType, ReceptionSizeCm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeCm, Record<ReceptionProductType, number>> = {
  '15': { plug: 29000, plug_socket: 39000 },
  '20': { plug: 39000, plug_socket: 59000 },
  '30': { plug: 59000, plug_socket: 89000 },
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
  return productType === 'plug' ? '플러그' : '플러그 + 소켓 세트';
}
