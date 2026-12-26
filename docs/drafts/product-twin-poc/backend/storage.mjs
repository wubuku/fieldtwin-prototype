import fs from "node:fs";
import path from "node:path";

/**
 * Pluggable Storage Adapter for Product Twin Packages.
 *
 * Current PoC implementation: LocalFileSystemStorage (backend/data/).
 * Production swap-in path (same interface):
 *   - Metadata (Product + ProductAssoc BOM): PostgreSQL (product, product_assoc, data_resource)
 *   - Binary 3D Assets (.glb / textures / PDFs): PostgreSQL bytea/LOB or S3-compatible object storage
 */
export class LocalFileSystemStorage {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.catalogPath = path.join(dataDir, "catalog.json");
    this.productsDir = path.join(dataDir, "products");
    this.ensureInit();
  }

  ensureInit() {
    fs.mkdirSync(this.productsDir, { recursive: true });
    if (!fs.existsSync(this.catalogPath)) {
      fs.writeFileSync(this.catalogPath, JSON.stringify({ products: [] }, null, 2), "utf8");
    }
  }

  readCatalog() {
    this.ensureInit();
    const raw = fs.readFileSync(this.catalogPath, "utf8");
    return JSON.parse(raw);
  }

  writeCatalog(catalog) {
    this.ensureInit();
    fs.writeFileSync(this.catalogPath, JSON.stringify(catalog, null, 2), "utf8");
  }

  listProducts() {
    const { products } = this.readCatalog();
    return products;
  }

  getProductRecord(productId) {
    return this.listProducts().find((p) => p.productId === productId) || null;
  }

  savePackage({ productId, manifest, product, bom, viewerConfig, assetFiles }) {
    const safeId = productId.replace(/[^a-zA-Z0-9._-]/g, "_");
    const targetDir = path.join(this.productsDir, safeId);
    const assetsDir = path.join(targetDir, "assets");

    // Overwrite cleanly if re-uploading same productId
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(assetsDir, { recursive: true });

    fs.writeFileSync(path.join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
    fs.writeFileSync(path.join(targetDir, "product.json"), JSON.stringify(product, null, 2), "utf8");
    fs.writeFileSync(path.join(targetDir, "bom.json"), JSON.stringify(bom, null, 2), "utf8");
    fs.writeFileSync(path.join(targetDir, "viewer-config.json"), JSON.stringify(viewerConfig, null, 2), "utf8");

    const savedAssets = [];
    for (const [relPath, buf] of assetFiles.entries()) {
      const normalized = relPath.replace(/^assets\//, "");
      const dest = path.join(assetsDir, normalized);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      savedAssets.push({ name: normalized, sizeBytes: buf.length });
    }

    const modelFile = (manifest.entrypoints?.model || "assets/model.glb").replace(/^assets\//, "");
    const record = {
      productId: safeId,
      productName: product.productName || safeId,
      modelNumber: product.modelNumber || "",
      brand: product.brand || "",
      category: product.category || "",
      subtitle: product.subtitle || "3D 爆炸视图 · 数字孪生",
      summaryPills: product.summaryPills || [],
      bomCount: Array.isArray(bom.associations) ? bom.associations.length : 0,
      modelAsset: modelFile,
      assets: savedAssets,
      uploadedAt: new Date().toISOString(),
    };

    const catalog = this.readCatalog();
    const idx = catalog.products.findIndex((p) => p.productId === safeId);
    if (idx >= 0) {
      catalog.products[idx] = record;
    } else {
      catalog.products.push(record);
    }
    this.writeCatalog(catalog);
    return record;
  }

  getProductDetail(productId) {
    const rec = this.getProductRecord(productId);
    if (!rec) return null;
    const base = path.join(this.productsDir, rec.productId);
    return {
      ...rec,
      manifest: JSON.parse(fs.readFileSync(path.join(base, "manifest.json"), "utf8")),
      product: JSON.parse(fs.readFileSync(path.join(base, "product.json"), "utf8")),
      viewerConfig: JSON.parse(fs.readFileSync(path.join(base, "viewer-config.json"), "utf8")),
    };
  }

  getProductBom(productId) {
    const rec = this.getProductRecord(productId);
    if (!rec) return null;
    const bomPath = path.join(this.productsDir, rec.productId, "bom.json");
    return JSON.parse(fs.readFileSync(bomPath, "utf8"));
  }

  getAssetPath(productId, assetRelPath) {
    const rec = this.getProductRecord(productId);
    if (!rec) return null;
    const cleanRel = assetRelPath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (cleanRel.split("/").some((seg) => seg === ".." || seg === ".")) {
      return null;
    }
    const assetsRoot = path.resolve(this.productsDir, rec.productId, "assets");
    const full = path.resolve(assetsRoot, cleanRel);
    if (!full.startsWith(assetsRoot + path.sep) && full !== assetsRoot) {
      return null;
    }
    return fs.existsSync(full) && fs.statSync(full).isFile() ? full : null;
  }

  deleteProduct(productId) {
    const rec = this.getProductRecord(productId);
    if (!rec) return false;
    const targetDir = path.join(this.productsDir, rec.productId);
    fs.rmSync(targetDir, { recursive: true, force: true });
    const catalog = this.readCatalog();
    catalog.products = catalog.products.filter((p) => p.productId !== rec.productId);
    this.writeCatalog(catalog);
    return true;
  }
}
