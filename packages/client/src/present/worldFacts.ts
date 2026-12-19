// What the map is, as every view needs it and no view draws it: its tiles (streamed chunk by chunk
// on a generated line), the ground's height field, and what a blocked tile reads as. The Pixi scene
// draws from these, and the game client reads them for cue heights and crash notices, so a second
// renderer builds from the same facts (docs/architecture/renderer-decoupling-audit.md step 2).
// Built once per map; nothing here depends on a renderer or the DOM.
import type { MapDef, SceneryDef } from '@train-robber/config';
import { mapTiles, type MapTiles } from './tiles';
import { createHeightField, type HeightField } from './heightField';
import { obstacleNear, type ObstacleKind, type ObstacleTiles } from './obstacle';

export interface WorldFacts {
  /** The map's tiles, with forest read from the scenery (streamed on a generated line). */
  readonly tiles: MapTiles;
  /** The ground's height field (raised: false on a flat map). */
  readonly field: HeightField;
  /** Ground height under a world point, in tiles of z (0 on maps without elevation). */
  groundZ(x: number, y: number): number;
  /** What the blocked ground nearest a world point, within `reach` tiles, reads as: for the crash notice. */
  obstacleAt(x: number, y: number, reach: number): ObstacleKind;
}

export function createWorldFacts(map: MapDef, scenery: SceneryDef | null): WorldFacts {
  // A generated line made without its tiles streams them chunk by chunk (tiles.ts); the rest decode once.
  const tiles = mapTiles(map, scenery);
  const field = createHeightField(map, tiles);
  const blockedZone = map.zoneLegend.indexOf('blocked');
  const obstacleTiles: ObstacleTiles = {
    blocked: (x, y) => x >= 0 && y >= 0 && x < tiles.cols && y < tiles.rows && tiles.zone(x, y) === blockedZone,
    forest: (x, y) => tiles.forest(x, y),
    mesa: (x, y) => field.plateauOf(x, y) >= 0,
  };
  return {
    tiles, field,
    groundZ: field.groundZ,
    obstacleAt: (x, y, reach) => obstacleNear(obstacleTiles, x, y, reach),
  };
}
