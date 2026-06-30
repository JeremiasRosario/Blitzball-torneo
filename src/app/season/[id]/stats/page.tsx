"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";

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

  const teamName = (teamId: string | null) => teams.find((t) => t.id === teamId)?.name ?? "—";

  const offensive = useMemo(
    () => [...players].filter((p) => p.team_id).sort((a, b) => b.hits - a.hits || b.home_runs - a.home_runs),
    [players]
  );
  const pitching = useMemo(
    () =>
      [...players]
        .filter((p) => p.team_id && (p.pitches_thrown > 0 || p.innings_pitched > 0))
        .sort((a, b) => b.strikeouts_pitched - a.strikeouts_pitched),
    [players]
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

      <section className="card space-y-2 overflow-x-auto">
        <h2 className="font-bold">Stats ofensivas</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-white/50 text-left">
              <th className="py-1 pr-2">Jugador</th>
              <th className="px-2">Equipo</th>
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
              <tr><td colSpan={9} className="py-3 text-center text-white/50">Sin stats todavía.</td></tr>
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
                <td className="px-2 text-center">{p.innings_pitched}</td>
                <td className="px-2 text-center">{p.pitches_thrown}</td>
                <td className="px-2 text-center">{p.runs_allowed}</td>
                <td className="px-2 text-center">{p.strikeouts_pitched}</td>
              </tr>
            ))}
            {pitching.length === 0 && (
              <tr><td colSpan={6} className="py-3 text-center text-white/50">Sin stats todavía.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
