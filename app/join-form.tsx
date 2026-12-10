"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Brand } from "@/components/game/brand";
import { GameGuide } from "@/components/game/game-guide";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { findGame, GameApiError, getPlayerView, joinGame } from "@/lib/game/api";
import { readStoredPlayers, savePlayerToken } from "@/lib/game/session";

type Problem =
  | { field: "code"; message: string }
  | { field: "nickname"; message: string }
  | { field: "form"; message: string; resultsGameId?: string };

/** The participant this browser already joined the game as under this nickname, if any. */
async function storedPlayerNamed(gameId: string, nickname: string): Promise<string | null> {
  const players = readStoredPlayers(gameId);
  const known = players.find((player) => player.nickname === nickname);
  if (known) return known.token;
  // tokens saved before nicknames were stored: ask the server whose they are
  for (const player of players.filter((stored) => stored.nickname === null)) {
    try {
      const view = await getPlayerView(player.token);
      if (view.player.nickname === nickname) return player.token;
    } catch {
      // a token the server no longer knows matches nobody
    }
  }
  return null;
}

export function JoinForm({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = nickname.trim();
    if (!/^\d{6}$/.test(code)) {
      setProblem({ field: "code", message: "입장 코드 6자리 숫자를 넣어 주세요." });
      return;
    }
    if (!name) {
      setProblem({ field: "nickname", message: "닉네임을 넣어 주세요." });
      return;
    }
    setPending(true);
    setProblem(null);
    try {
      const found = await findGame(code);
      if (!found) {
        setProblem({ field: "code", message: "그런 입장 코드의 게임이 없어요. 큰 화면의 코드를 다시 확인해 주세요." });
        return;
      }
      // Same browser and nickname: go back to that participant's run (or ending).
      // Another nickname joins as a new participant; both stay on this browser.
      const stored = await storedPlayerNamed(found.gameId, name);
      if (stored) {
        savePlayerToken(found.gameId, stored, name);
        router.push(`/play/${found.gameId}`);
        return;
      }
      if (found.revealed) {
        setProblem({
          field: "form",
          message: "이미 결과가 공개된 게임이라 새로 입장할 수 없어요.",
          resultsGameId: found.gameId,
        });
        return;
      }
      const joined = await joinGame(code, name);
      savePlayerToken(joined.gameId, joined.token, name);
      router.push(`/play/${joined.gameId}`);
    } catch (reason) {
      const codeName = reason instanceof GameApiError ? reason.code : "unknown";
      if (codeName === "nickname_taken") {
        setProblem({ field: "nickname", message: "이미 쓰고 있는 닉네임이에요. 다른 닉네임을 넣어 주세요." });
      } else if (codeName === "nickname_invalid") {
        setProblem({ field: "nickname", message: "닉네임은 1–10자로 넣어 주세요." });
      } else if (codeName === "game_not_found") {
        setProblem({ field: "code", message: "그런 입장 코드의 게임이 없어요. 큰 화면의 코드를 다시 확인해 주세요." });
      } else if (codeName === "game_closed") {
        setProblem({ field: "form", message: "이미 결과가 공개된 게임이라 새로 입장할 수 없어요." });
      } else {
        setProblem({ field: "form", message: "입장하지 못했어요. 연결을 확인하고 다시 시도해 주세요." });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-[400px] gap-8 px-4 pt-8 pb-10 lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-12 lg:px-8 lg:pt-20">
      <div className="flex flex-col gap-4 lg:gap-6">
        <Brand />
        <div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight break-keep lg:text-4xl xl:text-5xl">오늘은 다른 사람이 되어 봅니다</h1>
          <p className="mt-1 text-muted-foreground">큰 화면의 입장 코드를 넣어 주세요.</p>
        </div>
        <form onSubmit={submit} noValidate>
          <FieldGroup>
            <Field data-invalid={problem?.field === "code" || undefined}>
              <FieldLabel htmlFor="join-code">입장 코드</FieldLabel>
              <Input
                id="join-code"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                aria-invalid={problem?.field === "code" || undefined}
                className="h-12 text-center text-2xl tracking-[0.3em] tabular-nums"
              />
              {problem?.field === "code" ? <FieldError>{problem.message}</FieldError> : null}
            </Field>
            <Field data-invalid={problem?.field === "nickname" || undefined}>
              <FieldLabel htmlFor="nickname">닉네임</FieldLabel>
              <Input
                id="nickname"
                maxLength={10}
                autoComplete="off"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                aria-invalid={problem?.field === "nickname" || undefined}
                className="h-11 text-base"
              />
              {problem?.field === "nickname" ? (
                <FieldError>{problem.message}</FieldError>
              ) : (
                <FieldDescription>큰 화면 순위에 이 이름으로 나옵니다</FieldDescription>
              )}
            </Field>
            {problem?.field === "form" ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {problem.message}
                  {problem.resultsGameId ? (
                    <>
                      {" "}
                      <Link href={`/results/${problem.resultsGameId}`} className="font-medium underline underline-offset-4">
                        결과 보기
                      </Link>
                    </>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : null}
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
              {pending ? "들어가는 중…" : "입장하기"}
            </Button>
          </FieldGroup>
        </form>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          진행자이신가요?{" "}
          <Link href="/host" className="font-medium text-foreground underline underline-offset-4">
            게임 열기
          </Link>
        </p>
      </div>
      <GameGuide />
    </main>
  );
}
