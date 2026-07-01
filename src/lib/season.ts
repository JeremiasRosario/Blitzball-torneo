import type { InningScore, Match, Player, Standing, Team } from "@/lib/types";

const MAX_STRIKES = 3;
const MAX_BALLS = 6;
const MAX_OUTS = 3;

export type ScoreEvent =
  | { type: "single" }
  | { type: "double" }
  | { type: "triple" }
  | { type: "homerun" }
  | { type: "walk" }
  | { type: "strike" }
  | { type: "ball" }
  | { type: "out" }
  | { type: "setBase"; base: 1 | 2 | 3; playerId: string | null }
  | { type: "clearBases" };

export interface LineupSlot {
  player_id: string;
  slot_order: number;
  position: string;
}

export interface PlayContext {
  match: Match;
  team1Lineup: LineupSlot[];
  team2Lineup: LineupSlot[];
}

export interface PlayerStatDelta {
  player_id: string;
  at_bats?: number;
  hits?: number;
  home_runs?: number;
  rbis?: number;
  runs?: number;
  strikeouts?: number;
  pitches_thrown?: number;
  runs_allowed?: number;
  strikeouts_pitched?: number;
  outs_pitched?: number;
}

export type LiveMatchPatch = Pick<
  Match,
  | "innings"
  | "current_inning"
  | "current_half"
  | "outs"
  | "strikes"
  | "balls"
  | "on_first"
  | "on_second"
  | "on_third"
  | "team1_score"
  | "team2_score"
  | "team1_batter_idx"
  | "team2_batter_idx"
>;

interface Bases {
  first: string | null;
  second: string | null;
  third: string | null;
}

/** Avanza todos los corredores (y al bateador) N bases. Quien llega/pasa home anota. */
function advanceByHit(bases: Bases, batterId: string, n: 1 | 2 | 3 | 4): { bases: Bases; scorers: string[] } {
  const starts: { id: string; pos: number }[] = [{ id: batterId, pos: 0 }];
  if (bases.first) starts.push({ id: bases.first, pos: 1 });
  if (bases.second) starts.push({ id: bases.second, pos: 2 });
  if (bases.third) starts.push({ id: bases.third, pos: 3 });

  const scorers: string[] = [];
  const next: Bases = { first: null, second: null, third: null };
  for (const s of starts) {
    const pos = s.pos + n;
    if (pos >= 4) scorers.push(s.id);
    else if (pos === 1) next.first = s.id;
    else if (pos === 2) next.second = s.id;
    else if (pos === 3) next.third = s.id;
  }
  return { bases: next, scorers };
}

/** Base por bolas: el bateador va a 1ra; los corredores solo avanzan si están forzados. */
function advanceByWalk(bases: Bases, batterId: string): { bases: Bases; scorers: string[] } {
  const scorers: string[] = [];
  if (bases.first && bases.second && bases.third) scorers.push(bases.third);
  const third = bases.first && bases.second ? bases.second : bases.third;
  const second = bases.first ? bases.first : bases.second;
  return { bases: { first: batterId, second, third }, scorers };
}

/**
 * Aplica una jugada al estado en vivo de un partido: marcador, conteo, corredores
 * (con identidad de jugador) Y deltas de estadísticas del bateador/pitcher/corredores
 * que anotan. Pura: no llama a la red, no lee el valor actual de stats de `players`
 * (los deltas son relativos — el llamador los aplica con `at_bats = at_bats + delta`).
 */
