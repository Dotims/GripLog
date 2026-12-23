import { ImageResponse } from "next/og";

import { OG_SIZE, ogLogo, ogOptions, OgFrame } from "@/lib/og";
import { theme } from "@/lib/theme";

export const alt = "GripLog, a workout log with a phone app, a sync API and a web dashboard";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    <OgFrame logo={await ogLogo()}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.1 }}>
          A workout log that works without a signal
        </div>
        <div style={{ marginTop: 28, fontSize: 36, color: theme.muted }}>
          Phone app, sync API and web dashboard
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 28, color: theme.muted }}>
        Open source. Both the dashboard and the phone app run in the browser.
      </div>
    </OgFrame>,
    await ogOptions(),
  );
}
