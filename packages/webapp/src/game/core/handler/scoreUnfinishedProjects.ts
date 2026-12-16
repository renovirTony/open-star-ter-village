import { GameHookHandler } from "@/game/core/type";
import type { GameState } from "@/game/store/store";
import { ProjectBoardSelector } from "@/game/store/slice/projectBoard";
import { ProjectSlot, ProjectSlotSelector } from "@/game/store/slice/projectSlot/projectSlot";
import { ScoreBoardMutator } from "@/game/store/slice/scoreBoard";
import { publicProjects, scoreWithHistory } from '@/game/standard/history';

/** Contribution points on unfinished projects worth 1 VP at game end. */
const CONTRIBUTIONS_PER_VICTORY_POINT = 2;

/** Simplified: add up a player's points across all unfinished projects, then halve and round down. */
const scoreAcrossProjects = (G: GameState, unfinishedSlots: ProjectSlot[]) => {
  const pointsByPlayer: Record<string, number> = {};
  for (const slot of unfinishedSlots) {
    for (const playerId of ProjectSlotSelector.getContributors(slot)) {
      const points = ProjectSlotSelector.getPlayerContribution(slot, playerId);
      pointsByPlayer[playerId] = (pointsByPlayer[playerId] ?? 0) + points;
    }
  }
  for (const [playerId, points] of Object.entries(pointsByPlayer)) {
    ScoreBoardMutator.add(G.table.scoreBoard, playerId, Math.floor(points / CONTRIBUTIONS_PER_VICTORY_POINT));
  }
};

/** Standard: halve and round down separately on each unfinished project. */
const scoreEachProject = (G: GameState, unfinishedSlots: ProjectSlot[]) => {
  const snapshots = publicProjects(G);
  for (const slot of unfinishedSlots) {
    const snapshot = snapshots.find(project => project.id === slot.card!.id);
    for (const playerId of ProjectSlotSelector.getContributors(slot)) {
      const points = ProjectSlotSelector.getPlayerContribution(slot, playerId);
      scoreWithHistory(G, playerId, Math.floor(points / CONTRIBUTIONS_PER_VICTORY_POINT), '未結案專案貢獻折半', snapshot);
    }
  }
};

/** Scores VP from unfinished projects at game end. */
export const scoreUnfinishedProjects: GameHookHandler = ({ G }) => {
  const unfinishedSlots = ProjectBoardSelector.getUnfinished(G.table.projectBoard);
  if (G.standard) scoreEachProject(G, unfinishedSlots);
  else scoreAcrossProjects(G, unfinishedSlots);
};
