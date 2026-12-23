import addonA11y from "@storybook/addon-a11y";
import { definePreview } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Onest } from "next/font/google";

import "../src/app/globals.css";

// The same font as the root layout, which stories do not render.
const onest = Onest({ subsets: ["latin"], display: "swap", variable: "--font-onest" });

export default definePreview({
  addons: [addonA11y()],
  parameters: {
    nextjs: { appDirectory: true },
    // An accessibility violation fails the story's test instead of only showing in the panel.
    a11y: { test: "error" },
  },
  decorators: [
    (Story) => (
      // A client of its own per story, so one story's cache cannot fill another's.
      <QueryClientProvider client={new QueryClient()}>
        <div className={`${onest.variable} max-w-3xl font-sans`}>
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
});
