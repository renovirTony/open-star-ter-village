import { roomSetupError } from '@/game/standard/config';
import { DEFAULT_ROOM_RULES, getMatchRules, parseRoomRules, toSetupData, type RoomRules } from './roomRules';

const standardRules: RoomRules = {
  ...DEFAULT_ROOM_RULES,
  ruleset: 'tree-poc-v1',
  projectCardSet: 'v2',
  standardOptions: { ...DEFAULT_ROOM_RULES.standardOptions, extraRounds: 2 },
};

describe('toSetupData', () => {
  it.each([DEFAULT_ROOM_RULES, { ...standardRules, ruleset: 'simple' as const }, standardRules])(
    'only sends settings the server accepts for the ruleset', (rules) => {
      expect(roomSetupError(toSetupData(rules), 4)).toBeUndefined();
    },
  );
});

describe('parseRoomRules', () => {
  it('restores the rules saved before signing in', () => {
    expect(parseRoomRules(JSON.stringify(toSetupData(standardRules)))).toEqual(standardRules);
  });

  it.each([null, '', 'not json', 'null', '{"ruleset":"retired","projectCardSet":"v1"}', '{"projectCardSet":"v9"}'])(
    'ignores %j', (saved) => expect(parseRoomRules(saved)).toBeUndefined(),
  );
});

describe('getMatchRules', () => {
  it.each([
    [undefined, 'simple', 'v1'],
    [{}, 'simple', 'v1'],
    [{ projectCardSet: 'v2' }, 'simple', 'v2'],
    [{ ruleset: 'tree-poc-v1', projectCardSet: 'bogus' }, 'tree-poc-v1', 'v1'],
  ])('reads %j as setup() does', (setupData, ruleset, projectCardSet) => {
    expect(getMatchRules({ setupData })).toEqual({ ruleset, projectCardSet });
  });
});
