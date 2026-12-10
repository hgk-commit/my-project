"use client";

import { useEffect, useRef, useState } from "react";

import { ComicScene } from "@/components/game/comic-scene";
import { Button } from "@/components/ui/button";
import { CARDS, findCard, SKIP_OUTCOME, TIMEOUT_OUTCOME } from "@/lib/game/cards";
import {
  advance,
  choose,
  currentSituation,
  playDumb,
  timeOut,
  toggleCard,
  type Resolution,
  type RunState,
} from "@/lib/game/engine";
import { usePrefersReducedMotion } from "@/lib/game/hooks";
import { HURRY_SECONDS, SITUATIONS_PER_RUN, TIME_LIMIT_SECONDS } from "@/lib/game/rules";
import type { Scenario, Situation } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const TYPE_STEP_MS = 28;
const TYPE_CHARS = 2;

type Props = {
  scenario: Scenario;
  run: RunState;
  onChange: (next: RunState) => void;
  /** role, progress and gauges; sits above the chance cards (beside the situation on wide screens) */
  status: React.ReactNode;
};

function stampFor({ da, db, kind }: Resolution) {
  if (kind !== "choice") return { text: kind === "skip" ? "모르는 척" : "시간 초과", tone: "meh" };
  const swing = Math.abs(da - db);
  const net = da + db;
  if (swing >= 20) return { text: "아슬아슬", tone: "bad" };
  if (net >= 8) return { text: "잘했어요", tone: "good" };
  if (net < 0) return { text: "음…", tone: "bad" };
  return { text: "무난무난", tone: "meh" };
}

function outcomeFor(situation: Situation, run: RunState, resolution: Resolution) {
  if (resolution.kind === "timeout") return TIMEOUT_OUTCOME[run.role];
  if (resolution.kind === "skip") return SKIP_OUTCOME;
  const choice = situation.choices[resolution.choice ?? 0];
  const card = resolution.card ? findCard(run.role, resolution.card) : undefined;
  return {
    label: choice.text,
    reaction: card ? `🃏 ${card.name} 발동! ${choice.reaction}` : choice.reaction,
    face: choice.face,
    scene: choice.scene,
    sfx: choice.sfx,
  };
}

/** Types the line out, then reports done. Shows it whole when motion is reduced or already resolved. */
function useTypedLine(line: string, instant: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (instant) return;
    const timer = window.setInterval(() => {
      setCount((current) => {
        const next = Math.min(line.length, current + TYPE_CHARS);
        if (next >= line.length) window.clearInterval(timer);
        return next;
      });
    }, TYPE_STEP_MS);
    return () => window.clearInterval(timer);
  }, [line, instant]);
  const shown = instant ? line.length : count;
  return { text: line.slice(0, shown), done: shown >= line.length };
}

/** Counts TIME_LIMIT_SECONDS down once `running` turns true; calls onExpire at zero. */
function useCountdown(running: boolean, onExpire: () => void) {
  const [left, setLeft] = useState(TIME_LIMIT_SECONDS);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, TIME_LIMIT_SECONDS - (Date.now() - started) / 1000);
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        expire.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [running]);
  return left;
}