export function applyPlay(
  ctx: PlayContext,
  event: ScoreEvent,
  teamNames: { team1: string; team2: string }
): { patch: LiveMatchPatch; playerDeltas: PlayerStatDelta[]; eventText: string } {
  const { match } = ctx;
  const innings: InningScore[] = match.innings.map((i) => ({ ...i }));
  while (innings.length < match.current_inning) innings.push({ team1_runs: 0, team2_runs: 0 });
  const idx = match.current_inning - 1;
  if (innings[idx].team1_runs == null) innings[idx].team1_runs = 0;
  if (innings[idx].team2_runs == null) innings[idx].team2_runs = 0;

  let {
    current_inning,
    current_half,
    outs,
    strikes,
    balls,
    team1_score,
    team2_score,
    team1_batter_idx,
    team2_batter_idx,
  } = match;
  let bases: Bases = { first: match.on_first, second: match.on_second, third: match.on_third };

  const battingTeam: 1 | 2 = current_half === "top" ? 1 : 2;
  const battingLineup = [...(battingTeam === 1 ? ctx.team1Lineup : ctx.team2Lineup)].sort(
    (a, b) => a.slot_order - b.slot_order
  );
  const battingIdx = battingTeam === 1 ? team1_batter_idx : team2_batter_idx;
  const currentBatter = battingLineup.length > 0 ? battingLineup[battingIdx % battingLineup.length] : null;
  const batterId = currentBatter?.player_id ?? null;
  const pitcherId = battingTeam === 1 ? match.team2_pitcher_id : match.team1_pitcher_id;
  const battingTeamName = battingTeam === 1 ? teamNames.team1 : teamNames.team2;
  const halfLabel = current_half === "top" ? "Alta" : "Baja";

  const deltas = new Map<string, PlayerStatDelta>();
  function addDelta(playerId: string | null, patch: Omit<PlayerStatDelta, "player_id">) {
    if (!playerId) return;
    const cur = (deltas.get(playerId) ?? { player_id: playerId }) as unknown as Record<string, number>;
    for (const [k, v] of Object.entries(patch)) {
      cur[k] = (cur[k] ?? 0) + (v as number);
    }
    deltas.set(playerId, cur as unknown as PlayerStatDelta);
  }

  function addRuns(n: number) {
    if (n <= 0) return;
    if (battingTeam === 1) {
      innings[idx].team1_runs = (innings[idx].team1_runs ?? 0) + n;
      team1_score += n;
    } else {
      innings[idx].team2_runs = (innings[idx].team2_runs ?? 0) + n;
      team2_score += n;
    }
  }

  function advanceBatter() {
    if (battingTeam === 1) team1_batter_idx += 1;
    else team2_batter_idx += 1;
  }

  const HIT_LABEL: Record<string, string> = {
    single: "sencillo",
    double: "doble",
    triple: "triple",
    homerun: "home run",
  };

  let eventText = "";

  if (event.type === "single" || event.type === "double" || event.type === "triple" || event.type === "homerun") {
    if (!batterId) {
      eventText = "No hay bateador definido (alineación vacía).";
    } else {
      const n = event.type === "single" ? 1 : event.type === "double" ? 2 : event.type === "triple" ? 3 : 4;
      const result = advanceByHit(bases, batterId, n);
      bases = result.bases;
      addRuns(result.scorers.length);
      addDelta(batterId, {
        at_bats: 1,
        hits: 1,
        home_runs: event.type === "homerun" ? 1 : 0,
        rbis: result.scorers.length,
      });
      for (const scorer of result.scorers) addDelta(scorer, { runs: 1 });
      addDelta(pitcherId, { pitches_thrown: 1, runs_allowed: result.scorers.length });
      strikes = 0;
      balls = 0;
      advanceBatter();
      eventText = `Entrada ${current_inning} (${halfLabel}): ${battingTeamName} conecta un ${HIT_LABEL[event.type]}${
        result.scorers.length > 0 ? ` (${result.scorers.length} carrera${result.scorers.length > 1 ? "s" : ""})` : ""
      }.`;
    }
  } else if (event.type === "walk") {
    if (!batterId) {
      eventText = "No hay bateador definido (alineación vacía).";
    } else {
      const result = advanceByWalk(bases, batterId);
      bases = result.bases;
      addRuns(result.scorers.length);
      addDelta(batterId, { rbis: result.scorers.length });
      for (const scorer of result.scorers) addDelta(scorer, { runs: 1 });
      addDelta(pitcherId, { pitches_thrown: 1, runs_allowed: result.scorers.length });
      strikes = 0;
      balls = 0;
      advanceBatter();
      eventText = `Entrada ${current_inning} (${halfLabel}): base por bolas para ${battingTeamName}.`;
    }
  } else if (event.type === "strike") {
    strikes += 1;
    addDelta(pitcherId, { pitches_thrown: 1 });
    if (strikes >= MAX_STRIKES) {
      outs += 1;
      strikes = 0;
      balls = 0;
      addDelta(batterId, { at_bats: 1, strikeouts: 1 });
      addDelta(pitcherId, { strikeouts_pitched: 1, outs_pitched: 1 });
      advanceBatter();
      eventText = `Entrada ${current_inning} (${halfLabel}): out por strikes.`;
    } else {
      eventText = `Strike ${strikes}.`;
    }
  } else if (event.type === "ball") {
    balls += 1;
    addDelta(pitcherId, { pitches_thrown: 1 });
    if (balls >= MAX_BALLS) {
      if (batterId) {
        const result = advanceByWalk(bases, batterId);
        bases = result.bases;
        addRuns(result.scorers.length);
        addDelta(batterId, { rbis: result.scorers.length });
        for (const scorer of result.scorers) addDelta(scorer, { runs: 1 });
        addDelta(pitcherId, { runs_allowed: result.scorers.length });
        advanceBatter();
      }
      balls = 0;
      strikes = 0;
      eventText = `Entrada ${current_inning} (${halfLabel}): base por bolas para ${battingTeamName} (6 bolas).`;
    } else {
      eventText = `Bola ${balls}.`;
    }
  } else if (event.type === "out") {
    outs += 1;
    strikes = 0;
    balls = 0;
    addDelta(batterId, { at_bats: 1 });
    addDelta(pitcherId, { pitches_thrown: 1, outs_pitched: 1 });
    advanceBatter();
    eventText = `Entrada ${current_inning} (${halfLabel}): out.`;
  } else if (event.type === "setBase") {
    const key = event.base === 1 ? "first" : event.base === 2 ? "second" : "third";
    bases = { ...bases, [key]: event.playerId };
    eventText = event.playerId
      ? `Corrección manual: corredor asignado a ${event.base}ra base.`
      : `Corrección manual: ${event.base}ra base vaciada.`;
  } else {
    bases = { first: null, second: null, third: null };
    eventText = "Bases vaciadas (corrección manual).";
  }

  if (outs >= MAX_OUTS) {
    outs = 0;
    strikes = 0;
    balls = 0;
    bases = { first: null, second: null, third: null };
    if (current_half === "top") {
      current_half = "bottom";
    } else {
      current_half = "top";
      current_inning += 1;
      innings.push({ team1_runs: 0, team2_runs: 0 });
    }
    eventText += ` Cambio de entrada → ${current_half === "top" ? "Alta" : "Baja"} de la ${current_inning}.`;
  }

  return {
    patch: {
      innings,
      current_inning,
      current_half,
      outs,
      strikes,
      balls,
      on_first: bases.first,
      on_second: bases.second,
      on_third: bases.third,
      team1_score,
      team2_score,
      team1_batter_idx,
      team2_batter_idx,
    },
    playerDeltas: Array.from(deltas.values()),
    eventText: eventText.trim(),
  };
}

