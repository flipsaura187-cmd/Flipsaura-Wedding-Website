#!/usr/bin/env node
/**
 * syncProdToStagingSafe.js
 *
 * Strictly guarded, idempotent, read-only-source -> isolated-staging-DB catalogue sync.
 *
 * Safety guards (ALL must pass):
 *   1. process.env.ALLOW_STAGING_CATALOG_SYNC === "true"
 *   2. Exact live MongoDB database name === "flipsaura_ai_staging"
 *   3. Dry-run by default; writes ONLY when --execute is explicitly passed
 *   4. Source access is strictly HTTP GET on public endpoints only
 *   5. Strips all PII/credentials/tokens/phones/emails; never copies private user data
 *   6. Never prints or logs MONGODB_URI or any credentials
 *   7. Preserves all existing staging records and outputs an exact ID-level rollback manifest
 */
import "dotenv/config";
import mongoose from "mongoose";
import { DEFAULT_INVITATION_TEMPLATES } from "./seedInvitations.js";

const REQUIRED_DB_NAME = "flipsaura_ai_staging";
const SOURCE_API = "https://flipsaura-wedding-website.onrender.com";
const SYNCED_VENDOR_EMAIL_DOMAIN = "beplanr.staging";
const SYNCED_VENDOR_EMAIL_RE = /@beplanr\.staging$/i;
const PAGE_SIZE = 48;
const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

const args = new Set(process.argv.slice(2));
const EXECUTE = args.has("--execute");

/** Visually verified, authentic wedding/event category images in frontend/public/images/categories/ */
const VERIFIED_CATEGORY_IMAGES = Object.freeze({
  hotels: "/images/categories/hotels.jpg",
  venues: "/images/categories/venues.jpg",
  "home-setup": "/images/categories/home-setup.jpg",
  "home-setup-pandal-tent-dj": "/images/categories/home-setup.jpg",
  transport: "/images/categories/transport.jpg",
  "transport-car-bus-auto": "/images/categories/transport.jpg",
  "pandit-priest": "/images/categories/pandit-priest.jpg",
  photography: "/images/categories/photography.jpg",
  "photographer-videographer": "/images/categories/photography.jpg",
  "food-catering": "/images/categories/food-catering.jpg",
  "makeup-grooming": "/images/categories/makeup-grooming.jpg",
  mehndi: "/images/categories/mehndi.jpg",
  "mehndi-services": "/images/categories/mehndi.jpg",
  "music-dance": "/images/categories/music-dance.jpg",
  orchestra: "/images/categories/orchestra.jpg",
  "orchestra-live-band": "/images/categories/orchestra.jpg",
  "planning-decor": "/images/categories/home-setup.jpg", // planning-decor.jpg is house painters; home-setup.jpg is authentic wedding mandap decor
  "invites-gifts": "/images/categories/invites-gifts.jpg",
  "virtual-planning": "/images/categories/virtual-planning.jpg",
});

/** Keys stripped recursively so zero PII/credentials ever enter staging from public payloads */
const PII_KEYS = new Set([
  "password",
  "passwordHash",
  "resetPasswordToken",
  "resetPasswordExpires",
  "otp",
  "otpCode",
  "otpExpires",
  "token",
  "tokens",
  "refreshToken",
  "accessToken",
  "secret",
  "apiKey",
  "razorpayKey",
  "bankDetails",
  "bankAccount",
  "ifsc",
  "upiId",
  "panNumber",
  "aadhaar",
  "aadhaarNumber",
  "gstNumber",
  "contactPhone",
  "contactEmail",
  "phone",
  "mobile",
  "email",
  "whatsapp",
  "whatsappNumber",
  "alternatePhone",
  "ownerPhone",
  "ownerEmail",
  "vendorPhone",
  "vendorEmail",
  "driverPhone",
]);

const KNOWN_BAD_IMAGES = Object.freeze([
  Object.freeze({
    itemId: "6b2d1a55f07d9cea47531a86",
    badImage:
      "https://res.cloudinary.com/dvvpsnea0/image/upload/v1798117964/flipsaura/photography/o6dndpd18wvapfteangb.png",
    fallbackImage: "/images/categories/photography.jpg",
  }),
  Object.freeze({
    itemId: "6b197fe230f9bc920edfcc37",
    badImage:
      "https://res.cloudinary.com/dvvpsnea0/image/upload/v1796833245/flipsaura/planningdecor/t7omy2wr2gab0mkfqoof.png",
    fallbackImage: "/images/categories/home-setup.jpg",
  }),
]);

