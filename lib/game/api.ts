import type { RunState } from "@/lib/game/engine";
import type { Role } from "@/lib/game/types";
import { getSupabase } from "@/lib/supabase/client";

export type GameErrorCode =
  | "game_not_found"
  | "game_closed"
  | "game_revealed"
  | "nickname_taken"
  | "nickname_invalid"
  | "workshop_name_invalid"
  | "expected_players_invalid"
  | "player_not_found"
  | "unknown";

const KNOWN: readonly GameErrorCode[] = [
  "game_not_found",
  "game_closed",
  "game_revealed",
  "nickname_taken",
  "nickname_invalid",
  "workshop_name_invalid",
  "expected_players_invalid",
  "player_not_found",
];

export class GameApiError extends Error {
  constructor(
    readonly code: GameErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "GameApiError";
  }
}

export type Counts = { joined: number; lead: number; member: number; finished: number };

export type RankRow = {
  nickname: string;
  role: Role;
  a: number;
  b: number;
  score: number;
  answered: number;
  rank: number;
};

export type GameSummary = {
  id: string;
  workshopName: string;
  scenarioId: string;
  revealedAt: string | null;
};

export type HostView = {
  /** expectedPlayers: the host's headcount target, or null when not set */
  game: GameSummary & { joinCode: string; expectedPlayers: number | null };
  counts: Counts;
  nicknames: string[];
  ranking: RankRow[] | null;
};

export type PlayerView = {
  player: {
    id: string;
    nickname: string;
    role: Role | null;
    run: RunState | null;
    answered: number;
    a: number;
    b: number;
  };
  game: GameSummary;
  counts: Counts;
  result: { rank: number; roleTotal: number } | null;
};

export type Results = { game: GameSummary; ranking: RankRow[] };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, args);
  if (error) {
    const code = KNOWN.find((known) => error.message === known) ?? "unknown";
    throw new GameApiError(code, error.message);
  }
  return data as T;
}

export function createGame(workshopName: string, scenarioId: string, expectedPlayers: number | null = null) {
  return rpc<{ gameId: string; hostKey: string; joinCode: string }>("tg_create_game", {
    p_workshop_name: workshopName,
    p_scenario_id: scenarioId,
    p_expected_players: expectedPlayers,
  });
}

/** Changes the headcount target; null clears it. */
export function setExpectedPlayers(hostKey: string, expectedPlayers: number | null) {
  return rpc<HostView>("tg_set_expected_players", { p_host_key: hostKey, p_expected_players: expectedPlayers });
}

export function getHostView(hostKey: string) {
  return rpc<HostView>("tg_host_view", { p_host_key: hostKey });
}

export function revealResults(hostKey: string) {
  return rpc<HostView>("tg_reveal", { p_host_key: hostKey });
}

export function findGame(joinCode: string) {
  return rpc<{ gameId: string; revealed: boolean } | null>("tg_find_game", { p_join_code: joinCode });
}

export function joinGame(joinCode: string, nickname: string) {
  return rpc<{ gameId: string; token: string }>("tg_join", {
    p_join_code: joinCode,
    p_nickname: nickname,
  });
}

export function getPlayerView(token: string) {
  return rpc<PlayerView>("tg_player_view", { p_token: token });
}

export function startRole(token: string, role: Role, run: RunState) {
  return rpc<PlayerView>("tg_start_role", { p_token: token, p_role: role, p_run: run });
}

export function saveRun(token: string, run: RunState) {
  return rpc<{ ok: true }>("tg_save_run", {
    p_token: token,
    p_run: run,
    p_answered: run.answered,
    p_a: run.a,
    p_b: run.b,
  });
}

export function getResults(gameId: string) {
  return rpc<Results | null>("tg_results", { p_game_id: gameId });
}

/**
 * Calls `onChange` whenever the database says this topic changed, and once more
 * when the subscription (re)connects so nothing changed meanwhile is missed.
 */
export function subscribeToChanges(topic: string, onChange: () => void): () => void {
  const supabase = getSupabase();
  const channel = supabase
    .channel(topic)
    .on("broadcast", { event: "changed" }, () => onChange())
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onChange();
    });
  return () => {
    void supabase.removeChannel(channel);
  };
}

export const hostTopic = (gameId: string) => `team-game:${gameId}:host`;
export const gameTopic = (gameId: string) => `team-game:${gameId}`;
