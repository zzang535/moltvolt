import type { ReceptionSizeMm } from '@/types/reception';

export const RECEPTION_PRICE_MAP: Record<ReceptionSizeMm, number> = {
  '220': 59000,
  '325': 89000,
};

export const RECEPTION_SIZE_LABEL_MAP: Record<ReceptionSizeMm, string> = {
  '220': 'S',
  '325': 'M',
};

export function getReceptionPrice(sizeMm: ReceptionSizeMm): number {
  return RECEPTION_PRICE_MAP[sizeMm];
}

export function getReceptionSizeLabel(sizeMm: ReceptionSizeMm): string {
  return RECEPTION_SIZE_LABEL_MAP[sizeMm];
}

export function formatReceptionSize(sizeMm: ReceptionSizeMm): string {
  return `${getReceptionSizeLabel(sizeMm)} (${sizeMm}×${sizeMm} mm)`;
}

export function formatReceptionPrice(price: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(price);
}
