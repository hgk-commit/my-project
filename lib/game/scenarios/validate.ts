import { SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { ROLES, type Scenario, type Situation } from "@/lib/game/types";

/** Animations the comic scene knows (`.a-*` in app/game.css). */
export const ACTOR_ANIMATIONS = [
  "bob", "bounce", "buzz", "clink", "dance", "droop", "drop", "float", "jump",
  "nod", "pop", "pulse", "run", "shake", "spin", "swagger", "walkR", "wobble",
] as const;

export const CHOICES_PER_SITUATION = 5;
/** No choice may raise both gauges by this much: there is no free right answer. */
export const BOTH_GAUGES_LIMIT = 10;
export const MAX_DELTA = 30;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const ROLE_NAME = { lead: "팀장 역할", member: "팀원 역할" } as const;

/** Game-rule checks on a parsed scenario; returns one message per problem. */
export function validateScenario(scenario: Scenario): string[] {
  const problems: string[] = [];
  if (!ID.test(scenario.id) || scenario.id.length > 40) {
    problems.push(`시나리오 id "${scenario.id}"는 소문자, 숫자, 하이픈으로 40자 안에 써야 해요.`);
  }
  for (const [label, value] of [["이름", scenario.name], ["아이콘", scenario.icon], ["소개", scenario.blurb]] as const) {
    if (!value.trim()) problems.push(`시나리오 ${label}이 비어 있어요.`);
  }

  for (const role of ROLES) {
    const where = ROLE_NAME[role];
    const { base, followUps } = scenario.roles[role];
    const followUpList = Object.values(followUps);

    if (base.length < SITUATIONS_PER_RUN) {
      problems.push(`${where}: 한 판에 상황 ${SITUATIONS_PER_RUN}개를 뽑으므로 기본 상황이 ${SITUATIONS_PER_RUN}개 이상 있어야 해요 (지금 ${base.length}개).`);
    }

    const seen = new Set<string>();
    for (const situation of [...base, ...followUpList]) {
      if (seen.has(situation.id)) problems.push(`${where}: 상황 id "${situation.id}"가 겹쳐요.`);
      seen.add(situation.id);
      problems.push(...checkSituation(where, situation));
    }

    const tags = new Set<string>();
    for (const situation of base) {
      for (const choice of situation.choices) {
        if (!choice.tag) continue;
        tags.add(choice.tag);
        if (!followUps[choice.tag]) {
          problems.push(`${where} ${situation.id}: 선택지 "${choice.text}"가 없는 후속 상황 "${choice.tag}"를 가리켜요.`);
        }
      }
    }
    for (const situation of followUpList) {
      if (!tags.has(situation.id)) problems.push(`${where}: 후속 상황 "${situation.id}"로 이어지는 선택지가 없어요.`);
      for (const choice of situation.choices) {
        if (choice.tag) problems.push(`${where} ${situation.id}: 후속 상황의 선택지는 또 후속 상황을 남길 수 없어요 ("${choice.text}").`);
      }
    }
  }
  return problems;
}

function checkSituation(where: string, situation: Situation): string[] {
  const problems: string[] = [];
  const at = `${where} ${situation.id}`;
  if (situation.choices.length !== CHOICES_PER_SITUATION) {
    problems.push(`${at}: 선택지가 ${CHOICES_PER_SITUATION}개여야 해요 (지금 ${situation.choices.length}개).`);
  }
  const fields = [situation.clock, situation.title, situation.speaker, situation.face, situation.sfx, situation.line];
  if (!fields.every((value) => value.trim()) || situation.scene.length === 0) {
    problems.push(`${at}: 시계, 제목, 등장인물, 표정, 효과음, 장면, 대사가 모두 있어야 해요.`);
  }
  for (const choice of situation.choices) {
    if (Math.min(choice.a, choice.b) >= BOTH_GAUGES_LIMIT) {
      problems.push(`${at}: "${choice.text}"는 두 게이지를 모두 ${BOTH_GAUGES_LIMIT} 이상 올려서 정답이 돼 버려요.`);
    }
    if (Math.abs(choice.a) > MAX_DELTA || Math.abs(choice.b) > MAX_DELTA) {
      problems.push(`${at}: "${choice.text}"의 점수는 −${MAX_DELTA}부터 +${MAX_DELTA} 사이여야 해요.`);
    }
    if (![choice.text, choice.reaction, choice.face, choice.sfx].every((value) => value.trim()) || choice.scene.length === 0) {
      problems.push(`${at}: 선택지 "${choice.text}"에 반응, 표정, 장면, 효과음이 모두 있어야 해요.`);
    }
  }
  return problems;
}
