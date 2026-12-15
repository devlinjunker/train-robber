import { describe, it, expect } from 'vitest';
import type { MapDef } from '@train-robber/config';
import { platformLawmen } from '../src/platformLaw';

const town = (id: string, x: number): NonNullable<MapDef['towns']>[number] => ({
  id, name: id, size: 'village', route: 'main', d: x, x, y: 30, side: 1, radiusTiles: 18,
  layout: [
    { kind: 'platform', x, y: 13.5, ux: 1, uy: 0, halfLength: 10, halfWidth: 1, heightTiles: 0.35 },
    { kind: 'station', x, y: 20.5, ux: 1, uy: 0, halfLength: 4, halfWidth: 2.25, heightTiles: 3 },
  ],
});

describe('lawmen waiting on the platform (PR #92)', () => {
  const map = { towns: [town('a', 100), town('b', 900)] } as Pick<MapDef, 'towns'>;

  it('stand on the platform of each town with a train in it, side by side, facing the track', () => {
    const at = platformLawmen(map, new Map([['a', 3]]));
    expect(at).toHaveLength(3);
    expect(at.every((l) => l.town === 'a' && l.y === 13.5 && l.fy === -1)).toBe(true);
    expect(new Set(at.map((l) => l.x)).size).toBe(3);
  });

  it('are not there with no train in town', () => {
    expect(platformLawmen(map, new Map())).toEqual([]);
    expect(platformLawmen(map, new Map([['b', 0]]))).toEqual([]);
  });
});
