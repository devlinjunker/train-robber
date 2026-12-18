// The renderer boundaries from docs/architecture/renderer-decoupling-audit.md, checked from the
// source text as well as by depcruise (`npm run deps`), so a plain `npm test` catches a leak too.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../../..');
const RENDERER_LIB = /(?:from|import)\s*\(?\s*['"](pixi\.js|three)(?:\/[^'"]*)?['"]/;

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}
const importsRendererLib = (files: string[]) => files.filter((f) => RENDERER_LIB.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f));

describe('renderer boundaries', () => {
  it('the sim, config and map generator import no renderer library', () => {
    expect(importsRendererLib(['packages/sim/src', 'packages/config/src', 'packages/mapgen/src'].flatMap((d) => sources(join(ROOT, d))))).toEqual([]);
  });

  it('the host app imports no renderer library', () => {
    expect(importsRendererLib(sources(join(ROOT, 'apps/game/src')))).toEqual([]);
  });

  it('present/ imports no renderer library and nothing from the rest of the client', () => {
    const files = sources(join(ROOT, 'packages/client/src/present'));
    expect(files.length).toBeGreaterThan(0);
    expect(importsRendererLib(files)).toEqual([]);
    const frame = join(ROOT, 'packages/client/src/present/frame.ts');
    const outside = files.filter((f) => {
      const source = readFileSync(f, 'utf8');
      if (f !== frame) return /from\s+['"]\.\.\//.test(source);
      return source.replace("import type { RenderFrame } from '../render/types';", '').match(/from\s+['"]\.\.\//) !== null ||
        !/^import type \{ RenderFrame \} from '\.\.\/render\/types';$/m.test(source);
    }).map((f) => relative(ROOT, f));
    expect(outside).toEqual([]);
  });

  it('renderer libraries are confined to their matching implementation folders', () => {
    const files = sources(join(ROOT, 'packages/client/src'));
    const outside = files.filter((f) => {
      if (!RENDERER_LIB.test(readFileSync(f, 'utf8'))) return false;
      const path = relative(join(ROOT, 'packages/client/src'), f).replaceAll('\\', '/');
      return !path.startsWith('render/pixi/') && !path.startsWith('render/three/');
    }).map((f) => relative(ROOT, f));
    expect(outside).toEqual([]);
    const crossBackend = files.filter((f) => {
      const source = readFileSync(f, 'utf8');
      const path = relative(join(ROOT, 'packages/client/src'), f).replaceAll('\\', '/');
      return path.startsWith('render/pixi/') ? /(?:from|import)\s*\(?\s*['"]three(?:\/[^'"]*)?['"]/.test(source)
        : path.startsWith('render/three/') && /(?:from|import)\s*\(?\s*['"]pixi\.js(?:\/[^'"]*)?['"]/.test(source);
    }).map((f) => relative(ROOT, f));
    expect(crossBackend).toEqual([]);
  });

  it('only the package entry names a renderer backend folder', () => {
    const src = join(ROOT, 'packages/client/src');
    const leaks = sources(src).filter((f) => {
      const path = relative(src, f).replaceAll('\\', '/');
      if (path === 'index.ts' || path.startsWith('render/pixi/') || path.startsWith('render/three/')) return false;
      return /from\s+['"][./]*(?:render\/)?(?:pixi|three)\//.test(readFileSync(f, 'utf8'));
    }).map((f) => relative(ROOT, f));
    expect(leaks).toEqual([]);
  });

  it('the renderer boundary types import no renderer library', () => {
    expect(importsRendererLib([join(ROOT, 'packages/client/src/render/types.ts')])).toEqual([]);
  });

  it('the pattern catches the import forms it guards against', () => {
    for (const line of ["import { Graphics } from 'pixi.js';", 'import type { Container } from "pixi.js"', "import * as THREE from 'three';", "await import('three/addons/x.js')"]) {
      expect(RENDERER_LIB.test(line), line).toBe(true);
    }
    expect(RENDERER_LIB.test("import { x } from './pixiHelpers';")).toBe(false);
  });
});
