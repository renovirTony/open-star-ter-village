import { Ctx, PlayerID } from "boardgame.io";
import { ClientGameState, GameState } from "../store/store";
import { ClientPlayers } from "../store/slice/players";
import { isLiveSlashWildJobCard, isSlashWildJobCard } from "./slashWildJob";
import { publicHistory } from '../standard/history';

export const playerView = ({ G, ctx, playerID }: { G: GameState; ctx: Ctx; playerID: PlayerID | null }): ClientGameState => {
  const { decks, players, ...view } = G;
  const publicPlayers: ClientPlayers = {};
  for (let id in players) {
    if (id === playerID) {
      publicPlayers[id] = players[id];
    } else {
      // hide hand from the other players and observers
      const { hand, ...player } = players[id];
      publicPlayers[id] = player;
    }
  }

  // 斜槓青年 is visible only to its owner while the card is live.
  const table = view.table.jobSlots.some(isSlashWildJobCard)
    ? {
      ...view.table,
      jobSlots: view.table.jobSlots.filter(
        (card) => !isSlashWildJobCard(card) || (
          ctx.gameover === undefined &&
          playerID === ctx.currentPlayer &&
          isLiveSlashWildJobCard(G, ctx.currentPlayer, card)
        ),
      ),
    }
    : view.table;

  // Telemetry is balance data for bots and debug mode only; players never receive it.
  const standard = view.standard && { ...view.standard };
  if (standard) {
    delete standard.telemetry;
    standard.log = publicHistory(standard.log);
  }

  return {
    ...view,
    table,
    ...(standard ? { standard } : {}),
    players: publicPlayers,
  };
}
