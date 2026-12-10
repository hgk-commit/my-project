import { quarterClose } from "@/lib/game/scenarios/quarter-close";
import type { Scenario } from "@/lib/game/types";

export const SCENARIOS: readonly Scenario[] = [quarterClose];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((scenario) => scenario.id === id);
}
