/**
 * Regression tests for verified official Photography & Mehndi vendor image mapping
 * (ensures only genuine verified vendor files exist, zero duplicates, zero category mixing).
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

test("1. All mapped official vendor images exist with strict category paths", () => {
  const photoEntries = Object.entries(PHOTOGRAPHY_VENDOR_IMAGES);
  const mehndiEntries = Object.entries(MEHNDI_VENDOR_IMAGES);
  assert.equal(photoEntries.length, 2, "Expected 2 verified official Photography mappings");
  assert.equal(mehndiEntries.length, 0, "Expected 0 unverified Mehndi mappings");

  for (const [id, img] of photoEntries) {
    assert.ok(img.startsWith("/images/vendors/photography/"), `Photography ${id} has wrong path: ${img}`);
    assert.ok(fs.existsSync(path.join(frontendPublic, img.replace(/^\/+/, ""))), `Missing file: ${img}`);
  }
});

test("2. Zero duplicate URLs and zero duplicate binary SHA-256 hashes", () => {
  const allImgs = [
    ...Object.values(PHOTOGRAPHY_VENDOR_IMAGES),
    ...Object.values(MEHNDI_VENDOR_IMAGES),
  ];
  assert.equal(new Set(allImgs).size, allImgs.length, "Duplicate URL path found");

  const hashes = new Set();
  for (const img of allImgs) {
    const buf = fs.readFileSync(path.join(frontendPublic, img.replace(/^\/+/, "")));
    assert.ok(buf.length > 20000 && buf.length < 300000, `Unexpected image size for ${img}: ${buf.length}`);
    hashes.add(crypto.createHash("sha256").update(buf).digest("hex"));
  }
  assert.equal(hashes.size, allImgs.length, "Duplicate binary image detected");
});

test("3. Strict category isolation and existing working vendor preservation", () => {
  assert.equal(
    getUniqueVendorFallbackImage({ _id: "6b1d1bb9fb07dc76c8d44714" }, { isPhotography: false, isMehandi: true }),
    null
  );
  for (const workingId of ["6b069fb55253aa46d9b664b8", "6b03ff061e73223259a5a1ef", "6b06a437818ddf5a3a06c414", "6b04154df561ca09d8c8b812"]) {
    assert.equal(getUniqueVendorFallbackImage({ _id: workingId }, { isPhotography: true, isMehandi: true }), null);
  }
});

console.log(`\nVerified official vendor image tests passed: ${passed}/3`);
