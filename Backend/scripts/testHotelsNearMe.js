import assert from "node:assert/strict";
import path from "node:path";
import http from "node:http";
import { PassThrough } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "..");

process.env.BEPLANR_SKIP_LISTEN = "1";
process.env.NODE_ENV = "test";
process.env.REDIS_URL = "";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_for_ci_at_least_32_characters_long_2026";

globalThis._mongoose = {
  conn: mongoose.connection,
  promise: Promise.resolve(mongoose.connection),
};

const { app } = await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
process.env.REDIS_URL = "";

const Category = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Category.js")).href)).default;
const User = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "User.js")).href)).default;
const Item = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Item.js")).href)).default;
const Review = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Review.js")).href)).default;
const nearMeLib = await import(pathToFileURL(path.join(BACKEND_ROOT, "lib", "hotelNearMe.js")).href);

function runExpressRequest({ method = "GET", url = "/health", headers = {} }) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout on ${method} ${url}`)), 4000);
    const socket = new PassThrough();
    socket.remoteAddress = "127.0.0.1";
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries({ host: "127.0.0.1:5000", ...headers }).map(([k, v]) => [k.toLowerCase(), v])
    );
    const res = new http.ServerResponse(req);
    const outSocket = new PassThrough();
    outSocket.writable = true;
    res.assignSocket(outSocket);

    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };
    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      clearTimeout(timer);
      const outBody = Buffer.concat(chunks).toString("utf8");
      let parsed = outBody;
      try {
        parsed = JSON.parse(outBody);
      } catch {}
      origEnd(chunk, encoding, cb);
      resolve({ status: res.statusCode, body: parsed });
    };
    app.handle(req, res, (err) => {
      clearTimeout(timer);
      if (err) reject(err);
    });
    socket.end();
  });
}

function makeChainable(result) {
  const q = {
    select() { return q; },
    populate() { return q; },
    sort() { return q; },
    lean() { return Promise.resolve(result); },
    then(res, rej) { return Promise.resolve(result).then(res, rej); },
  };
  return q;
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const origCatFind = Category.find;
const origUserFind = User.find;
const origItemFind = Item.find;
const origReviewAgg = Review.aggregate;

try {
  const hotelsCatId = new mongoose.Types.ObjectId();
  const vendor1 = {
    _id: new mongoose.Types.ObjectId(),
    name: "Vendor 1",
    vendorProfile: {
      businessName: "Maurya Stay",
      city: "Patna",
      address: "Fraser Road, Patna",
      serviceLocation: "Fraser Road",
    },
  };
  const vendor2 = {
    _id: new mongoose.Types.ObjectId(),
    name: "Vendor 2",
    vendorProfile: {
      businessName: "Boring Road Inn",
      city: "Patna",
      address: "Plot 12, Boring Road, Patna",
      serviceLocation: "Boring Road",
    },
  };
  const vendor3 = {
    _id: new mongoose.Types.ObjectId(),
    name: "Vendor 3",
    vendorProfile: {
      businessName: "Gaya Palace",
      city: "Gaya",
      address: "Station Road, Gaya",
      serviceLocation: "Station Road",
    },
  };

  const mockHotels = [
    {
      _id: new mongoose.Types.ObjectId(),
      title: "Hotel Maurya Palace",
      category: { _id: hotelsCatId, name: "Hotels", slug: "hotels" },
      vendor: vendor1,
      city: "Patna",
      locality: "Fraser Road",
      address: "Fraser Road, Patna",
      price: 2500,
      active: true,
      createdAt: new Date("2026-12-01T10:00:00Z"),
    },
    {
      _id: new mongoose.Types.ObjectId(),
      title: "Boring Road Residency",
      category: { _id: hotelsCatId, name: "Hotels", slug: "hotels" },
      vendor: vendor2,
      city: "Patna",
      locality: "",
      address: "Opposite Crossing, Patna",
      price: 1800,
      active: true,
      createdAt: new Date("2026-11-01T10:00:00Z"),
    },
    {
      _id: new mongoose.Types.ObjectId(),
      title: "Hotel Gaya Grand",
      category: { _id: hotelsCatId, name: "Hotels", slug: "hotels" },
      vendor: vendor3,
      city: "Gaya",
      locality: "Station Road",
      address: "Station Road, Gaya",
      price: 1400,
      active: true,
      createdAt: new Date("2026-12-10T10:00:00Z"),
    },
  ];

  Category.find = () => makeChainable([{ _id: hotelsCatId, name: "Hotels", slug: "hotels" }]);
  User.find = () => makeChainable([vendor1, vendor2]);
  Item.find = () => makeChainable(mockHotels);
  Review.aggregate = async () => [];

  await check("Prioritizes same-locality hotel (matching vendor profile address/locality) ahead of other same-city hotels", async () => {
    const res = await nearMeLib.findHotelsNearLocation({
      baseQuery: { active: true, category: hotelsCatId },
      nearCity: "Patna District",
      nearLocality: "Boring Road",
    });
    assert.equal(res.ok, true);
    assert.equal(res.total, 2);
    // Boring Road hotel (matched via vendorProfile.address/serviceLocation!) comes BEFORE newer Fraser Road hotel
    assert.equal(res.items[0].title, "Boring Road Residency");
    assert.equal(res.items[0].nearMeMatch.matchedLocality, true);
    assert.equal(res.items[1].title, "Hotel Maurya Palace");
    assert.equal(res.items[1].nearMeMatch.matchedCity, true);
    assert.equal(res.nearMeMeta.localityMatchesCount, 1);
    assert.equal(res.nearMeMeta.cityFallbackUsed, false);
  });

  await check("Falls back cleanly to other hotels in the same city when locality has 0 matches", async () => {
    const res = await nearMeLib.findHotelsNearLocation({
      baseQuery: { active: true, category: hotelsCatId },
      nearCity: "Patna",
      nearLocality: "Kankarbagh",
    });
    assert.equal(res.ok, true);
    assert.equal(res.total, 2);
    assert.equal(res.nearMeMeta.localityMatchesCount, 0);
    assert.equal(res.nearMeMeta.cityFallbackUsed, true);
  });

  await check("Returns empty with 0 items when no hotel matches city or locality", async () => {
    const res = await nearMeLib.findHotelsNearLocation({
      baseQuery: { active: true, category: hotelsCatId },
      nearCity: "Muzaffarpur",
      nearLocality: "Mithanpura",
    });
    assert.equal(res.ok, true);
    assert.equal(res.total, 0);
    assert.equal(res.items.length, 0);
  });

  await check("GET /api/items/reverse-geocode rejects invalid coordinates cleanly", async () => {
    const res = await runExpressRequest({
      method: "GET",
      url: "/api/items/reverse-geocode?lat=999&lng=85",
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.ok, false);
  });

  await check("GET /api/items?category=hotels&nearCity=Patna&nearLocality=Boring%20Road returns sorted near-me hotels", async () => {
    const res = await runExpressRequest({
      method: "GET",
      url: "/api/items?category=hotels&nearCity=Patna&nearLocality=Boring%20Road",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.items.length, 2);
    assert.equal(res.body.data.items[0].title, "Boring Road Residency");
    assert.equal(res.body.data.nearMeMeta.localityMatchesCount, 1);
  });

  console.log(`\nALL ${passed} HOTELS NEAR ME TESTS PASSED!`);
} finally {
  Category.find = origCatFind;
  User.find = origUserFind;
  Item.find = origItemFind;
  Review.aggregate = origReviewAgg;
}
