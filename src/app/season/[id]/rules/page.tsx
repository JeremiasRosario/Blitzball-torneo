"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import type { Role } from "@/lib/server-auth";

interface DraftSection {
  title: string;
  content: string;
}

export default function RulesPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <RulesInner params={params} />
    </Suspense>
  );
}

function RulesInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, rules, loading, error: loadError, refresh } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftSection[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  function startEditing() {
    setDraft(rules.map((r) => ({ title: r.title, content: r.content.join("\n") })));
    setEditing(true);
  }

  async function save() {
    setBusy(true);
    try {
      await fetch(`/api/tournaments/${id}/rules`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminToken: token,
          sections: draft.map((s) => ({
            title: s.title,
            content: s.content.split("\n").map((l) => l.trim()).filter(Boolean),
          })),
        }),
      });
      refresh();
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="rules" />
      </header>

      {role.role === "admin" && !editing && (
        <button className="btn-ghost" onClick={startEditing}>
          Editar reglamento
        </button>
      )}

      {editing ? (
        <section className="card space-y-3">
          {draft.map((s, i) => (
            <div key={i} className="space-y-1 border-b border-white/10 pb-3">
              <input
                className="input font-bold"
                value={s.title}
                onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                placeholder="Título de la sección"
              />
              <textarea
                className="input min-h-[80px] text-sm"
                value={s.content}
                onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))}
                placeholder="Una regla por línea"
              />
              <button className="text-red-300 hover:text-red-200 text-xs" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}>
                quitar sección
              </button>
            </div>
          ))}
          <button className="btn-ghost" onClick={() => setDraft((d) => [...d, { title: "", content: "" }])}>
            + Agregar sección
          </button>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy} onClick={save}>
              Guardar reglamento
            </button>
            <button className="btn-ghost" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          {rules.length === 0 && <p className="text-white/50 text-sm">Aún no hay reglamento publicado.</p>}
          {rules.map((r) => (
            <div key={r.id} className="card space-y-1">
              <h2 className="font-bold">{r.title}</h2>
              <ul className="space-y-1 text-sm text-white/80 list-disc list-inside">
                {r.content.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
