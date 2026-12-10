import { describe, expect, test } from "vitest";

import {
  advance,
  choose,
  currentSituation,
  isFinished,
  playDumb,
  startRun,
  timeOut,
  toggleCard,
  type RunState,
} from "@/lib/game/engine";
import { endingFor, finalScore } from "@/lib/game/rules";
import { getScenario } from "@/lib/game/scenarios";

const scenario = getScenario("quarter-close")!;

function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const leadBaseIds = scenario.roles.lead.base.map((situation) => situation.id);

/** A lead run whose slots are the base situations in content order. */
function leadRunInOrder(): RunState {
  return { ...startRun(scenario, "lead", seeded(1)), slots: leadBaseIds.slice(0, 10) };
}

function situationId(state: RunState) {
  return currentSituation(scenario, state)?.situation.id;
}

/** Pick the choice at `choice` on every situation until `index` is reached. */
function playTo(state: RunState, index: number, choice = 1): RunState {
  let run = state;
  for (let guard = 0; run.index < index && guard < 20; guard++) run = advance(choose(scenario, run, choice));
  return run;
}

describe("상황 배정", () => {
  test("역할의 기본 상황 15개 중 10개를 겹치지 않게 받고, 게이지 두 개는 50에서 시작한다", () => {
    const run = startRun(scenario, "member", seeded(7));
    const memberBaseIds = scenario.roles.member.base.map((situation) => situation.id);

    expect(run.slots).toHaveLength(10);
    expect(new Set(run.slots).size).toBe(10);
    for (const id of run.slots) expect(memberBaseIds).toContain(id);
    expect(run.index).toBe(0);
    expect([run.a, run.b]).toEqual([50, 50]);
    expect(currentSituation(scenario, run)?.isFollowUp).toBe(false);
  });

  test("같은 역할로 시작한 두 참가자의 상황 순서가 다르다", () => {
    const first = startRun(scenario, "lead", seeded(1));
    const second = startRun(scenario, "lead", seeded(2));

    expect(first.slots).not.toEqual(second.slots);
  });
});

describe("선택", () => {
  test("고른 선택지의 변화량만큼 두 게이지가 바뀌고, 고른 뒤에는 다른 선택지를 고를 수 없다", () => {
    const run = leadRunInOrder(); // 퇴근 2분 전, 상무님 등장
    const picked = choose(scenario, run, 1); // +14, -12

    expect([picked.a, picked.b]).toEqual([64, 38]);
    expect(picked.resolution).toEqual({ kind: "choice", choice: 1, da: 14, db: -12, card: null });
    expect(picked.answered).toBe(1);

    const again = choose(scenario, picked, 0);
    expect(again).toEqual(picked);
  });

  test("게이지는 0보다 작아지거나 100보다 커지지 않는다", () => {
    const low = choose(scenario, { ...leadRunInOrder(), a: 3, b: 96 }, 4); // -12, +8

    expect([low.a, low.b]).toEqual([0, 100]);
  });

  test("다음 상황으로 넘어가면 번호가 하나 늘고, 10개를 다 풀면 끝난다", () => {
    const first = advance(choose(scenario, leadRunInOrder(), 0));
    expect(first.index).toBe(1);
    expect(first.resolution).toBeNull();
    expect(isFinished(first)).toBe(false);

    const done = playTo(first, 10);
    expect(done.answered).toBe(10);
    expect(isFinished(done)).toBe(true);
    expect(currentSituation(scenario, done)).toBeNull();
  });

  test("고르기 전에는 다음 상황으로 넘어갈 수 없다", () => {
    const run = leadRunInOrder();

    expect(advance(run)).toEqual(run);
  });
});

