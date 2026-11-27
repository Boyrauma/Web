import fs from "node:fs/promises";
import path from "node:path";
import { generateVehiclePreviews, isVehiclePreviewSource } from "../src/utils/vehiclePreviews.js";

const vehiclesDirectory = path.join(process.argv[2] ?? process.env.UPLOAD_DIR ?? "uploads", "vehicles");

try {
  const entries = await fs.readdir(vehiclesDirectory, { withFileTypes: true });
  let generated = 0;

  for (const entry of entries) {
    if (!entry.isFile() || !isVehiclePreviewSource(entry.name)) continue;

    try {
      if (await generateVehiclePreviews(path.join(vehiclesDirectory, entry.name))) generated += 1;
    } catch (error) {
      console.warn(`Could not generate previews for ${entry.name}: ${error.message}`);
    }
  }

  console.log(`Vehicle previews updated for ${generated} images.`);
} catch (error) {
  if (error.code !== "ENOENT") console.warn(`Vehicle preview backfill skipped: ${error.message}`);
}
