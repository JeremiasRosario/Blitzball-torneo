"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import {
  fewestRunsAllowed,
  topByAverage,
  topByField,
  topPitching,
  type Leader,
} from "@/lib/season";

export default function StatsPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <StatsInner params={params} />
    </Suspense>
  );
}

function StatsInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, teams, players, loading, error: loadError } = useSeason(id);
  const [teamFilter, setTeamFilter] = useState("");

  const teamName = (teamId: string | null) => teams.find((t) => t.id === teamId)?.name ?? "—";

  const filtered = teamFilter ? players.filter((p) => p.team_id === teamFilter) : players;

  const offensive = useMemo(
    () => [...filtered].filter((p) => p.team_id).sort((a, b) => b.hits - a.hits || b.home_runs - a.home_runs),
    [filtered]
  );
  const pitching = useMemo(
    () =>
      [...filtered]
        .filter((p) => p.team_id && (p.pitches_thrown > 0 || p.innings_pitched > 0))
        .sort((a, b) => b.strikeouts_pitched - a.strikeouts_pitched),
    [filtered]
  );

  const leaders = useMemo(
    () => ({
      avg: topByAverage(players, teams),
      hr: topByField(players, teams, "home_runs"),
      rbi: topByField(players, teams, "rbis"),
      runs: topByField(players, teams, "runs"),
      k: topPitching(players, teams, "strikeouts_pitched"),
      ip: topPitching(players, teams, "innings_pitched"),
      era: fewestRunsAllowed(players, teams),
    }),
    [players, teams]
  );

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="stats" />
      </header>

      <section className="space-y-2">
        <h2 className="font-bold">Líderes</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <LeaderCard title="Promedio de bateo" leaders={leaders.avg} format={(v) => v.toFixed(3)} />
          <LeaderCard title="Home Runs" leaders={leaders.hr} format={(v) => String(v)} />
          <LeaderCard title="RBI" leaders={leaders.rbi} format={(v) => String(v)} />
          <LeaderCard title="Carreras anotadas" leaders={leaders.runs} format={(v) => String(v)} />
          <LeaderCard title="Ponches lanzados" leaders={leaders.k} format={(v) => String(v)} />
          <LeaderCard title="Entradas lanzadas" leaders={leaders.ip} format={(v) => v.toFixed(1)} />
          <LeaderCard title="Menos carreras permitidas (por entrada)" leaders={leaders.era} format={(v) => v.toFixed(2)} />
        </div>
      </section>

      <div>
        <label className="label">Filtrar por equipo</label>
        <select className="input max-w-xs" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="">Todos los equipos</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      <section className="card space-y-2 overflow-x-auto">
        <h2 className="font-bold">Stats ofensivas</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-white/50 text-left">
              <th className="py-1 pr-2">Jugador</th>
              <th className="px-2">Equipo</th>
              <th className="px-2">Posición</th>
              <th className="px-2 text-center">TB</th>
              <th className="px-2 text-center">H</th>
              <th className="px-2 text-center">HR</th>
              <th className="px-2 text-center">RBI</th>
              <th className="px-2 text-center">C</th>
              <th className="px-2 text-center">K</th>
              <th className="px-2 text-center">AVG</th>
            </tr>
          </thead>
          <tbody>
            {offensive.map((p) => (
              <tr key={p.id} className="border-t border-white/10">
                <td className="py-1.5 pr-2 font-medium">{p.name}</td>
                <td className="px-2 text-white/60">{teamName(p.team_id)}</td>
                <td className="px-2 text-white/50">{p.position ?? "—"}</td>
                <td className="px-2 text-center">{p.at_bats}</td>
                <td className="px-2 text-center">{p.hits}</td>
                <td className="px-2 text-center">{p.home_runs}</td>
                <td className="px-2 text-center">{p.rbis}</td>
                <td className="px-2 text-center">{p.runs}</td>
                <td className="px-2 text-center">{p.strikeouts}</td>
                <td className="px-2 text-center">{p.at_bats > 0 ? (p.hits / p.at_bats).toFixed(3) : "—"}</td>
              </tr>
            ))}
            {offensive.length === 0 && (
              <tr><td colSpan={10} className="py-3 text-center text-white/50">Sin stats todavía.</td></tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="card space-y-2 overflow-x-auto">
        <h2 className="font-bold">Stats de pícheo</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-white/50 text-left">
              <th className="py-1 pr-2">Jugador</th>
              <th className="px-2">Equipo</th>
              <th className="px-2">Posición</th>
              <th className="px-2 text-center">IP</th>
              <th className="px-2 text-center">Lanzamientos</th>
              <th className="px-2 text-center">CP</th>
              <th className="px-2 text-center">K</th>
            </tr>
          </thead>
          <tbody>
            {pitching.map((p) => (
              <tr key={p.id} className="border-t border-white/10">
                <td className="py-1.5 pr-2 font-medium">{p.name}</td>
                <td className="px-2 text-white/60">{teamName(p.team_id)}</td>
                <td className="px-2 text-white/50">{p.position ?? "—"}</td>
                <td className="px-2 text-center">{p.innings_pitched}</td>
                <td className="px-2 text-center">{p.pitches_thrown}</td>
                <td className="px-2 text-center">{p.runs_allowed}</td>
                <td className="px-2 text-center">{p.strikeouts_pitched}</td>
              </tr>
            ))}
            {pitching.length === 0 && (
              <tr><td colSpan={7} className="py-3 text-center text-white/50">Sin stats todavía.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}

function LeaderCard({ title, leaders, format }: { title: string; leaders: Leader[]; format: (v: number) => string }) {
  return (
    <div className="card space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-white/50">{title}</h3>
      {leaders.length === 0 ? (
        <p className="text-white/40 text-xs">Sin datos todavía.</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {leaders.map((l, i) => (
            <li key={l.player_id} className="flex items-center justify-between gap-2">
              <span className="truncate">
                <span className="text-white/40 mr-1">{i + 1}.</span>
                {l.name} <span className="text-white/40 text-xs">({l.team_name})</span>
              </span>
              <span className="font-mono font-bold text-emerald-300 shrink-0">{format(l.value)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
