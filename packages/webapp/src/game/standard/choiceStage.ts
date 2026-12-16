import type { GameStageConfig } from '@/game/core/type';
import { resolveStandardChoice } from './engine';

/** The turn pauses here until the choice's owner answers it. */
export const standardChoice: GameStageConfig = {
  // Choices can draw cards, so they run on the server.
  moves: { resolveStandardChoice: { client: false, move: resolveStandardChoice } },
};
