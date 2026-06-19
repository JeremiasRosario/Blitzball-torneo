// Lógica pura del draft serpiente por tiers. Sin dependencias externas
// para poder testearla y razonarla con facilidad.

/** Total de picks del draft (cada equipo elige roster_size - 1 jugadores; el capitán ya cuenta). */
export function totalPicks(numTeams: number, rosterSize: number): number {
  return numTeams * (rosterSize - 1);
}

/** Número de rondas del draft. */
export function totalRounds(rosterSize: number): number {
  return rosterSize - 1;
}

/** Ronda (1-indexada) a la que pertenece un pick global. */
export function roundOfPick(pickNumber: number, numTeams: number): number {
  return Math.floor((pickNumber - 1) / numTeams) + 1;
}

/**
 * Orden de elección (draft_order, 1..numTeams) que le toca a un pick global,
 * aplicando formato serpiente: ronda impar 1->N, ronda par N->1.
 */
export function draftOrderOfPick(pickNumber: number, numTeams: number): number {
  const round = roundOfPick(pickNumber, numTeams);
  const indexInRound = (pickNumber - 1) % numTeams; // 0..numTeams-1
  if (round % 2 === 1) {
    return indexInRound + 1; // 1,2,3,4
  }
  return numTeams - indexInRound; // 4,3,2,1
}

/**
 * Asigna tier y rango a los jugadores draftables ordenados por overall (desc).
 * Devuelve un array de { id, draft_rank, tier }.
 *   - draft_rank: 1..M según overall (1 = mejor)
 *   - tier: ronda en la que ese jugador puede ser elegido (bloques de numTeams)
 * Garantiza equilibrio: cada equipo termina con 1 jugador de cada tier.
 */
export function assignTiers(
  draftablesSortedByOverallDesc: { id: string }[],
  numTeams: number
): { id: string; draft_rank: number; tier: number }[] {
  return draftablesSortedByOverallDesc.map((p, idx) => ({
    id: p.id,
    draft_rank: idx + 1,
    tier: Math.floor(idx / numTeams) + 1,
  }));
}
