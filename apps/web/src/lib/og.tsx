import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";

import { Mark } from "@/components/Mark";

import { SITE_NAME } from "./site";
import { theme } from "./theme";

export const OG_SIZE = { width: 1200, height: 630 };

/** A preview may be reused for as long as the page itself may be stale, so going private reaches both alike. */
const OG_HEADERS = { "Cache-Control": "public, max-age=60, stale-while-revalidate=240" };

let fonts: Promise<[Buffer, Buffer]> | undefined;

// The server's working directory is the app folder, in development and in the standalone build.
function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Onest-Medium.ttf")),
    readFile(join(process.cwd(), "assets/fonts/Onest-Bold.ttf")),
  ]);
  return fonts;
}

export async function ogOptions() {
  const [medium, bold] = await loadFonts();
  return {
    ...OG_SIZE,
    headers: OG_HEADERS,
    fonts: [
      { name: "Onest", data: medium, weight: 500 as const, style: "normal" as const },
      { name: "Onest", data: bold, weight: 700 as const, style: "normal" as const },
    ],
  };
}

/** Cuts long names and titles so they cannot push the numbers out of the picture. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export function OgFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 64,
        background: theme.background,
        color: theme.ink,
        fontFamily: "Onest",
        fontWeight: 500,
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700 }}
      >
        <Mark width={60} />
        {SITE_NAME}
      </div>
      {children}
    </div>
  );
}
