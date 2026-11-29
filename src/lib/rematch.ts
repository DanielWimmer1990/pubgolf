import { supabase } from "@/lib/supabase";
import { generateUniqueGameCode } from "@/lib/gameCode";
import { getOrCreateDeviceToken, savePlayerId } from "@/lib/deviceIdentity";
import { trackRecentGame } from "@/lib/recentGames";
import type { Game, Player } from "@/types/database";

/**
 * Clones a finished game's settings (scoring table, drink, penalties,
 * presentation toggles) into a brand-new lobby and seats the calling host
 * there fresh — saves re-configuring everything for a rematch. Other
 * players rejoin normally via the new code; nothing about their identity
 * carries over automatically, to avoid name/color/avatar conflicts with
 * whoever else joins first.
 */
export async function createRematchGame(
  game: Game,
  host: Player
): Promise<string> {
  const newCode = await generateUniqueGameCode();

  const { data: newGame, error: gameError } = await supabase
    .from("games")
    .insert({
      code: newCode,
      name: game.name,
      status: "lobby",
      scoring_table: game.scoring_table,
      current_round_number: 0,
      default_drink: game.default_drink,
      default_rule_points: game.default_rule_points,
      default_minigame_points_winner: game.default_minigame_points_winner,
      default_minigame_points_loser: game.default_minigame_points_loser,
      show_final_presentation: game.show_final_presentation,
      show_live_leaderboard: game.show_live_leaderboard,
      hide_leaderboard_final_round: game.hide_leaderboard_final_round,
      penalty_types: game.penalty_types,
    })
    .select()
    .single();
  if (gameError || !newGame) {
    throw gameError ?? new Error("Spiel konnte nicht erstellt werden.");
  }

  const deviceToken = getOrCreateDeviceToken(newCode);
  const { data: player, error: playerError } = await supabase
    .from("players")
    .insert({
      game_id: newGame.id,
      device_token: deviceToken,
      name: host.name,
      color: host.color,
      avatar_emoji: host.avatar_emoji,
      turn_order: 0,
      is_host: true,
    })
    .select()
    .single();
  if (playerError || !player) {
    throw playerError ?? new Error("Spieler konnte nicht erstellt werden.");
  }

  savePlayerId(newCode, player.id);
  trackRecentGame(newCode, game.name);
  return newCode;
}
