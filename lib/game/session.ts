// A participant's token lives only in this browser: the same device and browser
// can come back to the same game, nobody else can act as them. One browser may
// hold several participants of a game (a shared PC, or a host trying it out);
// the one opened last is "active" and is what /play/<gameId> shows.

export type StoredPlayer = {
  /** null for a token saved before nicknames were stored; the join form looks it up */
  nickname: string | null;
  token: string;
};

type StoredGame = { active: string; players: StoredPlayer[] };

const key = (gameId: string) => `team-game:players:${gameId}`;
/** Before several participants per browser: one bare token per game. */
const legacyKey = (gameId: string) => `team-game:player:${gameId}`;

function readGame(gameId: string): StoredGame | null {
  try {
    const raw = window.localStorage.getItem(key(gameId));
    if (raw) {
      const parsed = JSON.parse(raw) as StoredGame;
      if (parsed && typeof parsed.active === "string" && Array.isArray(parsed.players)) return parsed;
    }
    const legacy = window.localStorage.getItem(legacyKey(gameId));
    return legacy ? { active: legacy, players: [{ nickname: null, token: legacy }] } : null;
  } catch {
    return null;
  }
}

function writeGame(gameId: string, game: StoredGame) {
  try {
    window.localStorage.setItem(key(gameId), JSON.stringify(game));
    window.localStorage.removeItem(legacyKey(gameId));
  } catch {
    // private mode without storage: the run still works until the tab closes
  }
}

/** Token of the participant this browser shows for the game. */
export function readPlayerToken(gameId: string): string | null {
  return readGame(gameId)?.active ?? null;
}

/** Every participant this browser has joined the game as. */
export function readStoredPlayers(gameId: string): StoredPlayer[] {
  return readGame(gameId)?.players ?? [];
}

/** Remembers a participant (new, or one whose nickname was just looked up) and makes it the active one. */
export function savePlayerToken(gameId: string, token: string, nickname: string | null = null) {
  const game = readGame(gameId) ?? { active: token, players: [] };
  const others = game.players.filter((player) => player.token !== token);
  const known = game.players.find((player) => player.token === token);
  writeGame(gameId, { active: token, players: [...others, { token, nickname: nickname ?? known?.nickname ?? null }] });
}

// The latest run is also kept here, so a refresh before a save lands (or while
// the network is down) resumes exactly where the participant left off. The
// slot names the participant, so two participants in one browser keep apart.
const runKey = (slot: string) => `team-game:run:${slot}`;

/** Slot for one participant's run backup. */
export const runSlot = (gameId: string, token: string) => `${gameId}:${token.slice(0, 16)}`;

export function readLocalRun<T>(slot: string): T | null {
  try {
    const raw = window.localStorage.getItem(runKey(slot));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveLocalRun(slot: string, run: unknown) {
  try {
    window.localStorage.setItem(runKey(slot), JSON.stringify(run));
  } catch {
    // storage full or unavailable: the server copy still resumes the run
  }
}
