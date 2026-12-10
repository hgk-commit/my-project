"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Gauges } from "@/components/game/gauges";
import { usePrefersReducedMotion } from "@/lib/game/hooks";
import { endingFor, endingMessage, finalScore, ROLE_INFO, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import type { Role } from "@/lib/game/types";
import { cn } from "@/lib/utils";

type Props = {
  role: Role;
  nickname: string;
  a: number;
  b: number;
  answered: number;
  rank: number | null;
  roleTotal: number | null;
};

const CONFETTI_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--primary)", "var(--chart-4)"];
const CONFETTI = Array.from({ length: 40 }, (_, k) => ({
  left: (k * 47) % 100,
  delay: ((k * 13) % 60) / 100,
  color: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
}));

function useCountUp(target: number) {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const step = Math.max(1, Math.ceil(target / 25));
    const timer = window.setInterval(() => {
      setValue((current) => {
        const next = Math.min(target, current + step);
        if (next >= target) window.clearInterval(timer);
        return next;
      });
    }, 30);
    return () => window.clearInterval(timer);
  }, [target, reduced]);
  return reduced ? target : value;
}

export function EndingCard({ role, nickname, a, b, answered, rank, roleTotal }: Props) {
  const info = ROLE_INFO[role];
  const score = finalScore(a, b);
  const ending = endingFor(role, score);
  const shownScore = useCountUp(score);

  return (
    <Card className="tg-ending">
      {ending.promoted ? (
        <div className="tg-confetti" aria-hidden>
          {CONFETTI.map((piece, k) => (
            <i key={k} style={{ left: `${piece.left}%`, background: piece.color, animationDelay: `${piece.delay}s` }} />
          ))}
        </div>
      ) : null}
      <CardContent className="flex flex-col items-center gap-3">
        <Badge variant="secondary">
          {info.icon} {info.name} · {nickname}
        </Badge>
        <div className="big rise" aria-hidden>
          {ending.icon}
        </div>
        <h1 className="text-3xl font-semibold" data-testid="ending-name">
          {ending.name}
        </h1>
        <p className="leading-relaxed text-muted-foreground">{endingMessage(role, a, b)}</p>
        <div>
          <div className="tg-score" aria-label={`최종 점수 ${score}점`}>
            {shownScore}
          </div>
          <div className="tg-calc">
            {info.gauges[0]} {a} + {info.gauges[1]} {b} − 차이 {Math.abs(a - b)}
          </div>
        </div>
        <div className="w-full text-left">
          <Gauges labels={info.gauges} a={a} b={b} />
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {rank !== null && roleTotal !== null ? (
            <Badge variant="outline" className={cn(ending.promoted && "tg-win")}>
              {info.name} {roleTotal}명 중 {rank}위
            </Badge>
          ) : null}
          {answered < SITUATIONS_PER_RUN ? (
            <Badge variant="outline">
              {answered}/{SITUATIONS_PER_RUN}에서 공개
            </Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
