/**
 * Focused regression tests for Backend image URL validation guard
 * (blocks temporary Google Places gps-cs URLs and hotlink-blocked WeddingWire URLs).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkBlockedImageUrl,
  isBlockedImageUrl,
  validateItemImagePayload,
} from "../lib/imageUrlValidation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const controllerPath = path.resolve(__dirname, "../controllers/itemController.js");
const controllerSrc = fs.readFileSync(controllerPath, "utf8");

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

test("1. Blocks lh3.googleusercontent.com/gps-cs/ and /gps-cs-s/ temporary URLs", () => {
  const gpsCs = "https://lh3.googleusercontent.com/gps-cs/AB123xyz=s1360-w1360-h1020-rw";
  const gpsCsS = "https://lh3.googleusercontent.com/gps-cs-s/ANWiy9QGmNz6yNcK8AWcOxN2wC04dYD=s1360";
  const gpsUpper = "HTTPS://LH3.GOOGLEUSERCONTENT.COM/GPS-CS/abc123";

  assert.equal(isBlockedImageUrl(gpsCs), true);
  assert.equal(isBlockedImageUrl(gpsCsS), true);
  assert.equal(isBlockedImageUrl(gpsUpper), true);

  const res = checkBlockedImageUrl(gpsCs);
  assert.equal(res.blocked, true);
  assert.equal(res.code, "BLOCKED_GOOGLE_GPS_CS_URL");
  assert.match(res.reason, /lh3\.googleusercontent\.com\/gps-cs\//i);
});

test("2. Blocks cdn0.weddingwire.in URLs", () => {
  const ww1 = "https://cdn0.weddingwire.in/vendor/5606/3_2/960/jpg/unnamed-3_15_495606.webp";
  const ww2 = "http://CDN0.WEDDINGWIRE.IN/vendor/1234/photo.jpg";
  const ww3 = "https://weddingwire.in/vendor/photo.webp";

  assert.equal(isBlockedImageUrl(ww1), true);
  assert.equal(isBlockedImageUrl(ww2), true);
  assert.equal(isBlockedImageUrl(ww3), true);

  const res = checkBlockedImageUrl(ww1);
  assert.equal(res.blocked, true);
  assert.equal(res.code, "BLOCKED_WEDDINGWIRE_URL");
  assert.match(res.reason, /cdn0\.weddingwire\.in/i);
});

test("3. Allows valid Cloudinary URLs", () => {
  const cld1 = "https://res.cloudinary.com/dvvpsnea0/image/upload/v1798470590/flipsaura/planningdecor/ahuxf7hxoylzcgg25dxg.jpg";
  const cld2 = "https://res.cloudinary.com/dvvpsnea0/image/upload/f_auto,q_auto,w_600/flipsaura/venues/sample.webp";

  assert.equal(isBlockedImageUrl(cld1), false);
  assert.equal(isBlockedImageUrl(cld2), false);

  const valid = validateItemImagePayload({ images: [cld1, cld2] });
  assert.equal(valid.ok, true);
});

test("4. Allows existing supported image formats (local paths, external HTTPS, permanent Google /p/ URLs)", () => {
  const supported = [
    "/images/categories/planning-decor.jpg",
    "/uploads/vendor-cover.webp",
    "https://newpatnadecoration.in/images/wedding_mandap_red_fabric_flowers.webp",
    "https://lh3.googleusercontent.com/p/AF1QipN1234567890=s1360-w1360-h1020",
    "https://images.unsplash.com/photo-1519741497674-611481863552?w=800",
    "",
  ];
  for (const url of supported) {
    assert.equal(isBlockedImageUrl(url), false, `Expected allowed: ${url}`);
  }
  assert.equal(validateItemImagePayload({ images: supported }).ok, true);
  assert.equal(validateItemImagePayload({ title: "Partial update without images", price: 15000 }).ok, true);
});

test("5. Handles malformed URLs and non-string values safely without crashing", () => {
  const malformed = [
    null,
    undefined,
    12345,
    {},
    [],
    "not-a-valid-url",
    "http://[invalid-ipv6",
    "://missing-protocol",
    "javascript:alert(1)",
  ];
  for (const val of malformed) {
    assert.doesNotThrow(() => isBlockedImageUrl(val));
  }
  assert.doesNotThrow(() => validateItemImagePayload({ images: malformed }));
  assert.equal(validateItemImagePayload(null).ok, true);

  // Malformed string that still embeds a blocked pattern must still be caught safely
  assert.equal(isBlockedImageUrl("http://[bad]cdn0.weddingwire.in/photo.jpg"), true);
  assert.equal(isBlockedImageUrl("not-a-url lh3.googleusercontent.com/gps-cs/abc"), true);
});

test("6. Validates createItem & updateItem payload structures including nested albums, categoryPhotos, categoryPhotosMap, and rooms", () => {
  const blockedMain = validateItemImagePayload({
    title: "Test Studio",
    category: "cat1",
    price: 25000,
    images: [
      "https://res.cloudinary.com/dvvpsnea0/image/upload/v1/flipsaura/photography/valid.jpg",
      "https://cdn0.weddingwire.in/vendor/5606/photo.webp",
    ],
  });
  assert.equal(blockedMain.ok, false);
  assert.equal(blockedMain.blockedUrls.length, 1);
  assert.equal(blockedMain.blockedUrls[0].field, "images");

  const blockedAlbum = validateItemImagePayload({
    albums: [{ title: "Bridal", coverImage: "https://lh3.googleusercontent.com/gps-cs/abc" }],
  });
  assert.equal(blockedAlbum.ok, false);
  assert.equal(blockedAlbum.blockedUrls[0].field, "albums.coverImage");

  const blockedRoom = validateItemImagePayload({
    rooms: [{ name: "Deluxe", images: ["https://lh3.googleusercontent.com/gps-cs-s/xyz"] }],
  });
  assert.equal(blockedRoom.ok, false);
  assert.equal(blockedRoom.blockedUrls[0].field, "rooms.images");

  const blockedCatMap = validateItemImagePayload({
    categoryPhotosMap: { decor: ["https://cdn0.weddingwire.in/vendor/1/a.webp"] },
  });
  assert.equal(blockedCatMap.ok, false);
  assert.equal(blockedCatMap.blockedUrls[0].field, "categoryPhotosMap.decor");
});

test("7. createItem and updateItem in itemController.js both enforce validateItemImagePayload before DB writes", () => {
  assert.match(controllerSrc, /import\s+\{\s*validateItemImagePayload\s*\}\s+from\s+"\.\.\/lib\/imageUrlValidation\.js"/);

  const createIdx = controllerSrc.indexOf("export async function createItem(");
  const createEnd = controllerSrc.indexOf("export async function getItem(", createIdx);
  const createBody = controllerSrc.slice(createIdx, createEnd);
  const createValPos = createBody.indexOf("validateItemImagePayload(req.body)");
  const createDbPos = createBody.indexOf("Item.create(");
  assert.ok(createValPos > 0 && createDbPos > createValPos, "createItem must validate images before Item.create");

  const updateIdx = controllerSrc.indexOf("export async function updateItem(");
  const updateEnd = controllerSrc.indexOf("export async function deleteItem(", updateIdx);
  const updateBody = controllerSrc.slice(updateIdx, updateEnd);
  const updateValPos = updateBody.indexOf("validateItemImagePayload(req.body)");
  const updateDbPos = updateBody.indexOf("await item.save()");
  assert.ok(updateValPos > 0 && updateDbPos > updateValPos, "updateItem must validate images before item.save");
});

console.log(`\nImage URL validation tests passed: ${passed}/7`);
