import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { getScenario, SCENARIOS } from "@/lib/game/scenarios";
import { buildScenarios, OUTPUT_FILE, serialize } from "@/lib/game/scenarios/build";
import { ROLES } from "@/lib/game/types";

test("content/scenarios의 모든 md 파일이 형식과 게임 규칙을 지킨다", () => {
  expect(buildScenarios().problems).toEqual([]);
});

test("앱이 읽는 generated.json이 md 파일과 같다 (다르면 bun run scenarios)", () => {
  // line endings may become CRLF on a Windows checkout; only the content matters
  expect(readFileSync(OUTPUT_FILE, "utf8").replace(/\r\n/g, "\n")).toBe(serialize(buildScenarios().scenarios));
});

test("시나리오 id가 겹치지 않는다", () => {
  expect(new Set(SCENARIOS.map((scenario) => scenario.id)).size).toBe(SCENARIOS.length);
});

const scenario = getScenario("quarter-close")!;

describe.each(ROLES)("시나리오 “분기 마감을 앞둔 사무 조직”의 %s 콘텐츠", (role) => {
  const { base, followUps } = scenario.roles[role];
  const followUpList = Object.values(followUps);
  const all = [...base, ...followUpList];

  test("기본 상황 15개와 후속 상황 6개가 있고, 모든 상황에 선택지가 5개씩 있다", () => {
    expect(base).toHaveLength(15);
    expect(followUpList).toHaveLength(6);
    for (const situation of all) expect(situation.choices, situation.id).toHaveLength(5);
  });

  test("상황 id가 겹치지 않는다", () => {
    expect(new Set(all.map((situation) => situation.id)).size).toBe(21);
  });

  test("기본 상황 6개에 꼬리표 선택지가 있고, 모든 후속 상황이 어떤 꼬리표에서 이어진다", () => {
    const tagged = base.filter((situation) => situation.choices.some((choice) => choice.tag));
    expect(tagged).toHaveLength(6);

    const tags = new Set(base.flatMap((situation) => situation.choices.flatMap((choice) => (choice.tag ? [choice.tag] : []))));
    for (const tag of tags) expect(followUps, `unknown tag ${tag}`).toHaveProperty(tag);
    for (const id of Object.keys(followUps)) expect(tags, `unreachable ${id}`).toContain(id);
  });

  test("후속 상황의 선택지는 꼬리표를 남기지 않는다", () => {
    for (const situation of followUpList) {
      for (const choice of situation.choices) expect(choice.tag, situation.id).toBeUndefined();
    }
  });

  test("어떤 선택지도 두 게이지를 모두 크게(10 이상) 올리는 정답이 되지 않는다", () => {
    for (const situation of all) {
      for (const choice of situation.choices) {
        expect(Math.min(choice.a, choice.b), `${situation.id}: ${choice.text}`).toBeLessThan(10);
      }
    }
  });

  test("상황마다 시계 배지, 제목, 등장인물, 대사, 장면, 효과음이 있고 선택지마다 반응과 장면이 있다", () => {
    for (const situation of all) {
      expect([situation.clock, situation.title, situation.speaker, situation.face, situation.line, situation.sfx].every(Boolean), situation.id).toBe(true);
      expect(situation.scene.length, situation.id).toBeGreaterThan(0);
      for (const choice of situation.choices) {
        expect([choice.text, choice.reaction, choice.face, choice.sfx].every(Boolean), choice.text).toBe(true);
        expect(choice.scene.length, choice.text).toBeGreaterThan(0);
      }
    }
  });
});

test("프로토타입에 있던 상황을 그대로 담는다", () => {
  const titles = (role: "lead" | "member") =>
    [...scenario.roles[role].base, ...Object.values(scenario.roles[role].followUps)].map((situation) => situation.title);

  expect(titles("lead")).toEqual(
    expect.arrayContaining([
      "퇴근 2분 전, 상무님 등장", "에이스의 다크서클", "신입의 대담한 제안", "회식 날짜 대참사", "숫자가 안 맞는다",
      "박선임의 깜짝 제안", "박선임의 이직 고민", "신입의 엑셀 대참사",
    ]),
  );
  expect(titles("member")).toEqual(
    expect.arrayContaining([
      "“잠깐 얘기 좀 할까요?”", "내 아이디어, 남의 발표", "옆자리의 SOS", "아무도 원하지 않는 업무", "팀장님 부탁 vs 곱창 약속",
      "공동 발표의 날", "탕비실 냉전",
    ]),
  );
});
