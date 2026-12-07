import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema(
  {
    bookingReference: { type: String, unique: true, sparse: true, trim: true, index: true },
    bookingType: { type: String, trim: true, default: "general", index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    name: String,
    email: String,
    phone: String,
    eventDate: String,
    eventTime: { type: String, trim: true, default: "" },
    occasionType: { type: String, trim: true, default: "" },
    address: String,
    notes: String,
    packageDetails: {
      packageKey: {
        type: String,
        enum: ["basic", "standard", "premium", "luxury", ""],
        default: "",
      },
      title: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
      deliverables: [{ type: String, trim: true }],
    },
    pricingBreakdown: {
      basePrice: { type: Number, default: 0, min: 0 },
      taxRatePercent: { type: Number, default: 0, min: 0 },
      taxAmount: { type: Number, default: 0, min: 0 },
      taxInclusive: { type: Boolean, default: true },
      discountAmount: { type: Number, default: 0, min: 0 },
      promoCode: { type: String, trim: true, default: "" },
      totalPayable: { type: Number, default: 0, min: 0 },
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["pending", "paid", "confirmed", "cancelled", "completed"],
      default: "pending",
      index: true,
    },
    orderCreationLockId: { type: String, default: null },
    orderCreationLockUntil: { type: Date, default: null },
    payment: {
      provider: { type: String, default: "razorpay" },
      orderId: String,
      paymentId: String,
      signature: String,
      paidAt: Date,
      currency: { type: String, default: "INR" },
      amountPaise: { type: Number, default: 0 },
      verifiedVia: { type: String, enum: ["verify_endpoint", "webhook", ""], default: "" },
      failureReason: { type: String, default: "" },
      failedAt: { type: Date, default: null },
      orderExpiresAt: { type: Date, default: null },
      attemptCount: { type: Number, default: 0 },
      orderHistory: [{ type: String }],
      webhookEventIds: [{ type: String }],
      gatewayDetails: {
        status: { type: String, default: "" },
        method: { type: String, default: "" },
        captured: { type: Boolean, default: false },
        fetchedAmountPaise: { type: Number, default: 0 },
        fetchedCurrency: { type: String, default: "" },
      },
    },
    notifications: {
      adminWhatsApp: {
        sent: { type: Boolean, default: false },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
      },
      customerWhatsApp: {
        sent: { type: Boolean, default: false },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
      },
      paymentAdminWhatsApp: {
        sent: { type: Boolean, default: false },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
      },
      paymentCustomerWhatsApp: {
        sent: { type: Boolean, default: false },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
      },
      paymentVendorWhatsApp: {
        sent: { type: Boolean, default: false },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
      },
    },
  },
  { timestamps: true }
);

BookingSchema.index({ "payment.orderId": 1 }, { sparse: true });
BookingSchema.index({ "payment.orderHistory": 1 }, { sparse: true });
BookingSchema.index({ "payment.paymentId": 1 }, { sparse: true });
BookingSchema.index({ user: 1, item: 1, eventDate: 1, status: 1 });
BookingSchema.index(
  { user: 1, item: 1, eventDate: 1, "packageDetails.packageKey": 1 },
  {
    unique: true,
    name: "uniq_active_paid_package_booking",
    partialFilterExpression: {
      bookingType: { $in: ["photography", "package"] },
      status: { $in: ["paid", "confirmed"] },
    },
  }
);

export default mongoose.models.Booking || mongoose.model("Booking", BookingSchema);
