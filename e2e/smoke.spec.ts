import { expect, test } from "@playwright/test";

test("참가자 입장 화면이 열리고 진행자 화면으로 갈 수 있다", async ({ page }) => {
  await page.goto("/?code=123456");

  await expect(page).toHaveTitle("팀장/팀원 체험");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("오늘은 다른 사람이 되어 봅니다");
  await expect(page.getByLabel("입장 코드")).toHaveValue("123456");

  await page.getByText("진행자이신가요?").getByRole("link", { name: "게임 열기" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("오늘 워크샵 게임 열기");
});

test("첫 화면에서 게임 방법을 보고 데모로 혼자 한 판을 시작할 수 있다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "게임 방법" })).toBeVisible();

  await page.getByRole("link", { name: "데모로 해 보기" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("데모로 혼자 해 보기");
  const start = page.getByRole("button", { name: "데모 시작하기" });
  await expect(start).toBeDisabled();

  await page.getByRole("radio", { name: /팀원 역할/ }).click();
  await start.click();
  await expect(page.getByText("데모 모드")).toBeVisible();
  await expect(page.getByTestId("situation-count")).toHaveText("1 / 10");

  await page.getByRole("group", { name: "선택지" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "다음 상황" }).click();
  await expect(page.getByTestId("situation-count")).toHaveText("2 / 10");
  await page.reload();
  await expect(page.getByTestId("situation-count")).toHaveText("2 / 10");
});
