"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import type { Role } from "@/lib/server-auth";

const NAME_KEY = "torneo_chat_name";

export default function MediaPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <MediaInner params={params} />
    </Suspense>
  );
}

function MediaInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, mediaItems, loading, error: loadError, refresh } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [uploadedBy, setUploadedBy] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUploadedBy(localStorage.getItem(NAME_KEY) ?? "");
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(NAME_KEY, uploadedBy.trim());
      const fd = new FormData();
      fd.set("token", token);
      fd.set("title", title);
      fd.set("uploadedBy", uploadedBy.trim() || "Anónimo");
      fd.set("file", file);
      const res = await fetch(`/api/tournaments/${id}/media`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      setTitle("");
      if (fileRef.current) fileRef.current.value = "";
      refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function like(mediaId: string) {
    await fetch(`/api/tournaments/${id}/media/${mediaId}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    refresh();
  }

  async function remove(mediaId: string) {
    await fetch(`/api/tournaments/${id}/media/${mediaId}?token=${encodeURIComponent(token)}`, { method: "DELETE" });
    refresh();
  }

  if (loading) return <p>Cargando…</p>;
  if (loadError) return <p className="text-red-400">{loadError}</p>;
  if (!tournament) return <p className="text-red-400">Torneo no encontrado.</p>;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-black">{tournament.name}</h1>
        <SeasonNav tabs={seasonTabs(id, token)} current="media" />
      </header>

      {error && <p className="text-red-400">{error}</p>}

      {role.role !== "spectator" ? (
        <form className="card space-y-2" onSubmit={upload}>
          <h2 className="font-bold">Subir foto o video</h2>
          <div className="grid sm:grid-cols-2 gap-2">
            <input className="input" placeholder="Tu nombre" value={uploadedBy} onChange={(e) => setUploadedBy(e.target.value)} maxLength={40} />
            <input className="input" placeholder="Título (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
          </div>
          <input ref={fileRef} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" className="input" />
          <button className="btn-primary" disabled={busy} type="submit">
            Subir →
          </button>
        </form>
      ) : (
        <p className="text-white/50 text-sm">Necesitas un enlace de la liga para subir contenido.</p>
      )}

      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {mediaItems.length === 0 && <p className="text-white/50 text-sm">Aún no hay fotos ni videos.</p>}
        {mediaItems.map((m) => (
          <div key={m.id} className="card !p-0 overflow-hidden space-y-0">
            {m.type === "image" ? (
              <img src={m.url} alt={m.title ?? ""} className="w-full h-44 object-cover" />
            ) : (
              <video src={m.url} controls className="w-full h-44 object-cover bg-black" />
            )}
            <div className="p-3 space-y-1">
              {m.title && <p className="text-sm font-medium">{m.title}</p>}
              <div className="flex items-center justify-between text-[11px] text-white/50">
                <span>{m.uploaded_by}</span>
                <div className="flex items-center gap-2">
                  <button
                    className="pill bg-white/10 hover:bg-white/20"
                    disabled={role.role === "spectator"}
                    onClick={() => like(m.id)}
                  >
                    ♥ {m.likes}
                  </button>
                  {role.role === "admin" && (
                    <button className="text-red-300 hover:text-red-200" onClick={() => remove(m.id)}>
                      borrar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
