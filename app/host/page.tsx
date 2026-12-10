import type { Metadata } from "next";

import { HostOpen } from "@/app/host/host-open";

export const metadata: Metadata = { title: "게임 열기 · 팀장/팀원 체험" };

export default function Page() {
  return <HostOpen />;
}
