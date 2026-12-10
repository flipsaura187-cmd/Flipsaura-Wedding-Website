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

// Import index.js first, then clear any REDIS_URL loaded by dotenv so L1 memory runs at 0ms offline
const { app } = await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
process.env.REDIS_URL = "";
const authMod = await import(pathToFileURL(path.join(BACKEND_ROOT, "middleware", "auth.js")).href);
const pricingMod = await import(pathToFileURL(path.join(BACKEND_ROOT, "lib", "servicePricing.js")).href);
const razorpayMod = await import(pathToFileURL(path.join(BACKEND_ROOT, "lib", "razorpay.js")).href);

const Cart = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Cart.js")).href)).default;
const CheckoutOrder = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "CheckoutOrder.js")).href)).default;
const Booking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Booking.js")).href)).default;

const { verifyCartCheckoutPayment, failCartCheckoutPayment, getCheckoutOrderSummary, handleCheckoutRazorpayWebhook } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "checkoutPaymentController.js")).href
);
const { getPaymentReceipt } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "customerController.js")).href
);
const { cancelBooking } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "bookingController.js")).href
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
      origEnd(chunk, encoding, cb);
      resolve({ status: res.statusCode, headers: res.getHeaders(), body: outBody });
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
  const out = { statusCode: 200, body: null };
  return {
    out,
    status(code) {
      out.statusCode = code;
      return this;
    },
    json(payload) {
      out.body = payload;
      return this;
    },
  };
}

let passed = 0;
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed += 1;
      console.log(`PASS: ${name}`);
    });
}

