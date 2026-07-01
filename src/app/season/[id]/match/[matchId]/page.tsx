"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import type { ScoreEvent } from "@/lib/season";
import { CodeEntry } from "@/components/SeasonNav";
import { PLAYER_POSITIONS, type Player } from "@/lib/types";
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
  const { tournament, teams, players, matches, matchEvents, matchLineups, loading, error: loadError, refresh } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatText, setChatText] = useState("");
  const [editingBase, setEditingBase] = useState<1 | 2 | 3 | null>(null);
  const [pitcherPick, setPitcherPick] = useState<string>("");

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
  const team1Lineup = useMemo(
    () => matchLineups.filter((l) => l.match_id === matchId && l.team_id === match?.team1_id).sort((a, b) => a.slot_order - b.slot_order),
    [matchLineups, matchId, match?.team1_id]
  );
  const team2Lineup = useMemo(
    () => matchLineups.filter((l) => l.match_id === matchId && l.team_id === match?.team2_id).sort((a, b) => a.slot_order - b.slot_order),
    [matchLineups, matchId, match?.team2_id]
  );

  const editable =
    role.role === "admin" || (role.role === "captain" && (role.teamId === match?.team1_id || role.teamId === match?.team2_id));

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  async function callApi(path: string, body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/matches/${matchId}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      refresh();
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function postComment(text: string) {
    await fetch(`/api/tournaments/${id}/matches/${matchId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, text }),
    });
    refresh();
  }

  const startMatch = () => callApi("/start", {});
  const finishMatch = async () => {
    await fetch(`/api/tournaments/${id}/matches/${matchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, status: "finished" }),
    });
    await postComment("Partido finalizado.");
    refresh();
  };
  const fireEvent = (event: ScoreEvent) => callApi("/play", { event });
  const changePitcher = async (teamId: string, playerId: string) => {
    const ok = await callApi("/pitcher", { teamId, playerId });
    if (ok) setPitcherPick("");
  };

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;
  if (!match || !team1 || !team2) return <p className="text-red-400">Partido no encontrado.</p>;

  const halfLabel = match.current_half === "top" ? "Alta" : "Baja";
  const battingTeamNum: 1 | 2 = match.current_half === "top" ? 1 : 2;
  const battingTeamName = battingTeamNum === 1 ? team1.name : team2.name;
  const battingLineup = battingTeamNum === 1 ? team1Lineup : team2Lineup;
  const battingRoster = players.filter((p) => p.team_id === (battingTeamNum === 1 ? team1.id : team2.id));
  const currentBatterSlot =
    battingLineup.length > 0
      ? battingLineup[(battingTeamNum === 1 ? match.team1_batter_idx : match.team2_batter_idx) % battingLineup.length]
      : null;
  const currentBatter = currentBatterSlot ? playerById.get(currentBatterSlot.player_id) : null;
  const defendingPitcherId = battingTeamNum === 1 ? match.team2_pitcher_id : match.team1_pitcher_id;
  const currentPitcher = defendingPitcherId ? playerById.get(defendingPitcherId) : null;
  const defendingTeam = battingTeamNum === 1 ? team2 : team1;
  const defendingRoster = players.filter((p) => p.team_id === defendingTeam.id);

  return (
    <main className="space-y-5">
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <a href={`/season/${id}${token ? `?t=${encodeURIComponent(token)}` : ""}`} className="text-xs text-white/50 hover:underline">
            ← Volver a la temporada
          </a>
          {!editable && <CodeEntry />}
        </div>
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
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <BaseDiamond
              first={match.on_first ? playerById.get(match.on_first) ?? null : null}
              second={match.on_second ? playerById.get(match.on_second) ?? null : null}
              third={match.on_third ? playerById.get(match.on_third) ?? null : null}
              editable={editable}
              editingBase={editingBase}
              onEdit={setEditingBase}
            />
            <div className="space-y-1">
              <p className="text-emerald-300 text-sm font-semibold">
                Entrada {match.current_inning} · {halfLabel}
              </p>
              <p className="text-white/70 text-sm">
                {match.outs} out{match.outs === 1 ? "" : "s"} · {match.balls} bola{match.balls === 1 ? "" : "s"} ·{" "}
                {match.strikes} strike{match.strikes === 1 ? "" : "s"}
              </p>
              <p className="text-white/70 text-sm">
                Bateando: <strong>{currentBatter ? `${currentBatter.name}${currentBatter.number ? ` (#${currentBatter.number})` : ""}` : "—"}</strong>
              </p>
              <p className="text-white/70 text-sm">
                Pitcheando: <strong>{currentPitcher?.name ?? "—"}</strong>
                {editable && (
                  <span className="ml-2">
                    <select
                      className="input !inline-block !w-auto !py-0.5 !px-1.5 text-xs"
                      value={pitcherPick}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPitcherPick(v);
                        if (v) changePitcher(defendingTeam.id, v);
                      }}
                    >
                      <option value="">Cambiar pitcher…</option>
                      {defendingRoster.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </span>
                )}
              </p>
            </div>
          </div>
        )}
        {editingBase && (
          <div className="text-xs text-white/60 flex flex-wrap items-center justify-center gap-1.5">
            <span>Corredor en {editingBase}ra base:</span>
            <button className="pill bg-white/10 hover:bg-white/20" onClick={() => { fireEvent({ type: "setBase", base: editingBase, playerId: null }); setEditingBase(null); }}>
              vaciar
            </button>
            {battingRoster.map((p) => (
              <button
                key={p.id}
                className="pill bg-white/10 hover:bg-white/20"
                onClick={() => { fireEvent({ type: "setBase", base: editingBase, playerId: p.id }); setEditingBase(null); }}
              >
                {p.name}
              </button>
            ))}
            <button className="text-white/40 hover:text-white/70" onClick={() => setEditingBase(null)}>cancelar</button>
          </div>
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
            lineup={team1Lineup}
            canEdit={role.role === "admin" || (role.role === "captain" && role.teamId === team1.id)}
            ready={match.team1_ready}
            onSaved={refresh}
          />
          <LineupEditor
            tournamentId={id}
            matchId={matchId}
            token={token}
            team={team2}
            roster={players.filter((p) => p.team_id === team2.id)}
            lineup={team2Lineup}
            canEdit={role.role === "admin" || (role.role === "captain" && role.teamId === team2.id)}
            ready={match.team2_ready}
            onSaved={refresh}
          />
          <button className="btn-primary" disabled={busy} onClick={startMatch}>
            Iniciar partido →
          </button>
        </section>
      )}

      {editable && match.status === "live" && (
        <section className="card space-y-3">
          <h2 className="font-bold">Anotar jugada · bateando {battingTeamName}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "single" })}>
              Sencillo
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "double" })}>
              Doble
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "triple" })}>
              Triple
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "homerun" })}>
              Home Run
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "walk" })}>
              Base x bolas
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "strike" })}>
              +1 Strike
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "ball" })}>
              +1 Bola
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => fireEvent({ type: "out" })}>
              Out
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <button
              className="text-white/40 hover:text-white/70 text-xs"
              disabled={busy}
              onClick={() => fireEvent({ type: "clearBases" })}
            >
              Vaciar bases (corrección)
            </button>
            <button className="btn-primary" disabled={busy} onClick={finishMatch}>
              Finalizar partido
            </button>
          </div>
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
              await postComment(chatText.trim());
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

