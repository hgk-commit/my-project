// Turns content/scenarios/*.md into lib/game/scenarios/generated.json, which the app reads.
// Runs before `dev` and `build`; run `bun run scenarios` after editing a scenario file.
import { readFileSync, writeFileSync } from "node:fs";

import { buildScenarios, OUTPUT_FILE, serialize } from "@/lib/game/scenarios/build";

const { scenarios, problems } = buildScenarios();
if (problems.length > 0) {
  console.error(`시나리오 파일에 고칠 곳이 ${problems.length}개 있어요:\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

const next = serialize(scenarios);
let current = "";
try {
  current = readFileSync(OUTPUT_FILE, "utf8").replace(/\r\n/g, "\n");
} catch {
  // first build
}
if (current !== next) writeFileSync(OUTPUT_FILE, next);
const summary = scenarios.map((s) => `${s.icon} ${s.name} (팀장 ${s.roles.lead.base.length}개, 팀원 ${s.roles.member.base.length}개)`);
console.log(`시나리오 ${scenarios.length}개를 읽었어요${current === next ? "" : " (generated.json 갱신)"}:\n  ${summary.join("\n  ")}`);