export function SituationPanel({ scenario, run, onChange, status }: Props) {
  const reduced = usePrefersReducedMotion();
  const current = currentSituation(scenario, run);
  const resolution = run.resolution;
  // A resumed, already answered situation shows its line at once.
  const [startedResolved] = useState(resolution !== null);
  const line = useTypedLine(current?.situation.line ?? "", reduced || startedResolved);
  const timerRunning = line.done && resolution === null;
  const left = useCountdown(timerRunning, () => onChange(timeOut(run)));
  const [flipped, setFlipped] = useState<string | null>(null);

  if (!current) return null;
  const { situation, isFollowUp } = current;
  const cards = CARDS[run.role];
  const outcome = resolution ? outcomeFor(situation, run, resolution) : null;
  const stamp = resolution ? stampFor(resolution) : null;
  const hurry = timerRunning && left <= HURRY_SECONDS && left > 0;
  const armedCard = run.armed ? findCard(run.role, run.armed) : undefined;
  const isLast = run.index + 1 >= SITUATIONS_PER_RUN;

  function pick(index: number) {
    const next = choose(scenario, run, index);
    if (next === run) return;
    if (run.armed) setFlipped(run.armed);
    onChange(next);
  }

  function pressCard(cardId: string) {
    const card = findCard(run.role, cardId);
    if (!card) return;
    if (card.effect === "skip") {
      setFlipped(cardId);
      onChange(playDumb(run));
    } else {
      onChange(toggleCard(run, cardId));
    }
  }

  return (
    <div className="tg-play">
      <div className="tg-play-side">
        {status}
        <div className="tg-cards" aria-label="찬스 카드">
          {cards.map((card) => {
            const used = run.usedCards.includes(card.id);
            const armed = run.armed === card.id;
            return (
              <button
                key={card.id}
                type="button"
                className={cn("tg-ccard", used && "used", armed && "armed", flipped === card.id && "flip")}
                disabled={used || resolution !== null}
                aria-pressed={card.effect === "skip" ? undefined : armed}
                aria-label={`${card.name}: ${card.description}${used ? " (사용함)" : armed ? " (준비됨)" : ""}`}
                onClick={() => pressCard(card.id)}
              >
                <span className="ci" aria-hidden>
                  {card.icon}
                </span>
                <b>{card.name}</b>
                <span className="cd">{card.description}</span>
              </button>
            );
          })}
        </div>
      </div>
      <section
        className={cn(
          "tg-sit",
          !startedResolved && !resolution && "enter",
          resolution?.kind === "choice" && stamp?.text === "아슬아슬" && "shake",
          hurry && "hurry",
        )}
        aria-label={`상황 ${run.index + 1}`}
        data-hurry={hurry || undefined}
      >
        <div className="tg-sit-story">
          <div className="flex flex-wrap gap-1.5">
            <span className="tg-clock">
              <span className="pulse" aria-hidden />
              {situation.clock}
            </span>
            {isFollowUp ? <span className="tg-follow">↩ 지난 선택이 돌아왔어요</span> : null}
          </div>
          {stamp ? <span className={cn("tg-stamp", stamp.tone)}>{stamp.text}</span> : null}
          <div className="tg-timer" aria-label="남은 시간">
            <span aria-hidden>⏱️</span>
            <div className="tt">
              <div className="tf" style={{ width: `${resolution ? 0 : (left / TIME_LIMIT_SECONDS) * 100}%` }} />
            </div>
            <b data-testid="time-left">{resolution ? 0 : Math.ceil(left)}</b>
          </div>
          <ComicScene
            actors={outcome ? outcome.scene : situation.scene}
            sfx={outcome ? outcome.sfx : situation.sfx}
            reacted={Boolean(outcome) && !startedResolved}
            burst={outcome?.face}
          />
          <h2 className={cn("tg-title", !startedResolved && "slam")}>{situation.title}</h2>
          <div className="tg-who">
            <div className={cn("tg-face", outcome && !startedResolved && "pop")} aria-hidden>
              {outcome ? outcome.face : situation.face}
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">{situation.speaker}</span>
              <p className="tg-bubble" aria-live="off">
                {resolution ? situation.line : line.text}
                {!resolution && !line.done ? <span className="tg-caret" aria-hidden /> : null}
              </p>
            </div>
          </div>
        </div>
        <div className="tg-sit-act">
          <div className="tg-choices" role="group" aria-label="선택지">
            {situation.choices.map((choice, index) => (
              <button
                key={choice.text}
                type="button"
                className={cn("tg-choice", resolution?.choice === index && "picked")}
                disabled={resolution !== null}
                onClick={() => pick(index)}
              >
                <span className="k" aria-hidden>
                  {"ABCDE"[index]}
                </span>
                <span>{choice.text}</span>
              </button>
            ))}
          </div>
          {armedCard && !resolution ? (
            <p className="tg-armed-note">🃏 {armedCard.name} 준비 완료! 다음 선택에 효과가 붙어요</p>
          ) : null}
          {outcome ? (
            <p className="tg-react" role="status">
              {outcome.reaction}
            </p>
          ) : null}
          {resolution ? (
            <Button size="lg" className="mt-4 h-12 w-full text-base lg:h-14 lg:text-lg" onClick={() => onChange(advance(run))} autoFocus>
              {isLast ? "다 풀었어요" : "다음 상황"}
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
