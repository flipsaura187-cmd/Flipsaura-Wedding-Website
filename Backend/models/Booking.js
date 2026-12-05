import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    name: String,
    email: String,
    phone: String,
    eventDate: String,
    address: String,
    notes: String,
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["pending", "paid", "confirmed", "cancelled", "completed"],
      default: "pending",
      index: true,
    },
    payment: {
      provider: { type: String, default: "razorpay" },
      orderId: String,
      paymentId: String,
      signature: String,
      paidAt: Date,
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
