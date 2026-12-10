import { describe, expect, test } from "vitest";

import { parseScenarioMarkdown, ScenarioFormatError } from "@/lib/game/scenarios/markdown";

const choice = (letter: string, extra = "") => `
### ${letter}. 선택지 ${letter}
- 점수: +4 / -2
- 반응: 반응 ${letter}
- 표정: 🙂
- 장면: 🙂 40 18 bob 44 / 📄 60 60 float 24
- 효과음: 휙${extra}
`;

const situation = (kind: "기본 상황" | "후속 상황", id: string, choices = "ABCDE") => `
## ${kind}: ${id}
- 시계: 월요일 09:00
- 제목: 제목 ${id}
- 등장인물: 김대리
- 표정: 😮
- 효과음: 두둥!
- 장면: 🧑‍💼 70 18 walkR 50
- 대사: “대사 ${id}”
${[...choices].map((letter) => choice(letter, letter === "A" && id === "lead-1" ? "\n- 후속 상황: lead-f1" : "")).join("")}
`;

function sample({ lead = situation("기본 상황", "lead-1") + situation("후속 상황", "lead-f1") } = {}) {
  return `---
id: sample-office
이름: 예시 사무실
아이콘: 🏢
소개: 예시 소개
---

# 팀장 역할
${lead}

# 팀원 역할
${situation("기본 상황", "member-1")}
`;
}

describe("parseScenarioMarkdown", () => {
  test("머리말, 역할, 상황, 선택지를 시나리오로 읽는다", () => {
    const scenario = parseScenarioMarkdown(sample(), "sample-office.md");

    expect(scenario).toMatchObject({ id: "sample-office", name: "예시 사무실", icon: "🏢", blurb: "예시 소개" });
    const [first] = scenario.roles.lead.base;
    expect(first).toEqual({
      id: "lead-1",
      clock: "월요일 09:00",
      title: "제목 lead-1",
      speaker: "김대리",
      face: "😮",
      sfx: "두둥!",
      scene: [["🧑‍💼", 70, 18, "walkR", 50]],
      line: "“대사 lead-1”",
      choices: expect.any(Array),
    });
    expect(first.choices).toHaveLength(5);
    expect(first.choices[0]).toEqual({
      text: "선택지 A",
      a: 4,
      b: -2,
      reaction: "반응 A",
      face: "🙂",
      scene: [
        ["🙂", 40, 18, "bob", 44],
        ["📄", 60, 60, "float", 24],
      ],
      sfx: "휙",
      tag: "lead-f1",
    });
    expect(first.choices[1]).not.toHaveProperty("tag");
    expect(Object.keys(scenario.roles.lead.followUps)).toEqual(["lead-f1"]);
    expect(scenario.roles.member.base.map((s) => s.id)).toEqual(["member-1"]);
  });

  test("형식이 틀린 줄을 파일 이름과 줄 번호로 알려 준다", () => {
    const broken = sample().replace("- 점수: +4 / -2", "- 점수: 많이");
    expect(() => parseScenarioMarkdown(broken, "sample-office.md")).toThrow(ScenarioFormatError);
    try {
      parseScenarioMarkdown(broken, "sample-office.md");
    } catch (error) {
      const { problems } = error as ScenarioFormatError;
      const line = broken.split("\n").findIndex((text) => text === "- 점수: 많이") + 1;
      expect(problems[0]).toEqual({ file: "sample-office.md", line, message: expect.stringContaining("점수") });
    }
  });

  test("빠진 항목, 모르는 움직임, 순서가 틀린 선택지를 모두 모아 알려 준다", () => {
    const broken = sample()
      .replace("- 등장인물: 김대리\n", "")
      .replace("walkR", "moonwalk")
      .replace("### B. 선택지 B", "### C. 선택지 B");
    try {
      parseScenarioMarkdown(broken, "x.md");
      expect.unreachable();
    } catch (error) {
      const messages = (error as ScenarioFormatError).problems.map((problem) => problem.message).join("\n");
      expect(messages).toContain("등장인물");
      expect(messages).toContain("moonwalk");
      expect(messages).toContain("B");
    }
  });
});
