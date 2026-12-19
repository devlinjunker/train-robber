import { CAR_HEIGHT } from './present/dimensions';

export interface RendererOptions {
  carHeight: number;
  farDetailOverride: number | null;
  landBandsOff: boolean;
}

export function rendererOptions(search: URLSearchParams): RendererOptions {
  const rawHeight = Number(search.get('carHeight'));
  const carHeight = Number.isFinite(rawHeight) && rawHeight >= 1 ? rawHeight : CAR_HEIGHT;
  const farDetail = search.get('farDetail');
  const farDetailOverride = farDetail === null ? null : farDetail === 'off' ? 0.35 : Number.isFinite(Number(farDetail)) && Number(farDetail) > 0 ? Number(farDetail) : 0;
  return { carHeight, farDetailOverride, landBandsOff: search.get('landBands') === 'off' };
}
