"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTournament } from "@/lib/useTournament";
import { CopyField } from "@/components/CopyField";

interface AdminInfo {
  voterToken: string | null;
  teams: { id: string; name: string; draft_order: number; draftToken: string | null }[];
}

const PHASE_LABEL: Record<string, string> = {
  setup: "Preparación",
  voting: "Votación abierta",
  draft: "Draft en vivo",
  season: "Temporada en curso",
};

export default function AdminPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <AdminInner params={params} />
    </Suspense>
  );
}

function AdminInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const router = useRouter();
  const key = useSearchParams().get("key") ?? "";
  const { tournament, players, teams, picks, loading } = useTournament(id);
  const [info, setInfo] = useState<AdminInfo | null>(null);
  const [origin, setOrigin] = useState("");
  const [newPlayers, setNewPlayers] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);

  async function loadInfo() {
    const res = await fetch(`/api/tournaments/${id}/admin?token=${encodeURIComponent(key)}`);
    if (res.ok) setInfo(await res.json());
  }
  useEffect(() => {
    if (key) loadInfo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tournament?.phase]);

  async function act(path: string, body?: any) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminToken: key, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const needed = (tournament?.num_teams ?? 0) * (tournament?.roster_size ?? 0);
  const votedCount = useMemo(
    () => players.filter((p) => (p.vote_count ?? 0) > 0).length,
    [players]
  );
  const maxVotes = useMemo(
    () => players.reduce((m, p) => Math.max(m, p.vote_count ?? 0), 0),
    [players]
  );

  if (!key)
    return (
      <main className="card space-y-3 max-w-sm mx-auto">
        <h1 className="text-xl font-bold">Entrar como administrador</h1>
        <p className="text-white/60 text-sm">El código de admin es el mismo en todos tus torneos.</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!codeInput.trim()) return;
            router.push(`/admin/${id}?key=${encodeURIComponent(codeInput.trim())}`);
          }}
        >
          <input
            className="input"
            placeholder="ADMIN"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            autoFocus
          />
          <button className="btn-primary shrink-0" type="submit">
            Entrar →
          </button>
        </form>
      </main>
    );
  if (loading) return <p>Cargando…</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  const voterLink = info?.voterToken
    ? `${origin}/vote/${id}?t=${info.voterToken}`
    : "";
  const draftLink = `${origin}/draft/${id}`;
  const seasonLink = `${origin}/season/${id}`;
  const isSeason = tournament?.phase === "season";

  return (
    <main className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-black">{tournament.name}</h1>
          <p className="text-white/60 text-sm">
            {tournament.num_teams} equipos · {tournament.roster_size} jug/equipo · {needed} en total
          </p>
        </div>
        <span className="pill bg-emerald-500/20 text-emerald-300">
          {PHASE_LABEL[tournament.phase]}
        </span>
      </header>

      {error && <p className="text-red-400">{error}</p>}

      {/* ---------- COMUNIDAD DE LA LIGA (disponible en cualquier fase) ---------- */}
      <section className="card space-y-2">
        <h2 className="font-bold">Reglas, anuncios y chat de la liga</h2>
        <p className="text-white/60 text-sm">
          No hace falta esperar a que termine el draft: puedes publicar el reglamento o avisos desde
          ya. Estos enlaces incluyen tu llave de admin.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost" href={`/season/${id}/rules?t=${encodeURIComponent(key)}`}>
            Reglas →
          </a>
          <a className="btn-ghost" href={`/season/${id}/announcements?t=${encodeURIComponent(key)}`}>
            Anuncios →
          </a>
          <a className="btn-ghost" href={`/season/${id}/chat?t=${encodeURIComponent(key)}`}>
            Chat →
          </a>
          <a className="btn-ghost" href={`/season/${id}/media?t=${encodeURIComponent(key)}`}>
            Galería →
          </a>
        </div>
      </section>

      {/* ---------- SETUP ---------- */}
      {tournament.phase === "setup" && (
        <section className="space-y-4">
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Jugadores ({players.length}/{needed})</h2>
            </div>
            <ul className="grid sm:grid-cols-2 gap-1 text-sm">
              {players.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-1.5">
                  <span>{p.name}</span>
                  <button
                    className="text-red-300 hover:text-red-200 text-xs"
                    onClick={async () => {
                      await fetch(
                        `/api/tournaments/${id}/players?token=${encodeURIComponent(key)}&playerId=${p.id}`,
                        { method: "DELETE" }
                      );
                    }}
                  >
                    quitar
                  </button>
                </li>
              ))}
            </ul>
            <div>
              <label className="label">Agregar más (uno por línea)</label>
              <textarea
                className="input min-h-[90px] font-mono text-sm"
                value={newPlayers}
                onChange={(e) => setNewPlayers(e.target.value)}
              />
              <button
                className="btn-ghost mt-2"
                disabled={busy}
                onClick={async () => {
                  const names = newPlayers.split("\n").map((s) => s.trim()).filter(Boolean);
                  if (!names.length) return;
                  await act("players", { names });
                  setNewPlayers("");
                }}
              >
                Agregar jugadores
              </button>
            </div>
          </div>

          <div className="card space-y-2">
            <h2 className="font-bold">Abrir votación</h2>
            <p className="text-white/60 text-sm">
              Cuando abras la votación ya no podrás editar la lista de jugadores.
            </p>
            <button
              className="btn-primary"
              disabled={busy || players.length < tournament.num_teams}
              onClick={() => act("open-voting")}
            >
              Abrir votación →
            </button>
          </div>
        </section>
      )}

      {/* ---------- VOTING ---------- */}
      {tournament.phase === "voting" && (
        <section className="space-y-4">
          <div className="card space-y-3">
            <h2 className="font-bold">Comparte el enlace de votación</h2>
            <p className="text-white/60 text-sm">
              Mándalo a todos los que van a puntuar. Cada persona puede votar una vez (puede editar
              su voto).
            </p>
            <CopyField label="" value={voterLink} />
          </div>

          <div className="card space-y-2">
            <h2 className="font-bold">Avance de la votación</h2>
            <p className="text-sm text-white/70">
              {votedCount}/{players.length} jugadores con al menos un voto · máximo {maxVotes} votos
              a un jugador.
            </p>
            <details className="text-sm">
              <summary className="cursor-pointer text-white/70">Ver detalle</summary>
              <ul className="mt-2 grid sm:grid-cols-2 gap-1">
                {players.map((p) => (
                  <li key={p.id} className="flex justify-between rounded bg-black/20 px-3 py-1">
                    <span>{p.name}</span>
                    <span className="text-white/50">{p.vote_count ?? 0} votos</span>
                  </li>
                ))}
              </ul>
            </details>
          </div>

          <div className="card space-y-2">
            <h2 className="font-bold">Cerrar votación e iniciar draft</h2>
            <p className="text-white/60 text-sm">
              Se calcularán los overall, se elegirán los {tournament.num_teams} capitanes y
              comenzará el draft.
            </p>
            <button className="btn-primary" disabled={busy} onClick={() => act("start-draft")}>
              Cerrar votación e iniciar draft →
            </button>
          </div>
        </section>
      )}

      {/* ---------- DRAFT / SEASON ---------- */}
      {(tournament.phase === "draft" || tournament.phase === "season") && (
        <section className="space-y-4">
          <div className="card space-y-3">
            <h2 className="font-bold">
              Enlaces de los capitanes {isSeason ? "(temporada)" : "(draft)"}
            </h2>
            <p className="text-white/60 text-sm">
              El código de cada capitán es el mismo en todos los torneos: el equipo #1 en el orden
              de draft siempre es <code>CAPITAN01</code>, el #2 <code>CAPITAN02</code>, etc. Puedes
              decírselo de palabra, o mandarles el enlace de abajo que ya lo incluye.
            </p>
            {info?.teams
              ?.sort((a, b) => a.draft_order - b.draft_order)
              .map((t) => (
                <div key={t.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/70 font-medium">#{t.draft_order} · {t.name}</span>
                    {t.draftToken && (
                      <span className="pill bg-emerald-500/15 text-emerald-300 font-mono">{t.draftToken}</span>
                    )}
                  </div>
                  <CopyField
                    label=""
                    value={t.draftToken ? `${isSeason ? seasonLink : draftLink}?t=${t.draftToken}` : "—"}
                  />
                </div>
              ))}
          </div>

          <div className="card space-y-2">
            <h2 className="font-bold">Tablero del draft</h2>
            <p className="text-white/60 text-sm">
              Enlace público para ver cómo quedó el draft (sin poder elegir):
            </p>
            <CopyField label="" value={draftLink} />
            <a className="btn-ghost mt-2 inline-flex" href={draftLink}>
              Abrir tablero →
            </a>
          </div>

          {isSeason && (
            <div className="card space-y-2">
              <p className="text-emerald-300 font-semibold">
                ✓ Draft finalizado — {picks.length} jugadores repartidos en {teams.length} equipos.
              </p>
              <p className="text-white/60 text-sm">
                Ahora puedes administrar el calendario, el marcador en vivo, las reglas y los
                anuncios de la temporada.
              </p>
              <CopyField label="Tu enlace de admin de la temporada" value={`${seasonLink}?t=${encodeURIComponent(key)}`} />
              <a className="btn-primary inline-flex" href={`/season/${id}?t=${encodeURIComponent(key)}`}>
                Ir a la temporada →
              </a>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
