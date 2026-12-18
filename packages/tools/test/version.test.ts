import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { REPO_ROOT, gameVersion, readJson } from '../src/content';

// The game version is 0.<phase>.<milestone> and stays plain in package.json: PR previews get their
// pr<n> tag at build time (VITE_VERSION_TAG in pages.yml), so nothing has to be undone before merging.
describe('game version', () => {
  it('is a plain 0.<phase>.<milestone> in apps/game/package.json', () => {
    expect(gameVersion()).toMatch(/^0\.\d+\.\d+$/);
  });

  it('matches the root package.json and package-lock.json', () => {
    const root = readJson(join(REPO_ROOT, 'package.json')) as { version: string };
    const lock = readJson(join(REPO_ROOT, 'package-lock.json')) as { version: string; packages: Record<string, { version?: string }> };
    expect(root.version).toBe(gameVersion());
    expect(lock.version).toBe(gameVersion());
    expect(lock.packages['']?.version).toBe(gameVersion());
    expect(lock.packages['apps/game']?.version).toBe(gameVersion());
  });
});
