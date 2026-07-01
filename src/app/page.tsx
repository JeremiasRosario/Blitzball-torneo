"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase";
import type { Phase } from "@/lib/types";

const PHASE_LABEL: Record<Phase, string> = {
  setup: "Preparación",
  voting: "Votación abierta",
  draft: "Draft en vivo",
  season: "Temporada en curso",
};

interface TournamentRow {
  id: string;
  name: string;
  phase: Phase;
  num_teams: number;
  roster_size: number;
  created_at: string;
}

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [numTeams, setNumTeams] = useState(4);
  const [rosterSize, setRosterSize] = useState(6);
  const [playersText, setPlayersText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  useEffect(() => {
    createBrowserClient()
      .from("tournaments")
      .select("id, name, phase, num_teams, roster_size, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        setTournaments((data ?? []) as TournamentRow[]);
        setLoadingList(false);
      });
  }, []);

  const playerList = playersText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const needed = numTeams * rosterSize;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          num_teams: numTeams,
          roster_size: rosterSize,
          players: playerList,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      router.push(`/admin/${data.id}?key=${data.adminToken}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  // Solo "draft" y "season" tienen tablero público (sin token); setup/voting requieren
  // el enlace privado que el organizador ya tiene guardado.
  function publicLink(t: TournamentRow): string | null {
    if (t.phase === "draft") return `/draft/${t.id}`;
    if (t.phase === "season") return `/season/${t.id}`;
    return null;
  }

  return (
    <main className="space-y-8">
      <header className="text-center space-y-2">
        <h1 className="text-4xl font-black tracking-tight">⚾ Torneo Draft</h1>
        <p className="text-white/70 max-w-xl mx-auto">
          Vota a los jugadores, los 4 mejores se vuelven capitanes y arman sus equipos
          con un <strong>draft serpiente por tiers</strong> — equilibrado y en vivo.
        </p>
        <p className="text-white/40 text-xs">
          El código de administrador es <code className="text-white/60">ADMIN</code> y el de cada
          capitán es <code className="text-white/60">CAPITAN01</code>, <code className="text-white/60">CAPITAN02</code>…
          según su orden de draft — los mismos en todos los torneos.
        </p>
      </header>

      <div className="card space-y-3">
        <h2 className="text-xl font-bold">Torneos</h2>
        {loadingList ? (
          <p className="text-white/50 text-sm">Cargando…</p>
        ) : tournaments.length === 0 ? (
          <p className="text-white/50 text-sm">Todavía no hay torneos creados.</p>
        ) : (
          <ul className="space-y-1.5">
            {tournaments.map((t) => {
              const href = publicLink(t);
              return (
                <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/20 px-3 py-2 text-sm">
                  {href ? (
                    <a href={href} className="min-w-0 flex-1 truncate hover:underline">
                      {t.name}
                    </a>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-white/80">{t.name}</span>
                  )}
                  <span className="text-white/40 text-xs shrink-0">
                    {t.num_teams} eq · {t.roster_size} jug/eq
                  </span>
                  <span className="pill bg-emerald-500/15 text-emerald-300 shrink-0">
                    {PHASE_LABEL[t.phase]}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-white/40 text-xs">
          Lista pública (nombre y fase, sin datos privados). Para administrar el tuyo necesitas el
          enlace de admin que se te dio al crearlo.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 text-sm">
        {[
          ["1. Vota", "Cada quien puntúa (1–100) a todos los jugadores. Sale el overall."],
          ["2. Capitanes", "Los 4 de mayor overall dirigen los equipos automáticamente."],
          ["3. Draft", "Por turnos y por tiers, eligen en vivo desde sus celulares."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <div className="font-bold text-emerald-300">{t}</div>
            <div className="text-white/70 mt-1">{d}</div>
          </div>
        ))}
      </div>

      <div className="card space-y-4">
        <h2 className="text-xl font-bold">Crear torneo</h2>

        <div>
          <label className="label">Nombre del torneo</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Liga de béisbol 2026"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Equipos (capitanes)</label>
            <input
              type="number"
              min={2}
              max={8}
              className="input"
              value={numTeams}
              onChange={(e) => setNumTeams(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label">Jugadores por equipo</label>
            <input
              type="number"
              min={2}
              max={20}
              className="input"
              value={rosterSize}
              onChange={(e) => setRosterSize(Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <label className="label">
            Jugadores (uno por línea) — {playerList.length} cargados, necesitas {needed}
          </label>
          <textarea
            className="input min-h-[160px] font-mono text-sm"
            value={playersText}
            onChange={(e) => setPlayersText(e.target.value)}
            placeholder={"David\nJuan\nPedro\nLuis\n..."}
          />
        </div>

        {playerList.length > 0 && playerList.length < needed && (
          <p className="text-amber-300 text-sm">
            Tienes {playerList.length} pero el draft completo necesita {needed}. Puedes crear el
            torneo igual y agregar más después, pero para iniciar el draft hará falta el total.
          </p>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <button
          className="btn-primary w-full"
          disabled={busy || !name || playerList.length < numTeams}
          onClick={create}
        >
          {busy ? "Creando…" : "Crear torneo →"}
        </button>
      </div>
    </main>
  );
}
