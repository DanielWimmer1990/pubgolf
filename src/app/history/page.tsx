"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PlayerAvatar } from "@/components/game/PlayerAvatar";
import { getRecentGames, type RecentGame } from "@/lib/recentGames";
import {
  fetchGameHistorySummaries,
  type GameHistorySummary,
} from "@/lib/gameHistory";
import type { GameStatus } from "@/types/database";

const STATUS_LABEL: Record<GameStatus, string> = {
  lobby: "Lobby",
  in_progress: "Läuft",
  finished: "Beendet",
};

const STATUS_CLASS: Record<GameStatus, string> = {
  lobby: "text-muted-foreground",
  in_progress: "text-emerald-500",
  finished: "text-muted-foreground",
};

type HistoryEntry = {
  recent: RecentGame;
  summary: GameHistorySummary | null;
};

export default function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const recentGames = getRecentGames();
    let cancelled = false;
    // fetchGameHistorySummaries resolves to [] immediately (no network
    // call) when there's nothing to look up, so the empty-history case
    // falls out of the same .then() below instead of a separate branch.
    fetchGameHistorySummaries(recentGames.map((g) => g.code))
      .then((summaries) => {
        if (cancelled) return;
        const byCode = new Map(summaries.map((s) => [s.game.code, s]));
        setEntries(
          recentGames.map((recent) => ({
            recent,
            summary: byCode.get(recent.code) ?? null,
          }))
        );
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setLoadError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1">
          <Link
            href="/"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Startseite
          </Link>
          <h1 className="font-heading text-3xl font-bold">Spielverlauf</h1>
          <p className="text-sm text-muted-foreground">
            Deine letzten Pubgolf-Runden auf diesem Gerät.
          </p>
        </div>

        {loadError && (
          <p className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-muted-foreground">
            Verlauf konnte nicht geladen werden. Bitte nochmal versuchen.
          </p>
        )}

        {!loadError && entries === null && (
          <p className="text-center text-sm text-muted-foreground">Lädt…</p>
        )}

        {!loadError && entries?.length === 0 && (
          <p className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-muted-foreground">
            Noch keine Spiele auf diesem Gerät.
          </p>
        )}

        {entries && entries.length > 0 && (
          <ul className="space-y-2">
            {entries.map(({ recent, summary }) => {
              const status = summary?.game.status;
              const winner =
                status === "finished" ? summary?.leaderboard[0] : null;
              return (
                <li key={recent.code}>
                  <Link
                    href={`/game/${recent.code}`}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xl hover:bg-white/10"
                  >
                    {winner ? (
                      <PlayerAvatar
                        name={winner.player.name}
                        color={winner.player.color}
                        avatarEmoji={winner.player.avatar_emoji}
                        size="sm"
                      />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-white/20 text-sm text-muted-foreground">
                        ⛳
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {recent.name || recent.code}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {winner
                          ? `🏆 ${winner.player.name} (${
                              winner.total > 0 ? "+" : ""
                            }${winner.total})`
                          : status
                          ? STATUS_LABEL[status]
                          : "Nicht mehr verfügbar"}
                      </p>
                    </div>
                    {status && !winner && (
                      <span className={`shrink-0 text-xs ${STATUS_CLASS[status]}`}>
                        {STATUS_LABEL[status]}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
