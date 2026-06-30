"use client";

export interface SeasonTab {
  key: string;
  label: string;
  href: string;
}

export function SeasonNav({ tabs, current }: { tabs: SeasonTab[]; current: string }) {
  return (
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
