"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { SituationPanel } from "@/app/play/[gameId]/situation-panel";
import { EndingCard } from "@/components/game/ending-card";
import { Gauges } from "@/components/game/gauges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  GameApiError,
  gameTopic,
  getPlayerView,
  saveRun,
  startRole,
  type PlayerView,
} from "@/lib/game/api";
import { isFinished, startRun, type RunState } from "@/lib/game/engine";
import { useLive } from "@/lib/game/hooks";
import { ROLE_INFO, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { getScenario } from "@/lib/game/scenarios";
import { readLocalRun, readPlayerToken, saveLocalRun } from "@/lib/game/session";
import { ROLES, type Role, type Scenario } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const RETRY_MS = 3000;

const SHELL_WIDTH = {
  narrow: "max-w-[400px] lg:max-w-xl",
  medium: "max-w-[400px] lg:max-w-3xl",
  play: "max-w-[400px] lg:max-w-[1400px]",
} as const;

function Shell({ children, width = "narrow" }: { children: React.ReactNode; width?: keyof typeof SHELL_WIDTH }) {
  return (
    <main className={cn("mx-auto flex w-full flex-col gap-3 px-3 pt-4 pb-10 lg:gap-5 lg:px-8 lg:pt-10", SHELL_WIDTH[width])}>
      {children}
    </main>
  );
}

function useToken(gameId: string) {
  return useSyncExternalStore(
    () => () => {},
    () => readPlayerToken(gameId),
    () => undefined,
  );
}

/** Saves the newest run, retrying until it lands; drops older ones queued behind it. */
function useRunSaver(token: string | null | undefined, onRevealed: () => void) {
  const latest = useRef<RunState | null>(null);
  const saving = useRef(false);
  const [failing, setFailing] = useState(false);
  const revealed = useRef(onRevealed);
  useEffect(() => {
    revealed.current = onRevealed;
  });

  const flush = useCallback(async () => {
    if (!token || saving.current) return;
    saving.current = true;
    while (latest.current) {
      const run = latest.current;
      try {
        await saveRun(token, run);
        if (latest.current === run) latest.current = null;
        setFailing(false);
      } catch (error) {
        if (error instanceof GameApiError && error.code === "game_revealed") {
          latest.current = null;
          revealed.current();
          break;
        }
        setFailing(true);
        await new Promise((resolve) => window.setTimeout(resolve, RETRY_MS));
      }
    }
    saving.current = false;
  }, [token]);

  const save = useCallback(
    (run: RunState) => {
      latest.current = run;
      void flush();
    },
    [flush],
  );

  return { save, failing };
}

function RolePicker({ nickname, onStart }: { nickname: string; onStart: (role: Role) => Promise<void> }) {
  const [role, setRole] = useState<Role | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    if (!role) return;
    setPending(true);
    setFailed(false);
    try {
      await onStart(role);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <Shell width="medium">
      <div className="pt-5">
        <p className="text-sm text-muted-foreground lg:text-base">{nickname} 님, 반가워요</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight lg:text-4xl">어떤 역할을 맡아 볼까요?</h1>
        <p className="mt-1 text-muted-foreground lg:text-lg">평소와 반대 자리에 앉아 보면 더 재밌어요.</p>
      </div>
      <div role="radiogroup" aria-label="역할" className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5">
        {ROLES.map((option) => {
          const info = ROLE_INFO[option];
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={role === option}
              className="tg-role"
              onClick={() => setRole(option)}
            >
              <span className="ico" aria-hidden>
                {info.icon}
              </span>
              <span className="flex flex-col gap-1">
                <b>{info.name}</b>
                <span className="text-sm text-muted-foreground">{info.pitch}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">역할은 시작한 뒤에 바꿀 수 없어요.</p>
      {failed ? (
        <Alert variant="destructive">
          <AlertDescription>시작하지 못했어요. 연결을 확인하고 다시 눌러 주세요.</AlertDescription>
        </Alert>
      ) : null}
      <Button size="lg" className="h-12 w-full text-base lg:h-14 lg:text-lg" disabled={!role || pending} onClick={start}>
        {pending ? "시작하는 중…" : "시작하기"}
      </Button>
    </Shell>
  );
}

function Playing({
  scenario,
  run,
  failing,
  onChange,
}: {
  scenario: Scenario;
  run: RunState;
  failing: boolean;
  onChange: (next: RunState) => void;
}) {
  const info = ROLE_INFO[run.role];
  const delta = run.resolution ? { da: run.resolution.da, db: run.resolution.db, key: `${run.index}` } : null;
  const status = (
    <div className="tg-status">
      <div className="flex items-center justify-between">
        <Badge variant="secondary" className="lg:h-7 lg:px-3 lg:text-sm">
          {info.icon} {info.name}
        </Badge>
        <span className="text-sm text-muted-foreground lg:text-base" data-testid="situation-count">
          {run.index + 1} / {SITUATIONS_PER_RUN}
        </span>
      </div>
      <div className="tg-dots" aria-hidden>
        {Array.from({ length: SITUATIONS_PER_RUN }, (_, k) => (
          <i key={k} className={cn(k < run.index && "done", k === run.index && "now")} />
        ))}
      </div>
      <Gauges labels={info.gauges} a={run.a} b={run.b} delta={delta} />
      {failing ? (
        <p className="text-xs text-muted-foreground" role="status">
          연결이 불안정해 저장을 다시 시도하는 중이에요. 계속 진행해도 괜찮아요.
        </p>
      ) : null}
    </div>
  );
  return (
    <Shell width="play">
      <SituationPanel key={run.index} scenario={scenario} run={run} onChange={onChange} status={status} />
    </Shell>
  );
}

function Waiting({ run, view }: { run: RunState; view: PlayerView }) {
  const info = ROLE_INFO[run.role];
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 pt-6 text-center">
        <div className="text-[56px]" aria-hidden>
          ☕
        </div>
        <h1 className="text-2xl font-semibold lg:text-4xl">다 풀었어요!</h1>
        <p className="text-muted-foreground lg:text-lg">진행자가 결과를 공개하면 여기에 결말이 나옵니다.</p>
        <div className="tg-bounce" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <b className="text-sm">지금까지 내 게이지</b>
          <Gauges labels={info.gauges} a={run.a} b={run.b} />
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground" data-testid="finished-status">
        지금 {view.counts.joined}명 중 {view.counts.finished}명이 다 풀었어요
      </p>
    </Shell>
  );
}

function Ending({ view, gameId }: { view: PlayerView; gameId: string }) {
  const { player, result } = view;
  const resultsLink = (
    <Link href={`/results/${gameId}`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 w-full")}>
      전체 결과 보기
    </Link>
  );
  if (!player.role) {
    return (
      <Shell>
        <Alert className="mt-6">
          <AlertTitle>역할을 고르기 전에 결과가 공개됐어요</AlertTitle>
          <AlertDescription>이번 게임은 끝났어요. 다른 사람들의 결과는 볼 수 있어요.</AlertDescription>
        </Alert>
        {resultsLink}
      </Shell>
    );
  }
  return (
    <Shell>
      <EndingCard
        role={player.role}
        nickname={player.nickname}
        a={player.a}
        b={player.b}
        answered={player.answered}
        rank={result?.rank ?? null}
        roleTotal={result?.roleTotal ?? null}
      />
      {resultsLink}
    </Shell>
  );
}

function newerRun(local: RunState | null, server: RunState | null): RunState | null {
  if (!server) return null; // the role is chosen on the server first
  if (!local || local.role !== server.role || local.slots.join() !== server.slots.join()) return server;
  // Only this browser holds the token, so its copy is the newest unless it fell behind.
  return local.index >= server.index && local.answered >= server.answered ? local : server;
}

export function PlayerApp({ gameId }: { gameId: string }) {
  const token = useToken(gameId);
  const load = useCallback(() => (token ? getPlayerView(token) : Promise.reject(new Error("no token"))), [token]);
  const live = useLive(token ? load : null, () => [gameTopic(gameId)], 5000);
  const view = live.data;
  const [run, setRun] = useState<RunState | null>(null);
  const { save, failing } = useRunSaver(token, live.refresh);

  // After a refresh the run resumes from whichever copy got further: this
  // browser's (it may hold a change whose save had not landed) or the server's.
  const serverRun = view?.player.run ?? null;
  const [localRun] = useState(() => (typeof window === "undefined" ? null : readLocalRun<RunState>(gameId)));
  const resumed = newerRun(localRun, serverRun);
  const shownRun = run ?? resumed;

  const resyncedRef = useRef(false);
  useEffect(() => {
    if (resyncedRef.current || !resumed || resumed === serverRun) return;
    resyncedRef.current = true;
    save(resumed); // hand the server the change it missed
  }, [resumed, serverRun, save]);

  function change(next: RunState) {
    setRun(next);
    saveLocalRun(gameId, next);
    save(next);
  }

  async function start(role: Role) {
    if (!token) return;
    const scenario = getScenario(view?.game.scenarioId ?? "");
    if (!scenario) throw new Error("unknown scenario");
    const started = await startRole(token, role, startRun(scenario, role));
    setRun(started.player.run);
    live.refresh();
  }

  if (token === undefined) return <Shell>{null}</Shell>;

  if (token === null) {
    return (
      <Shell>
        <Alert className="mt-6">
          <AlertTitle>이 기기에서 입장한 기록이 없어요</AlertTitle>
          <AlertDescription>처음 입장한 휴대폰과 브라우저에서 열어 주세요. 처음이라면 입장 코드로 들어와 주세요.</AlertDescription>
        </Alert>
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "h-11 w-full")}>
          입장하러 가기
        </Link>
      </Shell>
    );
  }

  if (!view) {
    const missing = live.error instanceof GameApiError && live.error.code === "player_not_found";
    return (
      <Shell>
        <p className="pt-8 text-center text-muted-foreground" aria-busy={!missing}>
          {missing ? "입장 기록을 찾지 못했어요." : live.error ? "연결이 불안정해요. 다시 연결하는 중…" : "불러오는 중…"}
        </p>
      </Shell>
    );
  }

  if (view.game.revealedAt) return <Ending view={view} gameId={gameId} />;

  const scenario = getScenario(view.game.scenarioId);
  if (!scenario) {
    return (
      <Shell>
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>이 게임의 시나리오를 불러오지 못했어요.</AlertDescription>
        </Alert>
      </Shell>
    );
  }

  if (!view.player.role || !shownRun) {
    return <RolePicker nickname={view.player.nickname} onStart={start} />;
  }

  if (isFinished(shownRun)) return <Waiting run={shownRun} view={view} />;

  return <Playing scenario={scenario} run={shownRun} failing={failing} onChange={change} />;
}
