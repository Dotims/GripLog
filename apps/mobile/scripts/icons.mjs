// Draws every icon file from the logo in docs/brand. Run it after the logo changes.
// Usage: node scripts/icons.mjs
import { readFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

const root = path.join(import.meta.dirname, "../../..");
const logo = (name) => readFileSync(path.join(root, "docs/brand", name), "utf8");
// Android colours these itself and reads only their shape.
const white = (svg) => svg.replace(/fill="#\w+"/g, 'fill="#fff"');

const DARK = "#0a0a0b";
const phone = "apps/mobile/assets/images";
const web = "apps/web/src/app";

// "wide" is how much of the picture the logo takes. Android may cut its icon to a circle, so there it is less.
const icons = [
  { file: `${phone}/icon.png`, size: 1024, svg: logo("mark.svg"), wide: 0.7, background: DARK },
  { file: `${phone}/android-icon-foreground.png`, size: 1024, svg: logo("mark.svg"), wide: 0.45 },
  {
    file: `${phone}/android-icon-monochrome.png`,
    size: 1024,
    svg: white(logo("mark.svg")),
    wide: 0.45,
  },
  {
    file: `${phone}/notification-icon.png`,
    size: 96,
    svg: white(logo("mark-small.svg")),
    wide: 0.94,
  },
  { file: `${phone}/splash-icon.png`, size: 512, svg: logo("mark.svg"), wide: 0.72 },
  { file: `${phone}/favicon.png`, size: 48, svg: logo("tab-icon.svg"), wide: 1 },
  { file: `${web}/icon.png`, size: 48, svg: logo("tab-icon.svg"), wide: 1 },
  { file: `${web}/apple-icon.png`, size: 180, svg: logo("mark.svg"), wide: 0.7, background: DARK },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, svg, wide, background } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <style>
      body { margin: 0; height: 100vh; display: grid; place-content: center; background: ${background ?? "none"} }
      svg { display: block; width: ${wide * 100}vw }
    </style>
    ${svg}`);
  await page.screenshot({ path: path.join(root, file), omitBackground: !background });
  console.log(file);
}
await browser.close();
