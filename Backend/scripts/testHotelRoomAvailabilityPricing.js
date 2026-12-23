import assert from "node:assert/strict";
import crypto from "node:crypto";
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
process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "test_rzp_secret_123456";
process.env.RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "test_rzp_webhook_secret_123456";

globalThis._mongoose = {
  conn: mongoose.connection,
  promise: Promise.resolve(mongoose.connection),
};

const { app } = await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
process.env.REDIS_URL = "";

const Room = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Room.js")).href)).default;
const Item = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Item.js")).href)).default;
const Booking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Booking.js")).href)).default;

const roomAvail = await import(pathToFileURL(path.join(BACKEND_ROOT, "lib", "roomAvailability.js")).href);
const servicePricing = await import(pathToFileURL(path.join(BACKEND_ROOT, "lib", "servicePricing.js")).href);
const { createBooking } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "bookingController.js")).href
);
const { verifyPayment } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "paymentController.js")).href
);

function runExpressRequest({ method = "GET", url = "/health", headers = {}, body = "" }) {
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
    res.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    app.handle(req, res, (err) => {
      clearTimeout(timer);
      if (err) reject(err);
    });

    if (body) {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
      setTimeout(() => {
        socket.write(buf);
        socket.end();
      }, 40);
    } else {
      socket.end();
    }
  });
}

function makeMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(p) {
      this.body = p;
      return this;
    },
  };
}

