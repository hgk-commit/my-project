import type { RankRow } from "@/lib/game/api";
import { advance, choose, isFinished, startRun } from "@/lib/game/engine";
import { finalScore, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { CHOICES_PER_SITUATION } from "@/lib/game/scenarios/validate";
import { ROLES, type Role, type Scenario } from "@/lib/game/types";

/*
 * Demo mode: one person plays alone, nothing is saved on the server, and the
 * ending is ranked among virtual players who played the same scenario by
 * picking choices at random.
 */

export const DEMO_BOTS_PER_ROLE = 5;

const BOT_NAMES: Readonly<Record<Role, readonly string[]>> = {
  lead: ["가상 김팀장", "가상 이팀장", "가상 박팀장", "가상 최팀장", "가상 정팀장", "가상 한팀장"],
  member: ["가상 김대리", "가상 이사원", "가상 박주임", "가상 최대리", "가상 정사원", "가상 한주임"],
};

export type DemoPlayer = { nickname: string; role: Role; a: number; b: number; answered: number };

/** Plays one whole run choosing at random, the way a hurried participant might. */
export function playRandomRun(scenario: Scenario, role: Role, random: () => number = Math.random) {
  let run = startRun(scenario, role, random);
  while (!isFinished(run)) {
    run = advance(choose(scenario, run, Math.floor(random() * CHOICES_PER_SITUATION)));
  }
  return { a: run.a, b: run.b };
}

export function demoBots(
  scenario: Scenario,
  myNickname: string,
  random: () => number = Math.random,
  perRole: number = DEMO_BOTS_PER_ROLE,
): DemoPlayer[] {
  return ROLES.flatMap((role) =>
    BOT_NAMES[role]
      .filter((name) => name !== myNickname)
      .slice(0, perRole)
      .map((nickname) => ({ nickname, role, ...playRandomRun(scenario, role, random), answered: SITUATIONS_PER_RUN })),
  );
}

/** Ranks per role like the real game: score, then situations answered; the player comes after bots on a tie. */
export function demoRanking(me: DemoPlayer, bots: readonly DemoPlayer[]): RankRow[] {
  return ROLES.flatMap((role) => {
    const players = [...bots.filter((bot) => bot.role === role), ...(me.role === role ? [me] : [])];
    return players
      .map((player, order) => ({ player, order, score: finalScore(player.a, player.b) }))
      .sort((x, y) => y.score - x.score || y.player.answered - x.player.answered || x.order - y.order)
      .map(({ player, score }, index) => ({
        nickname: player.nickname,
        role,
        a: player.a,
        b: player.b,
        score,
        answered: player.answered,
        rank: index + 1,
      }));
  });
}
