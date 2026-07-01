const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const HOST = process.env.HOST || "0.0.0.0";
const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function resolveFilePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const safePath = path.normalize(decoded).replace(/^([.][.][/\\])+/, "");
  const candidate = safePath === "/" ? "/index.html" : safePath;
  const fullPath = path.join(ROOT, candidate);

  if (!fullPath.startsWith(ROOT)) {
    return null;
  }

  return fullPath;
}

function serveFile(filePath, res) {
  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": extension === ".wav" ? "public, max-age=3600" : "no-cache"
    });

    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      }
      try {
        res.end("Internal server error");
      } catch (e) {
        // response already finished; nothing to do
      }
    });
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const filePath = resolveFilePath(req.url || "/");

  if (!filePath) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }

  serveFile(filePath, res);
});

server.listen(PORT, HOST, () => {
  console.log(`Bingo app listening on ${HOST}:${PORT}`);

  // Print machine-local URLs for convenience when accessing from other devices
  try {
    const nets = os.networkInterfaces();
    Object.keys(nets).forEach((iface) => {
      for (const net of nets[iface]) {
        if (net.family === "IPv4" && !net.internal) {
          console.log(`Accessible at http://${net.address}:${PORT}`);
        }
      }
    });
  } catch (e) {
    // ignore any network listing errors
  }
});
