import type { Actor, Role } from "@/lib/game/types";

export type CardEffect = "protectA" | "protectB" | "boostB" | "skip";

export type ChanceCard = {
  id: string;
  icon: string;
  name: string;
  description: string;
  effect: CardEffect;
};

export const CARDS: Readonly<Record<Role, readonly ChanceCard[]>> = {
  lead: [
    { id: "lead-sangmu", icon: "🧑‍💼", name: "상무님 찬스", description: "이번 선택의 성과 손해 없애기", effect: "protectA" },
    { id: "lead-half-day", icon: "🏖️", name: "반차 선물", description: "이번 선택의 팀원 만족 손해 없애기", effect: "protectB" },
    { id: "lead-dinner", icon: "🍻", name: "회식 카드", description: "이번 선택에 팀원 만족 +10", effect: "boostB" },
  ],
  member: [
    { id: "member-template", icon: "📑", name: "보고서 템플릿", description: "이번 선택의 성과 손해 없애기", effect: "protectA" },
    { id: "member-coffee", icon: "☕", name: "커피 기프티콘", description: "이번 선택의 관계 손해 없애기", effect: "protectB" },
    { id: "member-play-dumb", icon: "🙈", name: "모르는 척", description: "이번 상황을 그냥 건너뛰기", effect: "skip" },
  ],
};

export function findCard(role: Role, id: string): ChanceCard | undefined {
  return CARDS[role].find((card) => card.id === id);
}

/** What happens on screen when the clock runs out or a card skips the situation. */
export type SpecialOutcome = {
  label: string;
  reaction: string;
  face: string;
  scene: readonly Actor[];
  sfx: string;
};

export const TIMEOUT_OUTCOME: Readonly<Record<Role, SpecialOutcome>> = {
  lead: {
    label: "(시간 초과)",
    reaction: "우물쭈물하는 사이 상무님은 다른 팀에 일을 맡겼고, 팀원들은 눈치만 봅니다.",
    face: "😵",
    scene: [["😵", 44, 18, "wobble", 50], ["⏰", 68, 54, "shake", 34], ["❓", 26, 70, "float", 26]],
    sfx: "시간 초과!",
  },
  member: {
    label: "(시간 초과)",
    reaction: "우물쭈물하는 사이 팀장님은 자리를 떴고, 동료들은 고개를 갸웃합니다.",
    face: "😵",
    scene: [["😵", 44, 18, "wobble", 50], ["⏰", 68, 54, "shake", 34], ["❓", 26, 70, "float", 26]],
    sfx: "시간 초과!",
  },
};

export const SKIP_OUTCOME: SpecialOutcome = {
  label: "(모르는 척)",
  reaction: "고개를 푹 숙이고 모니터 속으로 숨었습니다. 아무도 눈치채지 못했… 겠죠?",
  face: "🙈",
  scene: [["🙈", 44, 18, "droop", 50], ["💨", 68, 34, "float", 30]],
  sfx: "스르륵",
};
