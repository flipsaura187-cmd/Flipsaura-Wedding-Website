import mongoose from "mongoose";

const CheckoutOrderItemSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", default: null },
    itemType: { type: String, enum: ["item", "room"], default: "item" },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    vendorName: { type: String, trim: true, default: "" },
    categorySlug: { type: String, trim: true, default: "" },
    categoryName: { type: String, trim: true, default: "" },
    title: { type: String, trim: true, required: true },
    image: { type: String, trim: true, default: "" },
    packageKey: { type: String, trim: true, default: "" },
    packageName: { type: String, trim: true, default: "" },
    quantity: { type: Number, default: 1, min: 1 },
    serviceDate: { type: String, trim: true, default: "" },
    endDate: { type: String, trim: true, default: "" },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    fullLineTotal: { type: Number, default: 0, min: 0 },
    advanceAmount: { type: Number, default: 0, min: 0 },
    remainingAmount: { type: Number, default: 0, min: 0 },
    paymentOption: {
      type: String,
      enum: ["default", "advance", "full"],
      default: "default",
    },
    paymentMode: {
      type: String,
      enum: ["full", "advance"],
      default: "full",
    },
    paymentPolicySnapshot: {
      mode: { type: String, enum: ["full", "advance"], default: "full" },
      advanceType: { type: String, enum: ["percentage", "fixed"], default: "percentage" },
      advanceValue: { type: Number, default: 100 },
    },
    notes: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const CheckoutOrderSchema = new mongoose.Schema(
  {
    receipt: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    razorpayOrderId: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    razorpaySignature: {
      type: String,
      trim: true,
      default: "",
    },
    items: {
      type: [CheckoutOrderItemSchema],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: "Checkout order must contain at least one service.",
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    fullSubtotal: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    remainingTotalAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR" },
    couponCode: { type: String, trim: true, default: "" },
    billingDetails: {
      name: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, default: "" },
      phone: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      notes: { type: String, trim: true, default: "" },
    },
    status: {
      type: String,
      enum: ["created", "attempted", "paid", "failed", "refunded"],
      default: "created",
      index: true,
    },
    bookings: [{ type: mongoose.Schema.Types.ObjectId, ref: "Booking" }],
    cartItemIds: [{ type: String }],
    paidAt: Date,
    webhookVerifiedAt: Date,
    failureReason: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

CheckoutOrderSchema.index({ user: 1, createdAt: -1 });
CheckoutOrderSchema.index({ user: 1, idempotencyKey: 1 }, { sparse: true });

export default mongoose.models.CheckoutOrder || mongoose.model("CheckoutOrder", CheckoutOrderSchema);
