import { describe, expect, it } from 'vitest';
import { guardCount, isPractice } from '@train-robber/sim';
import { setupFromUrl } from '../src/setup';

describe('setup from the URL', () => {
  it('runs all mail trains on alpha-flats, about half blank elsewhere (the line by default)', () => {
    expect(setupFromUrl('?seed=a').config.variants.trainMix).toBe('mixed');
    expect(setupFromUrl('?seed=a&map=alpha-flats').config.variants.trainMix).toBe('all-mail');
    expect(setupFromUrl('?seed=a&map=rock-cut').config.variants.trainMix).toBe('mixed');
  });
  it('keeps a preset\'s own trainMix and the URL\'s ?v= on alpha-flats', () => {
    expect(setupFromUrl('?seed=a&map=alpha-flats&preset=map-trains').config.variants.trainMix).toBe('map');
    expect(setupFromUrl('?seed=a&map=alpha-flats&v=trainMix:mixed').config.variants.trainMix).toBe('mixed');
  });
  it('defaults trains to 5 cars (Devlin, PR #92 playtest)', () => {
    const { trains } = setupFromUrl('?seed=a').config.values;
    expect(trains['mail-express']!.carCount).toBe(5);
    expect(trains.blank!.carCount).toBe(5);
  });
  it('sets initial lifetime earned through the normal ?set= override and makes the run practice', () => {
    const config = setupFromUrl('?set=playtest.initialLifetimeEarned=2000').config;
    expect(config.values.playtest.initialLifetimeEarned).toBe(2000);
    expect(isPractice(config)).toBe(true);
    expect(isPractice(setupFromUrl('?seed=a').config)).toBe(false);
  });
});

describe('test variants', () => {
  it('guards:none turns guards off and timer:off turns the countdown off', () => {
    const on = setupFromUrl('?seed=a').config.values;
    expect(on.ai.guardsEnabled).toBe(true);
    expect(on.countdown.enabled).toBe(true);
    const off = setupFromUrl('?seed=a&v=guards:none&v=timer:off').config.values;
    expect(off.ai.guardsEnabled).toBe(false);
    expect(off.countdown.enabled).toBe(false);
    expect(guardCount({ values: on } as never, 'mail-express', 3)).toBeGreaterThan(0);
    expect(guardCount({ values: off } as never, 'mail-express', 3)).toBe(0);
  });
});
