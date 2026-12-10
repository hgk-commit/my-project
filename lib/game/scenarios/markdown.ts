import { ACTOR_ANIMATIONS, CHOICES_PER_SITUATION } from "@/lib/game/scenarios/validate";
import type { Actor, Choice, Role, Scenario, Situation } from "@/lib/game/types";

/*
 * Reads a scenario written in the Markdown format described in
 * content/scenarios/README.md. Every line is either blank, a comment
 * (`<!-- -->` or `>`), a heading, or a `- 키: 값` field; anything else is
 * reported so a person or an AI can fix the file from the message alone.
 */

export type FormatProblem = { file: string; line: number; message: string };

export class ScenarioFormatError extends Error {
  constructor(readonly problems: FormatProblem[]) {
    super(problems.map((problem) => `${problem.file}:${problem.line} ${problem.message}`).join("\n"));
    this.name = "ScenarioFormatError";
  }
}

const ROLE_HEADINGS: Record<string, Role> = { "팀장 역할": "lead", "팀원 역할": "member" };
const FRONT_KEYS = { id: "id", 이름: "name", 아이콘: "icon", 소개: "blurb" } as const;
const SITUATION_KEYS = { 시계: "clock", 제목: "title", 등장인물: "speaker", 표정: "face", 효과음: "sfx", 장면: "scene", 대사: "line" } as const;
const CHOICE_KEYS = { 점수: "score", 반응: "reaction", 표정: "face", 장면: "scene", 효과음: "sfx", "후속 상황": "tag" } as const;
const OPTIONAL_CHOICE_KEYS = new Set(["후속 상황"]);
const LETTERS = "ABCDEFGHIJ";
const ANIMATIONS = new Set<string>(ACTOR_ANIMATIONS);

type Fields = { values: Map<string, string>; lines: Map<string, number>; line: number };
type DraftChoice = Fields & { letter: string; text: string };
type DraftSituation = Fields & { id: string; followUp: boolean; role: Role; choices: DraftChoice[] };

const fields = (line: number): Fields => ({ values: new Map(), lines: new Map(), line });

