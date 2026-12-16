import type { GameSetupData } from '@/game/core/setup';
import { DEFAULT_PROJECT_CARD_SET, isProjectCardSet, type ProjectCardSet } from '@/game/core/projectCardSet';
import {
  DEFAULT_EXPERIMENTS, MAX_PLAYERS, roomSetupError, type Ruleset, type StandardExperiments,
} from '@/game/standard/config';
import { DEFAULT_STANDARD_OPTIONS, type StandardOptions } from '@/game/standard/options';

export const RULESETS = ['simple', 'tree-poc-v1'] as const satisfies readonly Ruleset[];

/** Lobby wording; Standard and the v2 deck are marked as still in playtesting. */
export const RULESET_LABELS: Record<Ruleset, string> = {
  simple: '簡易版',
  'tree-poc-v1': '標準版（測試中）',
};

export const PROJECT_CARD_SET_LABELS: Record<ProjectCardSet, string> = {
  v1: '舊版',
  v2: '新版（測試中）',
};

/** What the host picks when opening a room. The Standard settings are kept while Simplified is selected. */
export interface RoomRules {
  ruleset: Ruleset;
  projectCardSet: ProjectCardSet;
  experiments: StandardExperiments;
  standardOptions: StandardOptions;
}

export const DEFAULT_ROOM_RULES: RoomRules = {
  ruleset: 'simple',
  projectCardSet: DEFAULT_PROJECT_CARD_SET,
  experiments: DEFAULT_EXPERIMENTS,
  standardOptions: DEFAULT_STANDARD_OPTIONS,
};

export function toSetupData({ ruleset, projectCardSet, experiments, standardOptions }: RoomRules): GameSetupData {
  return ruleset === 'simple' ? { projectCardSet } : { ruleset, projectCardSet, experiments, standardOptions };
}

/** Reads back rules saved as setup data; undefined when missing or no longer valid. */
export function parseRoomRules(saved: string | null): RoomRules | undefined {
  if (!saved) return undefined;
  try {
    const setupData = JSON.parse(saved) as GameSetupData;
    if (roomSetupError(setupData, MAX_PLAYERS) || !isProjectCardSet(setupData.projectCardSet)) return undefined;
    return { ...DEFAULT_ROOM_RULES, ...setupData };
  } catch {
    return undefined;
  }
}

/** The rules a listed match plays, read the same way setup() reads them. */
export function getMatchRules(match: { setupData?: unknown }): Pick<RoomRules, 'ruleset' | 'projectCardSet'> {
  const { ruleset, projectCardSet } = (match.setupData ?? {}) as GameSetupData;
  return {
    ruleset: ruleset === 'tree-poc-v1' ? ruleset : 'simple',
    projectCardSet: isProjectCardSet(projectCardSet) ? projectCardSet : DEFAULT_PROJECT_CARD_SET,
  };
}
