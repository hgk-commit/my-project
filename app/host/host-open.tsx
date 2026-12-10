"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Brand } from "@/components/game/brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createGame, GameApiError } from "@/lib/game/api";
import { EXPECTED_PLAYERS_MAX, parseExpectedPlayers, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { SCENARIOS } from "@/lib/game/scenarios";

export function HostOpen() {
  const router = useRouter();
  const [workshopName, setWorkshopName] = useState("");
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [expected, setExpected] = useState("");
  const [expectedInvalid, setExpectedInvalid] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = workshopName.trim();
    if (!name) {
      setError("워크샵 이름을 넣어 주세요.");
      return;
    }
    const headcount = parseExpectedPlayers(expected);
    if (!headcount.ok) {
      setExpectedInvalid(true);
      return;
    }
    setExpectedInvalid(false);
    setPending(true);
    setError(null);
    try {
      const game = await createGame(name, scenarioId, headcount.value);
      router.push(`/host/${game.hostKey}`);
    } catch (reason) {
      setPending(false);
      setError(
        reason instanceof GameApiError && reason.code === "workshop_name_invalid"
          ? "워크샵 이름은 60자 이내로 넣어 주세요."
          : "게임을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <Brand />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">오늘 워크샵 게임 열기</h1>
        <p className="mt-1.5 text-muted-foreground">시나리오를 고르면 참가자가 들어올 입장 코드가 만들어집니다.</p>
      </div>
      <form onSubmit={submit} noValidate>
        <FieldGroup>
          <Field data-invalid={error === "워크샵 이름을 넣어 주세요." || undefined}>
            <FieldLabel htmlFor="workshop-name">워크샵 이름</FieldLabel>
            <Input
              id="workshop-name"
              value={workshopName}
              maxLength={60}
              placeholder="예: 2026 하반기 영업기획실 워크샵"
              onChange={(event) => setWorkshopName(event.target.value)}
              className="h-11 text-base"
              autoFocus
            />
          </Field>
          <Field data-invalid={expectedInvalid || undefined}>
            <FieldLabel htmlFor="expected-players">참여 인원 (선택)</FieldLabel>
            <Input
              id="expected-players"
              inputMode="numeric"
              autoComplete="off"
              value={expected}
              placeholder="예: 20"
              onChange={(event) => setExpected(event.target.value.replace(/\D/g, "").slice(0, 3))}
              aria-invalid={expectedInvalid || undefined}
              className="h-11 max-w-40 text-base"
            />
            {expectedInvalid ? (
              <FieldError>참여 인원은 1–{EXPECTED_PLAYERS_MAX}명 사이로 넣어 주세요.</FieldError>
            ) : (
              <FieldDescription>
                넣으면 큰 화면에 &ldquo;입장 12 / 20명&rdquo;처럼 나와요. 비워 둬도 되고, 게임을 연 뒤에도 바꿀 수 있어요.
              </FieldDescription>
            )}
          </Field>
          <FieldSet>
            <FieldLegend variant="label">시나리오</FieldLegend>
            <div role="radiogroup" aria-label="시나리오" className="flex flex-col gap-2">
              {SCENARIOS.map((scenario) => {
                const lead = scenario.roles.lead.base.length;
                const member = scenario.roles.member.base.length;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    role="radio"
                    aria-checked={scenarioId === scenario.id}
                    className="tg-scenario"
                    onClick={() => setScenarioId(scenario.id)}
                  >
                    <span className="ico" aria-hidden>
                      {scenario.icon}
                    </span>
                    <span className="flex flex-col gap-1.5">
                      <b className="text-[17px]">{scenario.name}</b>
                      <span className="text-sm text-muted-foreground">{scenario.blurb}</span>
                      <span className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary">팀장 역할 상황 {lead}개</Badge>
                        <Badge variant="secondary">팀원 역할 상황 {member}개</Badge>
                        <Badge variant="secondary">한 사람당 {SITUATIONS_PER_RUN}개</Badge>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </FieldSet>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <Field>
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
              {pending ? "여는 중…" : "게임 열기"}
            </Button>
            <FieldDescription>
              게임을 열면 진행자 화면 주소가 만들어집니다. 그 주소를 가진 사람만 결과를 공개할 수 있으니 다른 사람과 나누지
              마세요.
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </main>
  );
}
