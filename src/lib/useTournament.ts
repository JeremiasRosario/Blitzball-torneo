"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase";
import type { Tournament, Player, Team, DraftPick } from "@/lib/types";

export interface TournamentData {
  tournament: Tournament | null;
  players: Player[];
  teams: Team[];
  picks: DraftPick[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useTournament(tournamentId: string): TournamentData {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [picks, setPicks] = useState<DraftPick[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabaseRef = useRef<ReturnType<typeof createBrowserClient> | null>(null);

  const load = useCallback(async () => {
    try {
      const supabase = supabaseRef.current!;
      const [tRes, pRes, teRes, dpRes] = await Promise.all([
        supabase.from("tournaments").select("*").eq("id", tournamentId).single(),
        supabase.from("players").select("*").eq("tournament_id", tournamentId).order("created_at"),
        supabase.from("teams").select("*").eq("tournament_id", tournamentId).order("draft_order"),
        supabase.from("draft_picks").select("*").eq("tournament_id", tournamentId).order("pick_number"),
      ]);
      if (tRes.error) throw tRes.error;
      setTournament(tRes.data as Tournament);
      setPlayers((pRes.data ?? []) as Player[]);
      setTeams((teRes.data ?? []) as Team[]);
      setPicks((dpRes.data ?? []) as DraftPick[]);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? "Error cargando datos");
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!supabaseRef.current) supabaseRef.current = createBrowserClient();
    const supabase = supabaseRef.current;
    load();

    const channel = supabase
      .channel(`torneo-${tournamentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments", filter: `id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "teams", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "draft_picks", filter: `tournament_id=eq.${tournamentId}` }, load)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, load]);

  return { tournament, players, teams, picks, loading, error, refresh: load };
}
