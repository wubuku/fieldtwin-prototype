import zlib from "node:zlib";

/**
 * Pure Node.js ZIP archive parser (zero external dependencies).
 * Supports Stored (method 0) and Deflate (method 8) entries via Central Directory.
 * Rejects path traversal entries (".." or absolute paths).
 *
 * @param {Buffer} buf
 * @returns {Map<string, Buffer>} map of normalized relative path -> file contents
 */
export function parseZipBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error("Invalid ZIP file: buffer too small");
  }

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end
  const maxComment = Math.min(buf.length - 22, 65535);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= buf.length - 22 - maxComment; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP file: End of Central Directory not found");
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  const files = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error(`Corrupt ZIP Central Directory at entry ${i}`);
    }

    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);

    const rawName = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8");
    ptr += 46 + nameLen + extraLen + commentLen;

    // Skip directories and macOS resource fork metadata
    if (rawName.endsWith("/") || rawName.startsWith("__MACOSX/") || rawName.includes("/._") || rawName.startsWith("._")) {
      continue;
    }

    // Normalize and guard against Zip Slip path traversal
    const cleanName = rawName.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!cleanName || cleanName.split("/").some((seg) => seg === ".." || seg === ".")) {
      throw new Error(`Unsafe file path in ZIP archive: ${rawName}`);
    }

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Corrupt ZIP Local File Header for ${cleanName}`);
    }

    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);

    let fileData;
    if (method === 0) {
      fileData = Buffer.from(compData);
    } else if (method === 8) {
      fileData = zlib.inflateRawSync(compData);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${cleanName}`);
    }

    files.set(cleanName, fileData);
  }

  return files;
}
