"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { SituationPanel } from "@/app/play/[gameId]/situation-panel";
import { Brand } from "@/components/game/brand";
import { EndingCard } from "@/components/game/ending-card";
import { RunStatus, Shell } from "@/components/game/play-shell";
import { RankingBoard } from "@/components/game/ranking-board";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { demoBots, demoRanking, type DemoPlayer } from "@/lib/game/demo";
import { isFinished, startRun, type RunState } from "@/lib/game/engine";
import { ROLE_INFO, SITUATIONS_PER_RUN, TIME_LIMIT_SECONDS } from "@/lib/game/rules";
import { getScenario, SCENARIOS } from "@/lib/game/scenarios";
import { readLocalRun, saveLocalRun } from "@/lib/game/session";
import { ROLES, type Role } from "@/lib/game/types";
import { cn } from "@/lib/utils";

// The demo lives only in this browser; the slot keeps a refresh from losing the run.
const SLOT = "demo";
const DEFAULT_NICKNAME = "나";

type DemoState = { nickname: string; run: RunState; bots: DemoPlayer[] };

function readDemo(): DemoState | null {
  const saved = readLocalRun<DemoState>(SLOT);
  return saved?.run && getScenario(saved.run.scenarioId) ? saved : null;
}

const phaseOf = (state: DemoState | null) => (!state ? "setup" : isFinished(state.run) ? "done" : "play");

function Setup({ onStart }: { onStart: (nickname: string, scenarioId: string, role: Role) => void }) {
  const [nickname, setNickname] = useState("");
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [role, setRole] = useState<Role | null>(null);

  return (
    <Shell width="medium">
      <Brand />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-4xl">데모로 혼자 해 보기</h1>
        <p className="mt-1 text-muted-foreground lg:text-lg">
          진행자 없이 바로 한 판을 해 봐요. 기록은 이 브라우저에만 남고, 끝나면 가상 참가자들과 순위를 겨뤄요.
        </p>
      </div>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (role) onStart(nickname.trim() || DEFAULT_NICKNAME, scenarioId, role);
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="demo-nickname">닉네임 (선택)</FieldLabel>
            <Input
              id="demo-nickname"
              maxLength={10}
              autoComplete="off"
              value={nickname}
              placeholder={DEFAULT_NICKNAME}
              onChange={(event) => setNickname(event.target.value)}
              className="h-11 text-base"
            />
          </Field>
          <FieldSet>
            <FieldLegend variant="label">시나리오</FieldLegend>
            <div role="radiogroup" aria-label="시나리오" className="flex flex-col gap-2 lg:grid lg:grid-cols-2">
              {SCENARIOS.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  role="radio"
                  aria-checked={scenarioId === scenario.id}
                  className="tg-scenario"
                  onClick={() => setScenarioId(scenario.id)}
                >
                  <span className="ico" aria-hidden>
                    {scenario.icon}
                  </span>
                  <span className="flex flex-col gap-1">
                    <b className="text-[17px]">{scenario.name}</b>
                    <span className="text-sm text-muted-foreground">{scenario.blurb}</span>
                  </span>
                </button>
              ))}
            </div>
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">역할</FieldLegend>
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
          </FieldSet>
          <Field>
            <Button type="submit" size="lg" className="h-12 w-full text-base lg:h-14 lg:text-lg" disabled={!role}>
              데모 시작하기
            </Button>
            <FieldDescription>
              상황 {SITUATIONS_PER_RUN}개, 상황마다 {TIME_LIMIT_SECONDS}초. 실제 게임과 규칙이 같아요.
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/" className="font-medium text-foreground underline underline-offset-4">
          처음 화면으로
        </Link>
      </p>
    </Shell>
  );
}

function DemoBar({ onQuit }: { onQuit: () => void }) {
  return (
    <div className="tg-demo-bar">
      <span>
        🎮 데모 모드<span className="hidden sm:inline"> · 기록은 이 브라우저에만 남아요</span>
      </span>
      <Button variant="ghost" size="sm" onClick={onQuit}>
        그만하기
      </Button>
    </div>
  );
}

function Done({ state, onAgain }: { state: DemoState; onAgain: () => void }) {
  const { nickname, run, bots } = state;
  const me: DemoPlayer = { nickname, role: run.role, a: run.a, b: run.b, answered: run.answered };
  const ranking = demoRanking(me, bots);
  const mine = ranking.find((row) => row.nickname === nickname && row.role === run.role);
  const roleTotal = ranking.filter((row) => row.role === run.role).length;

  return (
    <Shell width="wide">
      <div className="flex flex-col gap-8">
        <div className="mx-auto flex w-full max-w-md flex-col gap-3">
          <EndingCard
            role={run.role}
            nickname={nickname}
            a={run.a}
            b={run.b}
            answered={run.answered}
            rank={mine?.rank ?? null}
            roleTotal={roleTotal}
          />
          <Button size="lg" className="h-12 w-full text-base" onClick={onAgain}>
            다시 해 보기
          </Button>
          <Link href="/host" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 w-full")}>
            진행자로 진짜 게임 열기
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold lg:text-2xl">가상 참가자와 겨룬 순위</h2>
          <p className="text-sm text-muted-foreground">
            가상 참가자는 선택지를 무작위로 고른 결과예요. 실제 게임에서는 함께한 사람들과 순위를 겨뤄요.
          </p>
          <RankingBoard ranking={ranking} animate highlight={nickname} />
        </div>
      </div>
    </Shell>
  );
}

function Demo() {
  const [state, setState] = useState<DemoState | null>(readDemo);

  function update(next: DemoState | null) {
    // Setup, play and the ending share one page, so start each phase from the top.
    if (phaseOf(next) !== phaseOf(state)) window.scrollTo({ top: 0 });
    setState(next);
    saveLocalRun(SLOT, next);
  }

  function start(nickname: string, scenarioId: string, role: Role) {
    const scenario = getScenario(scenarioId);
    if (!scenario) return;
    update({ nickname, run: startRun(scenario, role), bots: demoBots(scenario, nickname) });
  }

  const scenario = state ? getScenario(state.run.scenarioId) : undefined;
  if (!state || !scenario) return <Setup onStart={start} />;
  if (isFinished(state.run)) return <Done state={state} onAgain={() => update(null)} />;

  return (
    <Shell width="play">
      <DemoBar onQuit={() => update(null)} />
      <SituationPanel
        key={state.run.index}
        scenario={scenario}
        run={state.run}
        onChange={(run) => update({ ...state, run })}
        status={<RunStatus run={state.run} />}
      />
    </Shell>
  );
}

export function DemoApp() {
  // localStorage is only readable in the browser, so render after hydration.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return hydrated ? <Demo /> : <Shell>{null}</Shell>;
}
