"use client";

// Contador +/- con botones grandes (56px) pensado para dedos en pleno
// juego, con clamp a un mínimo/máximo razonable por estadística.
export function StatCounter({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
  accent = "blue",
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  accent?: "blue" | "red";
}) {
  const accentClasses =
    accent === "blue"
      ? "border-neon-blue/40 text-neon-blue active:bg-neon-blue/20"
      : "border-neon-red/40 text-neon-red active:bg-neon-red/20";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-liga-muted">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Restar ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className={`h-14 w-14 rounded-xl border-2 text-2xl font-bold leading-none disabled:opacity-30 ${accentClasses}`}
        >
          −
        </button>
        <span className="w-8 text-center text-xl font-bold tabular-nums text-white">
          {value}
        </span>
        <button
          type="button"
          aria-label={`Sumar ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className={`h-14 w-14 rounded-xl border-2 text-2xl font-bold leading-none disabled:opacity-30 ${accentClasses}`}
        >
          +
        </button>
      </div>
    </div>
  );
}
