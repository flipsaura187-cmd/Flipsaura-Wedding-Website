import express from "express";
import { dbConnect } from "../lib/db.js";
import Category from "../models/Category.js";
import Item from "../models/Item.js";
import Vehicle from "../models/Vehicle.js";
import Blog from "../models/Blog.js";
import Event from "../models/Event.js";
import { BIHAR_DISTRICT_SLUGS, BIHAR_SEO_SERVICE_SLUGS } from "../lib/biharSeoSitemapData.js";

const router = express.Router();
const ORIGIN = "https://www.beplanr.com";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let cachedXml = "";
let cachedAt = 0;

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlNode(loc, { lastmod, changefreq = "weekly", priority = "0.7" } = {}) {
  const parts = [`  <url>`, `    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) {
    const d = new Date(lastmod);
    if (!Number.isNaN(d.getTime())) {
      parts.push(`    <lastmod>${d.toISOString().slice(0, 10)}</lastmod>`);
    }
  }
  parts.push(`    <changefreq>${changefreq}</changefreq>`);
  parts.push(`    <priority>${priority}</priority>`);
  parts.push(`  </url>`);
  return parts.join("\n");
}

router.get("/", async (req, res) => {
  try {
    const now = Date.now();
    if (cachedXml && now - cachedAt < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
      return res.status(200).send(cachedXml);
    }

    await dbConnect();

    const staticUrls = [
      urlNode(`${ORIGIN}/`, { changefreq: "daily", priority: "1.0" }),
      urlNode(`${ORIGIN}/bihar-wedding-services`, { changefreq: "weekly", priority: "0.9" }),
      urlNode(`${ORIGIN}/invites`, { changefreq: "weekly", priority: "0.9" }),
      urlNode(`${ORIGIN}/vehicles`, { changefreq: "weekly", priority: "0.8" }),
      urlNode(`${ORIGIN}/events`, { changefreq: "weekly", priority: "0.8" }),
      urlNode(`${ORIGIN}/blogs`, { changefreq: "weekly", priority: "0.8" }),
      urlNode(`${ORIGIN}/contact`, { changefreq: "monthly", priority: "0.5" }),
      urlNode(`${ORIGIN}/privacy-policy`, { changefreq: "yearly", priority: "0.3" }),
      urlNode(`${ORIGIN}/terms-of-service`, { changefreq: "yearly", priority: "0.3" }),
      urlNode(`${ORIGIN}/refund-cancellation-policy`, { changefreq: "yearly", priority: "0.3" }),
      urlNode(`${ORIGIN}/shipping-policy`, { changefreq: "yearly", priority: "0.3" }),
    ];

    const [categories, items, vehicles, blogs, events] = await Promise.all([
      Category.find({ active: true }).select("slug updatedAt").lean().catch(() => []),
      Item.find({ active: true }).select("_id category updatedAt").populate("category", "slug").limit(1000).lean().catch(() => []),
      Vehicle.find({ active: { $ne: false } }).select("_id updatedAt").limit(200).lean().catch(() => []),
      Blog.find({ published: true }).select("slug updatedAt").limit(300).lean().catch(() => []),
      Event.find({ status: { $in: ["published", "active", "upcoming"] } }).select("slug updatedAt").limit(200).lean().catch(() => []),
    ]);

    const seen = new Set();
    const nodes = [...staticUrls];

    for (const c of categories) {
      if (!c?.slug) continue;
      const loc = `${ORIGIN}/categories/${encodeURIComponent(c.slug)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      nodes.push(urlNode(loc, { lastmod: c.updatedAt, changefreq: "daily", priority: "0.85" }));
    }

    for (const item of items) {
      if (!item?._id) continue;
      const isVenue = item?.category?.slug === "venues";
      const loc = isVenue
        ? `${ORIGIN}/venue_details/${item._id}`
        : `${ORIGIN}/product/${item._id}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      nodes.push(urlNode(loc, { lastmod: item.updatedAt, changefreq: "weekly", priority: "0.7" }));
    }

    for (const v of vehicles) {
      if (!v?._id) continue;
      const loc = `${ORIGIN}/vehicles/${v._id}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      nodes.push(urlNode(loc, { lastmod: v.updatedAt, changefreq: "weekly", priority: "0.6" }));
    }

    for (const b of blogs) {
      if (!b?.slug) continue;
      const loc = `${ORIGIN}/blogs/${encodeURIComponent(b.slug)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      nodes.push(urlNode(loc, { lastmod: b.updatedAt, changefreq: "monthly", priority: "0.7" }));
    }

    for (const e of events) {
      if (!e?.slug) continue;
      const loc = `${ORIGIN}/events/${encodeURIComponent(e.slug)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      nodes.push(urlNode(loc, { lastmod: e.updatedAt, changefreq: "weekly", priority: "0.7" }));
    }

    // All 38 Bihar District landing pages + District x Service SEO landing pages
    for (const dSlug of BIHAR_DISTRICT_SLUGS) {
      const distLoc = `${ORIGIN}/bihar/${dSlug}`;
      if (!seen.has(distLoc)) {
        seen.add(distLoc);
        nodes.push(urlNode(distLoc, { changefreq: "weekly", priority: "0.8" }));
      }
      for (const sSlug of BIHAR_SEO_SERVICE_SLUGS) {
        const svcLoc = `${ORIGIN}/bihar/${dSlug}/${sSlug}`;
        if (!seen.has(svcLoc)) {
          seen.add(svcLoc);
          nodes.push(urlNode(svcLoc, { changefreq: "weekly", priority: "0.7" }));
        }
      }
    }

    cachedXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${nodes.join("\n")}\n</urlset>\n`;
    cachedAt = now;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
    return res.status(200).send(cachedXml);
  } catch (err) {
    console.error("[sitemap] error generating dynamic sitemap:", err?.message || err);
    const fallback = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNode(`${ORIGIN}/`, { changefreq: "daily", priority: "1.0" })}\n${urlNode(`${ORIGIN}/events`, { changefreq: "weekly", priority: "0.8" })}\n${urlNode(`${ORIGIN}/blogs`, { changefreq: "weekly", priority: "0.8" })}\n${urlNode(`${ORIGIN}/contact`, { changefreq: "monthly", priority: "0.5" })}\n</urlset>\n`;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    return res.status(200).send(fallback);
  }
});

export default router;
