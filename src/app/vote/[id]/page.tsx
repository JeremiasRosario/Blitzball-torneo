"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTournament } from "@/lib/useTournament";

function getVoterId(tournamentId: string): string {
  const k = `torneo_voter_${tournamentId}`;
  let v = localStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID();
    localStorage.setItem(k, v);
  }
  return v;
}

export default function VotePage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <VoteInner params={params} />
    </Suspense>
  );
}

type Cat = "def" | "pit" | "bat";
type CatScores = { def: number; pit: number; bat: number };
const CATS: { key: Cat; label: string; emoji: string }[] = [
  { key: "def", label: "Defensa", emoji: "🧤" },
  { key: "pit", label: "Pícheo", emoji: "⚾" },
  { key: "bat", label: "Bateo", emoji: "🏏" },
];
const DEFAULT: CatScores = { def: 50, pit: 50, bat: 50 };

function VoteInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, players, loading } = useTournament(id);
  const [scores, setScores] = useState<Record<string, CatScores>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill desde localStorage
  useEffect(() => {
    const saved = localStorage.getItem(`torneo_scores_${id}`);
    if (saved) {
      try {
        setScores(JSON.parse(saved));
      } catch {}
    }
  }, [id]);

  const ordered = useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name)),
    [players]
  );

  function setScore(pid: string, cat: Cat, val: number) {
    setScores((s) => ({
      ...s,
      [pid]: { ...(s[pid] ?? DEFAULT), [cat]: val },
    }));
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const full: Record<string, CatScores> = {};
      for (const p of players) full[p.id] = scores[p.id] ?? DEFAULT;
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: id,
          voterToken: token,
          voterId: getVoterId(id),
          scores: full,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      localStorage.setItem(`torneo_scores_${id}`, JSON.stringify(full));
      setDone(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p>Cargando…</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;
  if (tournament.phase !== "voting")
    return (
      <main className="space-y-3 text-center">
        <h1 className="text-2xl font-bold">{tournament.name}</h1>
        <p className="text-white/70">
          {tournament.phase === "setup"
            ? "La votación todavía no está abierta. Vuelve en un rato."
            : "La votación ya cerró. ¡Gracias!"}
        </p>
      </main>
    );

  if (done)
    return (
      <main className="space-y-3 text-center">
        <h1 className="text-2xl font-bold">¡Voto guardado! ✓</h1>
        <p className="text-white/70">
          Puedes ajustar tus puntuaciones y volver a enviar mientras la votación siga abierta.
        </p>
        <button className="btn-ghost" onClick={() => setDone(false)}>
          Editar mi voto
        </button>
      </main>
    );

  return (
    <main className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">{tournament.name}</h1>
        <p className="text-white/70 text-sm">
          Puntúa a cada jugador del 1 al 100 en <strong>Defensa</strong>, <strong>Pícheo</strong> y{" "}
          <strong>Bateo</strong>. Tu voto es anónimo y se promedia con el resto.
        </p>
      </header>

      <div className="space-y-3">
        {ordered.map((p) => {
          const s = scores[p.id] ?? DEFAULT;
          const ovr = Math.round((s.def + s.pit + s.bat) / 3);
          return (
            <div key={p.id} className="card !p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-semibold truncate">{p.name}</div>
                <span className="pill bg-emerald-500/15 text-emerald-300">Overall {ovr}</span>
              </div>
              {CATS.map((c) => {
                const val = s[c.key];
                return (
                  <div key={c.key} className="flex items-center gap-3">
                    <div className="w-24 shrink-0 text-sm text-white/70">
                      {c.emoji} {c.label}
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={val}
                      onChange={(e) => setScore(p.id, c.key, Number(e.target.value))}
                      className="flex-1 accent-emerald-400"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={val}
                      onChange={(e) =>
                        setScore(p.id, c.key, Math.max(1, Math.min(100, Number(e.target.value))))
                      }
                      className="input w-16 text-center"
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {error && <p className="text-red-400">{error}</p>}

      <div className="sticky bottom-4">
        <button className="btn-primary w-full shadow-xl" disabled={busy} onClick={submit}>
          {busy ? "Enviando…" : "Enviar mis puntuaciones"}
        </button>
      </div>
    </main>
  );
}
