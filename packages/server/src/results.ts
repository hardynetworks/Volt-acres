import { VA, type Farm } from '@volt/rules';

/** One visit to a farm, as sent to the launcher. Schema documented in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1;
  matchId: string;
  game: string;
  ranked: false;
  ladder: null;
  tableName: string;
  rules: { farmId: string };
  startedAt: string;
  endedAt: string;
  endReason: string;
  rounds: number;
  seed: number;
  seats: SeatResult[];
}
export interface SeatResult {
  seat: number; playerId: string; displayName: string; bot: false; botLevel: null;
  /** Co-op: everyone shares place 1. */
  place: 1;
  finalCash: number; timedOutTurns: 0; leftEarly: false;
  stats: Record<string, number>;
}
export interface Worker { id: string; name: string; joinedAt: number; ms: number; harvests: number; coins: number }

/**
 * Co-op and never rated. Everyone gets what they did this session. Farm level and totals go only to the
 * farm's owner, so helping on a big farm for a minute doesn't put a guest at the top of the board.
 */
export function buildResult(o: { matchId: string; game: string; farmId: string; ownerId: string; name: string; state: Farm; startedAt: number; workers: Worker[] }): MatchResult {
  const all = VA.farmStats(o.state);
  return {
    schema: 1, matchId: o.matchId, game: o.game, ranked: false, ladder: null, tableName: o.name, rules: { farmId: o.farmId },
    startedAt: new Date(o.startedAt).toISOString(), endedAt: new Date().toISOString(), endReason: 'The farm was saved.', rounds: 1, seed: 0,
    seats: o.workers.map((w, i) => {
      const mine = w.id === o.ownerId;
      return {
        seat: i, playerId: w.id, displayName: w.name, bot: false, botLevel: null, place: 1, finalCash: Math.round(w.coins), timedOutTurns: 0, leftEarly: false,
        stats: { won: 1, harvests: w.harvests, coinsEarned: Math.round(w.coins), ...(mine ? all : { helped: 1 }) },
      };
    }),
  };
}
