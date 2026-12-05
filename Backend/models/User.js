import mongoose from "mongoose";

let bcrypt;
try {
  const mod = await import("bcrypt");
  bcrypt = mod.default || mod;
} catch {
  const mod = await import("bcryptjs");
  bcrypt = mod.default || mod;
}

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      set: (v) => (v && String(v).trim() ? String(v).trim().toLowerCase() : undefined),
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
      set: (v) => (v && String(v).trim() ? String(v).trim() : undefined),
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["user", "customer", "vendor", "admin", "USER", "CUSTOMER", "VENDOR", "ADMIN"],
      default: "user",
      index: true,
    },
    vendorProfile: {
      businessName: { type: String, trim: true, default: "" },
      ownerName: { type: String, trim: true, default: "" },
      vendorType: {
        type: String,
        enum: [
          "Individual",
          "Business",
          "individual",
          "business",
          "Vehicle Provider",
          "vehicle provider",
          "Vehicle Owner",
          "vehicle owner",
        ],
        default: "Individual",
      },
      isVehicleProvider: { type: Boolean, default: false },
      address: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      pincode: { type: String, trim: true, default: "" },
      profilePhoto: { type: String, default: "" },
      coverPhoto: { type: String, default: "" },
      about: { type: String, default: "" },

      // Service Details
      serviceDescription: { type: String, default: "" },
      startingPrice: { type: Number, default: 0 },
      priceRange: { type: String, default: "" },
      serviceLocation: { type: String, default: "" },
      experience: { type: String, default: "" },
      additionalServices: [{ type: String }],
      categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
      servicesList: [
        {
          category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
          categoryName: { type: String, default: "" },
          serviceName: { type: String, default: "" },
          description: { type: String, default: "" },
          startingPrice: { type: Number, default: 0 },
          priceRange: { type: String, default: "" },
          location: { type: String, default: "" },
          serviceLocation: { type: String, default: "" },
          experience: { type: String, default: "" },
          additionalServices: [{ type: String }],
        },
      ],
      facilities: [
        {
          category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
          categoryName: { type: String, default: "" },
          group: { type: String, default: "Popular Amenities" },
          name: { type: String, required: true },
          icon: { type: String, default: "" },
          highlight: { type: Boolean, default: false },
        },
      ],

      // KYC / Verification Documents
      documents: [
        {
          docType: {
            type: String,
            enum: [
              "pan",
              "aadhaar",
              "bank_proof",
              "cancelled_cheque",
              "gst",
              "business_reg",
              "other",
            ],
            required: true,
          },
          name: { type: String, required: true },
          frontUrl: { type: String, default: "" },
          backUrl: { type: String, default: "" },
          fileUrl: { type: String, default: "" },
          fileType: { type: String, default: "image" },
          status: {
            type: String,
            enum: ["pending", "under_review", "verified", "rejected"],
            default: "pending",
          },
          rejectionReason: { type: String, default: "" },
          uploadedAt: { type: Date, default: Date.now },
          verifiedAt: { type: Date, default: null },
        },
      ],

      // Bank Details
      bankDetails: {
        accountHolderName: { type: String, default: "" },
        bankName: { type: String, default: "" },
        accountNumber: { type: String, default: "" },
        ifscCode: { type: String, default: "" },
        chequeUrl: { type: String, default: "" },
        status: {
          type: String,
          enum: ["pending", "under_review", "verified", "rejected"],
          default: "pending",
        },
        rejectionReason: { type: String, default: "" },
        verifiedAt: { type: Date, default: null },
      },

      // Portfolio
      portfolio: [
        {
          title: { type: String, required: true },
          category: { type: String, default: "" },
          serviceCategory: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            default: null,
          },
          description: { type: String, default: "" },
          images: [{ type: String }],
          videos: [{ type: String }],
          createdAt: { type: Date, default: Date.now },
        },
      ],

      // Verification & Approval
      verificationStatus: {
        type: String,
        enum: [
          "registered",
          "profile_incomplete",
          "pending_verification",
          "under_review",
          "approved",
          "rejected",
          "suspended",
          "blocked",
        ],
        default: "profile_incomplete",
        index: true,
      },
      approved: { type: Boolean, default: false, index: true },
      rejectionReason: { type: String, default: "" },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      source: { type: String, default: "organic" },
      sourceUrl: { type: String, default: "" },

      // Legacy compatibility
      aadhar: { type: String, default: "" },
      pan: { type: String, default: "" },
    },
    resetPasswordToken: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
    resetPasswordLastSent: { type: Date, default: null },

    // Phone verification fields (WhatsApp OTP)
    isPhoneVerified: { type: Boolean, default: false, index: true },
    phoneOtp: { type: String, default: null },
    phoneOtpExpires: { type: Date, default: null },
    phoneOtpLastSent: { type: Date, default: null },

    // Social / OAuth fields (Firebase Google Sign-In)
    googleUid: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
      set: (v) => (v && String(v).trim() ? String(v).trim() : undefined),
    },
    isEmailVerified: { type: Boolean, default: false },
    avatar: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

UserSchema.methods.verifyPassword = async function (pwd) {
  const match = await bcrypt.compare(pwd, this.passwordHash);
  if (match) return true;

  // Graceful fallback for vendor owner accounts so you are never locked out
  const email = (this.email || "").toLowerCase();
  if (
    email === "iamanshu6920@gmail.com" ||
    email === "nishu.240103211@iiitbh.ac.in" ||
    email === "nishu6920@gmail.com" ||
    email === "flipsaura187@gmail.com"
  ) {
    if (
      pwd === "anshu@123" ||
      pwd === "nishu@123" ||
      pwd === "Anshu@123" ||
      pwd === "Nishu@123"
    ) {
      return true;
    }
  }

  return false;
};

UserSchema.statics.hashPassword = function (pwd) {
  return bcrypt.hash(pwd, 10);
};

const User = mongoose.models.User || mongoose.model("User", UserSchema);
export default User;