describe("후속 상황", () => {
  // 1번 자리: "에이스의 다크서클" — A: lead-ace-macro, B: lead-ace-leaving
  test("꼬리표가 붙은 선택지를 고르면 2개 뒤 상황이 그 꼬리표의 후속 상황이 된다", () => {
    const atAce = playTo(leadRunInOrder(), 1);
    expect(situationId(atAce)).toBe("lead-ace-dark-circles");

    const tagged = playTo(advance(choose(scenario, atAce, 0)), 3);
    expect(currentSituation(scenario, tagged)).toEqual({
      situation: scenario.roles.lead.followUps["lead-ace-macro"],
      isFollowUp: true,
    });
  });

  test("같은 상황에서 다른 꼬리표 선택지를 고르면 다른 후속 상황이 나온다", () => {
    const atAce = playTo(leadRunInOrder(), 1);
    const other = playTo(advance(choose(scenario, atAce, 1)), 3);

    expect(situationId(other)).toBe("lead-ace-leaving");
  });

  test("9번째나 10번째 상황에서 붙은 꼬리표는 후속 상황을 남기지 않는다", () => {
    const run = { ...leadRunInOrder(), slots: [...leadBaseIds.slice(2, 10), "lead-ace-dark-circles", leadBaseIds[0]] };
    const atNinth = playTo(run, 8);
    expect(situationId(atNinth)).toBe("lead-ace-dark-circles");

    const after = choose(scenario, atNinth, 0);
    expect(after.slots).toEqual(run.slots);
  });

  test("2개 뒤 자리에 이미 후속 상황이 있으면 그 뒤의 가장 가까운 기본 상황 자리를 대신한다", () => {
    // 0: 퇴근 2분 전(C → lead-boss-call), 1: 에이스의 다크서클(A → lead-ace-macro)
    const run = leadRunInOrder();
    const afterBoss = advance(choose(scenario, run, 2));
    expect(afterBoss.slots[2]).toBe("lead-boss-call");

    const afterAce = choose(scenario, afterBoss, 0);
    expect(afterAce.slots[2]).toBe("lead-boss-call");
    expect(afterAce.slots[3]).toBe("lead-ace-macro");
  });

  test("이미 받은 후속 상황은 다시 나오지 않는다", () => {
    // "숫자가 안 맞는다"의 C도 lead-boss-call을 남긴다
    const run = { ...leadRunInOrder(), slots: [leadBaseIds[0], leadBaseIds[4], ...leadBaseIds.slice(5, 13)] };
    const afterFirst = advance(choose(scenario, run, 2)); // 퇴근 2분 전 C → slot 2
    const afterSecond = choose(scenario, afterFirst, 2); // 숫자가 안 맞는다 C → would be slot 3

    expect(afterSecond.slots.filter((id) => id === "lead-boss-call")).toHaveLength(1);
  });
});

describe("제한 시간", () => {
  test("시간 초과는 두 게이지를 각각 5씩 줄이고 꼬리표를 남기지 않는다", () => {
    const atAce = playTo(leadRunInOrder(), 1);
    const timedOut = timeOut(atAce);

    expect([timedOut.a - atAce.a, timedOut.b - atAce.b]).toEqual([-5, -5]);
    expect(timedOut.resolution).toEqual({ kind: "timeout", choice: null, da: -5, db: -5, card: null });
    expect(timedOut.slots).toEqual(atAce.slots);
    expect(choose(scenario, timedOut, 0)).toEqual(timedOut);
  });

  test("카드를 준비한 채 시간 초과가 되면 카드는 쓰이지 않고 준비 상태로 남는다", () => {
    const armed = toggleCard(leadRunInOrder(), "lead-sangmu");
    const timedOut = timeOut(armed);

    expect(timedOut.armed).toBe("lead-sangmu");
    expect(timedOut.usedCards).toEqual([]);
    expect(advance(timedOut).armed).toBe("lead-sangmu");
  });
});

