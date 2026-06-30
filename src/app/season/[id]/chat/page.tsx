"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSeason } from "@/lib/useSeason";
import { SeasonNav, seasonTabs } from "@/components/SeasonNav";
import type { Role } from "@/lib/server-auth";

const ROLE_LABEL: Record<string, string> = { admin: "Administrador", captain: "Capitán", fan: "Fanático" };
const NAME_KEY = "torneo_chat_name";

export default function ChatPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <ChatInner params={params} />
    </Suspense>
  );
}

function ChatInner({ params }: { params: { id: string } }) {
  const id = params.id;
  const token = useSearchParams().get("t") ?? "";
  const { tournament, teams, chatMessages, loading, error: loadError, refresh } = useSeason(id);
  const [role, setRole] = useState<Role>({ role: "spectator" });
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? "");
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/tournaments/${id}/me?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setRole(d))
      .catch(() => {});
  }, [id, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const teamName = (teamId: string | null) => teams.find((t) => t.id === teamId)?.name ?? null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !text.trim() || role.role === "spectator") return;
    setBusy(true);
    try {
      localStorage.setItem(NAME_KEY, name.trim());
      await fetch(`/api/tournaments/${id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, senderName: name.trim(), text: text.trim() }),
      });
      setText("");
      refresh();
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
        <SeasonNav tabs={seasonTabs(id, token)} current="chat" />
      </header>

      <section className="card flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto space-y-2 pb-3">
          {chatMessages.length === 0 && <p className="text-white/50 text-sm">No hay mensajes todavía.</p>}
          {chatMessages.map((m) => (
            <div key={m.id} className="rounded-lg bg-black/20 px-3 py-1.5 text-sm">
              <div className="flex items-baseline gap-1.5 text-[11px] text-white/50">
                <span className="font-bold text-white/80">{m.sender_name}</span>
                {teamName(m.team_id) && <span>· {teamName(m.team_id)}</span>}
                <span>· {ROLE_LABEL[m.sender_role] ?? m.sender_role}</span>
                <span>· {new Date(m.created_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              <p>{m.text}</p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        {role.role === "spectator" ? (
          <p className="text-white/50 text-sm border-t border-white/10 pt-3">
            Necesitas un enlace de la liga (admin, capitán o votante) para participar en el chat.
          </p>
        ) : (
          <form className="flex flex-col sm:flex-row gap-2 border-t border-white/10 pt-3" onSubmit={send}>
            <input className="input sm:w-40" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
            <input className="input flex-1" placeholder="Escribe un mensaje…" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
            <button className="btn-primary shrink-0" disabled={busy} type="submit">
              Enviar
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
