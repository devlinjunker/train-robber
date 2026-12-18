// The game version every log header and Playtests record carries: `0.<phase>.<milestone>` from
// apps/game/package.json, which stays plain (a test checks it). A PR preview build adds the PR as a
// tag (CI sets VITE_VERSION_TAG=pr<n>, e.g. 0.2.5-pr92), so preview runs are labelled without anyone
// editing package.json and remembering to undo it before merging.
import pkg from '../package.json';

const tag = String(import.meta.env.VITE_VERSION_TAG ?? '').trim();

export const GAME_VERSION: string = tag ? `${pkg.version}-${tag}` : pkg.version;
