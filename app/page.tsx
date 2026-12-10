import { JoinForm } from "@/app/join-form";

export default async function Page({ searchParams }: PageProps<"/">) {
  const { code } = await searchParams;
  const initialCode = typeof code === "string" ? code.replace(/\D/g, "").slice(0, 6) : "";
  return <JoinForm initialCode={initialCode} />;
}
