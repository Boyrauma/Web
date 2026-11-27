import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { getVehiclePreviewParent, isProtectedUpload } from "../src/utils/vehiclePreviews.js";

dotenv.config();

const prisma = new PrismaClient();
const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "uploads");
const minimumAgeMs = 24 * 60 * 60 * 1000;
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const manifestUrl = new URL("../packaged-uploads/manifest.json", import.meta.url);

function isManagedImageUrl(value) {
  return typeof value === "string" && /^\/(image|uploads)\//.test(value);
}

function toRelativeUploadPath(imageUrl) {
  return imageUrl.replace(/^\/(image|uploads)\//, "");
}

function walkFiles(rootDirectory) {
  const files = [];

  function walk(currentDirectory) {
    for (const entry of fs.readdirSync(currentDirectory, { withFileTypes: true })) {
      const fullPath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;

      const relativePath = path.relative(rootDirectory, fullPath).replace(/\\/g, "/");
      if (imageExtensions.has(path.extname(entry.name).toLowerCase()) || getVehiclePreviewParent(relativePath)) {
        files.push(relativePath);
      }
    }
  }

  if (fs.existsSync(rootDirectory)) {
    walk(rootDirectory);
  }

  return files;
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === "--apply";
  if (args.length && !apply) {
    throw new Error("Usage: npm run uploads:cleanup-orphaned [-- --apply]");
  }

  const cutoff = Date.now() - minimumAgeMs;
  const [vehicleImages, siteSettings] = await Promise.all([
    prisma.vehicleImage.findMany({
      select: {
        imageUrl: true
      }
    }),
    prisma.siteSetting.findMany({
      select: {
        value: true
      }
    })
  ]);

  const referencedFiles = new Set(
    [...vehicleImages.map((item) => item.imageUrl), ...siteSettings.map((item) => item.value)]
      .filter(isManagedImageUrl)
      .map(toRelativeUploadPath)
  );
  const packagedFiles = new Set(
    JSON.parse(fs.readFileSync(manifestUrl, "utf8")).files.map((file) => file.path)
  );

  const allFiles = walkFiles(uploadRoot);
  const protectedFiles = new Set([...referencedFiles, ...packagedFiles]);
  const orphanedFiles = allFiles.filter((file) => !isProtectedUpload(file, protectedFiles));

  const candidates = [];
  const deletedFiles = [];
  let deletedBytes = 0;

  for (const relativeFilePath of orphanedFiles) {
    const fullPath = path.join(uploadRoot, relativeFilePath);
    const stats = fs.lstatSync(fullPath, { throwIfNoEntry: false });
    if (!stats?.isFile() || stats.mtimeMs >= cutoff) continue;

    candidates.push(relativeFilePath);
    if (!apply) continue;

    fs.unlinkSync(fullPath);
    deletedFiles.push(relativeFilePath);
    deletedBytes += stats.size;
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? "apply" : "preview",
        uploadRoot,
        referencedCount: referencedFiles.size,
        scannedCount: allFiles.length,
        candidates,
        deletedCount: deletedFiles.length,
        deletedBytes,
        deletedFiles
      },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
