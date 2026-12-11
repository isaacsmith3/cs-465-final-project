import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { UPLOADS_DIR } from "../config.js";

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Re-encode uploaded evidence photos to a normalized JPEG. Because sharp emits a
// fresh image without copying source metadata, this strips EXIF (including GPS)
// for customer privacy (business rule §5.2.7). Keep the pipeline — removing it
// reintroduces the location leak.
export async function storeEvidencePhoto(buffer: Buffer): Promise<string> {
  const filename = `${crypto.randomBytes(8).toString("hex")}.jpg`;
  const outPath = path.join(UPLOADS_DIR, filename);
  await sharp(buffer)
    .rotate() // honor orientation, then drop the EXIF that carried it
    .jpeg({ quality: 85 })
    .toFile(outPath);
  return filename;
}
