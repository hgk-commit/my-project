"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RankRow } from "@/lib/game/api";
import { usePrefersReducedMotion } from "@/lib/game/hooks";
import { endingFor, ROLE_INFO, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { ROLES, type Role } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const STEP_MS = 450;

type Props = {
  ranking: readonly RankRow[];
  /** play the last-to-first reveal; otherwise show everything at once */
  animate: boolean;
  /** changing this replays the reveal */
  replayKey?: number;
  /** nickname to mark as "나" (demo mode) */
  highlight?: string;
};

function useRevealCount(total: number, animate: boolean, replayKey: number) {
  const reduced = usePrefersReducedMotion();
  const instant = !animate || reduced;
  const [state, setState] = useState({ key: replayKey, shown: 0 });
  const shown = state.key === replayKey ? state.shown : 0;

  useEffect(() => {
    if (instant) return;
    const timer = window.setInterval(() => {
      setState((current) => {
        const base = current.key === replayKey ? current.shown : 0;
        return { key: replayKey, shown: Math.min(total, base + 1) };
      });
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [instant, total, replayKey]);

  return instant ? total : shown;
}

export function RankingBoard({ ranking, animate, replayKey = 0, highlight }: Props) {
  const byRole = Object.fromEntries(
    ROLES.map((role) => [role, ranking.filter((row) => row.role === role).sort((x, y) => x.rank - y.rank)]),
  ) as Record<Role, RankRow[]>;
  // Reveal order: each role from last place to first, members after leads.
  const order = ROLES.flatMap((role) => [...byRole[role]].reverse().map((row) => `${role}:${row.rank}`));
  const shown = useRevealCount(order.length, animate, replayKey);
  const visible = new Set(order.slice(0, shown));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {ROLES.map((role) => {
        const info = ROLE_INFO[role];
        const rows = byRole[role];
        const promoted = rows.filter((row) => endingFor(role, row.score).promoted).length;
        return (
          <Card key={role}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-xl 2xl:text-3xl">
                <h2>
                  {info.icon} {info.name}
                </h2>
              </CardTitle>
              <span className="text-sm text-muted-foreground 2xl:text-xl">
                {info.promoted} {promoted}명 · {info.stayed} {rows.length - promoted}명
              </span>
            </CardHeader>
            <CardContent>
              {rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">이 역할을 고른 사람이 없어요.</p>
              ) : (
                <ol className="flex flex-col gap-2 2xl:gap-3" aria-label={`${info.name} 순위`}>
                  {rows.map((row) => {
                    const ending = endingFor(role, row.score);
                    const isIn = visible.has(`${role}:${row.rank}`);
                    return (
                      <li
                        key={row.nickname}
                        data-testid="rank-row"
                        data-visible={isIn}
                        className={cn(
                          "tg-rank",
                          row.rank === 1 && "top",
                          row.nickname === highlight && "me",
                          isIn ? "in" : "pending",
                        )}
                        aria-hidden={!isIn}
                      >
                        <span className="n">
                          {row.rank === 1 ? (
                            <span className="tg-crown" aria-label="1위">
                              👑
                            </span>
                          ) : (
                            row.rank
                          )}
                        </span>
                        <span>
                          <div className="nick">
                            {row.nickname}
                            {row.nickname === highlight ? <span className="tg-me">나</span> : null}
                          </div>
                          <div className="sub">
                            {row.answered < SITUATIONS_PER_RUN
                              ? `${row.answered}/${SITUATIONS_PER_RUN}에서 공개`
                              : `${SITUATIONS_PER_RUN}개 모두 풂`}
                          </div>
                        </span>
                        <Badge variant="outline" className={cn("2xl:h-8 2xl:px-3 2xl:text-base", ending.promoted && "tg-win")}>
                          {ending.name}
                        </Badge>
                        <span className="pts">{row.score}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
