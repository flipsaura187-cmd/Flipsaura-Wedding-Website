import mongoose from "mongoose";

const InvitationWishSchema = new mongoose.Schema(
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
    relationship: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

InvitationWishSchema.index({ invitation: 1, createdAt: -1 });

export default mongoose.models.InvitationWish ||
  mongoose.model("InvitationWish", InvitationWishSchema);
