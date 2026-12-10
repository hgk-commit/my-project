import type { Metadata } from "next";

import { HostScreen } from "@/app/host/[hostKey]/host-screen";

export const metadata: Metadata = {
  title: "진행자 · 팀장/팀원 체험",
  // the host address is the only key to revealing results
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: PageProps<"/host/[hostKey]">) {
  const { hostKey } = await params;
  return <HostScreen hostKey={hostKey} />;
}
