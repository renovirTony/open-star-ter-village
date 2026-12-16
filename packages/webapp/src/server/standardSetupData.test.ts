import { InitializeGame } from 'boardgame.io/internal';
import game from '@/game';
import type { GameSetupData } from '@/game/core/setup';
import { DEFAULT_EXPERIMENTS } from '@/game/standard/config';
import { DEFAULT_STANDARD_OPTIONS } from '@/game/standard/options';
import { recordStandardSetupData } from './standardSetupData';

const create = (setupData?: GameSetupData) => {
  const createMatch = jest.fn();
  const db = { createMatch };
  recordStandardSetupData(db);
  const metadata = { gameName: 'OpenStarTerVillage', players: {}, setupData, createdAt: 0, updatedAt: 0 };
  db.createMatch('room-1', { initialState: InitializeGame({ game, numPlayers: 3, setupData }), metadata });
  expect(createMatch).toHaveBeenCalledTimes(1);
  return metadata.setupData;
};

describe('recordStandardSetupData', () => {
  it('fills in the Standard defaults and keeps the chosen deck', () => {
    expect(create({ ruleset: 'tree-poc-v1', projectCardSet: 'v2' })).toEqual({
      ruleset: 'tree-poc-v1',
      projectCardSet: 'v2',
      experiments: DEFAULT_EXPERIMENTS,
      standardOptions: DEFAULT_STANDARD_OPTIONS,
    });
  });

  it('leaves Simplified matches as they were created', () => {
    expect(create({ projectCardSet: 'v2' })).toEqual({ projectCardSet: 'v2' });
    expect(create()).toBeUndefined();
  });
});
