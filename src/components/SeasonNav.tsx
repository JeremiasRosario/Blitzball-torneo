"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export interface SeasonTab {
  key: string;
  label: string;
  href: string;
}

export function SeasonNav({ tabs, current }: { tabs: SeasonTab[]; current: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <nav className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <a
            key={tab.key}
            href={tab.href}
            className={`pill transition ${
              tab.key === current
                ? "bg-emerald-500/25 text-emerald-300"
                : "bg-white/5 text-white/60 hover:bg-white/10"
            }`}
          >
            {tab.label}
          </a>
        ))}
      </nav>
      <CodeEntry />
    </div>
  );
}

/** Caja para escribir el código (ADMIN / CAPITAN01...) y entrar con esos poderes. */
export function CodeEntry() {
  const router = useRouter();
  const pathname = usePathname();
  const token = useSearchParams().get("t") ?? "";
  const [code, setCode] = useState("");

  if (token) {
    return (
      <button
        className="pill bg-white/10 text-white/60 hover:bg-white/20"
        onClick={() => router.push(pathname)}
        title="Salir del código actual"
      >
        Código: {token} · salir
      </button>
    );
  }

  return (
    <form
      className="flex gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!code.trim()) return;
        router.push(`${pathname}?t=${encodeURIComponent(code.trim())}`);
      }}
    >
      <input
        className="input !w-32 !py-1 text-xs"
        placeholder="Tu código (ADMIN…)"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <button className="btn-ghost !py-1 !px-2 text-xs" type="submit">
        Entrar
      </button>
    </form>
  );
}

/** Arma las pestañas de temporada conservando el token (?t=) en cada enlace. */
export function seasonTabs(id: string, token: string): SeasonTab[] {
  const q = token ? `?t=${encodeURIComponent(token)}` : "";
  return [
    { key: "home", label: "Posiciones y calendario", href: `/season/${id}${q}` },
    { key: "rosters", label: "Equipos", href: `/season/${id}/rosters${q}` },
    { key: "stats", label: "Stats", href: `/season/${id}/stats${q}` },
    { key: "rules", label: "Reglas", href: `/season/${id}/rules${q}` },
    { key: "announcements", label: "Anuncios", href: `/season/${id}/announcements${q}` },
    { key: "chat", label: "Chat", href: `/season/${id}/chat${q}` },
    { key: "media", label: "Galería", href: `/season/${id}/media${q}` },
  ];
}
