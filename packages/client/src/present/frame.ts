import type { RenderFrame } from '../render/types';

export type RenderFrameParts = Pick<RenderFrame, 'timeSec' | 'view' | 'camera' | 'world' | 'topdown' | 'overlay' | 'minimap' | 'toggles' | 'renderer'>;

export function createRenderFrame(parts: RenderFrameParts): RenderFrame {
  return parts;
}
