import { expect, test } from "@playwright/test";

test("참가자 입장 화면이 열리고 진행자 화면으로 갈 수 있다", async ({ page }) => {
  await page.goto("/?code=123456");

  await expect(page).toHaveTitle("팀장/팀원 체험");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("오늘은 다른 사람이 되어 봅니다");
  await expect(page.getByLabel("입장 코드")).toHaveValue("123456");

  await page.getByRole("link", { name: "게임 열기" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("오늘 워크샵 게임 열기");
});
