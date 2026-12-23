import { frameAddress } from "./phone-frame";

// Runs once, before anything renders: a desktop-sized window hands over to the frame page.
const target = frameAddress(
  {
    width: window.innerWidth,
    topLevel: window.top === window.self,
    path: window.location.pathname + window.location.search,
  },
  { baseUrl: process.env.EXPO_BASE_URL, demo: process.env.EXPO_PUBLIC_DEMO === "1" },
);
if (target) window.location.replace(target);
