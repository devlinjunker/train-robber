import { trackAt } from '@train-robber/sim';
import type { MapDef } from '@train-robber/config';

export interface TownLimitSign {
  town: string;
  name: string;
  which: 'near' | 'far';
  d: number;
  x: number;
  y: number;
  at: { x: number; y: number; tx: number; ty: number };
}

export function townLimitSigns(map: MapDef, limits: { before: number; after: number }): TownLimitSign[] {
  const out: TownLimitSign[] = [];
  for (const town of map.towns ?? []) {
    if (town.end || !town.layout.length) continue;
    const route = map.routes.find((r) => r.id === town.route);
    if (!route) continue;
    for (const [which, d] of [['near', town.d - limits.before], ['far', town.d + limits.after]] as const) {
      if (d < 0 || d > route.length) continue;
      const at = trackAt(route, d);
      out.push({ town: town.id, name: town.name, which, d, x: at.x - at.ty * 4.5 * town.side, y: at.y + at.tx * 4.5 * town.side, at });
    }
  }
  return out;
}
