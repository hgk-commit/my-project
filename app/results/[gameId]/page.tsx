import type { Metadata } from "next";

import { ResultsReplay } from "@/app/results/[gameId]/results-replay";

export const metadata: Metadata = { title: "결과 · 팀장/팀원 체험" };

export default async function Page({ params }: PageProps<"/results/[gameId]">) {
  const { gameId } = await params;
  return <ResultsReplay gameId={gameId} />;
}
