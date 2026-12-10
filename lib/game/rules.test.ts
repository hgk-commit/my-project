import { describe, expect, test } from "vitest";

import { headcountTarget, parseExpectedPlayers } from "@/lib/game/rules";

describe("참여 인원", () => {
  test("비우면 정하지 않은 것이고, 1–500의 정수만 받는다", () => {
    expect(parseExpectedPlayers("")).toEqual({ ok: true, value: null });
    expect(parseExpectedPlayers("  ")).toEqual({ ok: true, value: null });
    expect(parseExpectedPlayers("20")).toEqual({ ok: true, value: 20 });
    expect(parseExpectedPlayers("500")).toEqual({ ok: true, value: 500 });
    expect(parseExpectedPlayers("0")).toEqual({ ok: false });
    expect(parseExpectedPlayers("501")).toEqual({ ok: false });
    expect(parseExpectedPlayers("2.5")).toEqual({ ok: false });
    expect(parseExpectedPlayers("-3")).toEqual({ ok: false });
  });

  test("큰 화면은 정한 인원을 기준으로 세고, 더 많이 들어오면 들어온 사람 수로 센다", () => {
    expect(headcountTarget(12, 20)).toBe(20);
    expect(headcountTarget(23, 20)).toBe(23);
    expect(headcountTarget(12, null)).toBe(12);
  });
});
