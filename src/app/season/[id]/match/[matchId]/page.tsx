"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { applyScoreEvent, type ScoreEvent } from "@/lib/season";
import type { Player } from "@/lib/types";
import type { Role } from "@/lib/server-auth";

export default function MatchPage({ params }: { params: { id: string; matchId: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <MatchInner params={params} />
    </Suspense>
  );
}

function MatchInner({ params }: { params: { id: string; matchId: string } }) {
  const { id, matchId } = params;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, teams, players, matches, matchEvents, matchLineups, loading, error: loadError } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatText, setChatText] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  const match = matches.find((m) => m.id === matchId);
  const team1 = teams.find((t) => t.id === match?.team1_id);
  const team2 = teams.find((t) => t.id === match?.team2_id);
  const events = useMemo(
    () => matchEvents.filter((e) => e.match_id === matchId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [matchEvents, matchId]
  );

  const editable =
    role.role === "admin" || (role.role === "captain" && (role.teamId === match?.team1_id || role.teamId === match?.team2_id));

  async function patchMatch(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/matches/${matchId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function postEvent(text: string) {
    await fetch(`/api/tournaments/${id}/matches/${matchId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, text }),
    });
  }

  async function startMatch() {
    await patchMatch({
      status: "live",
      innings: [{ team1_runs: 0, team2_runs: 0 }],
      current_inning: 1,
      current_half: "top",
      outs: 0,
      strikes: 0,
      balls: 0,
    });
    await postEvent("¡Comienza el partido!");
  }

  async function finishMatch() {
    await patchMatch({ status: "finished" });
    await postEvent("Partido finalizado.");
  }

  async function fireEvent(ev: ScoreEvent) {
    if (!match || !team1 || !team2) return;
    const { patch, eventText } = applyScoreEvent(match, ev, { team1: team1.name, team2: team2.name });
    await patchMatch(patch as unknown as Record<string, unknown>);
    if (eventText) await postEvent(eventText);
  }

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;
  if (!match || !team1 || !team2) return <p className="text-red-400">Partido no encontrado.</p>;

  const halfLabel = match.current_half === "top" ? "Alta" : "Baja";

  return (
    <main className="space-y-5">
      <header className="space-y-1">
        <a href={`/season/${id}${token ? `?t=${encodeURIComponent(token)}` : ""}`} className="text-xs text-white/50 hover:underline">
          ← Volver a la temporada
        </a>
        <h1 className="text-2xl font-black">
          {team1.name} <span className="text-white/40">vs</span> {team2.name}
        </h1>
        <p className="text-white/60 text-sm">
          {match.scheduled_date ?? "Sin fecha"} {match.scheduled_time ?? ""} ·{" "}
          {match.status === "finished" ? "Finalizado" : match.status === "live" ? "En vivo" : "Programado"}
        </p>
      </header>

      {error && <p className="text-red-400">{error}</p>}

      {/* Marcador */}
      <section className="card space-y-3 text-center">
        <div className="flex items-center justify-center gap-8">
          <div>
            <div className="text-sm text-white/60">{team1.name}</div>
            <div className="text-4xl font-black">{match.team1_score}</div>
          </div>
          <div className="text-white/30 text-xl">–</div>
          <div>
            <div className="text-sm text-white/60">{team2.name}</div>
            <div className="text-4xl font-black">{match.team2_score}</div>
          </div>
        </div>
        {match.status === "live" && (
          <p className="text-emerald-300 text-sm font-semibold">
            Entrada {match.current_inning} · {halfLabel} · {match.outs} outs · {match.balls}B-{match.strikes}S
          </p>
        )}
      </section>

      {/* Tabla de entradas */}
      {match.innings.length > 0 && (
        <section className="card overflow-x-auto">
          <table className="w-full text-sm text-center">
            <thead>
              <tr className="text-white/50">
                <th className="text-left pr-2">Equipo</th>
                {match.innings.map((_, i) => (
                  <th key={i} className={`px-2 ${match.status === "live" && i === match.current_inning - 1 ? "text-emerald-300" : ""}`}>
                    {i + 1}
                  </th>
                ))}
                <th className="px-2 font-bold">T</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="text-left pr-2 font-medium">{team1.name}</td>
                {match.innings.map((inn, i) => (
                  <td key={i} className="px-2">{inn.team1_runs ?? "–"}</td>
                ))}
                <td className="px-2 font-bold">{match.team1_score}</td>
              </tr>
              <tr>
                <td className="text-left pr-2 font-medium">{team2.name}</td>
                {match.innings.map((inn, i) => (
                  <td key={i} className="px-2">{inn.team2_runs ?? "–"}</td>
                ))}
                <td className="px-2 font-bold">{match.team2_score}</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}

      {/* Controles del scorekeeper */}
      {editable && match.status === "scheduled" && (
        <section className="card space-y-3">
          <LineupEditor
            tournamentId={id}
            matchId={matchId}
            token={token}
            team={team1}
            roster={players.filter((p) => p.team_id === team1.id)}
            lineup={matchLineups.filter((l) => l.match_id === matchId && l.team_id === team1.id)}
            canEdit={role.role === "admin" || (role.role === "captain" && role.teamId === team1.id)}
            ready={match.team1_ready}
          />
          <LineupEditor
            tournamentId={id}
            matchId={matchId}
            token={token}
            team={team2}
            roster={players.filter((p) => p.team_id === team2.id)}
            lineup={matchLineups.filter((l) => l.match_id === matchId && l.team_id === team2.id)}
            canEdit={role.role === "admin" || (role.role === "captain" && role.teamId === team2.id)}
            ready={match.team2_ready}
          />
          <button className="btn-primary" disabled={busy} onClick={startMatch}>
            Iniciar partido →
          </button>
        </section>
      )}

      {editable && match.status === "live" && (
        <section className="card space-y-3">
          <h2 className="font-bold">Anotar jugada</h2>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "run", team: 1 })}>
              +1 carrera {team1.name}
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "run", team: 2 })}>
              +1 carrera {team2.name}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "strike" })}>
              +1 Strike
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "ball" })}>
              +1 Bola
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "out" })}>
              +1 Out
            </button>
          </div>
          <button className="btn-primary" disabled={busy} onClick={finishMatch}>
            Finalizar partido
          </button>
        </section>
      )}

      {/* Play-by-play */}
      <section className="card space-y-3">
        <h2 className="font-bold">Jugada a jugada</h2>
        {editable && match.status !== "scheduled" && (
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              await postEvent(chatText.trim());
              setChatText("");
            }}
          >
            <input
              className="input"
              placeholder="Agregar comentario de la jugada…"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
            />
            <button className="btn-ghost shrink-0" type="submit">
              Publicar
            </button>
          </form>
        )}
        <ul className="space-y-1 text-sm max-h-[300px] overflow-y-auto">
          {events.length === 0 && <li className="text-white/50">Sin jugadas registradas todavía.</li>}
          {events.map((e) => (
            <li key={e.id} className="rounded bg-black/20 px-3 py-1.5">
              {e.text}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function LineupEditor({
  tournamentId,
  matchId,
  token,
  team,
  roster,
  lineup,
  canEdit,
  ready,
}: {
  tournamentId: string;
  matchId: string;
  token: string;
  team: { id: string; name: string };
  roster: Player[];
  lineup: { player_id: string; position: string; slot_order: number }[];
  canEdit: boolean;
  ready: boolean;
}) {
  const [order, setOrder] = useState<string[]>(
    [...lineup].sort((a, b) => a.slot_order - b.slot_order).map((l) => l.player_id)
  );
  const [busy, setBusy] = useState(false);

  async function save(markReady: boolean) {
    setBusy(true);
    try {
      await fetch(`/api/tournaments/${tournamentId}/matches/${matchId}/lineup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          teamId: team.id,
          ready: markReady,
          slots: order.map((playerId) => ({
            playerId,
            position: roster.find((p) => p.id === playerId)?.position ?? "Utility",
          })),
        }),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">
          Alineación · {team.name} {ready && <span className="text-emerald-300">✓ Listo</span>}
        </h3>
      </div>
      {canEdit ? (
        <>
          <ol className="space-y-1 text-sm">
            {order.map((pid, i) => (
              <li key={pid} className="flex items-center justify-between rounded bg-black/20 px-2 py-1">
                <span>
                  {i + 1}. {roster.find((p) => p.id === pid)?.name ?? "—"}
                </span>
                <button
                  className="text-red-300 hover:text-red-200 text-xs"
                  onClick={() => setOrder((o) => o.filter((x) => x !== pid))}
                >
                  quitar
                </button>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-1">
            {roster
              .filter((p) => !order.includes(p.id))
              .map((p) => (
                <button key={p.id} className="pill bg-white/10 hover:bg-white/20" onClick={() => setOrder((o) => [...o, p.id])}>
                  + {p.name}
                </button>
              ))}
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => save(false)}>
              Guardar
            </button>
            <button className="btn-primary" disabled={busy || order.length === 0} onClick={() => save(true)}>
              Guardar y marcar listo
            </button>
          </div>
        </>
      ) : (
        <ul className="text-sm text-white/70 space-y-0.5">
          {order.length === 0 && <li className="text-white/40">Alineación no definida todavía.</li>}
          {order.map((pid, i) => (
            <li key={pid}>
              {i + 1}. {roster.find((p) => p.id === pid)?.name ?? "—"}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