function BaseDiamond({
  first,
  second,
  third,
  editable,
  editingBase,
  onEdit,
}: {
  first: Player | null;
  second: Player | null;
  third: Player | null;
  editable: boolean;
  editingBase: 1 | 2 | 3 | null;
  onEdit: (base: 1 | 2 | 3 | null) => void;
}) {
  const label = (p: Player | null) => (p ? p.number ?? p.name.slice(0, 2).toUpperCase() : "");

  const base = (player: Player | null, baseNum: 1 | 2 | 3, pos: string) => (
    <button
      type="button"
      disabled={!editable}
      onClick={() => onEdit(editingBase === baseNum ? null : baseNum)}
      title={player ? player.name : `${baseNum}ra base vacía`}
      className={`absolute w-6 h-6 -ml-3 -mt-3 rotate-45 rounded-sm flex items-center justify-center text-[8px] font-bold ${pos} ${
        player ? "bg-emerald-400 text-emerald-950" : "bg-white/10 border border-white/30 text-transparent"
      } ${editable ? "cursor-pointer hover:ring-2 hover:ring-emerald-300" : "cursor-default"} ${
        editingBase === baseNum ? "ring-2 ring-white" : ""
      }`}
    >
      <span className="-rotate-45">{label(player)}</span>
    </button>
  );

  return (
    <div className="relative w-20 h-20 shrink-0">
      <div className="absolute inset-2 border-2 border-white/20 rotate-45" />
      {base(second, 2, "left-1/2 top-0")}
      {base(first, 1, "right-0 top-1/2")}
      {base(third, 3, "left-0 top-1/2")}
      <div className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 w-4 h-4 rotate-45 rounded-sm bg-white/20 border border-white/40" title="Home" />
    </div>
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
  onSaved,
}: {
  tournamentId: string;
  matchId: string;
  token: string;
  team: { id: string; name: string };
  roster: Player[];
  lineup: { player_id: string; position: string; slot_order: number }[];
  canEdit: boolean;
  ready: boolean;
  onSaved: () => void;
}) {
  const [order, setOrder] = useState<string[]>(
    [...lineup].sort((a, b) => a.slot_order - b.slot_order).map((l) => l.player_id)
  );
  const [positions, setPositions] = useState<Record<string, string>>(() =>
    Object.fromEntries(lineup.map((l) => [l.player_id, l.position]))
  );
  const [busy, setBusy] = useState(false);

  const pitcherCount = order.filter((pid) => positions[pid] === "Pitcher").length;

  function addPlayer(p: Player) {
    setOrder((o) => [...o, p.id]);
    setPositions((pos) => ({ ...pos, [p.id]: pos[p.id] ?? p.position ?? PLAYER_POSITIONS[0] }));
  }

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
            position: positions[playerId] ?? PLAYER_POSITIONS[0],
          })),
        }),
      });
      onSaved();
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
              <li key={pid} className="flex items-center justify-between gap-2 rounded bg-black/20 px-2 py-1">
                <span className="truncate">
                  {i + 1}. {roster.find((p) => p.id === pid)?.name ?? "—"}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    className="input !w-auto !py-0.5 !px-1.5 text-xs"
                    value={positions[pid] ?? ""}
                    onChange={(e) => setPositions((pos) => ({ ...pos, [pid]: e.target.value }))}
                  >
                    {PLAYER_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                  <button
                    className="text-red-300 hover:text-red-200 text-xs"
                    onClick={() => setOrder((o) => o.filter((x) => x !== pid))}
                  >
                    quitar
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-1">
            {roster
              .filter((p) => !order.includes(p.id))
              .map((p) => (
                <button key={p.id} className="pill bg-white/10 hover:bg-white/20" onClick={() => addPlayer(p)}>
                  + {p.name}
                </button>
              ))}
          </div>
          {order.length > 0 && pitcherCount !== 1 && (
            <p className="text-amber-300 text-xs">
              {pitcherCount === 0 ? "Falta marcar un Pitcher en la alineación." : "Solo puede haber un Pitcher marcado."}
            </p>
          )}
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => save(false)}>
              Guardar
            </button>
            <button className="btn-primary" disabled={busy || order.length === 0 || pitcherCount !== 1} onClick={() => save(true)}>
              Guardar y marcar listo
            </button>
          </div>
        </>
      ) : (
        <ul className="text-sm text-white/70 space-y-0.5">
          {order.length === 0 && <li className="text-white/40">Alineación no definida todavía.</li>}
          {order.map((pid, i) => (
            <li key={pid}>
              {i + 1}. {roster.find((p) => p.id === pid)?.name ?? "—"} · {positions[pid] ?? "—"}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
