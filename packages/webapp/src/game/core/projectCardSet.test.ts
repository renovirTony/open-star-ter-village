import type { Ctx } from 'boardgame.io';
import rawProjectCardsV1 from '../data/card/projects.json';
import rawProjectCardsV2 from '../data/card/projects-v2.json';
import rawJobCards from '../data/card/jobs.json';
import { OpenStarTerVillage } from '../game';
import { GameSetupData, setup } from './setup';

const NUM_PLAYERS = 2;

const setupWith = (setupData?: GameSetupData) =>
  setup({
    ctx: { numPlayers: NUM_PLAYERS, playOrder: ['0', '1'] } as Ctx,
    random: { Number: Math.random, Shuffle: <T,>(a: T[]) => a },
  } as never, setupData);

/** Every project card in a fresh game: still in the deck or dealt to a hand. */
const dealtProjectNames = (setupData?: GameSetupData) => {
  const G = setupWith(setupData);
  const inHands = Object.values(G.players).flatMap((player) => player.hand.projects);
  return [...G.decks.projects.drawPile, ...inHands].map((card) => card.name).sort();
};

const namesOf = (cards: { name: string }[]) => cards.map((card) => card.name).sort();

describe('project card set chosen at room creation', () => {
  it.each<[string, GameSetupData | undefined]>([
    ['no setupData', undefined],
    ['no projectCardSet', {}],
    ['v1', { projectCardSet: 'v1' }],
  ])('%s deals the original deck', (_label, setupData) => {
    expect(dealtProjectNames(setupData)).toEqual(namesOf(rawProjectCardsV1));
  });

  it('v2 deals the revised deck', () => {
    expect(dealtProjectNames({ projectCardSet: 'v2' })).toEqual(namesOf(rawProjectCardsV2));
  });

  it('an unrecognized value falls back to the original deck', () => {
    const bogus = { projectCardSet: 'v3' } as unknown as GameSetupData;
    expect(dealtProjectNames(bogus)).toEqual(namesOf(rawProjectCardsV1));
  });
});

describe('validateSetupData', () => {
  const validate = (setupData: unknown, numPlayers = NUM_PLAYERS) =>
    OpenStarTerVillage.validateSetupData!(setupData as GameSetupData, numPlayers);

  it.each([undefined, {}, { projectCardSet: 'v1' }, { projectCardSet: 'v2' }])('accepts %j', (setupData) => {
    expect(validate(setupData)).toBeUndefined();
  });

  it('rejects an unknown project card set so the room is never created', () => {
    expect(validate({ projectCardSet: 'v3' })).toMatch(/projectCardSet/);
  });

  it('still rejects an invalid player count first', () => {
    expect(validate({ projectCardSet: 'v2' }, 5)).toBe('numPlayers must be 2 to 4');
  });
});

describe('v2 project card data', () => {
  // Requirement totals follow the original rule: the star count decides the total.
  const TOTAL_POINTS_BY_DIFFICULTY: Record<number, number> = { 1: 8, 2: 16, 3: 22, 4: 24 };
  const jobNames = new Set(rawJobCards.map((job) => job.name));

  it('has 39 uniquely named cards with the original star distribution', () => {
    expect(new Set(namesOf(rawProjectCardsV2)).size).toBe(39);
    const countByDifficulty = (cards: { difficulty: number }[]) =>
      cards.reduce<Record<number, number>>((acc, card) => ({ ...acc, [card.difficulty]: (acc[card.difficulty] ?? 0) + 1 }), {});
    expect(countByDifficulty(rawProjectCardsV2)).toEqual(countByDifficulty(rawProjectCardsV1));
  });

  it.each(rawProjectCardsV2.map((card) => [card.name, card] as const))('%s uses existing jobs and the star total', (_name, card) => {
    const requirements = Object.entries(card.requirements) as [string, number][];
    requirements.forEach(([job]) => expect(jobNames).toContain(job));
    const total = requirements.reduce((sum, [, points]) => sum + points, 0);
    expect(total).toBe(TOTAL_POINTS_BY_DIFFICULTY[card.difficulty]);
  });
});
