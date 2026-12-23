// A stand-in for a plain file host: the files under the base path, 404.html for everything else,
// and no header beyond the type.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

/** Serves the folder on a free local port. Returns the origin and a way to stop. */
export async function fileHost(root, base) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://file-host");
    const inside = pathname === base || pathname.startsWith(`${base}/`);
    let file = inside ? path.join(root, decodeURIComponent(pathname.slice(base.length))) : "";
    if (file && existsSync(file) && statSync(file).isDirectory())
      file = path.join(file, "index.html");
    const found = file.startsWith(root) && existsSync(file) && statSync(file).isFile();
    const served = found ? file : path.join(root, "404.html");
    response.writeHead(found ? 200 : 404, {
      "content-type": TYPES[path.extname(served)] ?? "application/octet-stream",
    });
    createReadStream(served).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
