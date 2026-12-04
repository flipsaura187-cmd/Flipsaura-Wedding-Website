import mongoose from "mongoose";

const InvitationRsvpSchema = new mongoose.Schema(
  {
    invitation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invitation",
      required: true,
      index: true,
    },
    guestName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    attendance: {
      type: String,
      enum: ["attending", "declined", "maybe"],
      required: true,
    },
    partySize: {
      type: Number,
      default: 1,
      min: 0,
      max: 15,
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 120,
      default: "",
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

InvitationRsvpSchema.index({ invitation: 1, createdAt: -1 });

export default mongoose.models.InvitationRsvp ||
  mongoose.model("InvitationRsvp", InvitationRsvpSchema);
