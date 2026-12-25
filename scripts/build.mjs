/**
 * 构建脚本：将前端构建产物 (frontend/dist) 内嵌进 worker/src/worker.js，
 * 生成可直接复制到 Cloudflare Workers 控制台运行的单文件 index.js。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FRONTEND_DIST = path.join(ROOT, "frontend", "dist");
const WORKER_SRC = path.join(ROOT, "worker", "src", "worker.js");
const OUT_FILE = path.join(ROOT, "index.js");

const MIME_MAP = {
  ".html": { contentType: "text/html; charset=utf-8", binary: false },
  ".js": { contentType: "application/javascript; charset=utf-8", binary: false },
  ".mjs": { contentType: "application/javascript; charset=utf-8", binary: false },
  ".css": { contentType: "text/css; charset=utf-8", binary: false },
  ".svg": { contentType: "image/svg+xml", binary: false },
  ".json": { contentType: "application/json; charset=utf-8", binary: false },
  ".woff2": { contentType: "font/woff2", binary: true },
  ".woff": { contentType: "font/woff", binary: true },
  ".png": { contentType: "image/png", binary: true },
  ".ico": { contentType: "image/x-icon", binary: true },
};

function walkFiles(dir, prefix = "") {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...walkFiles(abs, rel));
    } else {
      out.push({ abs, webPath: `/${rel.replace(/\\/g, "/")}` });
    }
  }
  return out;
}

if (!fs.existsSync(FRONTEND_DIST)) {
  console.error("错误：未找到 frontend/dist，请先执行前端构建 (npm run build:frontend)。");
  process.exit(1);
}

const files = walkFiles(FRONTEND_DIST);
const assets = {};
let totalRawBytes = 0;

for (const file of files) {
  const ext = path.extname(file.abs).toLowerCase();
  const info = MIME_MAP[ext] || { contentType: "application/octet-stream", binary: true };
  const buf = fs.readFileSync(file.abs);
  totalRawBytes += buf.length;
  assets[file.webPath] = {
    contentType: info.contentType,
    encoding: info.binary ? "base64" : "utf8",
    immutable: file.webPath.startsWith("/assets/"),
    body: info.binary ? buf.toString("base64") : buf.toString("utf8"),
  };
}

if (!assets["/index.html"]) {
  console.error("错误：frontend/dist 中缺少 index.html。");
  process.exit(1);
}

const PLACEHOLDER = "/* __EMBEDDED_ASSETS__ */ {}";
let workerSource = fs.readFileSync(WORKER_SRC, "utf8");
if (!workerSource.includes(PLACEHOLDER)) {
  console.error(`错误：worker/src/worker.js 中缺少 ${PLACEHOLDER} 占位符。`);
  process.exit(1);
}

// 去除仅供单测导入的 __testing 导出，保证单文件 index.js 干净无多余导出
workerSource = workerSource.replace(/\nexport const __testing = Object\.freeze\(\{[\s\S]*?\}\);\s*$/m, "\n");

const serializedAssets = JSON.stringify(assets);
const finalOutput = workerSource.replace(PLACEHOLDER, () => serializedAssets);

fs.writeFileSync(OUT_FILE, finalOutput, "utf8");

const outBytes = Buffer.byteLength(finalOutput, "utf8");
console.log(
  `构建完成: ${OUT_FILE}\n` +
    `  内嵌静态文件: ${files.length} 个 (原始 ${(totalRawBytes / 1024).toFixed(1)} KB)\n` +
    `  单文件总大小: ${(outBytes / 1024).toFixed(1)} KB`,
);