function makeChainableQuery(result) {
  const q = {
    select() { return q; },
    populate() { return q; },
    sort() { return q; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return q;
}

function signRzp(orderId, paymentId) {
  return crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const origRoomFindById = Room.findById;
const origItemFindById = Item.findById;
const origItemFindByIdAndUpdate = Item.findByIdAndUpdate;
const origBookingFind = Booking.find;
const origBookingFindOne = Booking.findOne;
const origBookingFindById = Booking.findById;
const origBookingCreate = Booking.create;

try {
  const hotelId = new mongoose.Types.ObjectId();
  const roomId = new mongoose.Types.ObjectId();
  const vendorId = new mongoose.Types.ObjectId();
  const user1Id = new mongoose.Types.ObjectId();
  const user2Id = new mongoose.Types.ObjectId();

  let mockRoom = {
    _id: roomId,
    hotel: hotelId,
    vendor: vendorId,
    name: "SEMI STANDARD Grand Lucknow",
    roomType: "Deluxe Room",
    pricePerNight: 1568,
    availableRooms: 1,
    active: true,
  };

  let mockHotel = {
    _id: hotelId,
    title: "Hotel Grand Lucknow",
    vendor: vendorId,
    active: true,
    category: { _id: new mongoose.Types.ObjectId(), name: "Hotels", slug: "hotels" },
    unavailableDates: ["2030-06-15"],
    bookedDates: [],
  };

  let mockBookings = [];

  Room.findById = (id) => {
    const found = String(id) === String(roomId) ? mockRoom : null;
    return makeChainableQuery(found);
  };
  Item.findById = (id) => {
    const found = String(id) === String(hotelId) ? mockHotel : null;
    return makeChainableQuery(found);
  };
  Item.findByIdAndUpdate = async () => mockHotel;
  Booking.find = (filter = {}) => {
    const list = mockBookings.filter((b) => {
      if (filter.room && String(b.room) !== String(filter.room)) return false;
      if (filter.item && String(b.item) !== String(filter.item)) return false;
      if (filter._id?.$ne && String(b._id) === String(filter._id.$ne)) return false;
      if (filter.status?.$in && !filter.status.$in.includes(b.status)) return false;
      return true;
    });
    return makeChainableQuery(list);
  };
  Booking.findOne = (filter = {}) => {
    const found = mockBookings.find((b) => {
      if (filter.user && String(b.user) !== String(filter.user)) return false;
      if (filter.item && String(b.item) !== String(filter.item)) return false;
      if (filter.room && String(b.room) !== String(filter.room)) return false;
      if (filter.eventDate && b.eventDate !== filter.eventDate) return false;
      if (filter.endDate && b.endDate !== filter.endDate) return false;
      if (filter.status && b.status !== filter.status) return false;
      return true;
    });
    return makeChainableQuery(found || null);
  };
  Booking.findById = (id) => {
    const found = mockBookings.find((b) => String(b._id) === String(id)) || null;
    return makeChainableQuery(found);
  };
  Booking.create = async (payload) => {
    const doc = {
      _id: new mongoose.Types.ObjectId(),
      ...payload,
      async save() { return this; },
    };
    mockBookings.push(doc);
    return doc;
  };

  // 1. Date math, nights computation, and checkout turnover rule
  await check("Hotel stay nights math & invalid range rejection", () => {
    assert.equal(roomAvail.computeHotelNights("2030-06-10", "2030-06-13"), 3);
    assert.deepEqual(roomAvail.expandHotelStayNights("2030-06-10", "2030-06-13"), [
      "2030-06-10",
      "2030-06-11",
      "2030-06-12",
    ]);
    assert.equal(roomAvail.computeHotelNights("2030-06-10", "2030-06-10"), 0);
    assert.equal(roomAvail.computeHotelNights("2030-06-12", "2030-06-10"), 0);
  });

  // 2. Dynamic pricing & vendor busy date conflict
  await check("checkRoomRangeAvailability calculates per-night * nights & enforces hotel busy dates", async () => {
    const okRes = await roomAvail.checkRoomRangeAvailability({
      roomId,
      hotelId,
      checkIn: "2030-06-10",
      checkOut: "2030-06-13",
    });
    assert.equal(okRes.available, true);
    assert.equal(okRes.nights, 3);
    assert.equal(okRes.perNightPrice, 1568);
    assert.equal(okRes.totalPrice, 1568 * 3);
    assert.equal(okRes.remainingRooms, 1);

    const busyRes = await roomAvail.checkRoomRangeAvailability({
      roomId,
      hotelId,
      checkIn: "2030-06-14",
      checkOut: "2030-06-17",
    });
    assert.equal(busyRes.available, false);
    assert.equal(busyRes.status, 409);
    assert.equal(busyRes.reason, "busy");
  });

  // 3. Overlapping range prevention & same-day checkout turnover
  await check("Overlapping stays are blocked when inventory exhausted, while checkout turnover succeeds", async () => {
    mockBookings.push({
      _id: new mongoose.Types.ObjectId(),
      user: user1Id,
      item: hotelId,
      room: roomId,
      eventDate: "2030-06-20",
      endDate: "2030-06-23",
      status: "paid",
      async save() { return this; },
    });

    const overlap = await roomAvail.checkRoomRangeAvailability({
      roomId,
      hotelId,
      checkIn: "2030-06-21",
      checkOut: "2030-06-24",
      userId: user2Id,
    });
    assert.equal(overlap.available, false);
    assert.equal(overlap.status, 409);
    assert.equal(overlap.reason, "booked");

    // Next guest checking in on 2030-06-23 (checkout day of user1) is allowed!
    const turnover = await roomAvail.checkRoomRangeAvailability({
      roomId,
      hotelId,
      checkIn: "2030-06-23",
      checkOut: "2030-06-25",
      userId: user2Id,
    });
    assert.equal(turnover.available, true);
    assert.equal(turnover.nights, 2);
    assert.equal(turnover.totalPrice, 1568 * 2);

    // Same user trying overlapping range is blocked as duplicate
    const dup = await roomAvail.checkRoomRangeAvailability({
      roomId,
      hotelId,
      checkIn: "2030-06-20",
      checkOut: "2030-06-22",
      userId: user1Id,
    });
    assert.equal(dup.available, false);
    assert.equal(dup.status, 409);
  });

  // 4. GET /api/rooms/:id/availability endpoint returns live per-room breakdown
  await check("GET /api/rooms/:id/availability returns breakdown, perNightPrice, totalPrice & bookedDates", async () => {
    const res = await runExpressRequest({
      method: "GET",
      url: `/api/rooms/${roomId}/availability?checkIn=2030-06-25&checkOut=2030-06-28`,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.available, true);
    assert.equal(res.body.data.nights, 3);
    assert.equal(res.body.data.perNightPrice, 1568);
    assert.equal(res.body.data.totalPrice, 4704);
    assert.ok(res.body.data.bookedDates.includes("2030-06-20"));
    assert.ok(res.body.data.busyDates.includes("2030-06-15"));
  });

  // 5. createBooking overrides tampered client amount with server room.pricePerNight * nights
  await check("createBooking authoritatively computes server nights * pricePerNight and saves room/endDate", async () => {
    const req = {
      user: { id: String(user2Id), name: "Guest Two", email: "g2@example.com", phone: "9999999999", role: "customer" },
      body: {
        itemId: String(hotelId),
        roomId: String(roomId),
        amount: 1, // Tampered amount
        eventDate: "2030-07-01",
        endDate: "2030-07-04",
      },
    };
    const res = makeMockRes();
    await createBooking(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    const bk = res.body.data.booking;
    assert.equal(bk.unitPrice, 1568);
    assert.equal(bk.quantity, 3);
    assert.equal(bk.amount, 1568 * 3);
    assert.equal(String(bk.room), String(roomId));
    assert.equal(bk.endDate, "2030-07-04");
  });

  // 6. verifyPayment prevents double-booking if room became occupied before payment confirmation
  await check("verifyPayment rejects payment confirmation when room is double-booked concurrently", async () => {
    const pendingBookingId = new mongoose.Types.ObjectId();
    const pendingBk = {
      _id: pendingBookingId,
      user: user2Id,
      item: hotelId,
      room: roomId,
      eventDate: "2030-06-21",
      endDate: "2030-06-22", // Overlaps user1's already-paid 2030-06-20..23!
      amount: 1568,
      unitPrice: 1568,
      quantity: 1,
      status: "pending",
      paymentStatus: "unpaid",
      statusHistory: [],
      async save() { return this; },
    };
    mockBookings.push(pendingBk);

    const orderId = "order_test_room_1";
    const paymentId = "pay_test_room_1";
    const req = {
      user: { id: String(user2Id), role: "customer" },
      body: {
        bookingId: String(pendingBookingId),
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signRzp(orderId, paymentId),
      },
    };
    const res = makeMockRes();
    await verifyPayment(req, res);
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.ok, false);
    assert.equal(pendingBk.status, "failed");
    assert.equal(pendingBk.paymentStatus, "failed");
  });

  // 7. servicePricing recalculates nights cleanly even when shortening stay
  await check("servicePricing recalculates room nights when endDate shrinks", async () => {
    const priced = await servicePricing.validateAndPriceCartLine({
      itemId: String(hotelId),
      roomId: String(roomId),
      quantity: 5, // Previously 5 nights
      serviceDate: "2030-08-01",
      endDate: "2030-08-03", // Shortened to 2 nights
      checkAvailability: true,
    });
    assert.equal(priced.ok, true);
    assert.equal(priced.line.quantity, 2);
    assert.equal(priced.line.unitPrice, 1568);
    assert.equal(priced.line.lineTotal, 3136);
  });

  console.log(`\nALL ${passed} HOTEL ROOM AVAILABILITY & PRICING TESTS PASSED!`);
} finally {
  Room.findById = origRoomFindById;
  Item.findById = origItemFindById;
  Item.findByIdAndUpdate = origItemFindByIdAndUpdate;
  Booking.find = origBookingFind;
  Booking.findOne = origBookingFindOne;
  Booking.findById = origBookingFindById;
  Booking.create = origBookingCreate;
}
