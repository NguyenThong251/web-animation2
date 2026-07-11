// Dependency-free static server for the faithful shelby.xyz clone.
// Serves ./public verbatim with correct MIME types so the real Nuxt client
// bundle (ES modules) hydrates exactly as it does on the origin.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const PORT = Number(process.env.PORT) || Number(process.argv[2]) || 3200;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    // prevent path traversal
    const filePath = normalize(join(ROOT, pathname));
    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    let target = filePath;
    try {
      if ((await stat(target)).isDirectory()) target = join(target, "index.html");
    } catch {
      // SPA fallback: unknown non-asset route → serve index.html
      if (!extname(pathname)) target = join(ROOT, "index.html");
    }
    const body = await readFile(target);
    res.writeHead(200, {
      "Content-Type": MIME[extname(target)] || "application/octet-stream",
      "Cache-Control": "no-store",
      // Same-origin, but the Nuxt entry uses crossorigin="anonymous"; without
      // CORS headers its runtime errors surface only as opaque "Script error".
      "Access-Control-Allow-Origin": "*",
    });
    res.end(body);
  } catch (err) {
    res.writeHead(err.code === "ENOENT" ? 404 : 500).end(String(err));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`shelby clone serving ./public on http://localhost:${PORT}`);
});
