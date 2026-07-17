"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Posiciones", icon: "🏆" },
  { href: "/jugadores", label: "Jugadores", icon: "📊" },
  { href: "/anotar/nuevo", label: "Anotar", icon: "✏️" },
  { href: "/lideres", label: "Líderes", icon: "⭐" },
  { href: "/admin/juegos", label: "Admin", icon: "🛡️" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-md justify-around border-t border-liga-border bg-liga-surface/95 backdrop-blur">
      {ITEMS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
              active ? "text-neon-blue" : "text-liga-muted"
            }`}
          >
            <span className="text-lg leading-none">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
