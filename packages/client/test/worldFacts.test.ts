// The world facts (present/worldFacts.ts) the Pixi scene and the game client now share: the same
// tiles, heights and obstacle kinds the scene used to work out for itself.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolveMapGen } from '@train-robber/config';
import { generateLine } from '@train-robber/mapgen';
import { createWorldFacts } from '../src/present/worldFacts';
import { mapTiles } from '../src/present/tiles';
import { createHeightField } from '../src/present/heightField';

const defaults = JSON.parse(readFileSync(fileURLToPath(new URL('../../content/base/map-gen.json', import.meta.url)), 'utf8'));

describe('world facts', () => {
  const s = resolveMapGen(defaults, { line: { lengthTiles: 700, widthTiles: 200 }, mix: { themes: ['mesas'] } });
  const { map, scenery } = generateLine('stream-mesas', s);
  const facts = createWorldFacts(map, scenery);
  const tiles = mapTiles(map, scenery), field = createHeightField(map, tiles);
  const blocked = map.zoneLegend.indexOf('blocked');

  it('reads the same ground heights as a height field built on its own', () => {
    expect(facts.field.raised).toBe(true);
    for (let y = 0.25; y < map.size.rows; y += 7.5) {
      for (let x = 0.25; x < map.size.cols; x += 11.5) expect(facts.groundZ(x, y)).toBe(field.groundZ(x, y));
    }
  });

  it('names each blocked tile as a mesa, a tree or a rock, as the crash notice did', () => {
    const seen = new Set<string>();
    for (let y = 0; y < map.size.rows; y++) {
      for (let x = 0; x < map.size.cols; x++) {
        if (tiles.zone(x, y) !== blocked) continue;
        const want = field.plateauOf(x, y) >= 0 ? 'mesa' : tiles.forest(x, y) ? 'tree' : 'rock';
        // Reach 0.4 from the tile's centre touches only that tile.
        expect(facts.obstacleAt(x + 0.5, y + 0.5, 0.4)).toBe(want);
        seen.add(want);
      }
    }
    expect(seen.has('mesa')).toBe(true);
    expect(seen.has('rock')).toBe(true);
  });

  it('calls open ground with nothing in reach a rock', () => {
    const y = 0;
    let x = 0;
    while (tiles.zone(x, y) === blocked) x++;
    expect(facts.obstacleAt(x + 0.5, y + 0.5, 0)).toBe('rock');
  });
});