try {
  // 1. Package & Pricing Authoritative Resolution Tests
  await check("Authoritative package pricing resolves photography tiers, rooms, and venue rentals", () => {
    const photoItem = {
      title: "Royal Lens Studio",
      images: ["https://cdn.example.com/photo.jpg"],
      photographyPackages: {
        basic: { price: 25000, title: "Basic Candid" },
        premium: { price: 65000, title: "Premium Cinema" },
      },
    };
    const resolvedBasic = pricingMod.resolvePackageFromItem(photoItem, null, "basic");
    assert.equal(resolvedBasic.unitPrice, 25000);
    assert.equal(resolvedBasic.packageName, "Basic Candid");

    const resolvedPremium = pricingMod.resolvePackageFromItem(photoItem, null, "premium");
    assert.equal(resolvedPremium.unitPrice, 65000);

    const hotelItem = { title: "Grand Palace Hotel", images: ["https://cdn.example.com/h.jpg"] };
    const room = { _id: new mongoose.Types.ObjectId(), name: "Maharaja Suite", pricePerNight: 8500 };
    const resolvedRoom = pricingMod.resolvePackageFromItem(hotelItem, room, "");
    assert.equal(resolvedRoom.itemType, "room");
    assert.equal(resolvedRoom.unitPrice, 8500);
    assert.equal(resolvedRoom.titleSnapshot, "Grand Palace Hotel — Maharaja Suite");

    const venueItem = {
      title: "Shahi Bagh Lawn",
      rentalPrice: 120000,
      pricePerPlateVeg: 950,
    };
    assert.equal(pricingMod.resolvePackageFromItem(venueItem, null, "rental").unitPrice, 120000);
    assert.equal(pricingMod.resolvePackageFromItem(venueItem, null, "veg_plate").unitPrice, 950);

    const cateringItem = {
      title: "Shehnai Catering",
      pricePerPlateVeg: 450,
      pricePerPlateNonVeg: 650,
      startersConfig: { enabled: true, price: 250 },
      thaliConfig: { enabled: true, fullPlatePrice: 850, fullPlateLabel: "Royal Full Plate" },
    };
    assert.equal(pricingMod.resolvePackageFromItem(cateringItem, null, "starters").unitPrice, 250);
    assert.equal(pricingMod.resolvePackageFromItem(cateringItem, null, "veg_plate").unitPrice, 450);
    assert.equal(pricingMod.resolvePackageFromItem(cateringItem, null, "nonveg_plate").unitPrice, 650);
    assert.equal(pricingMod.resolvePackageFromItem(cateringItem, null, "full_plate").unitPrice, 850);
  });

  // 2. Cart totals & Coupon tests
  await check("Cart totals enforce coupon eligibility, caps, and date arithmetic", () => {
    const lines = [
      { unitPrice: 65000, quantity: 1 },
      { unitPrice: 950, quantity: 100 },
    ];
    const totals = pricingMod.computeCartTotals(lines, "WEDDING5");
    assert.equal(totals.subtotal, 160000);
    assert.equal(totals.discountAmount, 5000); // capped at maxDiscount 5000
    assert.equal(totals.totalAmount, 155000);
    assert.equal(totals.couponApplied, true);

    const tooLow = pricingMod.computeCartTotals([{ unitPrice: 4000, quantity: 1 }], "WEDDING5");
    assert.equal(tooLow.discountAmount, 0);
    assert.equal(tooLow.couponApplied, false);

    assert.equal(pricingMod.computeDaysBetween("2030-05-10", "2030-05-13"), 3);
    assert.equal(pricingMod.isValidIsoDate("2030-02-30"), false);
  });

  // 3. Razorpay signature + webhook signature helpers
  await check("Razorpay payment and webhook HMAC signatures verify strictly", () => {
    const orderId = "order_test_12345";
    const paymentId = "pay_test_67890";
    const goodSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    assert.equal(
      razorpayMod.verifyRazorpaySignature({ orderId, paymentId, signature: goodSig }),
      true
    );
    assert.equal(
      razorpayMod.verifyRazorpaySignature({
        orderId,
        paymentId,
        signature: goodSig.replace(/^./, goodSig[0] === "a" ? "b" : "a"),
      }),
      false
    );

    const rawBody = Buffer.from(JSON.stringify({ event: "payment.captured", payload: {} }), "utf8");
    const whSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");
    assert.equal(razorpayMod.verifyRazorpayWebhookSignature({ rawBody, signature: whSig }), true);
    assert.equal(razorpayMod.verifyRazorpayWebhookSignature({ rawBody, signature: "0".repeat(64) }), false);
  });

  // 4. Protected routes fail closed (401 without token)
  await check("All cart, customer profile, wishlist, payment, and checkout endpoints enforce authentication (401)", async () => {
    const endpoints = [
      ["GET", "/api/cart"],
      ["POST", "/api/cart/items"],
      ["GET", "/api/customer/profile"],
      ["PUT", "/api/customer/profile"],
      ["GET", "/api/customer/dashboard"],
      ["GET", "/api/customer/wishlist"],
      ["POST", "/api/customer/wishlist/toggle"],
      ["GET", "/api/customer/payments"],
      ["POST", "/api/payment/checkout/create-order"],
      ["POST", "/api/payment/checkout/verify"],
      ["POST", "/api/bookings/660000000000000000000001/cancel"],
    ];

    for (const [method, url] of endpoints) {
      const resp = await runExpressRequest({ method, url });
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated ${method} ${url}, got ${resp.status}`);
    }
  });

  // 5. Raw-body webhook ordering & signature check
  await check("POST /api/payment/webhook/razorpay is mounted before express.json() and validates raw HMAC signature", async () => {
    const fs = await import("node:fs");
    const indexSrc = fs.readFileSync(path.join(BACKEND_ROOT, "index.js"), "utf8");
    const whMountIdx = indexSrc.indexOf('"/api/payment/webhook/razorpay"');
    const jsonMountIdx = indexSrc.indexOf("app.use(express.json(");
    assert.ok(whMountIdx > -1 && jsonMountIdx > whMountIdx, "Webhook must be mounted before express.json()");

    const rawPayload = Buffer.from(JSON.stringify({ event: "payment.captured", payload: {} }), "utf8");
    const badRes = makeMockRes();
    await handleCheckoutRazorpayWebhook(
      { headers: { "x-razorpay-signature": "a".repeat(64) }, body: rawPayload },
      badRes
    );
    assert.equal(badRes.out.statusCode, 400);

    const validWhSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawPayload)
      .digest("hex");
    const okRes = makeMockRes();
    await handleCheckoutRazorpayWebhook(
      { headers: { "x-razorpay-signature": validWhSig }, body: rawPayload },
      okRes
    );
    assert.equal(okRes.out.statusCode, 200);
    assert.equal(okRes.out.body.ignored, true);
  });

  // 6. Customer Ownership Isolation & Booking Cancellation Business Rules (Mocked DB models)
  await check("Ownership isolation (403) & booking lifecycle/cancellation rules hold across controllers", async () => {
    const customerA = new mongoose.Types.ObjectId();
    const customerB = new mongoose.Types.ObjectId();
    const orderIdObj = new mongoose.Types.ObjectId();
    const bookingIdObj = new mongoose.Types.ObjectId();

    // Stub mongoose.connection.readyState / dbConnect by temporarily mocking model static methods
    const origOrderFindOne = CheckoutOrder.findOne;
    const origOrderFindById = CheckoutOrder.findById;
    const origBookingFindById = Booking.findById;

    // Ensure dbConnect short-circuits cleanly if readyState patched or mongoose cached
    const fakeOrder = {
      _id: orderIdObj,
      user: customerA,
      receipt: "BP-TEST-001",
      razorpayOrderId: "order_owner_check",
      status: "created",
      items: [{ item: new mongoose.Types.ObjectId(), title: "Venue", unitPrice: 10000, lineTotal: 10000 }],
      subtotal: 10000,
      totalAmount: 10000,
    };

    CheckoutOrder.findOne = () => ({
      populate: () => ({
        lean: async () => fakeOrder,
      }),
      then: (resolve) => resolve(fakeOrder),
    });
    CheckoutOrder.findById = () => ({
      lean: async () => fakeOrder,
    });

    const completedBookingDoc = {
      _id: bookingIdObj,
      user: customerA,
      status: "completed",
      save: async () => completedBookingDoc,
    };
    Booking.findById = async () => completedBookingDoc;

    // Keep globalThis._mongoose intact so dbConnect returns instantly offline

    try {
      // Customer B cannot read Customer A's checkout summary
      const resSummary = makeMockRes();
      await getCheckoutOrderSummary(
        { params: { orderId: String(orderIdObj) }, user: { id: String(customerB), role: "user" } },
        resSummary
      );
      assert.equal(resSummary.out.statusCode, 403);

      // Customer B cannot read Customer A's payment receipt
      const resReceipt = makeMockRes();
      await getPaymentReceipt(
        { params: { id: String(orderIdObj) }, user: { id: String(customerB), role: "user" } },
        resReceipt
      );
      assert.equal(resReceipt.out.statusCode, 403);

      // Customer B cannot report failure on Customer A's checkout order
      const resFail = makeMockRes();
      await failCartCheckoutPayment(
        {
          body: { checkoutOrderId: String(orderIdObj), reason: "hack" },
          user: { id: String(customerB), role: "user" },
        },
        resFail
      );
      assert.equal(resFail.out.statusCode, 403);

      // Customer B cannot verify payment on Customer A's order (even with valid signature)
      const validSigForCheck = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update("order_owner_check|pay_test_check")
        .digest("hex");
      const resVerify = makeMockRes();
      await verifyCartCheckoutPayment(
        {
          body: {
            checkoutOrderId: String(orderIdObj),
            razorpay_order_id: "order_owner_check",
            razorpay_payment_id: "pay_test_check",
            razorpay_signature: validSigForCheck,
          },
          user: { id: String(customerB), role: "user" },
        },
        resVerify
      );
      assert.equal(resVerify.out.statusCode, 403);

      // Customer B cannot cancel Customer A's booking
      const resCancelB = makeMockRes();
      await cancelBooking(
        { params: { id: String(bookingIdObj) }, body: {}, user: { id: String(customerB), role: "user" } },
        resCancelB
      );
      assert.equal(resCancelB.out.statusCode, 403);

      // Customer A cannot cancel an already completed booking
      const resCancelCompleted = makeMockRes();
      await cancelBooking(
        { params: { id: String(bookingIdObj) }, body: {}, user: { id: String(customerA), role: "user" } },
        resCancelCompleted
      );
      assert.equal(resCancelCompleted.out.statusCode, 400);

      // Customer A CAN cancel a paid/confirmed booking, recording cancellation history
      let saved = false;
      const activeBookingDoc = {
        _id: bookingIdObj,
        user: customerA,
        status: "confirmed",
        statusHistory: [],
        save: async () => {
          saved = true;
          return activeBookingDoc;
        },
      };
      Booking.findById = async () => activeBookingDoc;
      const resCancelOk = makeMockRes();
      await cancelBooking(
        {
          params: { id: String(bookingIdObj) },
          body: { reason: "Event postponed" },
          user: { id: String(customerA), role: "user" },
        },
        resCancelOk
      );
      assert.equal(resCancelOk.out.statusCode, 200);
      assert.equal(saved, true);
      assert.equal(activeBookingDoc.status, "cancelled");
      assert.equal(activeBookingDoc.cancellation.reason, "Event postponed");
      assert.equal(activeBookingDoc.statusHistory.at(-1).status, "cancelled");

      // Idempotent payment verification does NOT re-create bookings & preserves failure cart check
      const paidOrder = {
        ...fakeOrder,
        status: "paid",
        bookings: [bookingIdObj],
      };
      CheckoutOrder.findOne = async () => paidOrder;
      Booking.find = () => ({
        populate: () => ({
          populate: () => ({
            lean: async () => [{ _id: bookingIdObj, status: "paid" }],
          }),
        }),
      });
      const resIdempotent = makeMockRes();
      await verifyCartCheckoutPayment(
        {
          body: {
            checkoutOrderId: String(orderIdObj),
            razorpay_order_id: "order_owner_check",
            razorpay_payment_id: "pay_test_check",
            razorpay_signature: validSigForCheck,
          },
          user: { id: String(customerA), role: "user" },
        },
        resIdempotent
      );
      assert.equal(resIdempotent.out.statusCode, 200);
      assert.equal(resIdempotent.out.body.alreadyFinalized, true);
      assert.equal(resIdempotent.out.body.data.bookings.length, 1);

      // Failed payment keeps Cart intact (Cart methods not modified)
      let orderSavedOnFail = false;
      const failTarget = {
        ...fakeOrder,
        status: "created",
        save: async () => {
          orderSavedOnFail = true;
        },
      };
      CheckoutOrder.findOne = async () => failTarget;
      let cartTouched = false;
      const origCartFind = Cart.findOne;
      Cart.findOne = async () => {
        cartTouched = true;
        return null;
      };
      const resFailOk = makeMockRes();
      await failCartCheckoutPayment(
        {
          body: { checkoutOrderId: String(orderIdObj), reason: "Insufficient funds" },
          user: { id: String(customerA), role: "user" },
        },
        resFailOk
      );
      Cart.findOne = origCartFind;
      assert.equal(resFailOk.out.statusCode, 200);
      assert.equal(orderSavedOnFail, true);
      assert.equal(failTarget.status, "failed");
      assert.equal(cartTouched, false, "Cart must remain untouched when payment fails");
    } finally {
      CheckoutOrder.findOne = origOrderFindOne;
      CheckoutOrder.findById = origOrderFindById;
      Booking.findById = origBookingFindById;
    }
  });

  console.log(`\nALL ${passed} CUSTOMER CART & CHECKOUT TESTS PASSED!`);
  process.exit(0);
} catch (err) {
  console.error("TEST FAILED:", err);
  process.exit(1);
}