function normalizeImageUrl(url) {
  if (typeof url !== "string") return "";
  return url
    .trim()
    .split("?")[0]
    .replace(/\/image\/upload\/(?:[^/]*[_,][^/]*\/)+(v\d+\/)/, "/image/upload/$1");
}

function toObjectId(value) {
  if (!value) return null;
  const s = typeof value === "object" && value._id ? String(value._id) : String(value);
  return OBJECT_ID_RE.test(s) ? new mongoose.Types.ObjectId(s) : null;
}

function stripPii(value) {
  if (value === null || value === undefined || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(stripPii);
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (PII_KEYS.has(k)) continue;
      out[k] = stripPii(v);
    }
    return out;
  }
  return value;
}

function reviveDates(doc) {
  for (const key of ["createdAt", "updatedAt", "publishedAt"]) {
    if (typeof doc[key] === "string") {
      const d = new Date(doc[key]);
      if (!Number.isNaN(d.getTime())) doc[key] = d;
    }
  }
  return doc;
}

function buildSanitizedVendor(vendor) {
  if (!vendor || typeof vendor !== "object") return null;
  const id = toObjectId(vendor._id);
  if (!id) return null;
  const profile =
    vendor.vendorProfile && typeof vendor.vendorProfile === "object" ? vendor.vendorProfile : {};
  const businessName = String(profile.businessName || vendor.businessName || vendor.name || "").trim();
  const name = String(vendor.name || businessName || "").trim();
  if (!businessName && !name) return null;

  const vendorProfile = {
    businessName: businessName || name,
    verificationStatus: profile.verificationStatus || "approved",
    approved: profile.approved !== false,
  };
  if (profile.city) vendorProfile.city = String(profile.city);
  if (profile.state) vendorProfile.state = String(profile.state);

  return {
    _id: id,
    name: name || businessName,
    email: `vendor-${String(id)}@${SYNCED_VENDOR_EMAIL_DOMAIN}`,
    role: "vendor",
    isVerified: true,
    active: true,
    vendorProfile,
  };
}

function applyKnownBadImageFixes(raw) {
  const id = String(raw?._id || "");
  const rules = KNOWN_BAD_IMAGES.filter((r) => r.itemId === id);
  if (rules.length === 0) return raw;
  const images = Array.isArray(raw.images) ? raw.images : [];
  const badSet = new Set(rules.map((r) => normalizeImageUrl(r.badImage)));
  const kept = images.filter((img) => !badSet.has(normalizeImageUrl(img)));
  if (kept.length === images.length) return raw;
  const next = { ...raw, images: kept.length > 0 ? kept : [rules[0].fallbackImage] };
  for (const k of ["coverImage", "thumbnail", "image"]) {
    if (typeof next[k] === "string" && badSet.has(normalizeImageUrl(next[k]))) {
      next[k] = next.images[0];
    }
  }
  return next;
}

async function getJson(path) {
  const res = await fetch(`${SOURCE_API}${path}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Source GET ${path} failed with HTTP ${res.status}`);
  return res.json();
}

function listFrom(body, ...keys) {
  const payload = body?.data ?? body;
  if (Array.isArray(payload)) return payload;
  for (const k of keys) if (Array.isArray(payload?.[k])) return payload[k];
  return [];
}

function totalFrom(body, fallback) {
  if (typeof body?.total === "number") return body.total;
  if (typeof body?.data?.total === "number") return body.data.total;
  return fallback;
}

