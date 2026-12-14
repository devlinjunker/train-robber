import { describe, it, expect } from 'vitest';
import type { MapDef } from '@train-robber/config';
import type { SimConfig } from '@train-robber/sim';
import { platformLawmen } from '../src/platformLaw';

const town = (id: string, x: number): NonNullable<MapDef['towns']>[number] => ({
  id, name: id, size: 'village', route: 'main', d: x, x, y: 30, side: 1, radiusTiles: 18,
  layout: [
    { kind: 'platform', x, y: 13.5, ux: 1, uy: 0, halfLength: 10, halfWidth: 1, heightTiles: 0.35 },
    { kind: 'station', x, y: 20.5, ux: 1, uy: 0, halfLength: 4, halfWidth: 2.25, heightTiles: 3 },
  ],
});
const config = (fromBack: number[] = [0, 0, 1]) => ({
  values: {
    townLaw: { enabled: true, boardAt: [0, 0, 0.5], boardAtByHeatBand: [[], [], []], fromBackByHeatBand: fromBack },
    heat: { maxHeat: 100, bandEdgeShares: [0.3333, 0.6667] },
  },
}) as unknown as SimConfig;

describe('lawmen waiting on the platform (PR #92)', () => {
  const map = { towns: [town('a', 100), town('b', 900)] } as Pick<MapDef, 'towns'>;

  it('stand on each platform, one per lawman who would board, facing the track', () => {
    const at = platformLawmen(map, config(), 0, null);
    expect(at.filter((l) => l.town === 'a')).toHaveLength(3);
    expect(at.filter((l) => l.town === 'b')).toHaveLength(3);
    // The track is at smaller y than the platform here (the station stands further out).
    for (const l of at) { expect(l.fy).toBe(-1); expect(l.y).toBe(13.5); }
    // High heat: the lawman from the back waits too.
    expect(platformLawmen(map, config(), 90, null).filter((l) => l.town === 'a')).toHaveLength(4);
  });

  it('leave the platform as they step onto your train', () => {
    const at = platformLawmen(map, config(), 90, { town: 'a', boardAt: [0, 0, 0.5, -1], boarded: [true, true, false, false] });
    expect(at.filter((l) => l.town === 'a')).toHaveLength(2);
    expect(at.filter((l) => l.town === 'b')).toHaveLength(4);
  });

  it('are not there with town law off', () => {
    const off = config();
    (off.values.townLaw as { enabled: boolean }).enabled = false;
    expect(platformLawmen(map, off, 0, null)).toEqual([]);
  });
});
