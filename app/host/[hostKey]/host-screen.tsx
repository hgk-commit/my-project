"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { Brand } from "@/components/game/brand";
import { QrCode } from "@/components/game/qr-code";
import { RankingBoard } from "@/components/game/ranking-board";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GameApiError, getHostView, hostTopic, revealResults, type HostView } from "@/lib/game/api";
import { useLive, useOrigin } from "@/lib/game/hooks";
import { getScenario } from "@/lib/game/scenarios";

function formatCode(code: string) {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

function Header({ view }: { view: HostView }) {
  const scenario = getScenario(view.game.scenarioId);
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Brand className="2xl:text-3xl">{view.game.workshopName}</Brand>
      {scenario ? (
        <Badge variant="secondary" className="h-7 px-3 text-sm 2xl:h-10 2xl:px-5 2xl:text-xl">
          {scenario.icon} {scenario.name}
        </Badge>
      ) : null}
    </header>
  );
}

function Live({ view, onReveal, revealing }: { view: HostView; onReveal: () => void; revealing: boolean }) {
  const origin = useOrigin();
  const joinUrl = origin ? `${origin}/?code=${view.game.joinCode}` : "";
  const { joined, lead, member, finished } = view.counts;
  const progress = joined ? Math.round((finished / joined) * 100) : 0;
  const allDone = joined > 0 && finished === joined;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(300px,30%)_1fr] 2xl:gap-8">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <QrCode value={joinUrl} label="입장 주소 QR 코드" />
          <p className="text-center text-lg text-muted-foreground 2xl:text-2xl">
            <span className="font-semibold text-foreground">{origin.replace(/^https?:\/\//, "")}</span> 에서 입장 코드 입력
          </p>
          <div className="tg-join-code whitespace-nowrap" aria-label={`입장 코드 ${view.game.joinCode}`}>
            {formatCode(view.game.joinCode)}
          </div>
        </CardContent>
      </Card>
      <div className="flex flex-col gap-5">
        <Card>
          <CardContent className="grid items-center gap-6 sm:grid-cols-2">
            <div className="tg-ring" style={{ "--p": progress } as React.CSSProperties}>
              <div>
                <div>
                  <b data-testid="finished-count">{finished}</b>
                  <span className="text-2xl text-muted-foreground"> / {joined}</span>
                  <div className="text-base text-muted-foreground">명 완료</div>
                </div>
              </div>
            </div>
            <div>
              <div className="tg-stat">
                <span>입장</span>
                <b data-testid="joined-count">{joined}명</b>
              </div>
              <div className="tg-stat">
                <span>👔 팀장 역할</span>
                <b>{lead}명</b>
              </div>
              <div className="tg-stat">
                <span>🙋 팀원 역할</span>
                <b>{member}명</b>
              </div>
              <div className="tg-stat">
                <span>아직 푸는 중</span>
                <b>{joined - finished}명</b>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-3">
            <b className="text-base 2xl:text-2xl">들어온 사람</b>
            {view.nicknames.length === 0 ? (
              <p className="text-muted-foreground">아직 아무도 들어오지 않았어요. QR 코드나 입장 코드로 들어와 주세요.</p>
            ) : (
              <ul className="tg-chips" aria-label="들어온 사람">
                {view.nicknames.map((nickname) => (
                  <li key={nickname} className="tg-chip">
                    {nickname}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="text-sm text-muted-foreground 2xl:text-xl">
            {allDone ? "모두 다 풀었어요" : "아직 푸는 사람은 지금까지의 점수로 결과에 들어갑니다"}
          </span>
          <Button size="lg" className="h-12 px-6 text-base 2xl:h-16 2xl:px-10 2xl:text-2xl" onClick={onReveal} disabled={revealing || joined === 0}>
            {revealing ? "공개하는 중…" : "결과 공개"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Results({ view }: { view: HostView }) {
  const origin = useOrigin();
  const [replay, setReplay] = useState(0);
  const resultsPath = `/results/${view.game.id}`;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold 2xl:text-4xl">결과 발표</h1>
        <Button variant="outline" className="2xl:h-12 2xl:px-6 2xl:text-lg" onClick={() => setReplay((count) => count + 1)}>
          다시 공개 연출
        </Button>
      </div>
      <RankingBoard ranking={view.ranking ?? []} animate replayKey={replay} />
      <p className="text-sm text-muted-foreground">
        결과 다시 보기:{" "}
        <Link href={resultsPath} className="font-medium text-foreground underline underline-offset-4">
          {origin}
          {resultsPath}
        </Link>
      </p>
    </div>
  );
}

export function HostScreen({ hostKey }: { hostKey: string }) {
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState(false);
  const load = useCallback(() => getHostView(hostKey), [hostKey]);
  // subscribe once the first load tells us which game this host key opens
  const live = useLive(load, (loaded) => (loaded ? [hostTopic(loaded.game.id)] : []), 4000);
  const view = live.data;

  async function reveal() {
    setRevealing(true);
    setRevealError(false);
    try {
      await revealResults(hostKey);
      live.refresh();
    } catch {
      setRevealError(true);
    } finally {
      setRevealing(false);
    }
  }

  if (!view) {
    if (live.error instanceof GameApiError && live.error.code === "game_not_found") {
      return (
        <main className="mx-auto w-full max-w-xl px-4 py-16">
          <Alert>
            <AlertTitle>게임을 찾을 수 없어요</AlertTitle>
            <AlertDescription>
              진행자 화면 주소가 맞는지 확인해 주세요.{" "}
              <Link href="/host" className={buttonVariants({ variant: "link" })}>
                새 게임 열기
              </Link>
            </AlertDescription>
          </Alert>
        </main>
      );
    }
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10 text-muted-foreground" aria-busy>
        {live.error ? "연결이 불안정해요. 다시 연결하는 중…" : "불러오는 중…"}
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-6 px-6 py-8 2xl:px-12">
      <Header view={view} />
      {revealError ? (
        <Alert variant="destructive">
          <AlertDescription>결과를 공개하지 못했어요. 한 번 더 눌러 주세요.</AlertDescription>
        </Alert>
      ) : null}
      {view.game.revealedAt ? <Results view={view} /> : <Live view={view} onReveal={reveal} revealing={revealing} />}
    </main>
  );
}
