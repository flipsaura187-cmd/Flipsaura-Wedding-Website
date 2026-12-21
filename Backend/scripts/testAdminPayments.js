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

const { getAdminPayments } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "controllers", "adminPaymentsController.js")).href
);
const CheckoutOrder = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "CheckoutOrder.js")).href)).default;
const Booking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Booking.js")).href)).default;
const InvitationPayment = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "InvitationPayment.js")).href)).default;
const VehicleBooking = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "VehicleBooking.js")).href)).default;
const Registration = (await import(pathToFileURL(path.join(BACKEND_ROOT, "models", "Registration.js")).href)).default;

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(k, v) { this.headers[k] = v; },
    json(payload) { this.body = payload; return this; },
  };
}

function makeChain(result) {
  const chain = {
    select() { return chain; },
    populate() { return chain; },
    sort() { return chain; },
    limit() { return chain; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}

const custId = new mongoose.Types.ObjectId();

CheckoutOrder.find = () =>
  makeChain([
    {
      _id: new mongoose.Types.ObjectId(),
      receipt: "BEP-CHK-101",
      user: { _id: custId, name: "Nishu Kumari", email: "nishu@example.com", phone: "9876543210" },
      razorpayOrderId: "order_chk_101",
      razorpayPaymentId: "pay_chk_101",
      items: [{ title: "Royal Photography", vendorName: "Lens Craft", lineTotal: 15000 }],
      subtotal: 15000,
      platformFee: 0,
      discountAmount: 0,
      totalAmount: 15000,
      status: "paid",
      paidAt: new Date("2026-12-20T10:00:00Z"),
      createdAt: new Date("2026-12-20T09:58:00Z"),
    },
  ]);

Booking.find = (query) => {
  assert.equal(query.checkoutOrder, null, "Direct booking query must exclude checkoutOrder child rows");
  return makeChain([
    {
      _id: new mongoose.Types.ObjectId(),
      user: { _id: custId, name: "Amit Singh", email: "amit@example.com", phone: "9998887776" },
      vendor: { _id: new mongoose.Types.ObjectId(), name: "Mehandi Vendor", vendorProfile: { businessName: "Mehandi Resort" } },
      item: { title: "Grand Lawn Booking" },
      amount: 25000,
      status: "failed",
      paymentStatus: "failed",
      payment: { orderId: "order_bk_202", failureReason: "Insufficient funds" },
      createdAt: new Date("2026-12-19T12:00:00Z"),
    },
  ]);
};

InvitationPayment.find = () =>
  makeChain([
    {
      _id: new mongoose.Types.ObjectId(),
      owner: { _id: custId, name: "Raushan", email: "raushan@example.com", phone: "9111222333" },
      invitation: { slug: "raushanwedsrumi", content: { brideName: "Rumi", groomName: "Raushan" } },
      package: { name: "Luxury", code: "luxury", priceInr: 699 },
      targetPackageCode: "luxury",
      paymentType: "INITIAL_PUBLISH",
      amountInr: 699,
      status: "PAID",
      razorpayOrderId: "order_inv_303",
      razorpayPaymentId: "pay_inv_303",
      paidAt: new Date("2026-12-21T08:00:00Z"),
      createdAt: new Date("2026-12-21T07:59:00Z"),
    },
  ]);

VehicleBooking.find = () =>
  makeChain([
    {
      _id: new mongoose.Types.ObjectId(),
      bookingRef: "FL-VB-555",
      customer: { _id: custId, name: "Priya", email: "priya@example.com", phone: "9000111222" },
      owner: { _id: new mongoose.Types.ObjectId(), vendorProfile: { businessName: "Royal Motors" } },
      vehicle: { name: "Toyota Fortuner" },
      serviceType: "RENTAL",
      priceBreakdown: { totalAmount: 8000 },
      paymentStatus: "paid",
      payment: { orderId: "order_veh_404", paymentId: "pay_veh_404", paidAt: new Date("2026-12-18T11:00:00Z") },
      createdAt: new Date("2026-12-18T10:55:00Z"),
    },
  ]);

Registration.find = () =>
  makeChain([
    {
      _id: new mongoose.Types.ObjectId(),
      registrationId: "EVT-909",
      eventTitle: "Bihar Wedding Expo",
      participationType: "Individual",
      primaryName: "Karan",
      primaryEmail: "karan@example.com",
      primaryPhone: "9888777666",
      amount: 499,
      paymentStatus: "PAID",
      payment: { orderId: "order_evt_505", paymentId: "pay_evt_505", paidAt: new Date("2026-12-17T09:00:00Z") },
      createdAt: new Date("2026-12-17T08:50:00Z"),
    },
  ]);

// 1. Unfiltered returns all 5 transactions sorted newest first + accurate revenue KPIs
{
  const res = mockRes();
  await getAdminPayments({ query: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.payments.length, 5);
  assert.equal(res.body.data.summary.totalTransactions, 5);
  assert.equal(res.body.data.summary.paidCount, 4);
  assert.equal(res.body.data.summary.failedCount, 1);
  assert.equal(res.body.data.summary.totalRevenue, 15000 + 699 + 8000 + 499);
  assert.equal(res.body.data.payments[0].source, "invitation");
  console.log("PASS: Admin payments consolidates all 5 sources & totals paid revenue accurately");
}

// 2. Source, status, and search filters work cleanly while preserving summary totals
{
  const resInv = mockRes();
  await getAdminPayments({ query: { source: "invitation", status: "paid", q: "raushanwedsrumi" } }, resInv);
  assert.equal(resInv.statusCode, 200);
  assert.equal(resInv.body.data.payments.length, 1);
  assert.equal(resInv.body.data.payments[0].paymentId, "pay_inv_303");
  assert.equal(resInv.body.data.summary.totalTransactions, 5);
  console.log("PASS: Admin payments source/status/search filters verified");
}

console.log("\nALL ADMIN PAYMENTS TESTS PASSED!");
