// Lawmen waiting on a town's platform (town law, Devlin PR #92 round 4: "we should see the lawmen on
// the platform", and only while a train is in town). The sim only has lawmen once they step onto
// the train you rob, so these are the view's: while a train is in a town (`lawmenWaitingFor`), its
// platform shows the lawmen still to step on, standing by the middle of the platform facing the
// track, and each goes as his car passes the platform, so they read as boarding every train.
import type { MapDef } from '@train-robber/config';

/** A lawman standing on a platform: where, and the way he faces (toward the track). */
export interface PlatformLawman { town: string; x: number; y: number; fx: number; fy: number }

/** Tiles between lawmen standing side by side along the platform. */
const SPACING = 1.4;

/** The lawmen standing on each town's platform, `waiting` of them at each town that has any. */
export function platformLawmen(map: Pick<MapDef, 'towns'>, waiting: ReadonlyMap<string, number>): PlatformLawman[] {
  const out: PlatformLawman[] = [];
  for (const t of map.towns ?? []) {
    const n = waiting.get(t.id) ?? 0;
    if (t.end || n <= 0) continue;
    const platform = t.layout.find((b) => b.kind === 'platform');
    if (!platform) continue;
    // Face the track: across the platform, away from the station (the station stands back from it).
    const station = t.layout.find((b) => b.kind === 'station');
    const nx = -platform.uy, ny = platform.ux;
    const away = station ? (platform.x - station.x) * nx + (platform.y - station.y) * ny : -1;
    const fx = away >= 0 ? nx : -nx, fy = away >= 0 ? ny : -ny;
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * SPACING;
      out.push({ town: t.id, x: platform.x + platform.ux * a, y: platform.y + platform.uy * a, fx, fy });
    }
  }
  return out;
}
