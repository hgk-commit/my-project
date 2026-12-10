import generated from "@/lib/game/scenarios/generated.json";
import type { Scenario } from "@/lib/game/types";

/**
 * Every playable scenario, built from content/scenarios/*.md by
 * `bun run scenarios` (it also runs before `dev` and `build`).
 */
export const SCENARIOS = generated as unknown as readonly Scenario[];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((scenario) => scenario.id === id);
}
