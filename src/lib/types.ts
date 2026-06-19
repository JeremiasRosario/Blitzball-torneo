export type Phase = "setup" | "voting" | "draft" | "done";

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
}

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