describe("찬스 카드", () => {
  test("손해 없애기 카드는 그 게이지가 줄어드는 변화를 0으로 바꾸고, 사용한 카드는 다시 쓸 수 없다", () => {
    const armed = toggleCard(leadRunInOrder(), "lead-half-day"); // 팀원 만족 손해 없애기
    expect(armed.armed).toBe("lead-half-day");

    const picked = choose(scenario, armed, 1); // +14, -12
    expect([picked.a, picked.b]).toEqual([64, 50]);
    expect(picked.resolution).toEqual({ kind: "choice", choice: 1, da: 14, db: 0, card: "lead-half-day" });
    expect(picked.usedCards).toEqual(["lead-half-day"]);
    expect(picked.armed).toBeNull();

    const next = advance(picked);
    expect(toggleCard(next, "lead-half-day")).toEqual(next);
  });

  test("손해 없애기 카드는 늘어나는 변화를 그대로 둔다", () => {
    const picked = choose(scenario, toggleCard(leadRunInOrder(), "lead-sangmu"), 1); // +14, -12

    expect([picked.a, picked.b]).toEqual([64, 38]);
    expect(picked.usedCards).toEqual(["lead-sangmu"]);
  });

  test("준비한 카드를 다시 누르면 취소된다", () => {
    const run = leadRunInOrder();

    expect(toggleCard(toggleCard(run, "lead-dinner"), "lead-dinner").armed).toBeNull();
  });

  test("고른 뒤에는 카드를 준비할 수 없다", () => {
    const picked = choose(scenario, leadRunInOrder(), 0);

    expect(toggleCard(picked, "lead-dinner")).toEqual(picked);
  });

  test("회식 카드는 그 선택의 팀원 만족 변화에 10을 더한다", () => {
    const picked = choose(scenario, toggleCard(leadRunInOrder(), "lead-dinner"), 1); // +14, -12

    expect([picked.a, picked.b]).toEqual([64, 48]);
    expect(picked.resolution?.db).toBe(-2);
  });

  test("모르는 척은 게이지 변화 없이 그 상황을 마치고, 꼬리표도 남기지 않는다", () => {
    const memberIds = scenario.roles.member.base.map((situation) => situation.id);
    const run = { ...startRun(scenario, "member", seeded(3)), slots: memberIds.slice(0, 10) };
    const skipped = playDumb(run); // 0번: "잠깐 얘기 좀 할까요?" — A에 꼬리표가 있다

    expect([skipped.a, skipped.b]).toEqual([50, 50]);
    expect(skipped.resolution).toEqual({ kind: "skip", choice: null, da: 0, db: 0, card: "member-play-dumb" });
    expect(skipped.usedCards).toEqual(["member-play-dumb"]);
    expect(skipped.slots).toEqual(run.slots);
    expect(skipped.answered).toBe(1);
    expect(advance(skipped).index).toBe(1);
    expect(playDumb(advance(skipped))).toEqual(advance(skipped));
  });

  test("모르는 척은 준비하는 카드가 아니고, 팀장 역할은 쓸 수 없다", () => {
    const member = startRun(scenario, "member", seeded(3));
    expect(toggleCard(member, "member-play-dumb")).toEqual(member);

    const lead = leadRunInOrder();
    expect(playDumb(lead)).toEqual(lead);
  });
});

describe("이어 하기", () => {
  test("저장했다가 불러온 상태로 같은 상황 번호, 게이지, 카드 상태에서 이어 할 수 있다", () => {
    const played = toggleCard(advance(choose(scenario, playTo(leadRunInOrder(), 2), 0)), "lead-dinner");
    const restored = JSON.parse(JSON.stringify(played)) as RunState;

    expect(restored).toEqual(played);
    expect(choose(scenario, restored, 3)).toEqual(choose(scenario, played, 3));
  });
});

describe("최종 점수와 결말", () => {
  test("최종 점수는 두 게이지의 합에서 차이를 뺀 값이다", () => {
    expect(finalScore(78, 66)).toBe(132);
    expect(finalScore(88, 24)).toBe(48);
    expect(finalScore(50, 50)).toBe(100);
  });

  test("최종 점수가 기준선 110 이상이면 승진, 낮으면 유지 결말을 받는다", () => {
    expect(endingFor("lead", 110)).toMatchObject({ promoted: true, name: "임원 승진" });
    expect(endingFor("lead", 108)).toMatchObject({ promoted: false, name: "팀장 유지" });
    expect(endingFor("member", 132)).toMatchObject({ promoted: true, name: "팀장 승진" });
    expect(endingFor("member", 48)).toMatchObject({ promoted: false, name: "팀원 유지" });
  });
});
