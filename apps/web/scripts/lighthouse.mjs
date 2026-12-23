// Runs Lighthouse against a web server that is already up and fails when a page misses its budget.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";

import config from "../lighthouse.config.mjs";

const origin = (process.env.LIGHTHOUSE_URL ?? "http://localhost:3001").replace(/\/+$/, "");
const reportDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "lighthouse-report",
);

const RECORDING_ATTEMPTS = 3;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Lighthouse sometimes loses the trace of a load. That is a failed recording, not a slow page. */
async function load(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await loadOnce(url);
    } catch (error) {
      if (attempt === RECORDING_ATTEMPTS) throw error;
      console.warn(`${error.message} Loading it again.`);
    }
  }
}

/** One load in a browser of its own: no cache and no cookies from the run before. */
async function loadOnce(url) {
  const chrome = await chromeLauncher.launch({
    chromeFlags: ["--headless", "--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const result = await lighthouse(url, { port: chrome.port, output: "html", logLevel: "error" });
    if (!result) throw new Error(`Lighthouse returned nothing for ${url}`);
    const { lhr } = result;
    if (lhr.runtimeError) throw new Error(`${url}: ${lhr.runtimeError.message}`);
    return {
      html: result.report,
      url: lhr.finalDisplayedUrl,
      browser: lhr.environment.hostUserAgent.match(/Chrome\/[\d.]+/)?.[0] ?? "unknown browser",
      benchmarkIndex: lhr.environment.benchmarkIndex,
      performance: Math.round(lhr.categories.performance.score * 100),
      accessibility: Math.round(lhr.categories.accessibility.score * 100),
      lcpMs: Math.round(lhr.audits["largest-contentful-paint"].numericValue),
      cls: Number(lhr.audits["cumulative-layout-shift"].numericValue.toFixed(3)),
      tbtMs: Math.round(lhr.audits["total-blocking-time"].numericValue),
      failedAccessibility: lhr.categories.accessibility.auditRefs
        .filter((ref) => lhr.audits[ref.id].score === 0)
        .map((ref) => ref.id),
    };
  } finally {
    await chrome.kill();
  }
}

/** The median of every measure over the runs, and what it misses. */
function judge(page, runs) {
  const { assertions } = config;
  const result = {
    page: page.name,
    path: page.path,
    performance: median(runs.map((run) => run.performance)),
    // Not a matter of timing, so the worst run counts.
    accessibility: Math.min(...runs.map((run) => run.accessibility)),
    lcpMs: median(runs.map((run) => run.lcpMs)),
    cls: median(runs.map((run) => run.cls)),
    tbtMs: median(runs.map((run) => run.tbtMs)),
    runs: runs.map((run) => run.performance),
    misses: [],
  };
  const landed = new URL(runs[0].url).pathname;
  if (landed !== page.path) result.misses.push(`was sent on to ${landed}`);
  if (result.performance < assertions.performance) {
    result.misses.push(`performance ${result.performance} is under ${assertions.performance}`);
  }
  if (result.accessibility < assertions.accessibility) {
    const failed = [...new Set(runs.flatMap((run) => run.failedAccessibility))].join(", ");
    result.misses.push(
      `accessibility ${result.accessibility} is under ${assertions.accessibility} (${failed})`,
    );
  }
  if (result.lcpMs > assertions.largestContentfulPaintMs) {
    result.misses.push(`LCP ${result.lcpMs} ms is over ${assertions.largestContentfulPaintMs} ms`);
  }
  if (result.cls > assertions.cumulativeLayoutShift) {
    result.misses.push(`CLS ${result.cls} is over ${assertions.cumulativeLayoutShift}`);
  }
  return result;
}

const row = (cells) => `| ${cells.join(" | ")} |`;

function table(results) {
  return [
    row(["Page", "Performance", "Accessibility", "LCP", "CLS", "TBT"]),
    row(["---", "---", "---", "---", "---", "---"]),
    ...results.map((result) =>
      row([
        result.path,
        `${result.performance} (${result.runs.join(", ")})`,
        result.accessibility,
        `${(result.lcpMs / 1000).toFixed(2)} s`,
        result.cls.toFixed(3),
        `${result.tbtMs} ms`,
      ]),
    ),
  ].join("\n");
}

try {
  await fetch(`${origin}/login`);
} catch {
  console.error(`Nothing answers at ${origin}. Start the API and the web app first.`);
  process.exit(1);
}

await mkdir(reportDir, { recursive: true });
const results = [];
let conditions = "";
for (const page of config.pages) {
  const runs = [];
  for (let run = 0; run < config.runs; run += 1) runs.push(await load(origin + page.path));
  const result = judge(page, runs);
  results.push(result);
  conditions = `${runs[0].browser}, benchmark index ${Math.round(median(runs.map((run) => run.benchmarkIndex)))}`;
  // The report of the run in the middle, so the file agrees with the number that was judged.
  const middle = runs.find((run) => run.performance === result.performance) ?? runs[0];
  await writeFile(path.join(reportDir, `${page.name}.html`), middle.html);
}
await writeFile(path.join(reportDir, "summary.json"), `${JSON.stringify(results, null, 2)}\n`);

const summary = `${table(results)}\n\nMedian of ${config.runs} runs per page, mobile emulation with simulated slow 4G. ${conditions}.`;
console.log(`\n${summary}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `## Lighthouse\n\n${summary}\n`);
}

const misses = results.flatMap((result) => result.misses.map((miss) => `${result.path}: ${miss}`));
if (misses.length > 0) {
  console.error(misses.join("\n"));
  process.exit(1);
}
