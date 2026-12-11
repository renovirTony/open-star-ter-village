/**
 * Which project-card deck a match deals. The host picks it when creating the
 * room; it lives in the match's setupData, so a rematch deals the same deck.
 *
 * - v1: the original printed cards (projects.json).
 * - v2: the 2026 revision (projects-v2.json), still being playtested. It has
 *   no project types, because the revision drops them.
 *
 * Kept free of card data so the lobby can import it without bundling decks.
 */
export const PROJECT_CARD_SETS = ['v1', 'v2'] as const;
export type ProjectCardSet = (typeof PROJECT_CARD_SETS)[number];

/** Matches created without a choice, including every match created before v2 existed. */
export const DEFAULT_PROJECT_CARD_SET: ProjectCardSet = 'v1';

export function isProjectCardSet(value: unknown): value is ProjectCardSet {
  return (PROJECT_CARD_SETS as readonly unknown[]).includes(value);
}
