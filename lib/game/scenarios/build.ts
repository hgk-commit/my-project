import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseScenarioMarkdown, ScenarioFormatError } from "@/lib/game/scenarios/markdown";
import { validateScenario } from "@/lib/game/scenarios/validate";
import type { Scenario } from "@/lib/game/types";

export const CONTENT_DIR = join(process.cwd(), "content", "scenarios");
export const OUTPUT_FILE = join(process.cwd(), "lib", "game", "scenarios", "generated.json");

/** Scenario files: every `.md` in content/scenarios except README.md and drafts starting with `_`. */
export function scenarioFiles(dir = CONTENT_DIR): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "README.md" && !name.startsWith("_"))
    .sort();
}

/** Reads and checks every scenario file; returns the scenarios or every problem found. */
export function buildScenarios(dir = CONTENT_DIR): { scenarios: Scenario[]; problems: string[] } {
  const scenarios: Scenario[] = [];
  const problems: string[] = [];
  for (const name of scenarioFiles(dir)) {
    let scenario: Scenario;
    try {
      scenario = parseScenarioMarkdown(readFileSync(join(dir, name), "utf8"), name);
    } catch (error) {
      if (!(error instanceof ScenarioFormatError)) throw error;
      problems.push(...error.problems.map((problem) => `${problem.file}:${problem.line} ${problem.message}`));
      continue;
    }
    if (`${scenario.id}.md` !== name) problems.push(`${name}: 파일 이름은 시나리오 id와 같은 "${scenario.id}.md"여야 해요.`);
    if (scenarios.some((other) => other.id === scenario.id)) problems.push(`${name}: 시나리오 id "${scenario.id}"가 다른 파일과 겹쳐요.`);
    problems.push(...validateScenario(scenario).map((message) => `${name}: ${message}`));
    scenarios.push(scenario);
  }
  if (scenarios.length === 0 && problems.length === 0) problems.push("content/scenarios에 시나리오 파일이 하나도 없어요.");
  return { scenarios, problems };
}

export function serialize(scenarios: Scenario[]): string {
  return `${JSON.stringify(scenarios, null, 1)}\n`;
}
