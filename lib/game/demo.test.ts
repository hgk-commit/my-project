import { describe, expect, test } from "vitest";

import { demoBots, demoRanking, playRandomRun, type DemoPlayer } from "@/lib/game/demo";
import { finalScore, GAUGE_MAX, GAUGE_MIN } from "@/lib/game/rules";
import { SCENARIOS } from "@/lib/game/scenarios";

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

describe("데모 모드", () => {
  test.each(SCENARIOS.map((scenario) => [scenario.id, scenario] as const))(
    "%s: 가상 참가자는 역할마다 5명이고 한 판을 끝까지 푼 점수를 가진다",
    (_, scenario) => {
      const bots = demoBots(scenario, "나", seeded(7));
      expect(bots.filter((bot) => bot.role === "lead")).toHaveLength(5);
      expect(bots.filter((bot) => bot.role === "member")).toHaveLength(5);
      for (const bot of bots) {
        expect(bot.answered).toBe(10);
        for (const gauge of [bot.a, bot.b]) {
          expect(gauge).toBeGreaterThanOrEqual(GAUGE_MIN);
          expect(gauge).toBeLessThanOrEqual(GAUGE_MAX);
        }
      }
      const run = playRandomRun(scenario, "lead", seeded(3));
      expect(run.a === 50 && run.b === 50).toBe(false);
    },
  );

  test("내 닉네임과 같은 가상 참가자는 빼고 다른 이름으로 채운다", () => {
    const bots = demoBots(SCENARIOS[0], "가상 김대리", seeded(1));
    expect(bots.map((bot) => bot.nickname)).not.toContain("가상 김대리");
    expect(bots.filter((bot) => bot.role === "member")).toHaveLength(5);
  });

  test("순위는 역할별로 점수 순이고, 나는 내 역할 순위에만 들어가며 동점이면 가상 참가자 뒤에 선다", () => {
    const bots: DemoPlayer[] = [
      { nickname: "가상 A", role: "lead", a: 60, b: 60, answered: 10 },
      { nickname: "가상 B", role: "lead", a: 40, b: 70, answered: 10 },
      { nickname: "가상 C", role: "member", a: 50, b: 50, answered: 10 },
    ];
    const me: DemoPlayer = { nickname: "나", role: "lead", a: 60, b: 60, answered: 10 };
    const ranking = demoRanking(me, bots);
    expect(ranking.map((row) => [row.role, row.rank, row.nickname])).toEqual([
      ["lead", 1, "가상 A"],
      ["lead", 2, "나"],
      ["lead", 3, "가상 B"],
      ["member", 1, "가상 C"],
    ]);
    expect(ranking[1].score).toBe(finalScore(60, 60));
  });
});
