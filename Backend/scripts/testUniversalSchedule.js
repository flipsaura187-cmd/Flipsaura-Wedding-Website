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
const { getItemSchedule, updateItemSchedule } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "musicAvailabilityController.js")).href
);
const {
  getVehicleSchedule,
  updateVehicleSchedule,
  checkAvailability,
  cancelCustomerVehicleBooking,
} = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "vehicleController.js")).href
);

const Item = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Item.js")).href)).default;
const Booking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Booking.js")).href)).default;
const Vehicle = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Vehicle.js")).href)).default;
const VehicleBooking = (
  await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "VehicleBooking.js")).href)
).default;
const User = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "User.js")).href)).default;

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

function futureIso(daysAhead) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

const dateBusy = futureIso(12);
const dateBooked = futureIso(18);
const dateAvail = futureIso(24);
const dateBusy2 = futureIso(28);

const vendorUserId = new mongoose.Types.ObjectId();
const otherVendorId = new mongoose.Types.ObjectId();
const customerUserId = new mongoose.Types.ObjectId();

const hotelId = new mongoose.Types.ObjectId();
const photoId = new mongoose.Types.ObjectId();
const vehicleId = new mongoose.Types.ObjectId();

const hotelDoc = {
  _id: hotelId,
  title: "Grand Palace Hotel",
  price: 5000,
  vendor: vendorUserId,
  category: { _id: new mongoose.Types.ObjectId(), name: "Hotels & Resorts", slug: "hotels" },
  unavailableDates: [dateBusy],
  bookedDates: [dateBooked],
  active: true,
  async save() {
    return this;
  },
};

const photoDoc = {
  _id: photoId,
  title: "Candid Moments Studio",
  price: 25000,
  vendor: vendorUserId,
  category: { _id: new mongoose.Types.ObjectId(), name: "Photography", slug: "photography" },
  unavailableDates: [],
  bookedDates: [],
  active: true,
  async save() {
    return this;
  },
};

const vehicleDoc = {
  _id: vehicleId,
  name: "Toyota Fortuner Wedding Edition",
  owner: vendorUserId,
  availabilityStatus: "available",
  rentalPricing: { pricePerDay: 5000, includedKmPerDay: 200 },
  unavailableDates: [dateBusy],
  bookedDates: [dateBooked],
  active: true,
  async save() {
    return this;
  },
};

const itemBookingsStore = [
  {
    _id: new mongoose.Types.ObjectId(),
    item: hotelId,
    user: customerUserId,
    vendor: vendorUserId,
    eventDate: dateBooked,
    status: "confirmed",
    paymentStatus: "paid",
  },
];

let vehicleBookingsStore = [
  {
    _id: new mongoose.Types.ObjectId(),
    vehicle: vehicleId,
    customer: customerUserId,
    owner: vendorUserId,
    serviceType: "RENTAL",
    rentalDetails: {
      startDate: new Date(`${dateBooked}T00:00:00.000Z`),
      endDate: new Date(`${dateBooked}T23:59:59.999Z`),
    },
    status: "CONFIRMED",
    async save() {
      return this;
    },
  },
];

Item.findById = (id) => {
  const s = String(id);
  const found = s === String(hotelId) ? hotelDoc : s === String(photoId) ? photoDoc : null;
  return makeChain(found);
};
Item.findByIdAndUpdate = async (id, update) => {
  const s = String(id);
  const target = s === String(hotelId) ? hotelDoc : s === String(photoId) ? photoDoc : null;
  if (target && update?.$set) Object.assign(target, update.$set);
  return target;
};
Booking.find = (query) => {
  const itemStr = String(query?.item || "");
  return makeChain(itemBookingsStore.filter((b) => String(b.item) === itemStr));
};
User.findById = (id) =>
  makeChain({
    _id: id,
    role: "vendor",
    vendorProfile: { approved: true, verificationStatus: "approved" },
  });

