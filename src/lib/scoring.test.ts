import { describe, expect, it } from "vitest";
import {
  computeDefaultScoringTable,
  computeLeaderboard,
  computePointsForSips,
  diffLabel,
} from "@/lib/scoring";
import type {
  MinigameResult,
  Player,
  PointAdjustment,
  RoundDrink,
  RuleViolation,
} from "@/types/database";

// This mirrors fn_calc_round_drink_points() in supabase-migration-008-simplify-scoring.sql —
// keep both in sync if either changes.
function dbTriggerPoints(sips: number, par: number, over: number, under: number): number {
  const diff = sips - par;
  if (diff === 0) return 0;
  return diff > 0 ? diff * over : -diff * under;
}

describe("computePointsForSips", () => {
  const table = computeDefaultScoringTable();

  it("awards 0 points exactly at PAR", () => {
    expect(computePointsForSips(3, 3, table)).toBe(0);
  });

  it("awards plus points per sip over PAR", () => {
    expect(computePointsForSips(5, 3, table)).toBe(4); // 2 over * 2 points
  });

  it("awards minus points per sip under PAR", () => {
    expect(computePointsForSips(1, 3, table)).toBe(-4); // 2 under * -2 points
  });

  it("matches the DB trigger for a range of diffs", () => {
    const over = table.rows.find((r) => r.diff === 1)!.points;
    const under = table.rows.find((r) => r.diff === -1)!.points;
    for (let par = 1; par <= 6; par++) {
      for (let sips = 1; sips <= 10; sips++) {
        expect(computePointsForSips(sips, par, table)).toBe(
          dbTriggerPoints(sips, par, over, under)
        );
      }
    }
  });

  it("falls back to 0 for a missing scoring row", () => {
    expect(computePointsForSips(5, 3, { rows: [{ diff: 0, points: 0 }] })).toBe(0);
  });
});

describe("diffLabel", () => {
  it("labels PAR, over, and under", () => {
    expect(diffLabel(0)).toBe("Genau PAR");
    expect(diffLabel(2)).toBe("2 über PAR");
    expect(diffLabel(-2)).toBe("2 unter PAR");
  });
});

function player(id: string): Player {
  return {
    id,
    created_at: "",
    game_id: "game-1",
    device_token: id,
    name: id,
    color: "#000",
    avatar_emoji: null,
    turn_order: 0,
    is_host: false,
  };
}

describe("computeLeaderboard", () => {
  it("sums every point source and sorts lowest total first", () => {
    const players = [player("a"), player("b")];
    const roundDrinks: RoundDrink[] = [
      {
        id: "rd1",
        round_id: "r1",
        game_id: "game-1",
        player_id: "a",
        sips: 1,
        points: -2,
        reported_at: null,
      },
      {
        id: "rd2",
        round_id: "r1",
        game_id: "game-1",
        player_id: "b",
        sips: 5,
        points: 4,
        reported_at: null,
      },
    ];
    const ruleViolations: RuleViolation[] = [
      {
        id: "rv1",
        created_at: "",
        game_id: "game-1",
        rule_id: "rule-1",
        round_id: "r1",
        violator_player_id: "b",
        reported_by_player_id: "a",
        points_applied: 2,
      },
    ];
    const minigameResults: MinigameResult[] = [
      {
        id: "mr1",
        created_at: "",
        game_id: "game-1",
        round_id: "r1",
        player_id: "a",
        outcome: "winner",
        points_applied: -1,
        recorded_by_player_id: "a",
      },
    ];
    const pointAdjustments: PointAdjustment[] = [
      {
        id: "pa1",
        created_at: "",
        game_id: "game-1",
        round_id: "r1",
        player_id: "b",
        label: "bonus",
        points: 1,
        created_by_player_id: "a",
      },
    ];

    const leaderboard = computeLeaderboard(
      players,
      roundDrinks,
      ruleViolations,
      minigameResults,
      pointAdjustments
    );

    // a: -2 (sip) + -1 (minigame) = -3
    // b: 4 (sip) + 2 (violation) + 1 (adjustment) = 7
    expect(leaderboard).toEqual([
      { player: players[0], total: -3 },
      { player: players[1], total: 7 },
    ]);
  });

  it("gives every player a 0 total when nothing is scored yet", () => {
    const players = [player("a"), player("b")];
    expect(computeLeaderboard(players, [], [], [], [])).toEqual([
      { player: players[0], total: 0 },
      { player: players[1], total: 0 },
    ]);
  });

  it("ignores round_drinks with sips not yet reported (points null)", () => {
    const players = [player("a")];
    const roundDrinks: RoundDrink[] = [
      {
        id: "rd1",
        round_id: "r1",
        game_id: "game-1",
        player_id: "a",
        sips: null,
        points: null,
        reported_at: null,
      },
    ];
    expect(computeLeaderboard(players, roundDrinks, [], [], [])).toEqual([
      { player: players[0], total: 0 },
    ]);
  });
});
