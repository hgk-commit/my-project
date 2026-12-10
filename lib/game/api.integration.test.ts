// @vitest-environment node
//
// Runs against the real Supabase project named in .env.local
// (`bun run test:db`). Skipped when the publishable key is not available.
import { describe, expect, test } from "vitest";

import {
  createGame,
  findGame,
  GameApiError,
  getHostView,
  getPlayerView,
  getResults,
  joinGame,
  revealResults,
  saveRun,
  startRole,
} from "@/lib/game/api";
import { advance, choose, startRun } from "@/lib/game/engine";
import { getScenario } from "@/lib/game/scenarios";

const scenario = getScenario("quarter-close")!;
import { getSupabase } from "@/lib/supabase/client";

const configured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

async function errorCode(promise: Promise<unknown>) {
  try {
    await promise;
    return "no error";
  } catch (error) {
    return error instanceof GameApiError ? error.code : String(error);
  }
}

describe.skipIf(!configured)("게임 데이터 API (실제 Supabase)", () => {
  test("게임 한 판을 열고, 입장하고, 풀고, 공개하는 흐름이 규칙대로 동작한다", async () => {
    const game = await createGame("통합 테스트 워크샵", "quarter-close");
    expect(game.joinCode).toMatch(/^\d{6}$/);
    expect(game.hostKey.length).toBeGreaterThanOrEqual(64);
    expect(await findGame(game.joinCode)).toEqual({ gameId: game.gameId, revealed: false });

    // 입장: 같은 닉네임과 틀린 코드는 막힌다
    const alice = await joinGame(game.joinCode, "통합앨리스");
    expect(alice.gameId).toBe(game.gameId);
    expect(await errorCode(joinGame(game.joinCode, "통합앨리스"))).toBe("nickname_taken");
    expect(await errorCode(joinGame(game.joinCode, " "))).toBe("nickname_invalid");
    expect(await errorCode(joinGame(game.joinCode, "열한글자닉네임입니다요"))).toBe("nickname_invalid");
    const wrongCode = game.joinCode === "000000" ? "000001" : "000000";
    const wrong = await findGame(wrongCode);
    if (!wrong) expect(await errorCode(joinGame(wrongCode, "아무개"))).toBe("game_not_found");
    const bob = await joinGame(game.joinCode, "통합밥");

    // 역할 고르기는 한 번만
    const aliceRun = startRun(scenario, "lead");
    const started = await startRole(alice.token, "lead", aliceRun);
    expect(started.player.role).toBe("lead");
    expect(started.player.run).toEqual(aliceRun);
    const again = await startRole(alice.token, "member", startRun(scenario, "member"));
    expect(again.player.role).toBe("lead");
    expect(again.player.run).toEqual(aliceRun);
    await startRole(bob.token, "member", startRun(scenario, "member"));

    // 진행: 저장한 상태를 그대로 돌려받는다
    let run = aliceRun;
    for (let i = 0; i < 10; i++) run = advance(choose(scenario, run, 0));
    await saveRun(alice.token, run);
    const resumed = await getPlayerView(alice.token);
    expect(resumed.player.run).toEqual(run);
    expect([resumed.player.a, resumed.player.b, resumed.player.answered]).toEqual([run.a, run.b, 10]);
    expect(resumed.result).toBeNull();

    // 진행 중 큰 화면에는 인원과 닉네임만 있고 점수는 없다
    const live = await getHostView(game.hostKey);
    expect(live.counts).toEqual({ joined: 2, lead: 1, member: 1, finished: 1 });
    expect(live.nicknames).toEqual(["통합앨리스", "통합밥"]);
    expect(live.ranking).toBeNull();
    expect(JSON.stringify(live)).not.toContain(`"score"`);
    expect(await getResults(game.gameId)).toBeNull();
    expect(await errorCode(getHostView("not-a-host-key"))).toBe("game_not_found");

    // 결과 공개
    const revealed = await revealResults(game.hostKey);
    expect(revealed.game.revealedAt).not.toBeNull();
    const ranking = revealed.ranking ?? [];
    expect(ranking.map((row) => [row.nickname, row.role, row.rank, row.answered])).toEqual([
      ["통합앨리스", "lead", 1, 10],
      ["통합밥", "member", 1, 0],
    ]);
    expect(ranking[0].score).toBe(run.a + run.b - Math.abs(run.a - run.b));

    // 공개 뒤: 새 입장과 진행 저장은 막히고, 결과는 계속 열린다
    expect(await errorCode(joinGame(game.joinCode, "늦은사람"))).toBe("game_closed");
    expect(await errorCode(saveRun(bob.token, startRun(scenario, "member")))).toBe("game_revealed");
    expect(await findGame(game.joinCode)).toEqual({ gameId: game.gameId, revealed: true });
    const bobView = await getPlayerView(bob.token);
    expect(bobView.result).toEqual({ rank: 1, roleTotal: 1 });
    const results = await getResults(game.gameId);
    expect(results?.ranking).toEqual(ranking);
  }, 30_000);

  test("공개용 키로는 게임 테이블을 직접 읽거나 고칠 수 없다", async () => {
    const supabase = getSupabase();
    const read = await supabase.schema("team_game").from("players").select("*");
    expect(read.error).not.toBeNull();
    const publicRead = await supabase.from("players").select("*");
    expect(publicRead.data ?? []).toEqual([]);
    const update = await supabase.schema("team_game").from("players").update({ gauge_a: 100 }).neq("id", "");
    expect(update.error).not.toBeNull();
    const internal = await supabase.schema("team_game").rpc("ranking", { p_game_id: crypto.randomUUID() });
    expect(internal.error).not.toBeNull();
  });
});
