/**
 * Regression tests for unique Photography & Mehndi vendor image mapping
 * (ensures zero duplicate images, zero category mixing, and all 24 files exist).
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const frontendPublic = path.join(repoRoot, "frontend/public");
const mod = await import(
  pathToFileURL(path.join(repoRoot, "frontend/src/lib/vendorFallbackImages.js")).href
);

const { PHOTOGRAPHY_VENDOR_IMAGES, MEHNDI_VENDOR_IMAGES, getUniqueVendorFallbackImage } = mod;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("1. All 16 Photography and 8 Mehndi vendor mappings exist with strict category paths", () => {
  const photoEntries = Object.entries(PHOTOGRAPHY_VENDOR_IMAGES);
  const mehndiEntries = Object.entries(MEHNDI_VENDOR_IMAGES);
  assert.equal(photoEntries.length, 16, "Expected 16 Photography mappings");
  assert.equal(mehndiEntries.length, 8, "Expected 8 Mehndi mappings");

  for (const [id, img] of photoEntries) {
    assert.ok(img.startsWith("/images/vendors/photography/"), `Photography ${id} has wrong path: ${img}`);
    assert.ok(fs.existsSync(path.join(frontendPublic, img.replace(/^\/+/, ""))), `Missing file: ${img}`);
  }
  for (const [id, img] of mehndiEntries) {
    assert.ok(img.startsWith("/images/vendors/mehndi/"), `Mehndi ${id} has wrong path: ${img}`);
    assert.ok(fs.existsSync(path.join(frontendPublic, img.replace(/^\/+/, ""))), `Missing file: ${img}`);
  }
});

test("2. Zero duplicate URLs and zero duplicate binary SHA-256 hashes across all 24 vendor images", () => {
  const allImgs = [
    ...Object.values(PHOTOGRAPHY_VENDOR_IMAGES),
    ...Object.values(MEHNDI_VENDOR_IMAGES),
  ];
  assert.equal(new Set(allImgs).size, 24, "Duplicate URL path found across Photography/Mehndi mappings");

  const hashes = new Set();
  for (const img of allImgs) {
    const buf = fs.readFileSync(path.join(frontendPublic, img.replace(/^\/+/, "")));
    assert.ok(buf.length > 20000 && buf.length < 300000, `Unexpected image size for ${img}: ${buf.length}`);
    hashes.add(crypto.createHash("sha256").update(buf).digest("hex"));
  }
  assert.equal(hashes.size, 24, "Duplicate binary image detected across Photography/Mehndi mappings");
});

test("3. Strict category isolation and existing working vendor preservation", () => {
  // Photography ID must not return an image when queried as Mehndi
  assert.equal(
    getUniqueVendorFallbackImage({ _id: "6b1d1bb9fb07dc76c8d44714" }, { isPhotography: false, isMehandi: true }),
    null
  );
  // Mehndi ID must not return an image when queried as Photography
  assert.equal(
    getUniqueVendorFallbackImage({ _id: "6b1fa616241cb15b3a2c2b07" }, { isPhotography: true, isMehandi: false }),
    null
  );
  // Existing working vendors are not in fallback maps
  for (const workingId of ["6b069fb55253aa46d9b664b8", "6b03ff061e73223259a5a1ef", "6b06a437818ddf5a3a06c414", "6b04154df561ca09d8c8b812"]) {
    assert.equal(getUniqueVendorFallbackImage({ _id: workingId }, { isPhotography: true, isMehandi: true }), null);
  }
});

console.log(`\nUnique vendor image tests passed: ${passed}/3`);
