// Lawmen waiting on a town's platform (town law, Devlin PR #92 round 4: "we should see the lawmen on
// the platform"). The sim only has lawmen once they step onto the train you rob, so these are the
// view's: each town's platform shows the lawmen who would board, standing by the middle of the
// platform facing the track. On the run's town, the ones who have stepped on leave the platform.
import type { MapDef } from '@train-robber/config';
import { LAW_FROM_BACK, heatBandIndex, type SimConfig } from '@train-robber/sim';

/** A lawman standing on a platform: where, and the way he faces (toward the track). */
export interface PlatformLawman { town: string; x: number; y: number; fx: number; fy: number }

/** Tiles between lawmen standing side by side along the platform. */
const SPACING = 1.4;

/**
 * The lawmen waiting on each town's platform. `law`: the run's sweep (its town and who has stepped
 * on), or null; `heat`: the run's heat (0 off a run), which sets how many wait at towns with no sweep.
 */
export function platformLawmen(map: Pick<MapDef, 'towns'>, config: SimConfig, heat: number, law: { town: string; boardAt: readonly number[]; boarded: readonly boolean[] } | null): PlatformLawman[] {
  const tl = config.values.townLaw;
  if (!tl?.enabled) return [];
  const band = heatBandIndex(heat, config.values.heat);
  const base = [...tl.boardAt, ...(tl.boardAtByHeatBand[band] ?? []), ...Array.from({ length: tl.fromBackByHeatBand?.[band] ?? 0 }, () => LAW_FROM_BACK)];
  const out: PlatformLawman[] = [];
  for (const t of map.towns ?? []) {
    if (t.end) continue;
    const platform = t.layout.find((b) => b.kind === 'platform');
    if (!platform) continue;
    const waiting = law && law.town === t.id ? law.boardAt.filter((_, i) => !law.boarded[i]).length : base.length;
    if (waiting === 0) continue;
    // Face the track: across the platform, away from the station (the station stands back from it).
    const station = t.layout.find((b) => b.kind === 'station');
    const nx = -platform.uy, ny = platform.ux;
    const away = station ? (platform.x - station.x) * nx + (platform.y - station.y) * ny : -1;
    const fx = away >= 0 ? nx : -nx, fy = away >= 0 ? ny : -ny;
    for (let k = 0; k < waiting; k++) {
      const a = (k - (waiting - 1) / 2) * SPACING;
      out.push({ town: t.id, x: platform.x + platform.ux * a, y: platform.y + platform.uy * a, fx, fy });
    }
  }
  return out;
}