Vehicle.findById = (id) => makeChain(String(id) === String(vehicleId) ? vehicleDoc : null);
Vehicle.findByIdAndUpdate = async (id, update) => {
  if (String(id) === String(vehicleId) && update?.$set) {
    Object.assign(vehicleDoc, update.$set);
  }
  return vehicleDoc;
};
VehicleBooking.find = (query) => {
  const matches = vehicleBookingsStore.filter((b) => {
    if (query?.vehicle && String(b.vehicle) !== String(query.vehicle)) return false;
    if (query?.status?.$in && !query.status.$in.includes(b.status)) return false;
    return true;
  });
  return makeChain(matches);
};
VehicleBooking.findOne = (query) => {
  const found = vehicleBookingsStore.find((b) => {
    if (query?._id && String(b._id) !== String(query._id)) return false;
    if (query?.customer && String(b.customer) !== String(query.customer)) return false;
    if (query?.vehicle && String(b.vehicle) !== String(query.vehicle)) return false;
    if (query?.serviceType && b.serviceType !== query.serviceType) return false;
    if (query?.status?.$in && !query.status.$in.includes(b.status)) return false;
    if (query?.["rentalDetails.startDate"]?.$lt && !(b.rentalDetails.startDate < query["rentalDetails.startDate"].$lt)) {
      return false;
    }
    if (query?.["rentalDetails.endDate"]?.$gt && !(b.rentalDetails.endDate > query["rentalDetails.endDate"].$gt)) {
      return false;
    }
    return true;
  });
  return makeChain(found || null);
};
VehicleBooking.countDocuments = async (query) => {
  return vehicleBookingsStore.filter((b) => {
    if (query?.vehicle && String(b.vehicle) !== String(query.vehicle)) return false;
    if (query?.status?.$in && !query.status.$in.includes(b.status)) return false;
    return true;
  }).length;
};

// 1. Universal GET /api/items/:id/schedule works for Hotels, Photography, Venues, etc.
{
  const reqHotel = { params: { id: String(hotelId) }, user: null };
  const resHotel = mockRes();
  await getItemSchedule(reqHotel, resHotel);
  assert.equal(resHotel.statusCode, 200);
  assert.equal(resHotel.body.ok, true);
  assert.equal(resHotel.body.data.supported, true);
  assert.ok(resHotel.body.data.busyDates.includes(dateBusy));
  assert.ok(resHotel.body.data.bookedDates.includes(dateBooked));

  const reqPhoto = { params: { id: String(photoId) }, user: null };
  const resPhoto = mockRes();
  await getItemSchedule(reqPhoto, resPhoto);
  assert.equal(resPhoto.statusCode, 200);
  assert.equal(resPhoto.body.ok, true);
  assert.equal(resPhoto.body.data.supported, true);
  console.log("PASS: Universal GET /api/items/:id/schedule works across Hotels, Photography, and all categories");
}

// 2. Universal PUT /api/items/:id/schedule updates Busy dates & rejects unauthorized vendors
{
  const reqOther = {
    params: { id: String(photoId) },
    user: { id: String(otherVendorId), role: "vendor" },
    body: { busyDates: [dateBusy2] },
  };
  const resOther = mockRes();
  await updateItemSchedule(reqOther, resOther);
  assert.equal(resOther.statusCode, 403);

  const reqOwner = {
    params: { id: String(photoId) },
    user: { id: String(vendorUserId), role: "vendor" },
    body: { busyDates: [dateBusy2] },
  };
  const resOwner = mockRes();
  await updateItemSchedule(reqOwner, resOwner);
  assert.equal(resOwner.statusCode, 200);
  assert.ok(resOwner.body.data.busyDates.includes(dateBusy2));

  // Verify Photography blocks Busy date & single-slot conflict on backend
  const busyCheck = await musicAvailMod.assertItemDateAvailable(photoDoc, dateBusy2);
  assert.equal(busyCheck.ok, false);
  assert.equal(busyCheck.status, 409);

  // Verify Hotel blocks vendor-marked Busy date while allowing multi-room booking on dateBooked
  const hotelBusyCheck = await musicAvailMod.assertItemDateAvailable(hotelDoc, dateBusy);
  assert.equal(hotelBusyCheck.ok, false);
  assert.equal(hotelBusyCheck.status, 409);

  const hotelMultiRoomCheck = await musicAvailMod.assertItemDateAvailable(hotelDoc, dateBooked);
  assert.equal(hotelMultiRoomCheck.ok, true);
  console.log("PASS: Universal PUT /api/items/:id/schedule enforces ownership & category schedule validation");
}

