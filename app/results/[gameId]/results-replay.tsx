"use client";

import { useEffect, useState } from "react";

import { Brand } from "@/components/game/brand";
import { RankingBoard } from "@/components/game/ranking-board";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getResults, type Results } from "@/lib/game/api";
import { getScenario } from "@/lib/game/scenarios";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type State = { status: "loading" } | { status: "ready"; results: Results } | { status: "missing" } | { status: "error" };

export function ResultsReplay({ gameId }: { gameId: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const request = UUID.test(gameId) ? getResults(gameId) : Promise.resolve(null);
    request
      .then((results) => {
        if (!cancelled) setState(results ? { status: "ready", results } : { status: "missing" });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [gameId, attempt]);

  if (state.status !== "ready") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-12">
        <Brand />
        {state.status === "loading" ? (
          <p className="text-muted-foreground" aria-busy>
            결과를 불러오는 중…
          </p>
        ) : state.status === "missing" ? (
          <Alert>
            <AlertTitle>볼 수 있는 결과가 없어요</AlertTitle>
            <AlertDescription>아직 결과가 공개되지 않았거나, 주소가 맞지 않아요.</AlertDescription>
          </Alert>
        ) : (
          <Alert variant="destructive">
            <AlertTitle>결과를 불러오지 못했어요</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-2">
              연결을 확인해 주세요.
              <Button variant="outline" size="sm" onClick={() => setAttempt((count) => count + 1)}>
                다시 불러오기
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </main>
    );
  }

  const { game, ranking } = state.results;
  const scenario = getScenario(game.scenarioId);
  const revealedOn = game.revealedAt
    ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" }).format(new Date(game.revealedAt))
    : "";

  return (
    <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-6 px-4 py-8 sm:px-6 2xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Brand className="2xl:text-3xl">{game.workshopName}</Brand>
        {scenario ? (
          <Badge variant="secondary" className="h-7 px-3 text-sm">
            {scenario.icon} {scenario.name}
          </Badge>
        ) : null}
      </header>
      <div>
        <h1 className="text-2xl font-semibold">결과</h1>
        <p className="mt-1 text-sm text-muted-foreground">{revealedOn}에 공개</p>
      </div>
      <RankingBoard ranking={ranking} animate={false} />
    </main>
  );
}