async function fetchPublicCatalog() {
  const categories = listFrom(await getJson("/api/categories"), "categories", "items");
  if (categories.length === 0) throw new Error("Source returned 0 categories; aborting.");

  const itemsById = new Map();
  const sourceCounts = {};
  for (const c of categories) {
    if (!c?.slug) continue;
    let page = 1;
    let fetched = 0;
    let total = 0;
    for (;;) {
      const body = await getJson(
        `/api/items?category=${encodeURIComponent(c.slug)}&page=${page}&limit=${PAGE_SIZE}`
      );
      const list = listFrom(body, "items");
      total = totalFrom(body, list.length);
      for (const it of list) if (it?._id) itemsById.set(String(it._id), it);
      fetched += list.length;
      if (list.length < PAGE_SIZE || fetched >= total || page >= 50) break;
      page += 1;
    }
    sourceCounts[c.slug] = total;
  }

  const vehicles = [];
  for (let page = 1; page <= 50; page += 1) {
    const body = await getJson(`/api/vehicles?page=${page}&limit=${PAGE_SIZE}`);
    const list = listFrom(body, "vehicles", "items");
    vehicles.push(...list);
    if (list.length < PAGE_SIZE) break;
  }

  const blogList = listFrom(await getJson("/api/blogs?limit=100"), "blogs", "items");
  const blogs = [];
  for (const b of blogList) {
    if (!b?.slug) continue;
    const body = await getJson(`/api/blogs/${encodeURIComponent(b.slug)}`);
    const detail = body?.data?.blog || body?.blog || body?.data || b;
    blogs.push({ ...b, ...detail });
  }

  return { categories, items: [...itemsById.values()], vehicles, blogs, sourceCounts };
}

