import type { Role } from "@/lib/game/types";

export const SITUATIONS_PER_RUN = 10;
export const START_GAUGE = 50;
export const GAUGE_MIN = 0;
export const GAUGE_MAX = 100;
export const TIME_LIMIT_SECONDS = 30;
export const HURRY_SECONDS = 5;
export const TIMEOUT_PENALTY = 5;
/** A tagged choice brings its follow-up situation this many situations later. */
export const FOLLOW_UP_DISTANCE = 2;
export const PROMOTION_THRESHOLD = 110;
export const BOOST_AMOUNT = 10;
/** Range the host may give as the expected headcount (matches the database check). */
export const EXPECTED_PLAYERS_MIN = 1;
export const EXPECTED_PLAYERS_MAX = 500;

/** Reads a headcount typed by the host: "" means not set, anything else must be a whole number in range. */
export function parseExpectedPlayers(raw: string): { ok: true; value: number | null } | { ok: false } {
  const text = raw.trim();
  if (!text) return { ok: true, value: null };
  if (!/^\d+$/.test(text)) return { ok: false };
  const value = Number(text);
  return value >= EXPECTED_PLAYERS_MIN && value <= EXPECTED_PLAYERS_MAX ? { ok: true, value } : { ok: false };
}

/** What the big screen counts against: the target, or everyone who joined once more people came than expected. */
export function headcountTarget(joined: number, expected: number | null): number {
  return expected === null ? joined : Math.max(expected, joined);
}

export type RoleInfo = {
  name: string;
  icon: string;
  pitch: string;
  gauges: readonly [string, string];
  promoted: string;
  stayed: string;
  promotedIcon: string;
  stayedIcon: string;
};

export const ROLE_INFO: Readonly<Record<Role, RoleInfo>> = {
  lead: {
    name: "팀장 역할",
    icon: "👔",
    pitch: "성과도 내고, 팀원들 마음도 챙겨야 합니다",
    gauges: ["성과", "팀원 만족"],
    promoted: "임원 승진",
    stayed: "팀장 유지",
    promotedIcon: "🏢",
    stayedIcon: "🪑",
  },
  member: {
    name: "팀원 역할",
    icon: "🙋",
    pitch: "성과를 올리면서 동료, 팀장과도 잘 지내야 합니다",
    gauges: ["성과", "관계"],
    promoted: "팀장 승진",
    stayed: "팀원 유지",
    promotedIcon: "👔",
    stayedIcon: "💼",
  },
};

/** Sum of both gauges minus their gap: leaning to one side costs points. */
export function finalScore(a: number, b: number): number {
  return a + b - Math.abs(a - b);
}

export type Ending = { promoted: boolean; name: string; icon: string };

export function endingFor(role: Role, score: number): Ending {
  const info = ROLE_INFO[role];
  const promoted = score >= PROMOTION_THRESHOLD;
  return promoted
    ? { promoted, name: info.promoted, icon: info.promotedIcon }
    : { promoted, name: info.stayed, icon: info.stayedIcon };
}

export function endingMessage(role: Role, a: number, b: number): string {
  const { promoted } = endingFor(role, finalScore(a, b));
  if (role === "lead") {
    if (promoted) return "성과도 챙기고 팀원들 마음도 지켰어요. 내일부터 임원실로 출근합니다!";
    return a > b
      ? "성과는 최고였는데, 팀원들이 조금 지쳤어요. 다음 분기에도 팀장 자리를 지킵니다."
      : "팀원들은 행복했지만 숫자가 조금 아쉬웠어요. 다음 분기에도 팀장 자리를 지킵니다.";
  }
  if (promoted) return "일도 잘하고 동료, 팀장과의 관계도 탄탄했어요. 축하합니다, 새 팀장님!";
  return a > b
    ? "성과는 좋았는데 관계가 조금 서먹해졌어요. 다음 분기를 기대해요!"
    : "모두와 사이는 좋았는데 성과가 조금 아쉬웠어요. 다음 분기를 기대해요!";
}
