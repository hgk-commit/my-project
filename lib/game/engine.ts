import { CARDS, findCard } from "@/lib/game/cards";
import {
  BOOST_AMOUNT,
  FOLLOW_UP_DISTANCE,
  GAUGE_MAX,
  GAUGE_MIN,
  SITUATIONS_PER_RUN,
  START_GAUGE,
  TIMEOUT_PENALTY,
} from "@/lib/game/rules";
import type { Role, Scenario, Situation } from "@/lib/game/types";

export type Resolution = {
  kind: "choice" | "timeout" | "skip";
  choice: number | null;
  da: number;
  db: number;
  /** card whose effect was applied to this resolution */
  card: string | null;
};

/** Everything a participant's run needs; plain JSON so it can be saved and resumed. */
export type RunState = {
  version: 1;
  scenarioId: string;
  role: Role;
  /** situation id per slot; a follow-up id replaces the base id it takes over */
  slots: string[];
  index: number;
  a: number;
  b: number;
  usedCards: string[];
  armed: string | null;
  resolution: Resolution | null;
  answered: number;
};

export type CurrentSituation = { situation: Situation; isFollowUp: boolean };

export function startRun(
  scenario: Scenario,
  role: Role,
  random: () => number = Math.random,
): RunState {
  const ids = scenario.roles[role].base.map((situation) => situation.id);
  // Fisher–Yates, then keep the first ten.
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return {
    version: 1,
    scenarioId: scenario.id,
    role,
    slots: ids.slice(0, SITUATIONS_PER_RUN),
    index: 0,
    a: START_GAUGE,
    b: START_GAUGE,
    usedCards: [],
    armed: null,
    resolution: null,
    answered: 0,
  };
}

export function currentSituation(
  scenario: Scenario,
  state: RunState,
): CurrentSituation | null {
  const id = state.slots[state.index];
  if (id === undefined) return null;
  const content = scenario.roles[state.role];
  const followUp = content.followUps[id];
  if (followUp) return { situation: followUp, isFollowUp: true };
  const base = content.base.find((situation) => situation.id === id);
  return base ? { situation: base, isFollowUp: false } : null;
}

function clamp(value: number) {
  return Math.min(GAUGE_MAX, Math.max(GAUGE_MIN, value));
}

function canAct(state: RunState) {
  return state.resolution === null && state.index < state.slots.length;
}

function resolve(state: RunState, resolution: Resolution, slots = state.slots): RunState {
  return {
    ...state,
    slots,
    a: clamp(state.a + resolution.da),
    b: clamp(state.b + resolution.db),
    resolution,
    answered: state.answered + 1,
  };
}

/** Place a follow-up FOLLOW_UP_DISTANCE slots ahead, or at the nearest later base slot. */
function scheduleFollowUp(scenario: Scenario, state: RunState, tag: string): string[] {
  const followUps = scenario.roles[state.role].followUps;
  if (!followUps[tag] || state.slots.includes(tag)) return state.slots;
  for (let slot = state.index + FOLLOW_UP_DISTANCE; slot < state.slots.length; slot++) {
    if (!followUps[state.slots[slot]]) {
      const slots = [...state.slots];
      slots[slot] = tag;
      return slots;
    }
  }
  return state.slots;
}

export function choose(scenario: Scenario, state: RunState, choice: number): RunState {
  if (!canAct(state)) return state;
  const current = currentSituation(scenario, state);
  const picked = current?.situation.choices[choice];
  if (!current || !picked) return state;

  let { a: da, b: db } = picked;
  const card = state.armed ? findCard(state.role, state.armed) : undefined;
  if (card?.effect === "protectA") da = Math.max(0, da);
  if (card?.effect === "protectB") db = Math.max(0, db);
  if (card?.effect === "boostB") db += BOOST_AMOUNT;

  const slots = picked.tag && !current.isFollowUp ? scheduleFollowUp(scenario, state, picked.tag) : state.slots;
  const resolved = resolve(state, { kind: "choice", choice, da, db, card: card?.id ?? null }, slots);
  return card
    ? { ...resolved, armed: null, usedCards: [...state.usedCards, card.id] }
    : resolved;
}

export function timeOut(state: RunState): RunState {
  if (!canAct(state)) return state;
  return resolve(state, {
    kind: "timeout",
    choice: null,
    da: -TIMEOUT_PENALTY,
    db: -TIMEOUT_PENALTY,
    card: null,
  });
}

export function toggleCard(state: RunState, cardId: string): RunState {
  const card = findCard(state.role, cardId);
  if (!canAct(state) || !card || card.effect === "skip" || state.usedCards.includes(cardId)) {
    return state;
  }
  return { ...state, armed: state.armed === cardId ? null : cardId };
}

export function playDumb(state: RunState): RunState {
  const card = CARDS[state.role].find((candidate) => candidate.effect === "skip")?.id;
  if (!canAct(state) || !card || state.usedCards.includes(card)) return state;
  return {
    ...resolve(state, { kind: "skip", choice: null, da: 0, db: 0, card }),
    usedCards: [...state.usedCards, card],
  };
}


export function advance(state: RunState): RunState {
  if (state.resolution === null) return state;
  return { ...state, index: state.index + 1, resolution: null };
}

export function isFinished(state: RunState): boolean {
  return state.index >= state.slots.length;
}
