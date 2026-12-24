import { readFileSync } from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

type Entry = { id: string; title: string; name: string; type: string };

// Written by `storybook build`, which the test script runs first.
const index = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "../storybook-static/index.json"), "utf8"),
) as { entries: Record<string, Entry> };

for (const story of Object.values(index.entries).filter((entry) => entry.type === "story")) {
  test(`${story.title}: ${story.name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // The accessibility addon would run axe on its own too, and axe refuses a second run at once.
    await page.goto(`/iframe.html?viewMode=story&id=${story.id}&globals=a11y.manual:!true`);
    // Storybook swaps this class for an error one when a story throws.
    await expect(page.locator("body")).toHaveClass(/sb-show-main/);
    await expect(page.locator("#storybook-root")).not.toBeEmpty();

    const results = await new AxeBuilder({ page })
      .include("#storybook-root")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        rule: violation.id,
        targets: violation.nodes.map((node) => node.target.join(" ")),
      })),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
}
