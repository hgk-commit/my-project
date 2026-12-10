import { beforeEach, describe, expect, test } from "vitest";

import { readPlayerToken, readStoredPlayers, runSlot, savePlayerToken } from "@/lib/game/session";

describe("한 브라우저의 참가 기록", () => {
  beforeEach(() => window.localStorage.clear());

  test("같은 게임에 닉네임 두 개로 들어오면 둘 다 남고, 마지막에 연 사람이 화면에 나온다", () => {
    savePlayerToken("g1", "token-boojang", "김부장");
    savePlayerToken("g1", "token-daeri", "김대리");
    expect(readPlayerToken("g1")).toBe("token-daeri");
    expect(readStoredPlayers("g1")).toEqual([
      { token: "token-boojang", nickname: "김부장" },
      { token: "token-daeri", nickname: "김대리" },
    ]);

    // 김부장으로 다시 들어오면 김부장 기록으로 돌아간다
    savePlayerToken("g1", "token-boojang", "김부장");
    expect(readPlayerToken("g1")).toBe("token-boojang");
    expect(readStoredPlayers("g1")).toHaveLength(2);
  });

  test("게임마다 따로 기억한다", () => {
    savePlayerToken("g1", "a", "김부장");
    savePlayerToken("g2", "b", "김대리");
    expect(readPlayerToken("g1")).toBe("a");
    expect(readPlayerToken("g2")).toBe("b");
  });

  test("예전 방식으로 저장된 토큰도 이어서 쓰고, 닉네임을 알게 되면 새 방식으로 옮긴다", () => {
    window.localStorage.setItem("team-game:player:g1", "old-token");
    expect(readPlayerToken("g1")).toBe("old-token");
    expect(readStoredPlayers("g1")).toEqual([{ token: "old-token", nickname: null }]);

    savePlayerToken("g1", "old-token", "김부장");
    savePlayerToken("g1", "new-token", "김대리");
    expect(window.localStorage.getItem("team-game:player:g1")).toBeNull();
    expect(readStoredPlayers("g1").map((player) => player.nickname)).toEqual(["김부장", "김대리"]);
  });

  test("진행 백업은 참가자마다 칸이 다르다", () => {
    expect(runSlot("g1", "token-boojang-xxxxxxxx")).not.toBe(runSlot("g1", "token-daeri-xxxxxxxxxx"));
  });
});
