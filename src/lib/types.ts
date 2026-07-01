export type Phase = "setup" | "voting" | "draft" | "season";

export interface Tournament {
  id: string;
  name: string;
  num_teams: number;
  roster_size: number;
  phase: Phase;
  current_pick: number;
  created_at: string;
}

export interface Player {
  id: string;
  tournament_id: string;
  name: string;
  overall: number | null;
  def: number | null;
  pit: number | null;
  bat: number | null;
  vote_count: number | null;
  is_captain: boolean;
  tier: number | null;
  draft_rank: number | null;
  team_id: string | null;
  created_at: string;
  // Temporada (fase "season"): stats acumuladas, editadas a mano tras cada partido.
  number: string | null;
  position: PlayerPosition | null;
  at_bats: number;
  hits: number;
  home_runs: number;
  rbis: number;
  runs: number;
  strikeouts: number;
  pitches_thrown: number;
  runs_allowed: number;
  innings_pitched: number;
  strikeouts_pitched: number;
  outs_pitched: number;
}

export type PlayerPosition =
  | "Primera"
  | "Segunda"
  | "Tercera"
  | "Pitcher"
  | "Home"
  | "Left Field"
  | "Right Field";

export const PLAYER_POSITIONS: PlayerPosition[] = [
  "Primera",
  "Segunda",
  "Tercera",
  "Pitcher",
  "Home",
  "Left Field",
  "Right Field",
];

export interface Team {
  id: string;
  tournament_id: string;
  name: string;
  captain_player_id: string | null;
  draft_order: number;
  created_at: string;
}

export interface DraftPick {
  id: string;
  tournament_id: string;
  team_id: string;
  player_id: string;
  round: number;
  pick_number: number;
  created_at: string;
}

// ---------- Temporada (post-draft) ----------

export type MatchStatus = "scheduled" | "live" | "finished";
export type InningHalf = "top" | "bottom";

export interface InningScore {
  team1_runs: number | null;
  team2_runs: number | null;
}

export interface Match {
  id: string;
  tournament_id: string;
  team1_id: string;
  team2_id: string;
  team1_score: number;
  team2_score: number;
  status: MatchStatus;
  scheduled_date: string | null;
  scheduled_time: string | null;
  innings: InningScore[];
  current_inning: number;
  current_half: InningHalf;
  outs: number;
  strikes: number;
  balls: number;
  on_first: string | null;
  on_second: string | null;
  on_third: string | null;
  team1_batter_idx: number;
  team2_batter_idx: number;
  team1_pitcher_id: string | null;
  team2_pitcher_id: string | null;
  version: number;
  live_summary: string | null;
  team1_ready: boolean;
  team2_ready: boolean;
  created_at: string;
}

export interface MatchEvent {
  id: string;
  match_id: string;
  tournament_id: string;
  text: string;
  created_at: string;
}

export interface MatchLineupSlot {
  id: string;
  match_id: string;
  team_id: string;
  player_id: string;
  position: string;
  slot_order: number;
}

export interface Standing {
  team_id: string;
  team_name: string;
  played: number;
  wins: number;
  losses: number;
  pct: number;
  runs_scored: number;
  runs_allowed: number;
  run_diff: number;
}

export interface RuleSection {
  id: string;
  tournament_id: string;
  title: string;
  content: string[];
  sort_order: number;
  created_at: string;
}

export interface Announcement {
  id: string;
  tournament_id: string;
  title: string;
  content: string;
  author: string;
  created_at: string;
}

export type ChatSenderRole = "admin" | "captain" | "fan";

export interface ChatMessage {
  id: string;
  tournament_id: string;
  sender_name: string;
  team_id: string | null;
  sender_role: ChatSenderRole;
  text: string;
  created_at: string;
}

export type MediaType = "image" | "video";

export interface MediaItem {
  id: string;
  tournament_id: string;
  type: MediaType;
  storage_path: string;
  url: string;
  title: string | null;
  uploaded_by: string;
  likes: number;
  created_at: string;
}
