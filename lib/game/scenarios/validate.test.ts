import { describe, expect, test } from "vitest";

import { validateScenario } from "@/lib/game/scenarios/validate";
import type { Choice, Scenario, Situation } from "@/lib/game/types";

const choice = (overrides: Partial<Choice> = {}): Choice => ({
  text: "선택",
  a: 4,
  b: -2,
  reaction: "반응",
  face: "🙂",
  scene: [["🙂", 40, 18, "bob", 44]],
  sfx: "휙",
  ...overrides,
});

const situation = (id: string, choices: Choice[] = Array.from({ length: 5 }, () => choice())): Situation => ({
  id,
  clock: "월요일 09:00",
  title: "제목",
  speaker: "김대리",
  face: "😮",
  sfx: "두둥!",
  scene: [["🧑‍💼", 70, 18, "walkR", 50]],
  line: "대사",
  choices,
});

const base = (prefix: string, count = 10) => Array.from({ length: count }, (_, k) => situation(`${prefix}-${k + 1}`));

function scenario(overrides: { lead?: Situation[]; leadFollowUps?: Situation[] } = {}): Scenario {
  const byId = (list: Situation[]) => Object.fromEntries(list.map((s) => [s.id, s]));
  return {
    id: "sample-office",
    name: "예시",
    icon: "🏢",
    blurb: "소개",
    roles: {
      lead: { base: overrides.lead ?? base("lead"), followUps: byId(overrides.leadFollowUps ?? []) },
      member: { base: base("member"), followUps: {} },
    },
  };
}

describe("validateScenario", () => {
  test("규칙을 지킨 시나리오에는 문제가 없다", () => {
    expect(validateScenario(scenario())).toEqual([]);
  });

  test("한 판에 필요한 기본 상황 10개보다 적으면 알려 준다", () => {
    expect(validateScenario(scenario({ lead: base("lead", 9) })).join()).toContain("10");
  });

  test("선택지가 5개가 아니면 알려 준다", () => {
    const lead = base("lead");
    lead[0] = situation("lead-1", [choice(), choice()]);
    expect(validateScenario(scenario({ lead })).join()).toContain("lead-1");
  });

  test("두 게이지를 모두 10 이상 올리는 정답 선택지를 막는다", () => {
    const lead = base("lead");
    lead[0] = situation("lead-1", [choice({ a: 10, b: 12 }), choice(), choice(), choice(), choice()]);
    expect(validateScenario(scenario({ lead })).join()).toContain("lead-1");
  });

  test("없는 후속 상황을 가리키거나, 어디서도 이어지지 않는 후속 상황을 알려 준다", () => {
    const lead = base("lead");
    lead[0] = situation("lead-1", [choice({ tag: "lead-missing" }), choice(), choice(), choice(), choice()]);
    const problems = validateScenario(scenario({ lead, leadFollowUps: [situation("lead-orphan")] })).join("\n");
    expect(problems).toContain("lead-missing");
    expect(problems).toContain("lead-orphan");
  });

  test("후속 상황의 선택지가 또 후속 상황을 남기면 알려 준다", () => {
    const lead = base("lead");
    lead[0] = situation("lead-1", [choice({ tag: "lead-f1" }), choice(), choice(), choice(), choice()]);
    const followUp = situation("lead-f1", [choice({ tag: "lead-f1" }), choice(), choice(), choice(), choice()]);
    expect(validateScenario(scenario({ lead, leadFollowUps: [followUp] })).join()).toContain("lead-f1");
  });

  test("상황 id가 겹치면 알려 준다", () => {
    const lead = base("lead");
    lead[1] = situation("lead-1");
    expect(validateScenario(scenario({ lead })).join()).toContain("lead-1");
  });

  test("시나리오 id는 소문자, 숫자, 하이픈만 쓴다", () => {
    expect(validateScenario({ ...scenario(), id: "Factory 1" }).join()).toContain("id");
  });
});
