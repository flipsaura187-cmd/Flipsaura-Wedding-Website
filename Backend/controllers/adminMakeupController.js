import { dbConnect } from "../lib/db.js";
import Item from "../models/Item.js";
import Category from "../models/Category.js";
import { invalidateItemCache } from "../lib/redis.js";

/**
 * Locate or create the Makeup & Grooming category
 */
export async function getMakeupCategory() {
  let cat = await Category.findOne({ slug: "makeup-grooming" });
  if (!cat) {
    cat = await Category.findOne({ name: /makeup/i });
  }
  if (!cat) {
    cat = await Category.create({
      name: "Makeup & Grooming",
      slug: "makeup-grooming",
      description:
        "Certified bridal makeup artists, HD & airbrush makeovers, hairstyling, draping & groom grooming studios.",
      order: 8,
      image:
        "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226359/flipsaura/categories/category_makeup-grooming.png",
      active: true,
    });
  }
  return cat;
}

/**
 * Admin: List all Makeup Artist listings with search, filters & statistics
 */
export async function getAdminMakeups(req, res) {
  try {
    await dbConnect();
    const makeupCat = await getMakeupCategory();

    const { search, city, status } = req.query;

    const query = {
      $or: [
        { category: makeupCat._id },
        { title: /makeup|makeover|beauty|parlour|parlor|salon/i },
      ],
    };

    if (city && city.trim() && city !== "all") {
      query.city = new RegExp(`^${city.trim()}$`, "i");
    }

    if (status === "active") {
      query.active = true;
    } else if (status === "inactive") {
      query.active = false;
    }

    if (search && search.trim()) {
      const sRegex = new RegExp(search.trim(), "i");
      query.$and = [
        {
          $or: [
            { title: sRegex },
            { city: sRegex },
            { locality: sRegex },
            { address: sRegex },
            { contactPhone: sRegex },
            { contactPerson: sRegex },
            { contactEmail: sRegex },
          ],
        },
      ];
    }

    const items = await Item.find(query)
      .populate("category", "name slug")
      .populate("vendor", "name email phone vendorProfile")
      .sort({ createdAt: -1 })
      .lean();

    const allMatches = await Item.find({
      $or: [
        { category: makeupCat._id },
        { title: /makeup|makeover|beauty|parlour|parlor|salon/i },
      ],
    })
      .select("city active photographyPackages")
      .lean();

    const citiesSet = new Set();
    let activeCount = 0;
    let withPackages = 0;

    for (const item of allMatches) {
      if (item.city?.trim()) citiesSet.add(item.city.trim());
      if (item.active) activeCount++;
      const pkgs = item.photographyPackages;
      if (
        pkgs?.basic?.price > 0 ||
        pkgs?.standard?.price > 0 ||
        pkgs?.premium?.price > 0 ||
        pkgs?.luxury?.price > 0
      ) {
        withPackages++;
      }
    }

    res.json({
      ok: true,
      data: {
        items,
        cities: Array.from(citiesSet).sort(),
        stats: {
          total: allMatches.length,
          active: activeCount,
          withPackages,
          citiesCount: citiesSet.size,
        },
      },
    });
  } catch (error) {
    console.error("[getAdminMakeups Error]:", error);
    res.status(500).json({ ok: false, error: "Failed to fetch Makeup Artist listings" });
  }
}

/**
 * Admin: Delete Makeup Artist listing
 */
export async function deleteAdminMakeup(req, res) {
  try {
    await dbConnect();
    const { id } = req.params;

    const item = await Item.findById(id);
    if (!item) {
      return res.status(404).json({ ok: false, error: "Makeup Artist listing not found" });
    }

    await item.deleteOne();
    await invalidateItemCache(id);

    res.json({
      ok: true,
      message: `Makeup listing "${item.title}" deleted successfully`,
    });
  } catch (error) {
    console.error("[deleteAdminMakeup Error]:", error);
    res.status(500).json({ ok: false, error: "Failed to delete Makeup listing" });
  }
}

/**
 * Admin: Toggle Makeup Artist active status
 */
export async function toggleAdminMakeupStatus(req, res) {
  try {
    await dbConnect();
    const { id } = req.params;

    const item = await Item.findById(id);
    if (!item) {
      return res.status(404).json({ ok: false, error: "Makeup Artist listing not found" });
    }

    item.active = !item.active;
    await item.save();
    await invalidateItemCache(id);

    res.json({
      ok: true,
      message: `Makeup listing is now ${item.active ? "Active" : "Inactive"}`,
      data: { active: item.active },
    });
  } catch (error) {
    console.error("[toggleAdminMakeupStatus Error]:", error);
    res.status(500).json({ ok: false, error: "Failed to toggle Makeup status" });
  }
}
