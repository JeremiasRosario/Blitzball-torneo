"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { computeStandings } from "@/lib/season";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import type { Match } from "@/lib/types";
import type { Role } from "@/lib/server-auth";

export default function SeasonPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <SeasonInner params={params} />
    </Suspense>
  );
}

function SeasonInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, teams, matches, loading, error: loadError } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newMatch, setNewMatch] = useState({ team1Id: "", team2Id: "", date: "", time: "" });

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  const standings = useMemo(() => computeStandings(teams, matches), [teams, matches]);
  const teamName = (teamId: string) => teams.find((t) => t.id === teamId)?.name ?? "—";

  const sortedMatches = useMemo(
    () =>
      [...matches].sort((a, b) => {
        const da = a.scheduled_date ?? "9999-99-99";
        const db = b.scheduled_date ?? "9999-99-99";
        if (da !== db) return da < db ? -1 : 1;
        return (a.scheduled_time ?? "") < (b.scheduled_time ?? "") ? -1 : 1;
      }),
    [matches]
  );

  async function createMatch() {
    if (!newMatch.team1Id || !newMatch.team2Id) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/matches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminToken: token,
          team1Id: newMatch.team1Id,
          team2Id: newMatch.team2Id,
          scheduledDate: newMatch.date || null,
          scheduledTime: newMatch.time || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      setNewMatch({ team1Id: "", team2Id: "", date: "", time: "" });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function setFinalScore(m: Match, team1Score: number, team2Score: number) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/matches/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, team1_score: team1Score, team2_score: team2Score, status: "finished" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;
  if (tournament.phase !== "season")
    return (
      <main className="text-center space-y-2">
        <h1 className="text-2xl font-bold">{tournament.name}</h1>
        <p className="text-white/70">La temporada empieza cuando termina el draft.</p>
      </main>
    );

  const canEditMatch = (m: Match) =>
    role.role === "admin" || (role.role === "captain" && (role.teamId === m.team1_id || role.teamId === m.team2_id));

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="home" />
      </header>

      {error && <p className="text-red-400">{error}</p>}

      <section className="card space-y-3">
        <h2 className="font-bold">Tabla de posiciones</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-white/50 text-left">
                <th className="py-1 pr-2">Equipo</th>
                <th className="px-2 text-center">JJ</th>
                <th className="px-2 text-center">G</th>
                <th className="px-2 text-center">P</th>
                <th className="px-2 text-center">PCT</th>
                <th className="px-2 text-center">Dif.</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s) => (
                <tr key={s.team_id} className="border-t border-white/10">
                  <td className="py-1.5 pr-2 font-medium">{s.team_name}</td>
                  <td className="px-2 text-center">{s.played}</td>
                  <td className="px-2 text-center">{s.wins}</td>
                  <td className="px-2 text-center">{s.losses}</td>
                  <td className="px-2 text-center">{s.pct.toFixed(3)}</td>
                  <td className="px-2 text-center">{s.run_diff > 0 ? `+${s.run_diff}` : s.run_diff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {role.role === "admin" && (
        <section className="card space-y-3">
          <h2 className="font-bold">Programar partido</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Equipo 1</label>
              <select
                className="input"
                value={newMatch.team1Id}
                onChange={(e) => setNewMatch((s) => ({ ...s, team1Id: e.target.value }))}
              >
                <option value="">Selecciona…</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Equipo 2</label>
              <select
                className="input"
                value={newMatch.team2Id}
                onChange={(e) => setNewMatch((s) => ({ ...s, team2Id: e.target.value }))}
              >
                <option value="">Selecciona…</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fecha</label>
              <input
                type="date"
                className="input"
                value={newMatch.date}
                onChange={(e) => setNewMatch((s) => ({ ...s, date: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Hora</label>
              <input
                type="time"
                className="input"
                value={newMatch.time}
                onChange={(e) => setNewMatch((s) => ({ ...s, time: e.target.value }))}
              />
            </div>
          </div>
          <button className="btn-primary" disabled={busy} onClick={createMatch}>
            Programar →
          </button>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-bold">Calendario</h2>
        {sortedMatches.length === 0 && <p className="text-white/50 text-sm">Aún no hay partidos programados.</p>}
        <div className="grid gap-2">
          {sortedMatches.map((m) => (
            <MatchRow
              key={m.id}
              tournamentId={id}
              token={token}
              match={m}
              teamName={teamName}
              editable={canEditMatch(m)}
              busy={busy}
              onFinish={setFinalScore}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

function MatchRow({
  tournamentId,
  token,
  match,
  teamName,
  editable,
  busy,
  onFinish,
}: {
  tournamentId: string;
  token: string;
  match: Match;
  teamName: (id: string) => string;
  editable: boolean;
  busy: boolean;
  onFinish: (m: Match, s1: number, s2: number) => void;
}) {
  const [s1, setS1] = useState(String(match.team1_score));
  const [s2, setS2] = useState(String(match.team2_score));

  const statusLabel =
    match.status === "finished" ? "Finalizado" : match.status === "live" ? "En vivo" : "Programado";
  const matchHref = `/season/${tournamentId}/match/${match.id}${token ? `?t=${encodeURIComponent(token)}` : ""}`;

  return (
    <div className="card !p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <a href={matchHref} className="font-medium truncate hover:underline">
          {teamName(match.team1_id)} <span className="text-white/40">vs</span> {teamName(match.team2_id)}
        </a>
        <div className="text-[11px] text-white/50">
          {match.scheduled_date ?? "Sin fecha"} {match.scheduled_time ?? ""} ·{" "}
          <span className={match.status === "live" ? "text-emerald-300" : ""}>{statusLabel}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {match.status === "finished" ? (
          <span className="pill bg-white/10 text-white/80">
            {match.team1_score} – {match.team2_score}
          </span>
        ) : (
          <>
            {match.status === "live" && (
              <span className="pill bg-white/10 text-white/80">
                {match.team1_score} – {match.team2_score}
              </span>
            )}
            {editable && match.status === "scheduled" && (
              <>
                <input className="input !w-14 text-center" value={s1} onChange={(e) => setS1(e.target.value)} />
                <span className="text-white/40">–</span>
                <input className="input !w-14 text-center" value={s2} onChange={(e) => setS2(e.target.value)} />
                <button
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() => onFinish(match, Number(s1) || 0, Number(s2) || 0)}
                >
                  Cerrar sin jugar el vivo
                </button>
              </>
            )}
          </>
        )}
        <a href={matchHref} className="btn-ghost">
          {match.status === "live" ? "Anotar en vivo →" : "Ver partido →"}
        </a>
      </div>
    </div>
  );
}
