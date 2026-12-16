import type { StorageAPI } from 'boardgame.io';
import type { GameState } from '@/game/store/store';

/**
 * Stores the options a Standard match was really set up with, defaults
 * included, so the lobby, the waiting room and rematches agree with the game.
 * The metadata is changed in place because the rematch rules tag that object.
 */
export function recordStandardSetupData(db: Pick<StorageAPI.Async | StorageAPI.Sync, 'createMatch'>) {
  const createMatch = db.createMatch.bind(db);
  db.createMatch = (matchID, options) => {
    const { standard } = options.initialState.G as GameState;
    if (standard) {
      options.metadata.setupData = {
        ...options.metadata.setupData,
        ruleset: standard.version,
        experiments: standard.experiments,
        standardOptions: standard.options,
      };
    }
    return createMatch(matchID, options);
  };
}
