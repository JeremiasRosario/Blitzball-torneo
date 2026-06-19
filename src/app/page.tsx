"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [numTeams, setNumTeams] = useState(4);
  const [rosterSize, setRosterSize] = useState(6);
  const [playersText, setPlayersText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <main className="space-y-8">
      <header className="text-center space-y-2">
        <h1 className="text-4xl font-black tracking-tight">⚾ Torneo Draft</h1>
        <p className="text-white/70 max-w-xl mx-auto">
          Vota a los jugadores, los 4 mejores se vuelven capitanes y arman sus equipos
          con un <strong>draft serpiente por tiers</strong> — equilibrado y en vivo.
        </p>
      </header>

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
