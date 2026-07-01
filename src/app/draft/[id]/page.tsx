"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTournament } from "@/lib/useTournament";
import {
  roundOfPick,
  draftOrderOfPick,
  totalRounds,
  totalPicks,
} from "@/lib/draft";
import type { Player } from "@/lib/types";

export default function DraftPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <DraftInner params={params} />
    </Suspense>
  );
}

function DraftInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, players, teams, loading } = useTournament(id);
  const [myTeamId, setMyTeamId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.role === "captain") setMyTeamId(d.teamId);
      })
      .catch(() => {});
  }, [id, token]);

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const numTeams = tournament?.num_teams ?? 4;
  const rosterSize = tournament?.roster_size ?? 6;
  const pick = tournament?.current_pick ?? 0;
  const round = pick > 0 ? roundOfPick(pick, numTeams) : 0;
  const expectedOrder = pick > 0 ? draftOrderOfPick(pick, numTeams) : 0;
  const rounds = totalRounds(rosterSize);
  const total = totalPicks(numTeams, rosterSize);

  const currentTeam = teams.find((t) => t.draft_order === expectedOrder) ?? null;
  const isMyTurn =
    tournament?.phase === "draft" && currentTeam != null && currentTeam.id === myTeamId;

  // Jugadores disponibles del tier actual
  const tierPool = useMemo(
    () =>
      players
        .filter((p) => !p.is_captain && p.team_id == null && p.tier === round)
        .sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0)),
    [players, round]
  );

  // Equipos con sus jugadores y total de overall
  const board = useMemo(() => {
    return [...teams]
      .sort((a, b) => a.draft_order - b.draft_order)
      .map((t) => {
        const roster = players
          .filter((p) => p.team_id === t.id)
          .sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0));
        const sum = (k: "overall" | "def" | "pit" | "bat") =>
          roster.reduce((s, p) => s + (p[k] ?? 0), 0);
        return {
          team: t,
          roster,
          totalOverall: sum("overall"),
          totalDef: sum("def"),
          totalPit: sum("pit"),
          totalBat: sum("bat"),
        };
      });
  }, [teams, players]);

  async function pickPlayer(p: Player) {
    if (!isMyTurn) return;
    setPicking(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/pick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftToken: token, playerId: p.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setPicking(false);
    }
  }

  if (loading) return <p>Cargando…</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  if (tournament.phase === "setup" || tournament.phase === "voting")
    return (
      <main className="text-center space-y-2">
        <h1 className="text-2xl font-bold">{tournament.name}</h1>
        <p className="text-white/70">El draft aún no empieza. Espera a que el organizador lo inicie.</p>
      </main>
    );

  const done = tournament.phase === "season";

  return (
    <main className="space-y-5">
      <header className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-black">{tournament.name}</h1>
          {!done ? (
            <p className="text-white/60 text-sm">
              Ronda {round}/{rounds} · Tier {round} · Pick {pick}/{total}
            </p>
          ) : (
            <p className="text-emerald-300 text-sm font-semibold">Draft finalizado ✓</p>
          )}
        </div>
        {myTeamId && (
          <span className="pill bg-emerald-500/20 text-emerald-300">
            Eres capitán: {teams.find((t) => t.id === myTeamId)?.name}
          </span>
        )}
      </header>

      {/* Turno */}
      {!done && (
        <div
          className={`card flex items-center justify-between ${
            isMyTurn ? "ring-2 ring-emerald-400 bg-emerald-500/10" : ""
          }`}
        >
          <div>
            <div className="text-xs uppercase tracking-wide text-white/50">Turno actual</div>
            <div className="text-lg font-bold">
              {currentTeam ? currentTeam.name : "—"}
              {isMyTurn && <span className="text-emerald-300"> · ¡Te toca!</span>}
            </div>
          </div>
          <div className="text-right text-sm text-white/60">
            Eligiendo del <strong>Tier {round}</strong>
            <br />
            {tierPool.length} disponibles
          </div>
        </div>
      )}

      {error && <p className="text-red-400">{error}</p>}

      {/* Pool del tier actual */}
      {!done && (
        <section className="space-y-2">
          <h2 className="font-bold">
            Jugadores del Tier {round}{" "}
            <span className="text-white/50 text-sm font-normal">
              (cada equipo se lleva uno por ronda — así quedan parejos)
            </span>
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {tierPool.map((p) => (
              <button
                key={p.id}
                disabled={!isMyTurn || picking}
                onClick={() => pickPlayer(p)}
                className={`card !p-3 flex items-center justify-between gap-2 text-left transition ${
                  isMyTurn
                    ? "hover:ring-2 hover:ring-emerald-400 cursor-pointer"
                    : "opacity-70 cursor-default"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{p.name}</div>
                  <div className="text-[11px] text-white/50">
                    🧤 {p.def ?? "—"} · ⚾ {p.pit ?? "—"} · 🏏 {p.bat ?? "—"}
                  </div>
                </div>
                <span className="pill bg-white/10 text-white/80 shrink-0">{p.overall ?? "—"}</span>
              </button>
            ))}
            {tierPool.length === 0 && (
              <p className="text-white/50 text-sm">No quedan jugadores en este tier.</p>
            )}
          </div>
        </section>
      )}

      {/* Tablero de equipos */}
      <section className="space-y-2">
        <h2 className="font-bold">Equipos</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {board.map(({ team, roster, totalOverall, totalDef, totalPit, totalBat }) => {
            const isTurn = !done && currentTeam?.id === team.id;
            return (
              <div
                key={team.id}
                className={`card !p-3 space-y-2 ${isTurn ? "ring-2 ring-emerald-400" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm truncate">{team.name}</div>
                  <span className="pill bg-emerald-500/15 text-emerald-300">
                    Σ {totalOverall.toFixed(0)}
                  </span>
                </div>
                <div className="flex gap-1 text-[11px]">
                  <span className="pill bg-white/5 text-white/60">🧤 {totalDef.toFixed(0)}</span>
                  <span className="pill bg-white/5 text-white/60">⚾ {totalPit.toFixed(0)}</span>
                  <span className="pill bg-white/5 text-white/60">🏏 {totalBat.toFixed(0)}</span>
                </div>
                <div className="text-xs text-white/40">#{team.draft_order} en el orden</div>
                <ul className="space-y-1">
                  {roster.map((p) => (
                    <li
                      key={p.id}
                      className="flex justify-between items-center rounded bg-black/20 px-2 py-1 text-sm"
                    >
                      <span className="truncate">
                        {p.is_captain && <span className="text-amber-300">★ </span>}
                        {p.name}
                      </span>
                      <span className="text-white/50 text-xs shrink-0">
                        {p.def ?? "—"}/{p.pit ?? "—"}/{p.bat ?? "—"} ·{" "}
                        <strong className="text-white/70">{p.overall ?? "—"}</strong>
                      </span>
                    </li>
                  ))}
                  {Array.from({ length: Math.max(0, rosterSize - roster.length) }).map((_, i) => (
                    <li
                      key={`empty-${i}`}
                      className="rounded border border-dashed border-white/10 px-2 py-1 text-xs text-white/30"
                    >
                      vacío
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {done && (
        <div className="card text-center space-y-3">
          <p className="text-emerald-300 font-bold text-lg">¡Equipos listos! ⚾</p>
          <p className="text-white/60 text-sm">
            La columna “Σ” muestra el overall total de cada equipo — mientras más parecidos, más
            equilibrado quedó el torneo.
          </p>
          <a
            href={`/season/${id}${token ? `?t=${encodeURIComponent(token)}` : ""}`}
            className="inline-block pill bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition"
          >
            Ir a la temporada →
          </a>
        </div>
      )}
    </main>
  );
}
