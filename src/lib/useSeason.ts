"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase";
import type {
  Tournament,
  Team,
  Player,
  Match,
  MatchEvent,
  MatchLineupSlot,
  RuleSection,
  Announcement,
  ChatMessage,
  MediaItem,
} from "@/lib/types";

export interface SeasonData {
  tournament: Tournament | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  matchEvents: MatchEvent[];
  matchLineups: MatchLineupSlot[];
  rules: RuleSection[];
  announcements: Announcement[];
  chatMessages: ChatMessage[];
  mediaItems: MediaItem[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/** Clon de useTournament.ts para las pantallas de temporada (post-draft). */
export function useSeason(tournamentId: string): SeasonData {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [matchEvents, setMatchEvents] = useState<MatchEvent[]>([]);
  const [matchLineups, setMatchLineups] = useState<MatchLineupSlot[]>([]);
  const [rules, setRules] = useState<RuleSection[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabaseRef = useRef<ReturnType<typeof createBrowserClient> | null>(null);

  const load = useCallback(async () => {
    try {
      const supabase = supabaseRef.current!;
      const [tRes, teRes, pRes, mRes, meRes, mlRes, rRes, aRes, cRes, mediaRes] = await Promise.all([
        supabase.from("tournaments").select("*").eq("id", tournamentId).single(),
        supabase.from("teams").select("*").eq("tournament_id", tournamentId).order("draft_order"),
        supabase.from("players").select("*").eq("tournament_id", tournamentId).order("created_at"),
        supabase.from("matches").select("*").eq("tournament_id", tournamentId).order("scheduled_date"),
        supabase.from("match_events").select("*").eq("tournament_id", tournamentId).order("created_at"),
        supabase.from("match_lineups").select("*, matches!inner(tournament_id)").eq("matches.tournament_id", tournamentId),
        supabase.from("rule_sections").select("*").eq("tournament_id", tournamentId).order("sort_order"),
        supabase.from("announcements").select("*").eq("tournament_id", tournamentId).order("created_at", { ascending: false }),
        supabase.from("chat_messages").select("*").eq("tournament_id", tournamentId).order("created_at"),
        supabase.from("media_items").select("*").eq("tournament_id", tournamentId).order("created_at", { ascending: false }),
      ]);
      if (tRes.error) throw tRes.error;
      setTournament(tRes.data as Tournament);
      setTeams((teRes.data ?? []) as Team[]);
      setPlayers((pRes.data ?? []) as Player[]);
      setMatches((mRes.data ?? []) as Match[]);
      setMatchEvents((meRes.data ?? []) as MatchEvent[]);
      setMatchLineups((mlRes.data ?? []) as MatchLineupSlot[]);
      setRules((rRes.data ?? []) as RuleSection[]);
      setAnnouncements((aRes.data ?? []) as Announcement[]);
      setChatMessages((cRes.data ?? []) as ChatMessage[]);
      setMediaItems((mediaRes.data ?? []) as MediaItem[]);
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
      .channel(`temporada-${tournamentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments", filter: `id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "teams", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "matches", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "match_events", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "match_lineups" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "rule_sections", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `tournament_id=eq.${tournamentId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "media_items", filter: `tournament_id=eq.${tournamentId}` }, load)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, load]);

  return {
    tournament,
    teams,
    players,
    matches,
    matchEvents,
    matchLineups,
    rules,
    announcements,
    chatMessages,
    mediaItems,
    loading,
    error,
    refresh: load,
  };
}
