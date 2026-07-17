"use client";

import { useState, type ReactNode } from "react";

export function Tabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);

  return (
    <div>
      <div className="mb-3 flex gap-1 rounded-lg bg-liga-surface p-1">
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            onClick={() => setActive(i)}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
              active === i
                ? "bg-neon-blue/15 text-neon-blue"
                : "text-liga-muted hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs[active]?.content}
    </div>
  );
}
