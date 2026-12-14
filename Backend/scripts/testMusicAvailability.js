import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "..");

process.env.BEPLANR_SKIP_LISTEN = "1";
process.env.NODE_ENV = "test";
process.env.REDIS_URL = "";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_for_ci_at_least_32_characters_long_2026";

globalThis._mongoose = {
  conn: mongoose.connection,
  promise: Promise.resolve(mongoose.connection),
};

await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
process.env.REDIS_URL = "";

const musicAvailMod = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "lib", "musicAvailability.js")).href
);
const pricingMod = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "lib", "servicePricing.js")).href
);
const { getMusicItemAvailability, updateMusicItemAvailability } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "musicAvailabilityController.js")).href
);
const { createBooking, cancelBooking } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "bookingController.js")).href
);

const Item = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Item.js")).href)).default;
const User = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "User.js")).href)).default;
const Booking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Booking.js")).href)).default;

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeChain(result) {
  const chain = {
    select() { return chain; },
    populate() { return chain; },
    sort() { return chain; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}

// Compute safe future dates
function futureIso(daysAhead) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

const dateBusy = futureIso(15);
const dateBooked = futureIso(20);
const dateAvail = futureIso(25);
const datePast = "2020-01-10";

const musicItemId = new mongoose.Types.ObjectId();
const hotelItemId = new mongoose.Types.ObjectId();
const vendorUserId = new mongoose.Types.ObjectId();
const otherVendorId = new mongoose.Types.ObjectId();
const customerUserId = new mongoose.Types.ObjectId();

const musicItemDoc = {
  _id: musicItemId,
  title: "Anand Musical Group",
  price: 15000,
  vendor: vendorUserId,
  category: { _id: new mongoose.Types.ObjectId(), name: "Orchestra & Live Band", slug: "orchestra-live-band" },
  unavailableDates: [dateBusy],
  bookedDates: [dateBooked],
  active: true,
  async save() {
    return this;
  },
};

const hotelItemDoc = {
  _id: hotelItemId,
  title: "Royal Heritage Hotel",
  price: 4500,
  vendor: vendorUserId,
  category: { _id: new mongoose.Types.ObjectId(), name: "Hotels & Resorts", slug: "hotels" },
  unavailableDates: [],
  bookedDates: [],
  active: true,
};

let activeBookingsStore = [
  {
    _id: new mongoose.Types.ObjectId(),
    item: musicItemId,
    user: customerUserId,
    vendor: vendorUserId,
    eventDate: dateBooked,
    status: "confirmed",
    paymentStatus: "paid",
    packageName: "Standard Band",
    statusHistory: [],
    async save() {
      return this;
    },
  },
];

// Stub Mongoose read/write methods safely
const origItemFindById = Item.findById;
const origItemFindByIdAndUpdate = Item.findByIdAndUpdate;
const origItemExists = Item.exists;
const origUserFindById = User.findById;
const origBookingFind = Booking.find;
const origBookingFindOne = Booking.findOne;
const origBookingFindById = Booking.findById;
const origBookingCreate = Booking.create;

try {
  Item.findById = (id) => {
    const str = String(id);
    if (str === String(musicItemId)) return makeChain(musicItemDoc);
    if (str === String(hotelItemId)) return makeChain(hotelItemDoc);
    return makeChain(null);
  };
  Item.findByIdAndUpdate = async (id, update) => {
    if (String(id) === String(musicItemId) && update?.$set?.bookedDates) {
      musicItemDoc.bookedDates = update.$set.bookedDates;
    }
    return musicItemDoc;
  };
  Item.exists = async () => false;

  User.findById = () =>
    makeChain({
      _id: vendorUserId,
      phone: "9876543210",
      vendorProfile: { approved: true, verificationStatus: "approved" },
    });

  Booking.find = (filter = {}) => {
    const rows = activeBookingsStore.filter((b) => {
      if (filter.item && String(b.item) !== String(filter.item)) return false;
      if (filter.status?.$in && !filter.status.$in.includes(b.status)) return false;
      return true;
    });
    return makeChain(rows);
  };
  Booking.findOne = (filter = {}) => {
    const hit = activeBookingsStore.find((b) => {
      if (filter.item && String(b.item) !== String(filter.item)) return false;
      if (filter.eventDate && b.eventDate !== filter.eventDate) return false;
      if (filter.status?.$in && !filter.status.$in.includes(b.status)) return false;
      if (filter.createdAt) return false;
      return true;
    });
    return makeChain(hit || null);
  };
  Booking.findById = (id) => {
    const hit = activeBookingsStore.find((b) => String(b._id) === String(id)) || null;
    return makeChain(hit);
  };
  Booking.create = async (doc) => {
    const created = { _id: new mongoose.Types.ObjectId(), ...doc };
    activeBookingsStore.push(created);
    return created;
  };

  // TEST 1: Category isolation
  assert.equal(musicAvailMod.isMusicSingerItem(musicItemDoc), true);
  assert.equal(musicAvailMod.isMusicSingerItem({ categorySlug: "music-dance" }), true);
  assert.equal(musicAvailMod.isMusicSingerItem(hotelItemDoc), false);
  assert.equal(musicAvailMod.isMusicSingerItem({ categorySlug: "venues" }), false);
  assert.equal(musicAvailMod.isMusicSingerItem({ categorySlug: "photography" }), false);
  console.log("PASS: Category detection strictly isolates Music & Singers from Hotels/Venues/others");

  // TEST 2: Public availability GET hides customer info & reports busy + booked dates
  const getRes = mockRes();
  await getMusicItemAvailability({ params: { id: String(musicItemId) }, headers: {}, cookies: {} }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.body.data.supported, true);
  assert.deepEqual(getRes.body.data.busyDates, [dateBusy]);
  assert.deepEqual(getRes.body.data.bookedDates, [dateBooked]);
  assert.equal(getRes.body.data.bookedSummary, undefined);

  const nonMusicRes = mockRes();
  await getMusicItemAvailability({ params: { id: String(hotelItemId) }, headers: {}, cookies: {} }, nonMusicRes);
  assert.equal(nonMusicRes.statusCode, 200);
  assert.equal(nonMusicRes.body.data.supported, false);
  console.log("PASS: Public availability endpoint exposes schedule safely without customer PII & rejects non-music scope");

  // TEST 3: Vendor PUT authorization, category isolation & confirmed-booking lock
  const unauthRes = mockRes();
  await updateMusicItemAvailability({ params: { id: String(musicItemId) }, body: { busyDates: [] } }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  const otherVendorRes = mockRes();
  await updateMusicItemAvailability(
    {
      params: { id: String(musicItemId) },
      user: { id: String(otherVendorId), role: "vendor", phone: "1111111111" },
      body: { busyDates: [] },
    },
    otherVendorRes
  );
  assert.equal(otherVendorRes.statusCode, 403);

  const wrongCatRes = mockRes();
  await updateMusicItemAvailability(
    {
      params: { id: String(hotelItemId) },
      user: { id: String(vendorUserId), role: "vendor", phone: "9876543210" },
      body: { busyDates: [dateBusy] },
    },
    wrongCatRes
  );
  assert.equal(wrongCatRes.statusCode, 400);

  const unlockBookedRes = mockRes();
  await updateMusicItemAvailability(
    {
      params: { id: String(musicItemId) },
      user: { id: String(vendorUserId), role: "vendor", phone: "9876543210" },
      body: { date: dateBooked, status: "available" },
    },
    unlockBookedRes
  );
  assert.equal(unlockBookedRes.statusCode, 409);

  const newBusyDate = futureIso(30);
  const validUpdateRes = mockRes();
  await updateMusicItemAvailability(
    {
      params: { id: String(musicItemId) },
      user: { id: String(vendorUserId), role: "vendor", phone: "9876543210" },
      body: { busyDates: [dateBusy, newBusyDate] },
    },
    validUpdateRes
  );
  assert.equal(validUpdateRes.statusCode, 200);
  assert.deepEqual(validUpdateRes.body.data.busyDates, [dateBusy, newBusyDate].sort());
  console.log("PASS: Vendor schedule API enforces ownership, category lock, and prevents overwriting confirmed bookings");

  // TEST 4: Booking & Cart validation prevent past, busy, and already-booked dates (no double booking)
  const pastCheck = await musicAvailMod.assertMusicSingerDateAvailable(musicItemDoc, datePast);
  assert.equal(pastCheck.ok, false);
  assert.equal(pastCheck.status, 400);

  const busyCheck = await musicAvailMod.assertMusicSingerDateAvailable(musicItemDoc, dateBusy);
  assert.equal(busyCheck.ok, false);
  assert.equal(busyCheck.status, 409);
  assert.equal(busyCheck.reason, "busy");

  const bookedCheck = await musicAvailMod.assertMusicSingerDateAvailable(musicItemDoc, dateBooked);
  assert.equal(bookedCheck.ok, false);
  assert.equal(bookedCheck.status, 409);
  assert.equal(bookedCheck.reason, "booked");

  const availCheck = await musicAvailMod.assertMusicSingerDateAvailable(musicItemDoc, dateAvail);
  assert.equal(availCheck.ok, true);

  const cartBusyCheck = await pricingMod.validateAndPriceCartLine({
    itemId: String(musicItemId),
    serviceDate: dateBusy,
    checkAvailability: true,
  });
  assert.equal(cartBusyCheck.ok, false);
  assert.equal(cartBusyCheck.status, 409);

  const dupBookingRes = mockRes();
  await createBooking(
    {
      user: { id: String(customerUserId), role: "customer", name: "Test", email: "t@e.com", phone: "9999999999" },
      body: { itemId: String(musicItemId), eventDate: dateBooked, amount: 15000 },
    },
    dupBookingRes
  );
  assert.equal(dupBookingRes.statusCode, 409);
  console.log("PASS: Double-booking, busy-date booking, and cart checkout conflicts are blocked (409)");

  // TEST 5: Automatic availability sync on confirmation & cancellation
  const cancelRes = mockRes();
  await cancelBooking(
    {
      params: { id: String(activeBookingsStore[0]._id) },
      user: { id: String(customerUserId), role: "customer" },
      body: { reason: "Plans changed" },
    },
    cancelRes
  );
  assert.equal(cancelRes.statusCode, 200);
  assert.deepEqual(musicItemDoc.bookedDates, []);

  const afterCancelCheck = await musicAvailMod.assertMusicSingerDateAvailable(musicItemDoc, dateBooked);
  assert.equal(afterCancelCheck.ok, true);
  console.log("PASS: Cancellation automatically frees the date in Item.bookedDates & makes it available again");

  console.log("\nALL 5 MUSIC & SINGERS AVAILABILITY & BOOKING TESTS PASSED!");
} finally {
  Item.findById = origItemFindById;
  Item.findByIdAndUpdate = origItemFindByIdAndUpdate;
  Item.exists = origItemExists;
  User.findById = origUserFindById;
  Booking.find = origBookingFind;
  Booking.findOne = origBookingFindOne;
  Booking.findById = origBookingFindById;
  Booking.create = origBookingCreate;
}
