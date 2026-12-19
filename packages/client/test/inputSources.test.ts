// Physical input sources (input.ts): keys and the wheel report what was pressed and stop when
// disposed. No game logic and no renderer here.
import { describe, expect, it } from 'vitest';
import { KeyboardSource, WheelSource, type InputTarget } from '../src/input';

/** A stand-in for window that records listeners and fires events at them. */
function fakeTarget() {
  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const target: InputTarget = {
    addEventListener: ((type: string, fn: (e: unknown) => void) => { (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn); }) as InputTarget['addEventListener'],
    removeEventListener: ((type: string, fn: (e: unknown) => void) => { listeners.get(type)?.delete(fn); }) as InputTarget['removeEventListener'],
  };
  const fire = (type: string, e: object) => { for (const fn of listeners.get(type) ?? []) fn({ preventDefault() {}, repeat: false, shiftKey: false, ...e }); };
  const count = () => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { target, fire, count };
}

describe('input sources', () => {
  it('the keyboard reports held keys, queues game actions and sends view actions straight on', () => {
    const t = fakeTarget(), views: string[] = [];
    const kb = new KeyboardSource((a) => views.push(a), t.target);
    t.fire('keydown', { code: 'KeyW' });
    t.fire('keydown', { code: 'Space' });
    t.fire('keydown', { code: 'KeyV' });
    const s = kb.poll();
    expect([...s.held]).toEqual(['KeyW', 'Space', 'KeyV']);
    expect(s.actions).toEqual(['jump']);
    expect(views).toEqual(['toggleView']);
    t.fire('keyup', { code: 'KeyW' });
    expect([...kb.poll().held]).toEqual(['Space', 'KeyV']);
    t.fire('blur', {});
    expect(kb.poll().held.size).toBe(0);
  });

  it('the keyboard stops listening when disposed', () => {
    const t = fakeTarget();
    const kb = new KeyboardSource(() => {}, t.target);
    expect(t.count()).toBe(3);
    kb.dispose();
    expect(t.count()).toBe(0);
    t.fire('keydown', { code: 'Space' });
    expect(kb.poll().actions).toEqual([]);
  });

  it('the wheel zooms out scrolling down and in otherwise, until disposed', () => {
    const t = fakeTarget(), dirs: number[] = [];
    const wheel = new WheelSource((d) => dirs.push(d), t.target);
    t.fire('wheel', { deltaY: 40 });
    t.fire('wheel', { deltaY: -40 });
    t.fire('wheel', { deltaY: 0 });
    expect(dirs).toEqual([-1, 1, 1]);
    wheel.dispose();
    t.fire('wheel', { deltaY: 40 });
    expect(dirs).toEqual([-1, 1, 1]);
    expect(t.count()).toBe(0);
  });
});
