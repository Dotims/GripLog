import { cpSync, existsSync } from "node:fs";
import path from "node:path";

// The standalone server only serves static files that sit next to it.
const app = path.join(import.meta.dirname, "..");
const target = path.join(app, ".next/standalone/apps/web");

if (!existsSync(target)) throw new Error(`No standalone build at ${target}. Run next build first.`);

cpSync(path.join(app, ".next/static"), path.join(target, ".next/static"), { recursive: true });
cpSync(path.join(app, "public"), path.join(target, "public"), { recursive: true });
