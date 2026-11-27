import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const previewDirectory = "previews-v1";
const sourceFilePattern = /^[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i;
const variants = [
  { size: 240, quality: 75 },
  { size: 640, quality: 78 }
];

export function isVehiclePreviewSource(filename) {
  return sourceFilePattern.test(filename);
}

export function getVehiclePreviewParent(relativePath) {
  const parts = relativePath.split("/");
  if (parts[0] !== "vehicles" || parts[1] !== previewDirectory) return null;

  let sourceName = "";
  if (parts.length === 3 && parts[2].endsWith(".sha256")) {
    sourceName = parts[2].slice(0, -7);
  } else if (parts.length === 4 && variants.some(({ size }) => String(size) === parts[2])) {
    if (parts[3].endsWith(".webp")) sourceName = parts[3].slice(0, -5);
  }

  return isVehiclePreviewSource(sourceName) ? `vehicles/${sourceName}` : null;
}

export function isProtectedUpload(relativePath, protectedFiles) {
  return protectedFiles.has(relativePath) || protectedFiles.has(getVehiclePreviewParent(relativePath));
}

async function getFileInfo(filePath) {
  try {
    return await fs.lstat(filePath);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function isNonemptyFile(filePath) {
  const stats = await getFileInfo(filePath);
  return stats?.isFile() && stats.size > 0;
}

async function writeAtomically(filePath, data) {
  const directory = path.dirname(filePath);
  await fs.mkdir(directory, { recursive: true });
  const temporaryPath = path.join(directory, `.${randomUUID()}.tmp`);

  try {
    await fs.writeFile(temporaryPath, data, { flag: "wx" });
    await fs.rename(temporaryPath, filePath);
  } finally {
    await fs.unlink(temporaryPath).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

export async function generateVehiclePreviews(sourcePath) {
  const filename = path.basename(sourcePath);
  if (!isVehiclePreviewSource(filename) || !(await isNonemptyFile(sourcePath))) return false;

  const source = await fs.readFile(sourcePath);
  const fingerprint = createHash("sha256").update(source).digest("hex");
  const outputDirectory = path.join(path.dirname(sourcePath), previewDirectory);
  const fingerprintPath = path.join(outputDirectory, `${filename}.sha256`);
  const outputFiles = variants.map(({ size }) => path.join(outputDirectory, String(size), `${filename}.webp`));

  if (await isNonemptyFile(fingerprintPath)) {
    const previousFingerprint = await fs.readFile(fingerprintPath, "utf8");
    if (previousFingerprint === fingerprint && (await Promise.all(outputFiles.map(isNonemptyFile))).every(Boolean)) {
      return false;
    }
  }

  const inputOptions = { limitInputPixels: 40_000_000 };
  const metadata = await sharp(source, inputOptions).metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format)) return false;

  for (const [index, { size, quality }] of variants.entries()) {
    const buffer = await sharp(source, inputOptions)
      .rotate()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    await writeAtomically(outputFiles[index], buffer);
  }

  await writeAtomically(fingerprintPath, fingerprint);
  return true;
}
