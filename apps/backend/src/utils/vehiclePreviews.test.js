import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { generateVehiclePreviews, isProtectedUpload } from "./vehiclePreviews.js";

test("generates both preview sizes and regenerates a missing or changed preview", async (context) => {
  const vehicles = await fs.mkdtemp(path.join(os.tmpdir(), "vehicle-previews-"));
  const source = path.join(vehicles, "car.webp");
  const previews = path.join(vehicles, "previews-v1");
  const thumbnail = path.join(previews, "240", "car.webp.webp");
  const cover = path.join(previews, "640", "car.webp.webp");
  const fingerprint = path.join(previews, "car.webp.sha256");
  context.after(async () => {
    for (const file of [source, thumbnail, cover, fingerprint]) {
      await fs.unlink(file).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
    for (const directory of [path.dirname(thumbnail), path.dirname(cover), previews, vehicles]) {
      await fs.rmdir(directory).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
  });

  async function makeSource(width, height) {
    await sharp({ create: { width, height, channels: 3, background: "#aa6633" } })
      .webp()
      .toFile(source);
  }

  await makeSource(800, 400);
  assert.equal(await generateVehiclePreviews(source), true);
  const thumbnailInfo = await sharp(await fs.readFile(thumbnail)).metadata();
  assert.deepEqual([thumbnailInfo.format, thumbnailInfo.width, thumbnailInfo.height], ["webp", 240, 120]);
  const coverInfo = await sharp(await fs.readFile(cover)).metadata();
  assert.deepEqual([coverInfo.format, coverInfo.width, coverInfo.height], ["webp", 640, 320]);
  assert.equal(await generateVehiclePreviews(source), false);

  await fs.unlink(cover);
  assert.equal(await generateVehiclePreviews(source), true);
  await makeSource(100, 200);
  assert.equal(await generateVehiclePreviews(source), true);
  const resizedCover = await sharp(await fs.readFile(cover)).metadata();
  assert.deepEqual([resizedCover.width, resizedCover.height], [100, 200]);
});

test("protects generated previews and their fingerprints while the original is protected", () => {
  const protectedFiles = new Set(["vehicles/car.webp"]);
  assert.equal(isProtectedUpload("vehicles/car.webp", protectedFiles), true);
  assert.equal(isProtectedUpload("vehicles/previews-v1/240/car.webp.webp", protectedFiles), true);
  assert.equal(isProtectedUpload("vehicles/previews-v1/640/car.webp.webp", protectedFiles), true);
  assert.equal(isProtectedUpload("vehicles/previews-v1/car.webp.sha256", protectedFiles), true);
  assert.equal(isProtectedUpload("vehicles/previews-v1/640/old-car.webp.webp", protectedFiles), false);
  assert.equal(isProtectedUpload("vehicles/previews-v1/999/car.webp.webp", protectedFiles), false);
});
