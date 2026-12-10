import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PROMOTION_THRESHOLD, SITUATIONS_PER_RUN, TIME_LIMIT_SECONDS } from "@/lib/game/rules";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: "🖥️",
    who: "진행자",
    text: (
      <>
        <Link href="/host" className="font-medium text-foreground underline underline-offset-4">
          게임 열기
        </Link>
        로 시나리오를 고르면 큰 화면에 입장 코드와 QR 코드가 나와요.
      </>
    ),
  },
  {
    icon: "📱",
    who: "참가자",
    text: "휴대폰으로 입장 코드와 닉네임을 넣고 들어와 팀장 역할이나 팀원 역할을 골라요.",
  },
  {
    icon: "⏱️",
    who: "모두",
    text: `상황 ${SITUATIONS_PER_RUN}개가 나와요. 상황마다 ${TIME_LIMIT_SECONDS}초 안에 선택지 하나를 골라요. 찬스 카드는 한 판에 한 번씩 쓸 수 있어요.`,
  },
  {
    icon: "⚖️",
    who: "점수",
    text: `두 게이지를 고르게 올려야 해요. 최종 점수(두 게이지 합 − 차이)가 ${PROMOTION_THRESHOLD}점을 넘으면 승진!`,
  },
  {
    icon: "🏆",
    who: "진행자",
    text: "모두 다 풀면 결과를 공개해요. 큰 화면과 휴대폰에 결말과 역할별 순위가 나와요.",
  },
];

export function GameGuide() {
  return (
    <Card className="tg-guide">
      <CardHeader>
        <CardTitle>
          <h2 className="text-xl lg:text-2xl">게임 방법</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, index) => (
            <li key={index} className="flex gap-3">
              <span className="tg-guide-ico" aria-hidden>
                {step.icon}
              </span>
              <span className="flex flex-col gap-0.5">
                <b className="text-sm text-primary">
                  {index + 1}. {step.who}
                </b>
                <span className="text-sm leading-relaxed break-keep text-muted-foreground lg:text-base">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-2 rounded-2xl bg-secondary/60 p-4">
          <p className="text-sm lg:text-base">진행자 없이 먼저 혼자 해 보고 싶다면</p>
          <Link href="/demo" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 w-full bg-card")}>
            🎮 데모로 해 보기
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
