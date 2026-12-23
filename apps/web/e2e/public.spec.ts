import type { Page } from "@playwright/test";

import { expect, test, type Account } from "./fixtures";

async function saveSettings(member: Page, account: Account, isPublic: boolean) {
  await member.goto("/settings");
  await member.getByRole("textbox", { name: "Handle" }).fill(account.handle);
  await member.getByRole("checkbox", { name: "Make my profile public" }).setChecked(isPublic);
  await member.getByRole("button", { name: "Save" }).click();
  await expect(member.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
}

test("a profile is private until its owner publishes it, and private again at once", async ({
  member,
  account,
  browser,
}) => {
  const profilePath = `/u/${account.handle}`;
  const workoutPath = `/w/${account.workoutIds[1]}`;
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();

  // Nothing is public before the owner says so. These 404s get cached, which the next step must undo.
  expect((await visitor.goto(profilePath))?.status()).toBe(404);
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Nothing public here.");
  expect((await visitor.goto(workoutPath))?.status()).toBe(404);

  await member.goto("/settings");
  await expect(member.getByText(/Your profile is private/)).toBeVisible();
  await member.getByRole("checkbox", { name: "Make my profile public" }).check();
  await member.getByRole("button", { name: "Save" }).click();
  await expect(member.getByRole("main").getByRole("alert")).toHaveText(
    "Choose a handle before making the profile public.",
  );

  await saveSettings(member, account, true);
  await expect(member.getByRole("link", { name: profilePath })).toBeVisible();

  // Signed out, straight from the server: status, document title and content.
  const profile = await visitor.goto(profilePath);
  expect(profile?.status()).toBe(200);
  await expect(visitor).toHaveTitle(`${account.name} (@${account.handle}) · GripLog`);
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(account.name);
  await expect(visitor.getByText("3 workouts · 6 sets · 3 390 kg lifted")).toBeVisible();
  await expect(visitor.getByText("3 training days in the last 26 weeks.")).toBeVisible();
  const lifts = visitor.getByRole("table", { name: /Best set for each exercise/ });
  await expect(lifts.getByRole("row")).toHaveCount(3);
  await expect(lifts.getByRole("row", { name: /Bench Press/ })).toContainText("85 kg × 8");

  const html = await (await visitor.request.get(profilePath)).text();
  expect(html).toContain(account.name);
  expect(html).not.toContain("Private note");
  expect(html).not.toContain(account.email);

  const imageUrl = await visitor.locator('meta[property="og:image"]').getAttribute("content");
  expect(imageUrl).toContain(`${profilePath}/opengraph-image`);
  const image = await visitor.request.get(imageUrl!);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");

  await visitor.getByRole("link", { name: "Push day again" }).click();
  await expect(visitor).toHaveURL(new RegExp(`${workoutPath}$`));
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Push day again");
  await expect(visitor.getByText("52m · 1 190 kg · 2 sets · 1 exercise")).toBeVisible();
  await expect(
    visitor.getByRole("heading", { level: 2, name: "Records set in this workout" }),
  ).toBeVisible();
  await expect(
    visitor.getByText(/Heaviest weight: Barbell Bench Press - Medium Grip, 85 kg/),
  ).toBeVisible();
  const sets = visitor.getByRole("table", { name: "Barbell Bench Press - Medium Grip sets" });
  await expect(sets.getByRole("row").nth(1)).toContainText("Heaviest weight");
  await expect(visitor.getByText("Private note")).toHaveCount(0);

  const workout = await visitor.request.get(workoutPath);
  expect(workout.status()).toBe(200);
  const workoutImage = await visitor.locator('meta[property="og:image"]').getAttribute("content");
  expect((await visitor.request.get(workoutImage!)).status()).toBe(200);

  // Going private has to beat the cache: the very next request is a 404, picture included.
  await saveSettings(member, account, false);
  expect((await visitor.request.get(profilePath)).status()).toBe(404);
  expect((await visitor.request.get(workoutPath)).status()).toBe(404);
  expect((await visitor.request.get(imageUrl!)).status()).toBe(404);
  expect((await visitor.goto(profilePath))?.status()).toBe(404);

  // Publishing again has to beat the cached 404s just as fast.
  await saveSettings(member, account, true);
  expect((await visitor.request.get(profilePath)).status()).toBe(200);
  expect((await visitor.request.get(workoutPath)).status()).toBe(200);

  await visitorContext.close();
});

test("a handle that someone else holds is refused with a reason", async ({
  member,
  account,
  browser,
}) => {
  await saveSettings(member, account, true);

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  const stamp = Date.now().toString(36);
  const signUp = await other.request.post("/api/auth/sign-up/email", {
    data: { name: "Marta", email: `marta-${stamp}@e2e.test`, password: "correct-horse-battery" },
  });
  expect(signUp.ok()).toBe(true);

  await other.goto("/settings");
  await other.getByRole("textbox", { name: "Handle" }).fill(account.handle.toUpperCase());
  await other.getByRole("button", { name: "Save" }).click();
  await expect(other.getByRole("main").getByRole("alert")).toHaveText("That handle is taken.");
  // The refused value stays in the field so it can be corrected.
  await expect(other.getByRole("textbox", { name: "Handle" })).toHaveValue(
    account.handle.toUpperCase(),
  );

  await otherContext.close();
});