/** Tabla de posiciones a partir de los partidos finalizados. Orden: wins desc, pct desc, run_diff desc. */
export function computeStandings(teams: Team[], matches: Match[]): Standing[] {
  const byTeam = new Map<string, Standing>(
    teams.map((t) => [
      t.id,
      {
        team_id: t.id,
        team_name: t.name,
        played: 0,
        wins: 0,
        losses: 0,
        pct: 0,
        runs_scored: 0,
        runs_allowed: 0,
        run_diff: 0,
      },
    ])
  );

  for (const m of matches) {
    if (m.status !== "finished") continue;
    const s1 = byTeam.get(m.team1_id);
    const s2 = byTeam.get(m.team2_id);
    if (!s1 || !s2) continue;

    s1.played += 1;
    s2.played += 1;
    s1.runs_scored += m.team1_score;
    s1.runs_allowed += m.team2_score;
    s2.runs_scored += m.team2_score;
    s2.runs_allowed += m.team1_score;

    if (m.team1_score > m.team2_score) {
      s1.wins += 1;
      s2.losses += 1;
    } else if (m.team2_score > m.team1_score) {
      s2.wins += 1;
      s1.losses += 1;
    }
  }

  const standings = Array.from(byTeam.values()).map((s) => ({
    ...s,
    pct: s.played > 0 ? Number((s.wins / s.played).toFixed(3)) : 0,
    run_diff: s.runs_scored - s.runs_allowed,
  }));

  return standings.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.pct !== a.pct) return b.pct - a.pct;
    return b.run_diff - a.run_diff;
  });
}

// ---------- Rankings (para que el usuario elija premios a mano) ----------

export interface Leader {
  player_id: string;
  name: string;
  team_name: string;
  value: number;
}

function teamNameOf(teams: Team[], teamId: string | null): string {
  return teams.find((t) => t.id === teamId)?.name ?? "—";
}

function toLeaders(players: Player[], teams: Team[], value: (p: Player) => number): Leader[] {
  return players
    .filter((p) => p.team_id)
    .map((p) => ({ player_id: p.id, name: p.name, team_name: teamNameOf(teams, p.team_id), value: value(p) }));
}

/** Top bateadores por promedio (hits/turnos), con un mínimo de turnos para evitar outliers de 1-2 jugadas. */
export function topByAverage(players: Player[], teams: Team[], minAtBats = 3, limit = 5): Leader[] {
  return toLeaders(
    players.filter((p) => p.at_bats >= minAtBats),
    teams,
    (p) => p.hits / p.at_bats
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export type BattingField = "home_runs" | "rbis" | "runs" | "hits";

/** Top bateadores por un campo acumulado (HR, RBI, carreras, hits). */
export function topByField(players: Player[], teams: Team[], field: BattingField, limit = 5): Leader[] {
  return toLeaders(
    players.filter((p) => p[field] > 0),
    teams,
    (p) => p[field]
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export type PitchingField = "strikeouts_pitched" | "innings_pitched";

/** Top pitchers por un campo acumulado (ponches lanzados, entradas lanzadas). */
export function topPitching(players: Player[], teams: Team[], field: PitchingField, limit = 5): Leader[] {
  return toLeaders(
    players.filter((p) => p[field] > 0),
    teams,
    (p) => p[field]
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

/** Pitchers con menos carreras permitidas por entrada, con un mínimo de entradas lanzadas. */
export function fewestRunsAllowed(players: Player[], teams: Team[], minInningsPitched = 1, limit = 5): Leader[] {
  return toLeaders(
    players.filter((p) => p.innings_pitched >= minInningsPitched),
    teams,
    (p) => p.runs_allowed / p.innings_pitched
  )
    .sort((a, b) => a.value - b.value)
    .slice(0, limit);
}
