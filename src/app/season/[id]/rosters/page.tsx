"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import { PLAYER_POSITIONS, type Player } from "@/lib/types";

const STAT_FIELDS: { key: keyof Player; label: string }[] = [
  { key: "at_bats", label: "Turnos" },
  { key: "hits", label: "Hits" },
  { key: "home_runs", label: "HR" },
  { key: "rbis", label: "RBI" },
  { key: "runs", label: "Carreras" },
  { key: "strikeouts", label: "Ponches (bateando)" },
  { key: "pitches_thrown", label: "Lanzamientos" },
  { key: "runs_allowed", label: "Carreras permitidas" },
  { key: "innings_pitched", label: "Entradas lanzadas" },
  { key: "strikeouts_pitched", label: "Ponches (lanzando)" },
];

export default function RostersPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <RostersInner params={params} />
    </Suspense>
  );
}

function RostersInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, teams, players, loading, error: loadError, refresh } = useSeason(id);

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="rosters" />
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {teams.map((team) => {
          const roster = players.filter((p) => p.team_id === team.id);
          return (
            <section key={team.id} className="card space-y-2">
              <h2 className="font-bold">{team.name}</h2>
              <ul className="space-y-2">
                {roster.map((p) => (
                  <PlayerRow key={p.id} tournamentId={id} player={p} onSaved={refresh} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}

function PlayerRow({
  tournamentId,
  player,
  onSaved,
}: {
  tournamentId: string;
  player: Player;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(() => ({
    number: player.number ?? "",
    position: player.position ?? "",
    ...Object.fromEntries(STAT_FIELDS.map((f) => [f.key, String(player[f.key] ?? 0)])),
  }));

  async function save() {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { number: form.number, position: form.position };
      for (const f of STAT_FIELDS) body[f.key as string] = form[f.key as string];
      await fetch(`/api/tournaments/${tournamentId}/players/${player.id}/stats`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      onSaved();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg bg-black/20 px-3 py-2 text-sm space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate">
          {player.is_captain && <span className="text-amber-300">★ </span>}
          {player.number && <span className="text-white/40 font-mono">#{player.number}</span>} {player.name}
          {player.position && <span className="text-white/40"> · {player.position}</span>}
        </span>
        <button className="btn-ghost !py-1 !px-2 text-xs shrink-0" onClick={() => setOpen((o) => !o)}>
          {open ? "Cerrar" : "Editar"}
        </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-white/10 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Número</label>
              <input className="input" value={form.number} onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))} />
            </div>
            <div>
              <label className="label">Posición</label>
              <select className="input" value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}>
                <option value="">—</option>
                {PLAYER_POSITIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {STAT_FIELDS.map((f) => (
              <div key={f.key as string}>
                <label className="label">{f.label}</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={form[f.key as string]}
                  onChange={(e) => setForm((s) => ({ ...s, [f.key as string]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <button className="btn-primary" disabled={busy} onClick={save}>
            Guardar
          </button>
        </div>
      )}
    </li>
  );
}
