import type { Context } from "hono";

import type { AppEnv } from "./types";

type NodeBindings = { incoming?: { socket?: { remoteAddress?: string } } };

/** Where the app hands the caller's address to the auth library, overwriting whatever was sent. */
export const CLIENT_ADDRESS_HEADER = "x-client-address";

/**
 * The caller's address. A forwarded header is only read when the deployment names one it sets
 * itself (CLIENT_IP_HEADER); otherwise any client could claim to be someone else.
 */
export function clientAddress(c: Context<AppEnv>, trustedHeader: string | undefined): string {
  if (trustedHeader) {
    const value = c.req.header(trustedHeader)?.split(",")[0]?.trim();
    if (value) {
      // CloudFront-Viewer-Address is "address:port", with IPv6 in brackets or bare.
      const withPort = trustedHeader.toLowerCase() === "cloudfront-viewer-address";
      return withPort ? value.slice(0, value.lastIndexOf(":")).replace(/^\[|\]$/g, "") : value;
    }
  }
  const bindings = c.env as NodeBindings | undefined;
  return bindings?.incoming?.socket?.remoteAddress ?? "unknown";
}

/** One key per IPv4 address and per IPv6 /64, since a single host owns the whole /64. */
export function rateLimitKey(address: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return mapped[1]!;
  if (!address.includes(":")) return address;

  const [head = "", tail = ""] = address.toLowerCase().split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const missing = address.includes("::") ? 8 - headGroups.length - tailGroups.length : 0;
  const groups = [...headGroups, ...Array<string>(Math.max(0, missing)).fill("0"), ...tailGroups];
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}
