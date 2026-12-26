import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseZipBuffer } from "./zip-parser.mjs";
import { LocalFileSystemStorage } from "./storage.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 18701);
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

const storage = new LocalFileSystemStorage(path.join(__dirname, "data"));

const MIME_MAP = {
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Filename");
}

function sendJson(res, status, payload) {
  setCors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_UPLOAD_BYTES) {
        reject(new Error(`Upload exceeds ${MAX_UPLOAD_BYTES / 1024 / 1024} MB limit`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Extracts binary file payload from either raw application/zip or multipart/form-data.
 */
function extractZipPayload(contentType, rawBody) {
  if (!contentType || !contentType.includes("multipart/form-data")) {
    return rawBody;
  }
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!match) {
    throw new Error("Missing multipart boundary");
  }
  const boundaryStr = match[1] || match[2];
  const boundary = Buffer.from(`--${boundaryStr}`);
  let pos = rawBody.indexOf(boundary);
  while (pos !== -1) {
    const partStart = pos + boundary.length + 2; // skip \r\n
    if (partStart >= rawBody.length) break;
    const nextBoundary = rawBody.indexOf(boundary, partStart);
    if (nextBoundary === -1) break;
    const part = rawBody.subarray(partStart, nextBoundary - 2); // trim trailing \r\n
    const headerEnd = part.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEnd !== -1) {
      const headers = part.subarray(0, headerEnd).toString("utf8");
      if (/filename=/i.test(headers)) {
        return part.subarray(headerEnd + 4);
      }
    }
    pos = nextBoundary;
  }
  throw new Error("No file part found in multipart/form-data upload");
}

/**
 * Supports packages packaged either at ZIP root (manifest.json)
 * or nested inside a single top-level folder (my-pkg/manifest.json).
 */
function normalizeZipRoot(filesMap) {
  if (filesMap.has("manifest.json") || filesMap.has("product.json")) {
    return filesMap;
  }
  const keys = Array.from(filesMap.keys());
  if (keys.length === 0) return filesMap;
  const firstSlash = keys[0].indexOf("/");
  if (firstSlash > 0) {
    const prefix = keys[0].slice(0, firstSlash + 1);
    if (keys.every((k) => k.startsWith(prefix))) {
      const stripped = new Map();
      for (const [k, v] of filesMap.entries()) {
        stripped.set(k.slice(prefix.length), v);
      }
      return stripped;
    }
  }
  return filesMap;
}

const server = http.createServer(async (req, res) => {
  setCors(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    // 1. Health Check
    if (req.method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, {
        status: "ok",
        service: "fieldtwin-product-twin-poc-backend",
        storage: "LocalFileSystemStorage",
        productCount: storage.listProducts().length,
      });
    }

    // 2. List all uploaded products
    if (req.method === "GET" && pathname === "/api/products") {
      return sendJson(res, 200, {
        items: storage.listProducts(),
      });
    }

    // 3. Upload a Product Twin Package (.zip)
    if (req.method === "POST" && pathname === "/api/packages/upload") {
      const rawBody = await readBody(req);
      const zipBuf = extractZipPayload(req.headers["content-type"] || "", rawBody);
      const rawFiles = parseZipBuffer(zipBuf);
      const files = normalizeZipRoot(rawFiles);

      // Required JSON descriptors
      if (!files.has("product.json")) {
        return sendJson(res, 400, { error: "包内缺少必需文件：product.json" });
      }
      if (!files.has("bom.json")) {
        return sendJson(res, 400, { error: "包内缺少必需文件：bom.json" });
      }

      const manifest = files.has("manifest.json")
        ? JSON.parse(files.get("manifest.json").toString("utf8"))
        : { schemaVersion: "1.0", entrypoints: { model: "assets/model.glb" } };
      const product = JSON.parse(files.get("product.json").toString("utf8"));
      const bom = JSON.parse(files.get("bom.json").toString("utf8"));
      const viewerConfig = files.has("viewer-config.json")
        ? JSON.parse(files.get("viewer-config.json").toString("utf8"))
        : {};

      const modelEntry = manifest.entrypoints?.model || "assets/model.glb";
      if (!files.has(modelEntry)) {
        return sendJson(res, 400, { error: `包内缺少三维模型文件：${modelEntry}` });
      }

      const productId = product.productId || manifest.packageId || `prod-${Date.now()}`;

      // Collect all binary assets (assets/* or .glb/.gltf/.png/.jpg/.pdf)
      const assetFiles = new Map();
      for (const [k, v] of files.entries()) {
        if (k.startsWith("assets/") || /\.(glb|gltf|bin|png|jpe?g|webp|pdf)$/i.test(k)) {
          assetFiles.set(k, v);
        }
      }

      const record = storage.savePackage({
        productId,
        manifest,
        product,
        bom,
        viewerConfig,
        assetFiles,
      });

      return sendJson(res, 201, {
        message: "产品孪生包上传并解析成功",
        product: record,
      });
    }

    // 4. Product Detail, BOM, Asset Streaming, Delete
    const assetMatch = pathname.match(/^\/api\/products\/([^/]+)\/assets\/(.+)$/);
    if (req.method === "GET" && assetMatch) {
      const [, productId, assetRel] = assetMatch;
      const filePath = storage.getAssetPath(productId, assetRel);
      if (!filePath) {
        return sendJson(res, 404, { error: "Asset not found" });
      }
      const ext = path.extname(filePath).toLowerCase();
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        "Content-Type": MIME_MAP[ext] || "application/octet-stream",
        "Content-Length": stat.size,
        "Cache-Control": "no-cache",
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const bomMatch = pathname.match(/^\/api\/products\/([^/]+)\/bom$/);
    if (req.method === "GET" && bomMatch) {
      const bom = storage.getProductBom(bomMatch[1]);
      if (!bom) return sendJson(res, 404, { error: "Product BOM not found" });
      return sendJson(res, 200, bom);
    }

    const prodMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
    if (prodMatch) {
      const productId = prodMatch[1];
      if (req.method === "GET") {
        const detail = storage.getProductDetail(productId);
        if (!detail) return sendJson(res, 404, { error: "Product not found" });
        return sendJson(res, 200, detail);
      }
      if (req.method === "DELETE") {
        const deleted = storage.deleteProduct(productId);
        if (!deleted) return sendJson(res, 404, { error: "Product not found" });
        return sendJson(res, 200, { deleted: true, productId });
      }
    }

    return sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` });
  } catch (err) {
    console.error("[API ERROR]", err);
    return sendJson(res, 500, { error: err.message || "Internal Server Error" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[Product Twin PoC Backend] listening on http://localhost:${PORT}`);
  console.log(`  GET    /api/products`);
  console.log(`  POST   /api/packages/upload`);
  console.log(`  GET    /api/products/:id`);
  console.log(`  GET    /api/products/:id/bom`);
  console.log(`  GET    /api/products/:id/assets/:file`);
  console.log(`  DELETE /api/products/:id`);
});