// 3. Vehicle GET/PUT /api/vehicles/:id/schedule + conflict blocking + syncVehicleBookedDates
{
  const reqGet = { params: { id: String(vehicleId) }, user: null };
  const resGet = mockRes();
  await getVehicleSchedule(reqGet, resGet);
  assert.equal(resGet.statusCode, 200);
  assert.equal(resGet.body.data.supported, true);
  assert.ok(resGet.body.data.busyDates.includes(dateBusy));
  assert.ok(resGet.body.data.bookedDates.includes(dateBooked));

  const reqOther = {
    params: { id: String(vehicleId) },
    user: { id: String(otherVendorId), role: "vendor" },
    body: { busyDates: [dateBusy2] },
  };
  const resOther = mockRes();
  await updateVehicleSchedule(reqOther, resOther);
  assert.equal(resOther.statusCode, 403);

  const reqUpdate = {
    params: { id: String(vehicleId) },
    user: { id: String(vendorUserId), role: "vendor" },
    body: { busyDates: [dateBusy, dateBusy2] },
  };
  const resUpdate = mockRes();
  await updateVehicleSchedule(reqUpdate, resUpdate);
  assert.equal(resUpdate.statusCode, 200);
  assert.ok(resUpdate.body.data.busyDates.includes(dateBusy2));

  // Vehicle conflict checks via real checkAvailability controller: busy date, booked date, available date
  const resBusy = mockRes();
  await checkAvailability(
    {
      params: { id: String(vehicleId) },
      query: { serviceType: "RENTAL", startDate: `${dateBusy2}T09:00:00.000Z`, endDate: `${dateBusy2}T18:00:00.000Z` },
    },
    resBusy
  );
  assert.equal(resBusy.statusCode, 200);
  assert.equal(resBusy.body.data.available, false);

  const resBooked = mockRes();
  await checkAvailability(
    {
      params: { id: String(vehicleId) },
      query: { serviceType: "RENTAL", startDate: `${dateBooked}T09:00:00.000Z`, endDate: `${dateBooked}T18:00:00.000Z` },
    },
    resBooked
  );
  assert.equal(resBooked.statusCode, 200);
  assert.equal(resBooked.body.data.available, false);

  const resAvail = mockRes();
  await checkAvailability(
    {
      params: { id: String(vehicleId) },
      query: { serviceType: "RENTAL", startDate: `${dateAvail}T09:00:00.000Z`, endDate: `${dateAvail}T18:00:00.000Z` },
    },
    resAvail
  );
  assert.equal(resAvail.statusCode, 200);
  assert.equal(resAvail.body.data.available, true);

  // Cancel vehicle booking & verify Vehicle.bookedDates automatically frees up
  const resCancel = mockRes();
  await cancelCustomerVehicleBooking(
    {
      params: { id: String(vehicleBookingsStore[0]._id) },
      user: { id: String(customerUserId), role: "customer" },
      body: { reason: "Schedule changed" },
    },
    resCancel
  );
  assert.equal(resCancel.statusCode, 200);
  assert.deepEqual(vehicleDoc.bookedDates, []);
  console.log("PASS: Vehicle schedule endpoints, conflict validation, and bookedDates sync work cleanly");
}

console.log("\nALL UNIVERSAL SCHEDULE & VEHICLE AVAILABILITY TESTS PASSED!");
