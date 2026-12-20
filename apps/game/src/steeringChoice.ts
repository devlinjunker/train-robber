// The steering the livery test picked (camera or heading), kept in localStorage apart from the save:
// it is how this player steers, not part of an outlaw's life. Later visits load it as the `steering`
// variant, unless the URL names one (?v=steering:...).
import type { SteeringPick } from '@train-robber/client';

const KEY = 'train-robber.steering';

const storage = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

/** The saved pick, or null before the test has been taken (or with storage blocked). */
export function savedSteering(): SteeringPick | null {
  const v = storage()?.getItem(KEY);
  return v === 'camera' || v === 'heading' ? v : null;
}

export function saveSteering(pick: SteeringPick): void {
  try { storage()?.setItem(KEY, pick); } catch { /* blocked: the pick lasts this page only */ }
}

export function forgetSteering(): void {
  try { storage()?.removeItem(KEY); } catch { /* nothing saved */ }
}

/**
 * Whether this visit runs the livery steering test: on with `horse.steeringTest.enabled`, when nothing
 * is saved and the URL names no steering. `?steeringTest=on` runs it again over a saved pick, `off` skips it.
 */
// dev-only: dev flag ?steeringTest=on|off (the test itself is a real first-visit feature).
export function runsSteeringTest(search: string, enabled: boolean, saved: SteeringPick | null): boolean {
  const q = new URLSearchParams(search);
  const force = q.get('steeringTest');
  if (force === 'off') return false;
  if (q.getAll('v').some((v) => v.startsWith('steering:'))) return false;
  if (force === 'on') return true;
  return enabled && saved === null;
}
