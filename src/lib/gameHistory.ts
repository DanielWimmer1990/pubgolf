import { supabase } from "@/lib/supabase";
import { computeLeaderboard, type LeaderboardEntry } from "@/lib/scoring";
import type {
  Game,
  MinigameResult,
  Player,
  PointAdjustment,
  RoundDrink,
  RuleViolation,
} from "@/types/database";

export type GameHistorySummary = {
  game: Game;
  leaderboard: LeaderboardEntry[];
};

type GameRow = Game & {
  players: Player[];
  round_drinks: RoundDrink[];
  rule_violations: RuleViolation[];
  minigame_results: MinigameResult[];
  point_adjustments: PointAdjustment[];
};

/**
 * Fetches each game plus every row needed to compute its final leaderboard,
 * in one round trip via PostgREST's embedded-resource syntax (each related
 * table has a game_id foreign key, so Supabase can embed them directly).
 */
export async function fetchGameHistorySummaries(
  codes: string[]
): Promise<GameHistorySummary[]> {
  if (codes.length === 0) return [];

  const { data, error } = await supabase
    .from("games")
    .select(
      `*,
      players(*),
      round_drinks(*),
      rule_violations(*),
      minigame_results(*),
      point_adjustments(*)`
    )
    .in("code", codes);

  if (error) throw error;

  return ((data ?? []) as GameRow[]).map((row) => {
    const {
      players,
      round_drinks,
      rule_violations,
      minigame_results,
      point_adjustments,
      ...game
    } = row;
    return {
      game: game as Game,
      leaderboard: computeLeaderboard(
        players,
        round_drinks,
        rule_violations,
        minigame_results,
        point_adjustments
      ),
    };
  });
}
