"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import type { Role } from "@/lib/server-auth";

export default function AnnouncementsPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <AnnouncementsInner params={params} />
    </Suspense>
  );
}

function AnnouncementsInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, announcements, loading, error: loadError, refresh } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [author, setAuthor] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  async function publish() {
    if (!title.trim() || !content.trim()) return;
    setBusy(true);
    try {
      await fetch(`/api/tournaments/${id}/announcements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminToken: token, title, content, author: author || undefined }),
      });
      setTitle("");
      setContent("");
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(announcementId: string) {
    await fetch(`/api/tournaments/${id}/announcements/${announcementId}?token=${encodeURIComponent(token)}`, {
      method: "DELETE",
    });
    refresh();
  }

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="announcements" />
      </header>

      {role.role === "admin" && (
        <section className="card space-y-2">
          <h2 className="font-bold">Publicar anuncio</h2>
          <input className="input" placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input min-h-[80px]" placeholder="Contenido" value={content} onChange={(e) => setContent(e.target.value)} />
          <input className="input" placeholder="Autor (opcional)" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <button className="btn-primary" disabled={busy} onClick={publish}>
            Publicar →
          </button>
        </section>
      )}

      <section className="space-y-3">
        {announcements.length === 0 && <p className="text-white/50 text-sm">No hay anuncios todavía.</p>}
        {announcements.map((a) => (
          <div key={a.id} className="card space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold">{a.title}</h2>
              {role.role === "admin" && (
                <button className="text-red-300 hover:text-red-200 text-xs shrink-0" onClick={() => remove(a.id)}>
                  borrar
                </button>
              )}
            </div>
            <p className="text-sm text-white/80">{a.content}</p>
            <p className="text-[11px] text-white/40">
              {a.author} · {new Date(a.created_at).toLocaleDateString("es-ES")}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
