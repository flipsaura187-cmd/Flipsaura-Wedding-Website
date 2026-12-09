import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", default: null, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    checkoutOrder: { type: mongoose.Schema.Types.ObjectId, ref: "CheckoutOrder", default: null, index: true },
    name: String,
    email: String,
    phone: String,
    eventDate: String,
    endDate: String,
    address: String,
    notes: String,
    categorySlug: { type: String, trim: true, default: "" },
    packageKey: { type: String, trim: true, default: "" },
    packageName: { type: String, trim: true, default: "" },
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: [
        "pending",
        "paid",
        "confirmed",
        "scheduled",
        "in_progress",
        "completed",
        "cancelled",
        "rejected",
        "failed",
      ],
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "failed", "refunded"],
      default: "unpaid",
      index: true,
    },
    payment: {
      provider: { type: String, default: "razorpay" },
      orderId: String,
      paymentId: String,
      signature: String,
      paidAt: Date,
      failureReason: String,
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        label: { type: String, default: "" },
        note: { type: String, default: "" },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        updatedByRole: { type: String, default: "system" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    cancellation: {
      reason: { type: String, default: "" },
      cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      cancelledByRole: { type: String, default: "" },
      cancelledAt: { type: Date, default: null },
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

BookingSchema.index({ user: 1, createdAt: -1 });
BookingSchema.index({ vendor: 1, createdAt: -1 });
BookingSchema.index({ user: 1, item: 1, createdAt: -1 });
BookingSchema.index({ createdAt: -1 });

export default mongoose.models.Booking || mongoose.model("Booking", BookingSchema);
