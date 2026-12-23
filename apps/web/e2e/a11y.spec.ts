import { expect, expectNoA11yViolations, test } from "./fixtures";

test.describe("WCAG 2.2 AA", () => {
  test("login", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expectNoA11yViolations(page);

    // The failed attempt adds an alert, the sign-up mode a field: both get checked too.
    await page.getByRole("textbox", { name: "Email" }).fill("nobody@e2e.test");
    await page.getByRole("textbox", { name: "Password" }).fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page.getByRole("textbox", { name: "Name" })).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test("feed", async ({ member }) => {
    await member.goto("/");
    await expect(member.getByRole("article")).toHaveCount(3);
    await member.getByRole("article").first().getByRole("button", { name: /like/ }).click();
    await expectNoA11yViolations(member);
  });

  test("feed on a phone", async ({ member }) => {
    await member.setViewportSize({ width: 360, height: 740 });
    await member.goto("/");
    await expect(member.getByRole("article")).toHaveCount(3);
    await expectNoA11yViolations(member);
  });

  test("progress", async ({ member }) => {
    await member.goto("/progress");
    await expect(member.getByRole("img", { name: /^Estimated 1RM/ })).toBeVisible();
    await expectNoA11yViolations(member);
  });

  test("settings", async ({ member }) => {
    await member.goto("/settings");
    await expect(member.getByRole("textbox", { name: "Handle" })).toBeVisible();
    await expectNoA11yViolations(member);
  });

  test("public profile and public workout", async ({ member, account, page }) => {
    await member.goto("/settings");
    await member.getByRole("textbox", { name: "Handle" }).fill(account.handle);
    await member.getByRole("checkbox", { name: "Make my profile public" }).check();
    await member.getByRole("button", { name: "Save" }).click();
    await expect(member.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

    await page.goto(`/u/${account.handle}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(account.name);
    await expectNoA11yViolations(page);

    await page.goto(`/w/${account.workoutIds[1]}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Push day again");
    await expectNoA11yViolations(page);

    await page.goto("/u/nobody-here");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nothing public here.");
    await expectNoA11yViolations(page);
  });
});

test("nothing is wider than a 360 px screen", async ({ member, account, page }) => {
  const fits = (target: typeof page) =>
    target.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await member.setViewportSize({ width: 360, height: 740 });
  await member.goto("/");
  await expect(member.getByRole("article")).toHaveCount(3);
  expect(await fits(member)).toBe(true);

  await member.goto("/progress");
  await expect(member.getByRole("img", { name: /^Estimated 1RM/ })).toBeVisible();
  expect(await fits(member)).toBe(true);
  // The exercise picker is folded away on a phone and opens on request.
  await member.getByRole("button", { name: /Change$/ }).click();
  await expect(member.getByRole("searchbox", { name: "Filter exercises" })).toBeVisible();
  expect(await fits(member)).toBe(true);

  await member.goto(`/workouts/${account.workoutIds[1]}`);
  await expect(member.getByRole("heading", { level: 1 })).toHaveText("Push day again");
  expect(await fits(member)).toBe(true);

  await member.goto("/settings");
  await member.getByRole("textbox", { name: "Handle" }).fill(account.handle);
  await member.getByRole("checkbox", { name: "Make my profile public" }).check();
  await member.getByRole("button", { name: "Save" }).click();
  await expect(member.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  expect(await fits(member)).toBe(true);

  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/login", `/u/${account.handle}`, `/w/${account.workoutIds[1]}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await fits(page), path).toBe(true);
  }
});
