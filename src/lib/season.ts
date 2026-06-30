import type { InningScore, Match, Standing, Team } from "@/lib/types";

const MAX_STRIKES = 3;
const MAX_BALLS = 6;
const MAX_OUTS = 3;

export type ScoreEvent =
  | { type: "run"; team: 1 | 2 }
  | { type: "strike" }
  | { type: "ball" }
  | { type: "out" };

export type LiveMatchPatch = Pick<
  Match,
  "innings" | "current_inning" | "current_half" | "outs" | "strikes" | "balls" | "team1_score" | "team2_score"
>;

/** Aplica un evento de jugada (strike/bola/out/carrera) al estado en vivo de un partido. Pura: no llama a la red. */
export function applyScoreEvent(
  match: Match,
  event: ScoreEvent,
  teamNames: { team1: string; team2: string }
): { patch: LiveMatchPatch; eventText: string } {
  const innings: InningScore[] = match.innings.map((i) => ({ ...i }));
  while (innings.length < match.current_inning) innings.push({ team1_runs: 0, team2_runs: 0 });
  const idx = match.current_inning - 1;
  if (innings[idx].team1_runs == null) innings[idx].team1_runs = 0;
  if (innings[idx].team2_runs == null) innings[idx].team2_runs = 0;

  let { current_inning, current_half, outs, strikes, balls, team1_score, team2_score } = match;
  const halfLabel = current_half === "top" ? "Alta" : "Baja";
  let eventText = "";

  if (event.type === "run") {
    if (event.team === 1) {
      innings[idx].team1_runs = (innings[idx].team1_runs ?? 0) + 1;
      team1_score += 1;
    } else {
      innings[idx].team2_runs = (innings[idx].team2_runs ?? 0) + 1;
      team2_score += 1;
    }
    eventText = `Entrada ${current_inning} (${halfLabel}): ${event.team === 1 ? teamNames.team1 : teamNames.team2} anota 1 carrera.`;
  } else if (event.type === "strike") {
    strikes += 1;
    if (strikes >= MAX_STRIKES) {
      outs += 1;
      strikes = 0;
      balls = 0;
      eventText = `Entrada ${current_inning} (${halfLabel}): out por strikes.`;
    } else {
      eventText = `Strike ${strikes}.`;
    }
  } else if (event.type === "ball") {
    balls += 1;
    if (balls >= MAX_BALLS) {
      balls = 0;
      strikes = 0;
      eventText = `Entrada ${current_inning} (${halfLabel}): base por bolas.`;
    } else {
      eventText = `Bola ${balls}.`;
    }
  } else {
    outs += 1;
    strikes = 0;
    balls = 0;
    eventText = `Entrada ${current_inning} (${halfLabel}): out.`;
  }

  if (outs >= MAX_OUTS) {
    outs = 0;
    strikes = 0;
    balls = 0;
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
    patch: { innings, current_inning, current_half, outs, strikes, balls, team1_score, team2_score },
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
