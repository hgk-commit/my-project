import type { Metadata } from "next";

import { PlayerApp } from "@/app/play/[gameId]/player-app";

export const metadata: Metadata = { title: "팀장/팀원 체험" };

export default async function Page({ params }: PageProps<"/play/[gameId]">) {
  const { gameId } = await params;
  return <PlayerApp gameId={gameId} />;
}
