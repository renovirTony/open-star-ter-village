import { advanceStandard, beginStandardEvent, endStandardRound, resetStandardTurn } from './standard/engine';
import { standardChoice } from './standard/choiceStage';
import { MAX_PLAYERS, MIN_PLAYERS, roomSetupError } from './standard/config';
import { Game } from 'boardgame.io';
import { TurnOrder } from 'boardgame.io/core';
import { GameState } from './store/store';
import { setup, GameSetupData } from './core/setup';
import { PROJECT_CARD_SETS, isProjectCardSet } from './core/projectCardSet';
import { playerView } from './core/playerView';
import { action } from './core/stage/action/action';
import { playEventCard } from './core/handler/playEventCard';
import { removeEventCard } from './core/handler/removeEventCard';
import { passStartPlayerToken } from './core/handler/passStartPlayerToken';
import { PlayersSelector } from './store/slice/players';
import { settleProjects } from './core/handler/settleProjects';
import { scoreLeftoverActionTokens } from './core/handler/scoreLeftoverActionTokens';
import { refill } from './core/handler/refill';
import type { Ctx } from 'boardgame.io';
import { offerSlashWildJobCard, stripSlashWildJobCards } from './core/slashWildJob';

const isLastPlayerOfRound = (ctx: Pick<Ctx, 'playOrderPos' | 'numPlayers'>) =>
  ctx.playOrderPos === ctx.numPlayers - 1;

/**
 * Whether the current player has nothing left to do. Standard first works
 * through settlement, choices and draws, and reports 'ready' when they are done.
 */
const isTurnOver = (G: GameState, ctx: Ctx) =>
  G.standard
    ? G.standard.phase === 'ready'
    : PlayersSelector.getNumActionTokens(G.players, ctx.currentPlayer) === 0;

/**
 * The round is over once its last player's turn is ending: they ran out of AP
 * or pressed End Turn (endActionTurn/discardExcessJobCards set actionPhaseDone
 * for the last player instead of calling events.endTurn), and any 四大自由
 * discard is resolved. The phase endIf owns this so the last turn ends only
 * once, through EndPhase.
 */
const isRoundOver = (G: GameState, ctx: Ctx) =>
  isLastPlayerOfRound(ctx) &&
  G.table.fourFreedomsPendingDiscards.length === 0 &&
  (isTurnOver(G, ctx) || (!G.standard && G.table.actionPhaseDone));

export const OpenStarTerVillage: Game<GameState, Record<string, unknown>, GameSetupData> = {
  name: 'OpenStarTerVillage',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  // boardgame.io checks min/maxPlayers only on /create; this also covers playAgain
  // and socket sync, which passes a client's raw (possibly fractional) numPlayers.
  validateSetupData: (setupData, numPlayers) => {
    const projectCardSet = setupData?.projectCardSet;
    if (projectCardSet !== undefined && !isProjectCardSet(projectCardSet)) {
      return `projectCardSet must be one of ${PROJECT_CARD_SETS.join(', ')}`;
    }
    return roomSetupError(setupData, numPlayers);
  },
  setup: setup,
  /**
   * One self-restarting phase per round. CUSTOM_FROM reads G.playOrder only
   * when a phase begins, so ending the phase after the last player's turn is
   * what lets passStartPlayerToken's optional rotation take effect. boardgame.io's
   * EndPhase runs that turn's onEnd (rotation included) before the next phase
   * reads G.playOrder.
   */
  phases: {
    round: {
      start: true,
      next: 'round',
      endIf: ({ G, ctx }) => isRoundOver(G, ctx),
    },
  },
  turn: {
    // Read at each round phase's start; ctx.playOrder is read-only in hooks.
    order: TurnOrder.CUSTOM_FROM('playOrder'),
    onBegin: (context) => {
      const { G, ctx } = context;
      // The final event queues endGame in onEnd. boardgame.io can begin the
      // next turn before that event flushes, when the event deck is empty.
      if (G.standard && G.decks.events.drawPile.length === 0 && !G.table.eventSlot) return;
      if (ctx.playOrderPos === 0 && G.decks.events.drawPile.length > 0) {
        playEventCard(context);
        beginStandardEvent(G, context.random);
      }
      // 斜槓青年 (marked games only): after the round event is in play, deal
      // the entitled current player their per-turn wild job card.
      offerSlashWildJobCard(context);
      advanceStandard(context);
    },
    onMove: advanceStandard,
    /**
     * send current player to action stage.
     * Do not set maxMoves as action points because following reasons
     *  1. Max moves capped all stage moves. i.e. 3 maxMoves means sum(moves in action/settle/discards/refill) <= 3
     *  2. Each move costs one and no dynamic cost can be set. i.e. createProject should cost `2` action points
     *  3. maxMoves cannot update after game starts. i.e. maxMoves cannot change when user has more than 3 action points
     * Solution: validate them in each move. return INVALID_MOVE when action points is not enough
     */
    activePlayers: {
      currentPlayer: {
        stage: 'action',
      },
    },
    stages: {
      action,
      standardChoice,
    },
    endIf: ({ G, ctx }) => {
      // The round phase ends the last player's turn (see isRoundOver).
      if (isLastPlayerOfRound(ctx)) return undefined;
      return isTurnOver(G, ctx) || undefined;
    },
    onEnd: (context) => {
      const { G, ctx } = context;
      // Expire the unused 斜槓青年 card and its entitlement before settling/refilling.
      stripSlashWildJobCards(G, ctx.currentPlayer);
      // Standard already settled and refilled this turn (see advanceStandard).
      if (!G.standard) settleProjects(context);
      scoreLeftoverActionTokens(context);
      if (G.standard) resetStandardTurn(G, ctx.currentPlayer);
      else refill(context);
      if (isLastPlayerOfRound(ctx)) {
        if (G.standard) {
          endStandardRound(G);
          if (G.table.eventSlot?.type === 'last_round') G.standard.finishedAt = Date.now();
        }
        removeEventCard(context);
        G.table.actionPhaseDone = false;

        passStartPlayerToken(context);
      }
      stripSlashWildJobCards(G, ctx.currentPlayer);
    },
  },
  onEnd: ({ G, ctx }) => {
    // Direct game end can skip the turn's onEnd hook.
    stripSlashWildJobCards(G, ctx.currentPlayer);
  },
  playerView,
};
