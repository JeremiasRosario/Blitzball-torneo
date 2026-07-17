// Formato de estilo béisbol para promedios: .750, .300, sin el 0 inicial.
export function formatPct(value: number | null): string {
  if (value === null || Number.isNaN(value)) return ".000";
  const fixed = value.toFixed(3);
  return value < 1 ? fixed.replace(/^0/, "") : fixed;
}

export const formatAvg = formatPct;