export function parseScenarioMarkdown(text: string, file: string): Scenario {
  const problems: FormatProblem[] = [];
  const report = (line: number, message: string) => problems.push({ file, line, message });
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);

  // front matter
  const front = fields(1);
  let index = 0;
  if (lines[0]?.trim() !== "---") {
    report(1, "파일은 `---`로 시작하는 머리말(id, 이름, 아이콘, 소개)로 시작해야 해요.");
  } else {
    index = 1;
    for (; index < lines.length && lines[index].trim() !== "---"; index++) {
      const raw = lines[index].trim();
      if (!raw) continue;
      const match = /^([^:]+):\s*(.*)$/.exec(raw);
      const key = match?.[1].trim();
      if (!match || !key || !(key in FRONT_KEYS)) {
        report(index + 1, `머리말에는 ${Object.keys(FRONT_KEYS).join(", ")}만 쓸 수 있어요: "${raw}"`);
        continue;
      }
      front.values.set(key, match[2].trim());
      front.lines.set(key, index + 1);
    }
    if (index >= lines.length) report(1, "머리말을 닫는 `---`가 없어요.");
    index++;
  }
  for (const key of Object.keys(FRONT_KEYS)) {
    if (!front.values.get(key)) report(1, `머리말에 "${key}"가 없어요.`);
  }

  // body
  let role: Role | null = null;
  let situation: DraftSituation | null = null;
  let choice: DraftChoice | null = null;
  const situations: DraftSituation[] = [];

  for (; index < lines.length; index++) {
    const lineNo = index + 1;
    const raw = lines[index].trim();
    if (!raw || raw.startsWith("<!--") || raw.startsWith(">")) continue;

    let match: RegExpExecArray | null;
    if ((match = /^#\s+(.+)$/.exec(raw))) {
      role = ROLE_HEADINGS[match[1].trim()] ?? null;
      if (!role) report(lineNo, `역할 제목은 "# 팀장 역할"이나 "# 팀원 역할"이어야 해요: "${raw}"`);
      situation = null;
      choice = null;
    } else if ((match = /^##\s+(기본 상황|후속 상황)\s*:\s*(\S+)\s*$/.exec(raw))) {
      choice = null;
      if (!role) {
        report(lineNo, "상황은 \"# 팀장 역할\"이나 \"# 팀원 역할\" 아래에 써야 해요.");
        situation = null;
        continue;
      }
      situation = { ...fields(lineNo), id: match[2], followUp: match[1] === "후속 상황", role, choices: [] };
      situations.push(situation);
    } else if (raw.startsWith("##") && !raw.startsWith("###")) {
      report(lineNo, `상황 제목은 "## 기본 상황: <id>"나 "## 후속 상황: <id>" 꼴이어야 해요: "${raw}"`);
      situation = null;
      choice = null;
    } else if ((match = /^###\s+([A-Z])\.\s*(.+)$/.exec(raw))) {
      if (!situation) {
        report(lineNo, "선택지는 상황 아래에 써야 해요.");
        continue;
      }
      const expected = LETTERS[situation.choices.length];
      if (match[1] !== expected) report(lineNo, `여기는 선택지 ${expected} 자리인데 ${match[1]}가 있어요. A부터 차례로 써 주세요.`);
      choice = { ...fields(lineNo), letter: match[1], text: match[2].trim() };
      situation.choices.push(choice);
    } else if (raw.startsWith("###")) {
      report(lineNo, `선택지 제목은 "### A. 선택지 문구" 꼴이어야 해요: "${raw}"`);
    } else if ((match = /^-\s*([^:]+?)\s*:\s*(.*)$/.exec(raw))) {
      const target = choice ?? situation;
      if (!target) {
        report(lineNo, `항목은 상황이나 선택지 아래에 써야 해요: "${raw}"`);
        continue;
      }
      const key = match[1];
      const allowed = choice ? CHOICE_KEYS : SITUATION_KEYS;
      if (!(key in allowed)) {
        report(lineNo, `${choice ? "선택지" : "상황"}에는 ${Object.keys(allowed).join(", ")}만 쓸 수 있어요: "${key}"`);
        continue;
      }
      if (target.values.has(key)) report(lineNo, `"${key}"가 두 번 있어요.`);
      target.values.set(key, match[2].trim());
      target.lines.set(key, lineNo);
    } else {
      report(lineNo, `알 수 없는 줄이에요. 항목은 "- 키: 값" 꼴로 써 주세요: "${raw}"`);
    }
  }

  // assemble
  const built: Record<Role, { base: Situation[]; followUps: Record<string, Situation> }> = {
    lead: { base: [], followUps: {} },
    member: { base: [], followUps: {} },
  };
  for (const draft of situations) {
    const read = (target: Fields, key: string, optional = false) => {
      const value = target.values.get(key);
      if (!value && !optional) report(target.line, `"${key}" 항목이 없어요.`);
      return value ?? "";
    };
    const scene = (target: Fields) => parseScene(target.values.get("장면") ?? "", target.lines.get("장면") ?? target.line, report);

    const choices: Choice[] = draft.choices.map((draftChoice) => {
      for (const key of Object.keys(CHOICE_KEYS)) if (!OPTIONAL_CHOICE_KEYS.has(key)) read(draftChoice, key);
      const [a, b] = parseScore(draftChoice.values.get("점수") ?? "", draftChoice.lines.get("점수") ?? draftChoice.line, report);
      const tag = read(draftChoice, "후속 상황", true);
      const parsed: Choice = {
        text: draftChoice.text,
        a,
        b,
        reaction: read(draftChoice, "반응", true),
        face: read(draftChoice, "표정", true),
        scene: scene(draftChoice),
        sfx: read(draftChoice, "효과음", true),
      };
      return tag ? { ...parsed, tag } : parsed;
    });
    if (draft.choices.length !== CHOICES_PER_SITUATION) {
      report(draft.line, `상황 "${draft.id}"의 선택지가 ${CHOICES_PER_SITUATION}개여야 해요 (지금 ${draft.choices.length}개).`);
    }
    for (const key of Object.keys(SITUATION_KEYS)) read(draft, key);

    const parsed: Situation = {
      id: draft.id,
      clock: draft.values.get("시계") ?? "",
      title: draft.values.get("제목") ?? "",
      speaker: draft.values.get("등장인물") ?? "",
      face: draft.values.get("표정") ?? "",
      sfx: draft.values.get("효과음") ?? "",
      scene: scene(draft),
      line: draft.values.get("대사") ?? "",
      choices,
    };
    const target = built[draft.role];
    const exists = target.followUps[draft.id] || target.base.some((other) => other.id === draft.id);
    if (exists) report(draft.line, `상황 id "${draft.id}"가 겹쳐요.`);
    if (draft.followUp) target.followUps[draft.id] = parsed;
    else target.base.push(parsed);
  }

  if (problems.length > 0) {
    problems.sort((x, y) => x.line - y.line);
    throw new ScenarioFormatError(problems);
  }
  return {
    id: front.values.get("id") ?? "",
    name: front.values.get("이름") ?? "",
    icon: front.values.get("아이콘") ?? "",
    blurb: front.values.get("소개") ?? "",
    roles: built,
  };
}

function parseScore(value: string, line: number, report: (line: number, message: string) => void): [number, number] {
  if (!value) return [0, 0];
  const match = /^([+\-−]?\d+)\s*\/\s*([+\-−]?\d+)$/.exec(value);
  if (!match) {
    report(line, `점수는 "+6 / -4"처럼 첫째 게이지 / 둘째 게이지 꼴로 써 주세요: "${value}"`);
    return [0, 0];
  }
  const number = (raw: string) => Number(raw.replace("−", "-"));
  return [number(match[1]), number(match[2])];
}

function parseScene(value: string, line: number, report: (line: number, message: string) => void): Actor[] {
  if (!value) return [];
  return value.split("/").flatMap((item): Actor[] => {
    const parts = item.trim().split(/\s+/);
    const [emoji, x, y, anim, size] = parts;
    const numbers = [Number(x), Number(y), Number(size)];
    if (parts.length !== 5 || numbers.some((n) => !Number.isFinite(n))) {
      report(line, `장면의 등장물은 "이모지 가로위치 높이 움직임 크기" 다섯 칸이어야 해요: "${item.trim()}"`);
      return [];
    }
    if (!ANIMATIONS.has(anim)) {
      report(line, `"${anim}"은 없는 움직임이에요. ${ACTOR_ANIMATIONS.join(", ")} 중에서 골라 주세요.`);
      return [];
    }
    const [left, bottom, fontSize] = numbers;
    if (left < 0 || left > 100 || bottom < 0 || bottom > 130 || fontSize < 12 || fontSize > 80) {
      report(line, `"${item.trim()}": 가로위치는 0–100, 높이는 0–130, 크기는 12–80이어야 해요.`);
      return [];
    }
    return [[emoji, left, bottom, anim, fontSize]];
  });
}
