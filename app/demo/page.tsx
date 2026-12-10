import type { Metadata } from "next";

import { DemoApp } from "@/app/demo/demo-app";

export const metadata: Metadata = { title: "데모 · 팀장/팀원 체험" };

export default function Page() {
  return <DemoApp />;
}