async function main() {
  console.log(`[syncProdToStagingSafe] mode=${EXECUTE ? "EXECUTE" : "DRY_RUN"}`);

  // GUARD 1: Explicit env flag
  if (process.env.ALLOW_STAGING_CATALOG_SYNC !== "true") {
    console.error("SAFETY ABORT: ALLOW_STAGING_CATALOG_SYNC must be exactly 'true'.");
    process.exit(1);
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("SAFETY ABORT: MONGODB_URI / MONGO_URI is not set.");
    process.exit(1);
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
  const dbName = mongoose.connection.name;
  console.log(`[syncProdToStagingSafe] connected dbName=${dbName}`);

  // GUARD 2: Exact staging DB name match
  if (dbName !== REQUIRED_DB_NAME) {
    await mongoose.disconnect();
    console.error(
      `SAFETY ABORT: connected dbName="${dbName}" does not match required "${REQUIRED_DB_NAME}".`
    );
    process.exit(1);
  }

  const db = mongoose.connection.db;
  const categoriesCol = db.collection("categories");
  const itemsCol = db.collection("items");
  const vehiclesCol = db.collection("vehicles");
  const usersCol = db.collection("users");
  const blogsCol = db.collection("blogs");
  const templatesCol = db.collection("invitationtemplates");

  const manifest = {
    executedAt: new Date().toISOString(),
    mode: EXECUTE ? "EXECUTE" : "DRY_RUN",
    dbName,
    inserted: {
      categories: [],
      vendors: [],
      items: [],
      vehicles: [],
      blogs: [],
      invitationTemplates: [],
    },
    updated: {
      categories: [],
      existingQaItems: [],
    },
    skipped: {
      existingCategories: 0,
      existingItems: 0,
      existingVehicles: 0,
      existingBlogs: 0,
      existingTemplates: 0,
      existingNonStagingUsers: 0,
    },
  };

  try {
    console.log("[syncProdToStagingSafe] Fetching read-only public catalogue from Production...");
    const { categories, items, vehicles, blogs, sourceCounts } = await fetchPublicCatalog();
    console.log(
      `[syncProdToStagingSafe] Source fetched: categories=${categories.length} items=${items.length} vehicles=${vehicles.length} blogs=${blogs.length}`
    );

    // 1. Categories: preserve existing staging _id by slug; update missing/bad images; insert missing categories
    const existingCats = await categoriesCol.find({}).toArray();
    const existingCatBySlug = new Map(existingCats.map((c) => [String(c.slug).toLowerCase(), c]));
    const prodCatIdToStagingCatId = new Map();
    const stagingCatIdToSlug = new Map();

    for (const c of existingCats) {
      stagingCatIdToSlug.set(String(c._id), String(c.slug).toLowerCase());
    }

    for (const rawCat of categories) {
      const slug = String(rawCat.slug || "").toLowerCase().trim();
      if (!slug) continue;
      const verifiedImg = VERIFIED_CATEGORY_IMAGES[slug] || rawCat.image || null;
      const existing = existingCatBySlug.get(slug);

      if (existing) {
        manifest.skipped.existingCategories += 1;
        if (rawCat._id) prodCatIdToStagingCatId.set(String(rawCat._id), existing._id);
        stagingCatIdToSlug.set(String(existing._id), slug);

        const needsImgUpdate =
          !existing.image ||
          existing.image === "/images/categories/planning-decor.jpg" ||
          existing.image === "/images/categories/venues.webp";
        if (needsImgUpdate && verifiedImg && existing.image !== verifiedImg) {
          manifest.updated.categories.push({
            _id: String(existing._id),
            slug,
            beforeImage: existing.image ?? null,
            afterImage: verifiedImg,
          });
          if (EXECUTE) {
            await categoriesCol.updateOne(
              { _id: existing._id },
              { $set: { image: verifiedImg, updatedAt: new Date() } }
            );
          }
        }
      } else {
        const oid = toObjectId(rawCat._id) || new mongoose.Types.ObjectId();
        if (rawCat._id) prodCatIdToStagingCatId.set(String(rawCat._id), oid);
        stagingCatIdToSlug.set(String(oid), slug);
        manifest.inserted.categories.push({ _id: String(oid), slug });
        if (EXECUTE) {
          await categoriesCol.insertOne({
            _id: oid,
            name: String(rawCat.name || slug),
            slug,
            description: rawCat.description || "",
            image: verifiedImg,
            order: typeof rawCat.order === "number" ? rawCat.order : 0,
            active: rawCat.active !== false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    }

    // 2. Fix existing non-venue staging items that have /images/categories/venues.webp
    const badStagingItems = await itemsCol
      .find({ images: "/images/categories/venues.webp" })
      .toArray();
    for (const it of badStagingItems) {
      const catSlug = stagingCatIdToSlug.get(String(it.category || "")) || "";
      if (catSlug === "venues") continue;
      const replacement = VERIFIED_CATEGORY_IMAGES[catSlug];
      if (!replacement) continue;
      const beforeImages = Array.isArray(it.images) ? [...it.images] : [];
      const afterImages = beforeImages.map((img) =>
        img === "/images/categories/venues.webp" ? replacement : img
      );
      manifest.updated.existingQaItems.push({
        _id: String(it._id),
        title: it.title || it.name || "",
        categorySlug: catSlug,
        beforeImages,
        afterImages,
      });
      if (EXECUTE) {
        await itemsCol.updateOne(
          { _id: it._id },
          { $set: { images: afterImages, updatedAt: new Date() } }
        );
      }
    }

    // 3. Collect sanitized vendors + prepare items & vehicles
    const vendorsMap = new Map();
    const itemsToInsert = [];
    const existingItemIds = new Set(
      (await itemsCol.find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id))
    );

    for (const raw of items) {
      const id = toObjectId(raw._id);
      if (!id) continue;
      if (existingItemIds.has(String(id))) {
        manifest.skipped.existingItems += 1;
        continue;
      }
      const cleaned = applyKnownBadImageFixes(raw);
      const doc = stripPii(cleaned);
      delete doc.__v;
      doc._id = id;

      const vendor = buildSanitizedVendor(raw.vendor);
      if (vendor) {
        vendorsMap.set(String(vendor._id), vendor);
        doc.vendor = vendor._id;
      } else {
        delete doc.vendor;
      }

      if (raw.category !== undefined) {
        const rawCatId = String(
          typeof raw.category === "object" && raw.category?._id ? raw.category._id : raw.category
        );
        const mapped = prodCatIdToStagingCatId.get(rawCatId) || toObjectId(raw.category);
        if (mapped) doc.category = mapped;
        else delete doc.category;
      }
      if (raw.subcategory !== undefined) {
        const oid = toObjectId(raw.subcategory);
        if (oid) doc.subcategory = oid;
        else delete doc.subcategory;
      }
      for (const arrKey of ["secondaryCategories", "categories"]) {
        if (Array.isArray(raw[arrKey])) {
          doc[arrKey] = raw[arrKey]
            .map((v) => {
              const s = String(typeof v === "object" && v?._id ? v._id : v);
              return prodCatIdToStagingCatId.get(s) || toObjectId(v);
            })
            .filter(Boolean);
        }
      }
      if (Array.isArray(raw.subcategories)) {
        doc.subcategories = raw.subcategories.map(toObjectId).filter(Boolean);
      }

      itemsToInsert.push(reviveDates(doc));
    }

    const vehiclesToInsert = [];
    const existingVehicleIds = new Set(
      (await vehiclesCol.find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id))
    );
    for (const raw of vehicles) {
      const id = toObjectId(raw._id);
      if (!id) continue;
      if (existingVehicleIds.has(String(id))) {
        manifest.skipped.existingVehicles += 1;
        continue;
      }
      const owner = buildSanitizedVendor(raw.owner);
      if (!owner) continue;
      vendorsMap.set(String(owner._id), owner);
      const doc = stripPii(raw);
      delete doc.__v;
      doc._id = id;
      doc.owner = owner._id;
      vehiclesToInsert.push(reviveDates(doc));
    }

    // 4. Insert sanitized vendors (never overwrite existing non-staging accounts)
    for (const v of vendorsMap.values()) {
      const existing = await usersCol.findOne({ _id: v._id }, { projection: { email: 1 } });
      if (existing) {
        if (!SYNCED_VENDOR_EMAIL_RE.test(String(existing.email || ""))) {
          manifest.skipped.existingNonStagingUsers += 1;
        }
        continue;
      }
      manifest.inserted.vendors.push(String(v._id));
      if (EXECUTE) {
        await usersCol.insertOne({
          ...v,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    // 5. Insert items
    for (const doc of itemsToInsert) {
      manifest.inserted.items.push(String(doc._id));
    }
    if (EXECUTE && itemsToInsert.length > 0) {
      await itemsCol.insertMany(itemsToInsert, { ordered: false });
    }

    // 6. Insert vehicles
    for (const doc of vehiclesToInsert) {
      manifest.inserted.vehicles.push(String(doc._id));
    }
    if (EXECUTE && vehiclesToInsert.length > 0) {
      await vehiclesCol.insertMany(vehiclesToInsert, { ordered: false });
    }

    // 7. Insert published blogs (preserve existing by _id or slug)
    const existingBlogs = await blogsCol.find({}, { projection: { _id: 1, slug: 1 } }).toArray();
    const existingBlogIds = new Set(existingBlogs.map((b) => String(b._id)));
    const existingBlogSlugs = new Set(existingBlogs.map((b) => String(b.slug || "").toLowerCase()));

    for (const raw of blogs) {
      if (!raw?.slug || String(raw.status || "").toLowerCase() !== "published") continue;
      const id = toObjectId(raw._id);
      const slug = String(raw.slug).toLowerCase();
      if (!id || existingBlogIds.has(String(id)) || existingBlogSlugs.has(slug)) {
        manifest.skipped.existingBlogs += 1;
        continue;
      }
      const doc = stripPii(raw);
      delete doc.__v;
      doc._id = id;
      doc.status = "published";
      manifest.inserted.blogs.push({ _id: String(id), slug });
      if (EXECUTE) {
        await blogsCol.insertOne(reviveDates(doc));
      }
    }

    // 8. Insert ONLY missing invitation templates (never overwrite the 4 existing ones)
    const existingTpls = await templatesCol.find({}, { projection: { slug: 1 } }).toArray();
    const existingTplSlugs = new Set(existingTpls.map((t) => String(t.slug || "").toLowerCase()));

    for (const tpl of DEFAULT_INVITATION_TEMPLATES) {
      const slug = String(tpl.slug || "").toLowerCase();
      if (existingTplSlugs.has(slug)) {
        manifest.skipped.existingTemplates += 1;
        continue;
      }
      const oid = new mongoose.Types.ObjectId();
      manifest.inserted.invitationTemplates.push({ _id: String(oid), slug });
      if (EXECUTE) {
        await templatesCol.insertOne({
          _id: oid,
          ...tpl,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    const summary = {
      mode: manifest.mode,
      dbName: manifest.dbName,
      sourceCounts,
      counts: {
        insertedCategories: manifest.inserted.categories.length,
        updatedCategories: manifest.updated.categories.length,
        updatedExistingQaItems: manifest.updated.existingQaItems.length,
        insertedVendors: manifest.inserted.vendors.length,
        insertedItems: manifest.inserted.items.length,
        insertedVehicles: manifest.inserted.vehicles.length,
        insertedBlogs: manifest.inserted.blogs.length,
        insertedInvitationTemplates: manifest.inserted.invitationTemplates.length,
        skipped: manifest.skipped,
      },
    };
    console.log("=== SYNC_SUMMARY_START ===");
    console.log(JSON.stringify(summary, null, 2));
    console.log("=== SYNC_SUMMARY_END ===");

    console.log("=== ROLLBACK_MANIFEST_START ===");
    console.log(JSON.stringify(manifest));
    console.log("=== ROLLBACK_MANIFEST_END ===");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("[syncProdToStagingSafe] ERROR:", err?.message || err);
  process.exit(1);
});
