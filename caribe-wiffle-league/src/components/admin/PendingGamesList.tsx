"use client";

import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

export interface JuegoPendienteRow {
  id: string;
  fecha: string;
  local_nombre: string;
  visitante_nombre: string;
  carreras_local: number;
  carreras_visitante: number;
  anotador_nombre: string;
}

export function PendingGamesList({ juegos }: { juegos: JuegoPendienteRow[] }) {
  const [items, setItems] = useState(juegos);
  const [pending, startTransition] = useTransition();
  const [motivo, setMotivo] = useState<Record<string, string>>({});

  function aprobar(id: string) {
    const supabase = createClient();
    startTransition(async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await supabase
        .from("juegos")
        .update({ estado: "aprobado", aprobado_por: user?.id, aprobado_at: new Date().toISOString() })
        .eq("id", id);
      setItems((prev) => prev.filter((j) => j.id !== id));
    });
  }

  function rechazar(id: string) {
    const supabase = createClient();
    startTransition(async () => {
      await supabase
        .from("juegos")
        .update({ estado: "rechazado", motivo_rechazo: motivo[id] ?? null })
        .eq("id", id);
      setItems((prev) => prev.filter((j) => j.id !== id));
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-liga-border bg-liga-surface p-4 text-center text-sm text-liga-muted">
        No hay juegos pendientes de aprobación.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((j) => (
        <li key={j.id} className="rounded-xl border border-liga-border bg-liga-surface p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">
              {j.local_nombre} {j.carreras_local} — {j.carreras_visitante} {j.visitante_nombre}
            </p>
            <span className="text-xs text-liga-muted">{j.fecha}</span>
          </div>
          <p className="mt-1 text-xs text-liga-muted">Anotado por {j.anotador_nombre}</p>

          <input
            type="text"
            placeholder="Motivo de rechazo (opcional)"
            value={motivo[j.id] ?? ""}
            onChange={(e) => setMotivo((m) => ({ ...m, [j.id]: e.target.value }))}
            className="mt-3 w-full rounded-lg border border-liga-border bg-liga-bg px-3 py-2 text-sm text-white placeholder:text-liga-muted"
          />

          <div className="mt-3 flex gap-2">
            <button
              disabled={pending}
              onClick={() => aprobar(j.id)}
              className="flex-1 rounded-lg bg-neon-blue py-2 text-sm font-semibold text-liga-bg shadow-neon-blue disabled:opacity-50"
            >
              Aprobar juego
            </button>
            <button
              disabled={pending}
              onClick={() => rechazar(j.id)}
              className="flex-1 rounded-lg border border-neon-red py-2 text-sm font-semibold text-neon-red disabled:opacity-50"
            >
              Rechazar
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
