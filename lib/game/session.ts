// A participant's token lives only in this browser: the same device and browser
// can come back to the same game, nobody else can act as them.
const key = (gameId: string) => `team-game:player:${gameId}`;

export function readPlayerToken(gameId: string): string | null {
  try {
    return window.localStorage.getItem(key(gameId));
  } catch {
    return null;
  }
}

export function savePlayerToken(gameId: string, token: string) {
  try {
    window.localStorage.setItem(key(gameId), token);
  } catch {
    // private mode without storage: the run still works until the tab closes
  }
}

// The latest run is also kept here, so a refresh before a save lands (or while
// the network is down) resumes exactly where the participant left off.
const runKey = (gameId: string) => `team-game:run:${gameId}`;

export function readLocalRun<T>(gameId: string): T | null {
  try {
    const raw = window.localStorage.getItem(runKey(gameId));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveLocalRun(gameId: string, run: unknown) {
  try {
    window.localStorage.setItem(runKey(gameId), JSON.stringify(run));
  } catch {
    // storage full or unavailable: the server copy still resumes the run
  }
}
