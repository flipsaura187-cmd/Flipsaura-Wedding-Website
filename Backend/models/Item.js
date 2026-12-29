import mongoose from "mongoose";

const ItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    about: String,
    description: String,
    specifications: [{ key: String, value: String }],
    facilities: [
      {
        group: { type: String, default: "Popular Amenities" },
        name: { type: String, required: true },
        icon: { type: String, default: "" },
        highlight: { type: Boolean, default: false },
      },
    ],
    images: [String], // CloudFront URLs
    price: { type: Number, default: 0, min: 0, index: true },
    mrp: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 95 },
    discountAmount: { type: Number, default: 0, min: 0 },
    city: { type: String, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    address: { type: String, trim: true },
    pincode: { type: String, trim: true },
    contactPhone: String,
    contactEmail: String,
    contactPerson: String,
    capacity: Number,
    // Photography-specific fields
    photographyPackages: {
      basic: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Basic Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      standard: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Standard Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      premium: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Premium Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      luxury: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Luxury Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
    },
    // Mehandi-specific fields
    mehandiPackages: {
      basic: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Basic Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      standard: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Standard Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      premium: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Premium Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
      luxury: {
        price: { type: Number, default: 0, min: 0 },
        title: { type: String, default: "Luxury Package" },
        description: { type: String, default: "" },
        deliverables: [{ type: String, trim: true }],
      },
    },
    albums: [
      {
        title: { type: String, trim: true },
        description: { type: String, trim: true },
        coverImage: { type: String, trim: true },
        images: [{ type: String, trim: true }],
        link: { type: String, trim: true },
      },
    ],
    videos: [
      {
        title: { type: String, trim: true },
        url: { type: String, trim: true },
      },
    ],
    // Venue-specific fields
    venueType: { type: String, trim: true, index: true },
    venueTypes: [{ type: String, trim: true }],             // multi-select venue categories
    locality: { type: String, trim: true, index: true },
    guestCapacity: { type: Number, default: 0, min: 0, index: true },
    seatingCapacity: { type: Number, default: 0, min: 0 },
    floatingCapacity: { type: Number, default: 0, min: 0 },
    roomCount: { type: Number, default: 0, min: 0, index: true },
    pricePerPlateVeg: { type: Number, default: 0, min: 0, index: true },
    pricePerPlateNonVeg: { type: Number, default: 0, min: 0, index: true },
    vegMenu: [{ type: String, trim: true }],
    nonVegMenu: [{ type: String, trim: true }],
    vegMenuDescription: { type: String, trim: true, default: "" },
    nonVegMenuDescription: { type: String, trim: true, default: "" },
    cateringSubcategories: [{ type: String, trim: true, index: true }],
    startersConfig: {
      enabled: { type: Boolean, default: false },
      price: { type: Number, default: 0, min: 0 },
      vegStarters: [{ type: String, trim: true }],
      nonVegStarters: [{ type: String, trim: true }],
      notes: { type: String, trim: true, default: "" },
    },
    thaliConfig: {
      enabled: { type: Boolean, default: false },
      vegEnabled: { type: Boolean, default: false },
      nonVegEnabled: { type: Boolean, default: false },
      fullPlateEnabled: { type: Boolean, default: false },
      fullPlatePrice: { type: Number, default: 0, min: 0 },
      fullPlateLabel: { type: String, trim: true, default: "Full Feast Plate / Royal Thali" },
      fullPlateMenu: [{ type: String, trim: true }],
      fullPlateDescription: { type: String, trim: true, default: "" },
    },
    cateringProfile: {
      yearsInBusiness: { type: String, trim: true, default: "" },
      occasions: [{ type: String, trim: true }],
      banquetTypes: [{ type: String, trim: true }],
      specialties: [{ type: String, trim: true }],
      offerings: [{ type: String, trim: true }],
      amenities: [{ type: String, trim: true }],
      seatingCapacityLabel: { type: String, trim: true, default: "" },
    },
    rentalPrice: { type: Number, default: 0, min: 0, index: true },
    spaceTypes: [{ type: String, trim: true }],
    spaceAreas: { type: mongoose.Schema.Types.Mixed, default: {} }, // per-space area details
    venueFeatures: [{ type: String, trim: true }],
    mainCategories: [{ type: String, trim: true, index: true }],
    subcategories: [{ type: String, trim: true, index: true }],
    customSubcategoriesMap: { type: mongoose.Schema.Types.Mixed, default: {} },
    categoryPhotos: [
      {
        categoryName: { type: String, trim: true },
        icon: { type: String, default: "" },
        images: [{ type: String, trim: true }],
      },
    ],
    categoryPhotosMap: { type: mongoose.Schema.Types.Mixed, default: {} },
    rating: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false, index: true },
    unavailableDates: [{ type: String, trim: true }],
    bookedDates: [{ type: String, trim: true }],
    hotelPaymentConfig: {
      mode: {
        type: String,
        enum: ["full", "advance"],
        default: "full",
      },
      advanceType: {
        type: String,
        enum: ["percentage", "fixed"],
        default: "percentage",
      },
      advanceValue: {
        type: Number,
        default: 30,
        min: 0,
      },
    },
    source: { type: String, default: "vendor" },
    sourceUrl: String,
  },
  { timestamps: true }
);

ItemSchema.index({ title: "text", about: "text", description: "text", city: "text", state: "text" });
ItemSchema.index({ active: 1, category: 1, createdAt: -1 });
ItemSchema.index({ active: 1, category: 1, price: 1 });
ItemSchema.index({ active: 1, category: 1, rating: -1 });
ItemSchema.index({ active: 1, featured: 1, createdAt: -1 });
ItemSchema.index({ vendor: 1, createdAt: -1 });
ItemSchema.index({ state: 1, city: 1 });
ItemSchema.index({ rating: -1 });
ItemSchema.index({ contactPhone: 1 });

export default mongoose.models.Item || mongoose.model("Item", ItemSchema);
