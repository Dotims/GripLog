import { expect, newIdentity, PASSWORD, test } from "./fixtures";

test("a visitor without a session is sent to the login page", async ({ page }) => {
  await page.goto("/progress?exercise=Barbell_Squat");
  await expect(page).toHaveURL(/\/login\?next=%2Fprogress%3Fexercise%3DBarbell_Squat$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
});

test("signing up, signing out and signing back in", async ({ page }) => {
  const person = newIdentity("Kuba");

  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill(person.name);
  await page.getByRole("textbox", { name: "Email" }).fill(person.email);
  await page.getByRole("textbox", { name: "Password" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  // The page asked for before signing up is where the new member lands.
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByText(person.name)).toBeVisible();

  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByText("No workouts yet.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  // Signed out again, the root is the landing page and no longer the dashboard.
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open the dashboard demo" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("textbox", { name: "Email" }).fill(person.email);
  await page.getByRole("textbox", { name: "Password" }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(/invalid/i);

  await page.getByRole("textbox", { name: "Password" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your training" })).toBeVisible();
});

test("the home page sums up the member's own training above the feed", async ({ member }) => {
  await member.goto("/");

  const week = member.getByRole("region", { name: "This week" });
  await expect(week.getByText("Sessions")).toBeVisible();
  await expect(week.getByText(/last week$/)).toHaveCount(3);
  await expect(
    week.getByText(/^in a row with a workout$|^a workout this week starts one$/),
  ).toBeVisible();

  // Three workouts on three different days, and the heavier of the two lifts first.
  await expect(
    member.getByRole("region", { name: "Training days" }).getByText(/^3 training days in the last/),
  ).toBeVisible();
  const lifts = member.getByRole("table", { name: /^Best set for each exercise/ });
  await expect(lifts.getByRole("row")).toHaveCount(3);
  await expect(lifts.getByRole("row").nth(1)).toContainText("Barbell Squat");
  await expect(lifts.getByRole("row").nth(1)).toContainText("100 kg × 5");
  await expect(member.getByText(/shared demo account/)).toHaveCount(0);
});

test("feed, like, workout detail and progress chart", async ({ member }) => {
  await member.goto("/");
  const feed = member.getByRole("main");
  await expect(feed.getByRole("article")).toHaveCount(3);

  // Newest first, with the one line of facts under the title.
  const latest = feed.getByRole("article").first();
  await expect(latest.getByRole("heading", { level: 3 })).toHaveText("Leg day");
  await expect(latest).toContainText("52m · 1 000 kg · 2 sets");

  const like = latest.getByRole("button", { name: /0 likes/ });
  await expect(like).toHaveAttribute("aria-pressed", "false");
  await like.click();
  await expect(latest.getByRole("button", { name: /1 like$/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The like was stored, not just painted: it survives a fresh load.
  await member.reload();
  await expect(
    member
      .getByRole("article")
      .first()
      .getByRole("button", { name: /1 like$/ }),
  ).toHaveAttribute("aria-pressed", "true");

  await member.getByRole("link", { name: "Push day again" }).click();
  await expect(member).toHaveURL(/\/workouts\/[0-9a-f-]{36}$/);
  await expect(member.getByRole("heading", { level: 1, name: "Push day again" })).toBeVisible();
  const sets = member.getByRole("table", { name: "Barbell Bench Press - Medium Grip sets" });
  await expect(sets.getByRole("row")).toHaveCount(3);
  await expect(sets.getByRole("row").nth(1)).toContainText("85 kg");

  // The exercise name leads to its chart.
  await member.getByRole("link", { name: "Barbell Bench Press - Medium Grip" }).click();
  await expect(member).toHaveURL(/\/progress\?exercise=Barbell_Bench_Press_-_Medium_Grip$/);
  await expect(
    member.getByRole("img", {
      name: /^Estimated 1RM over 2 sessions, from .* kg on .* to .* kg on /,
    }),
  ).toBeVisible();
  await expect(member.getByRole("heading", { level: 2, name: "Next session" })).toBeVisible();

  // Arrow keys walk the chart, and the slider says which session is picked out.
  const sessions = member.getByRole("slider", { name: "Estimated 1RM, session by session" });
  await sessions.focus();
  const newest = await sessions.getAttribute("aria-valuetext");
  expect(newest).toMatch(/^\d+ \w+ \d{4}: [\d. ]+ kg/);
  await member.keyboard.press("ArrowLeft");
  await expect(sessions).not.toHaveAttribute("aria-valuetext", newest!);
  await expect(member.getByTestId("chart-crosshair")).toBeVisible();

  // The radio itself is visually hidden, so the click goes where a pointer would: its label.
  await member.getByRole("group", { name: "Metric" }).getByText("Volume", { exact: true }).click();
  await expect(member.getByRole("radio", { name: "Volume" })).toBeChecked();
  await expect(member.getByRole("img", { name: /^Volume over 2 sessions/ })).toBeVisible();

  // Picking another exercise changes the address without a full load.
  await member.getByRole("searchbox", { name: "Filter exercises" }).fill("squat");
  await member.getByRole("button", { name: /Barbell Squat/ }).click();
  await expect(member).toHaveURL(/\/progress\?exercise=Barbell_Squat$/);
  await expect(member.getByRole("img", { name: /^Volume: 1 000 kg on / })).toBeVisible();
});
