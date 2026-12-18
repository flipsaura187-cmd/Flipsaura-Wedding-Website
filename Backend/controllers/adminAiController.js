import mongoose from "mongoose";
import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import AiKnowledgeEntry from "../models/AiKnowledgeEntry.js";
import AiAnalyticsEvent from "../models/AiAnalyticsEvent.js";
import AiConversation from "../models/AiConversation.js";
import AiAuditLog from "../models/AiAuditLog.js";
import { resolveAiProviderConfig } from "../lib/aiProvider.js";
import { VERIFIED_BEPLANR_FAQS } from "../lib/aiPlannerService.js";

const FAQ_CATEGORIES = [
  "services",
  "vendor_registration",
  "verification",
  "booking_process",
  "enquiries",
  "policies",
  "invitations",
  "pricing",
  "general",
];

function sanitizeAdminPlainText(val, maxLen = 2500) {
  return String(val || "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugifyKnowledge(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

function isSafeInternalRoute(pathVal) {
  const raw = String(pathVal ?? "");
  if (!raw || /[\u0000-\u001F\u007F]/.test(raw)) return false;
  const clean = raw.trim();
  if (!clean.startsWith("/")) return false;
  if (clean.startsWith("//") || clean.includes("\\")) return false;
  if (/(?:javascript|data|vbscript|file|https?):/i.test(clean)) return false;
  return true;
}

const RelatedRouteSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    path: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((v) => isSafeInternalRoute(v), {
        message: "Related routes must be internal BEPLANR paths starting with '/'",
      }),
  })
  .strict();

const KnowledgeWriteSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .max(100)
      .regex(/^[a-z0-9-]*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
      .optional(),
    category: z.enum(FAQ_CATEGORIES).default("general"),
    titleEn: z.string().trim().min(2, "English title is required").max(200),
    titleHi: z.string().trim().max(200).optional().default(""),
    questionEn: z.string().trim().min(3, "English question is required").max(300),
    questionHi: z.string().trim().max(300).optional().default(""),
    answerEn: z.string().trim().min(5, "English answer is required").max(2500),
    answerHi: z.string().trim().max(2500).optional().default(""),
    answerHinglish: z.string().trim().max(2500).optional().default(""),
    keywords: z.array(z.string().trim().min(1).max(64)).max(25).optional().default([]),
    relatedRoutes: z.array(RelatedRouteSchema).max(6).optional().default([]),
    verifiedSource: z.string().trim().max(160).optional().default("BEPLANR Admin Verified"),
    priority: z.coerce.number().int().min(-100).max(100).optional().default(0),
    active: z.boolean().optional().default(true),
  })
  .strict();

const KnowledgeToggleSchema = z
  .object({
    active: z.boolean().optional(),
  })
  .strict();

async function recordAdminAudit({ action, adminUserId, targetId = "", targetSlug = "", summary = "" }) {
  try {
    await AiAuditLog.create({
      action,
      adminUser: adminUserId,
      targetId: String(targetId || ""),
      targetSlug: String(targetSlug || ""),
      summary: sanitizeAdminPlainText(summary, 240),
    });
    console.info(`[AI_ADMIN_AUDIT] ${action} slug=${targetSlug} id=${targetId} by=${adminUserId}`);
  } catch {
    // Non-fatal audit fallback
  }
}

export async function listAdminKnowledgeEntries(req, res) {
  try {
    await dbConnect();
    const qRaw = sanitizeAdminPlainText(req.query.q || "", 120);
    const category = String(req.query.category || "all").trim();
    const status = String(req.query.status || "all").trim().toLowerCase();
    const lang = String(req.query.language || "all").trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || "20", 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (category !== "all" && FAQ_CATEGORIES.includes(category)) {
      filter.category = category;
    }
    if (status === "active") filter.active = true;
    else if (status === "inactive") filter.active = false;

    const andConds = [];
    if (lang === "hi") {
      andConds.push({ "answer.hi": { $exists: true, $ne: "" } });
    } else if (lang === "hinglish") {
      andConds.push({ "answer.hinglish": { $exists: true, $ne: "" } });
    } else if (lang === "en") {
      andConds.push({ "answer.en": { $exists: true, $ne: "" } });
    }

    if (qRaw) {
      const rx = new RegExp(escapeRegex(qRaw), "i");
      andConds.push({
        $or: [
          { slug: rx },
          { "title.en": rx },
          { "title.hi": rx },
          { "question.en": rx },
          { "question.hi": rx },
          { "answer.en": rx },
          { "answer.hi": rx },
          { "answer.hinglish": rx },
          { keywords: rx },
        ],
      });
    }

    if (andConds.length > 0) filter.$and = andConds;

    const [entries, total, auditLogs] = await Promise.all([
      AiKnowledgeEntry.find(filter)
        .sort({ priority: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AiKnowledgeEntry.countDocuments(filter),
      AiAuditLog.find({})
        .sort({ createdAt: -1 })
        .limit(10)
        .select("action targetId targetSlug summary createdAt")
        .lean(),
    ]);

    return res.json({
      ok: true,
      data: {
        entries,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        categories: FAQ_CATEGORIES,
        verifiedDefaultsCount: VERIFIED_BEPLANR_FAQS.length,
        auditLogs,
      },
    });
  } catch (err) {
    console.error("listAdminKnowledgeEntries error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load AI knowledge base" });
  }
}

export async function createAdminKnowledgeEntry(req, res) {
  try {
    const parsed = KnowledgeWriteSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid FAQ payload",
      });
    }

    await dbConnect();
    const d = parsed.data;
    const baseSlug = slugifyKnowledge(d.slug || d.titleEn) || `faq-${Date.now()}`;
    const existing = await AiKnowledgeEntry.findOne({ slug: baseSlug }).select("_id").lean();
    if (existing) {
      return res.status(409).json({ ok: false, error: `Slug '${baseSlug}' already exists` });
    }

    const cleanKeywords = Array.from(
      new Set(
        d.keywords
          .map((k) => sanitizeAdminPlainText(k, 64).toLowerCase())
          .filter(Boolean)
      )
    );

    const created = await AiKnowledgeEntry.create({
      slug: baseSlug,
      category: d.category,
      title: {
        en: sanitizeAdminPlainText(d.titleEn, 200),
        hi: sanitizeAdminPlainText(d.titleHi, 200),
      },
      question: {
        en: sanitizeAdminPlainText(d.questionEn, 300),
        hi: sanitizeAdminPlainText(d.questionHi, 300),
      },
      answer: {
        en: sanitizeAdminPlainText(d.answerEn, 2500),
        hi: sanitizeAdminPlainText(d.answerHi, 2500),
        hinglish: sanitizeAdminPlainText(d.answerHinglish, 2500),
      },
      keywords: cleanKeywords,
      relatedRoutes: d.relatedRoutes.map((r) => ({
        label: sanitizeAdminPlainText(r.label, 80),
        path: String(r.path).trim().slice(0, 160),
      })),
      verifiedSource: sanitizeAdminPlainText(d.verifiedSource || "BEPLANR Admin Verified", 160),
      priority: d.priority,
      active: d.active,
    });

    await recordAdminAudit({
      action: "faq_create",
      adminUserId: req.user.id,
      targetId: created._id,
      targetSlug: created.slug,
      summary: `Created FAQ '${created.title?.en || created.slug}'`,
    });

    return res.status(201).json({ ok: true, data: { entry: created } });
  } catch (err) {
    console.error("createAdminKnowledgeEntry error:", err);
    return res.status(500).json({ ok: false, error: "Failed to create FAQ entry" });
  }
}

export async function updateAdminKnowledgeEntry(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: "Invalid FAQ ID" });
    }

    const parsed = KnowledgeWriteSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid FAQ update payload",
      });
    }

    await dbConnect();
    const d = parsed.data;
    const cleanKeywords = Array.from(
      new Set(
        d.keywords
          .map((k) => sanitizeAdminPlainText(k, 64).toLowerCase())
          .filter(Boolean)
      )
    );

    const updated = await AiKnowledgeEntry.findByIdAndUpdate(
      id,
      {
        $set: {
          category: d.category,
          title: {
            en: sanitizeAdminPlainText(d.titleEn, 200),
            hi: sanitizeAdminPlainText(d.titleHi, 200),
          },
          question: {
            en: sanitizeAdminPlainText(d.questionEn, 300),
            hi: sanitizeAdminPlainText(d.questionHi, 300),
          },
          answer: {
            en: sanitizeAdminPlainText(d.answerEn, 2500),
            hi: sanitizeAdminPlainText(d.answerHi, 2500),
            hinglish: sanitizeAdminPlainText(d.answerHinglish, 2500),
          },
          keywords: cleanKeywords,
          relatedRoutes: d.relatedRoutes.map((r) => ({
            label: sanitizeAdminPlainText(r.label, 80),
            path: String(r.path).trim().slice(0, 160),
          })),
          verifiedSource: sanitizeAdminPlainText(d.verifiedSource || "BEPLANR Admin Verified", 160),
          priority: d.priority,
          active: d.active,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return res.status(404).json({ ok: false, error: "FAQ entry not found" });
    }

    await recordAdminAudit({
      action: "faq_update",
      adminUserId: req.user.id,
      targetId: updated._id,
      targetSlug: updated.slug,
      summary: `Updated FAQ '${updated.title?.en || updated.slug}'`,
    });

    return res.json({ ok: true, data: { entry: updated } });
  } catch (err) {
    console.error("updateAdminKnowledgeEntry error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update FAQ entry" });
  }
}

export async function toggleAdminKnowledgeEntry(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: "Invalid FAQ ID" });
    }
    const parsed = KnowledgeToggleSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid toggle payload" });
    }

    await dbConnect();
    const existing = await AiKnowledgeEntry.findById(id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: "FAQ entry not found" });
    }

    existing.active =
      parsed.data.active !== undefined ? Boolean(parsed.data.active) : !existing.active;
    await existing.save();

    await recordAdminAudit({
      action: "faq_toggle",
      adminUserId: req.user.id,
      targetId: existing._id,
      targetSlug: existing.slug,
      summary: `${existing.active ? "Activated" : "Deactivated"} FAQ '${existing.slug}'`,
    });

    return res.json({ ok: true, data: { entry: existing } });
  } catch (err) {
    console.error("toggleAdminKnowledgeEntry error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update FAQ status" });
  }
}

export async function deleteAdminKnowledgeEntry(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: "Invalid FAQ ID" });
    }

    await dbConnect();
    const deleted = await AiKnowledgeEntry.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, error: "FAQ entry not found" });
    }

    await recordAdminAudit({
      action: "faq_delete",
      adminUserId: req.user.id,
      targetId: deleted._id,
      targetSlug: deleted.slug,
      summary: `Deleted FAQ '${deleted.title?.en || deleted.slug}'`,
    });

    return res.json({ ok: true, data: { deletedId: String(deleted._id) } });
  } catch (err) {
    console.error("deleteAdminKnowledgeEntry error:", err);
    return res.status(500).json({ ok: false, error: "Failed to delete FAQ entry" });
  }
}

export async function seedVerifiedKnowledgeDefaults(req, res) {
  try {
    await dbConnect();
    let insertedCount = 0;

    for (const faq of VERIFIED_BEPLANR_FAQS) {
      const resOp = await AiKnowledgeEntry.updateOne(
        { slug: faq.slug },
        {
          $setOnInsert: {
            ...faq,
            active: true,
          },
        },
        { upsert: true }
      );
      if (resOp?.upsertedCount > 0 || resOp?.upsertedId) {
        insertedCount += 1;
      }
    }

    await recordAdminAudit({
      action: "faq_seed_verified",
      adminUserId: req.user.id,
      targetSlug: "verified-defaults",
      summary: `Seeded ${insertedCount} missing verified BEPLANR FAQ entries`,
    });

    return res.json({
      ok: true,
      data: { insertedCount, totalDefaults: VERIFIED_BEPLANR_FAQS.length },
    });
  } catch (err) {
    console.error("seedVerifiedKnowledgeDefaults error:", err);
    return res.status(500).json({ ok: false, error: "Failed to seed verified FAQs" });
  }
}

function resolveAnalyticsDateRange(query = {}) {
  const range = String(query.range || "30d").trim().toLowerCase();
  const now = new Date();
  let startDate;
  let endDate = now;
  let normalizedRange = "30d";

  if (range === "custom" && query.startDate && query.endDate) {
    const startParsed = new Date(`${String(query.startDate).trim()}T00:00:00.000Z`);
    const endParsed = new Date(`${String(query.endDate).trim()}T23:59:59.999Z`);
    if (
      Number.isNaN(startParsed.getTime()) ||
      Number.isNaN(endParsed.getTime()) ||
      startParsed > endParsed
    ) {
      return { ok: false, error: "Invalid custom date range" };
    }
    const maxSpanMs = 365 * 24 * 60 * 60 * 1000;
    if (endParsed.getTime() - startParsed.getTime() > maxSpanMs) {
      return { ok: false, error: "Custom date range cannot exceed 365 days" };
    }
    startDate = startParsed;
    endDate = endParsed;
    normalizedRange = "custom";
  } else {
    const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
    normalizedRange = `${days}d`;
    startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }

  return { ok: true, startDate, endDate, range: normalizedRange };
}

export async function getAdminAiAnalytics(req, res) {
  try {
    const rangeRes = resolveAnalyticsDateRange(req.query);
    if (!rangeRes.ok) {
      return res.status(400).json({ ok: false, error: rangeRes.error });
    }

    await dbConnect();
    const { startDate, endDate, range } = rangeRes;
    const matchRange = { createdAt: { $gte: startDate, $lte: endDate } };
    const providerCfg = resolveAiProviderConfig();

    const [
      eventCountsAgg,
      sessionHashes,
      topSearchesAgg,
      popularCitiesAgg,
      popularCategoriesAgg,
      faqUsageAgg,
      unansweredAgg,
      languageAgg,
      latencyAgg,
      trendAgg,
      topQuestionsAgg,
      knowledgeTotal,
      knowledgeActive,
      activeConversationsCount,
    ] = await Promise.all([
      AiAnalyticsEvent.aggregate([
        { $match: matchRange },
        { $group: { _id: "$eventType", count: { $sum: 1 } } },
      ]),
      AiAnalyticsEvent.distinct("sessionHash", { ...matchRange, sessionHash: { $ne: "" } }),
      AiAnalyticsEvent.aggregate([
        {
          $match: {
            ...matchRange,
            eventType: { $in: ["search", "vendor_results", "unanswered_query"] },
            normalizedQuery: { $ne: "" },
          },
        },
        {
          $group: {
            _id: "$normalizedQuery",
            count: { $sum: 1 },
            avgResults: { $avg: "$resultsCount" },
            lastCity: { $last: "$city" },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: { ...matchRange, city: { $ne: "" } } },
        { $group: { _id: "$city", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: { ...matchRange, categorySlug: { $ne: "" } } },
        { $group: { _id: "$categorySlug", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: { ...matchRange, faqSlug: { $ne: "" } } },
        { $group: { _id: "$faqSlug", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AiAnalyticsEvent.aggregate([
        {
          $match: {
            ...matchRange,
            normalizedQuery: { $ne: "" },
            $or: [
              { eventType: "unanswered_query" },
              { eventType: "message_usage", intent: "general_help", resultsCount: 0 },
            ],
          },
        },
        {
          $group: {
            _id: "$normalizedQuery",
            count: { $sum: 1 },
            city: { $last: "$city" },
            categorySlug: { $last: "$categorySlug" },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: { ...matchRange, eventType: "message_usage" } },
        { $group: { _id: "$language", count: { $sum: 1 } } },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: { ...matchRange, eventType: "message_usage", latencyMs: { $gt: 0 } } },
        { $group: { _id: null, avgLatencyMs: { $avg: "$latencyMs" }, maxLatencyMs: { $max: "$latencyMs" } } },
      ]),
      AiAnalyticsEvent.aggregate([
        { $match: matchRange },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            messages: {
              $sum: { $cond: [{ $eq: ["$eventType", "message_usage"] }, 1, 0] },
            },
            searches: {
              $sum: {
                $cond: [
                  { $in: ["$eventType", ["search", "vendor_results", "unanswered_query"]] },
                  1,
                  0,
                ],
              },
            },
            vendorClicks: {
              $sum: { $cond: [{ $eq: ["$eventType", "vendor_click"] }, 1, 0] },
            },
            enquiries: {
              $sum: { $cond: [{ $eq: ["$eventType", "enquiry_generated"] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      AiAnalyticsEvent.aggregate([
        {
          $match: {
            ...matchRange,
            eventType: "message_usage",
            normalizedQuery: { $ne: "" },
          },
        },
        {
          $group: {
            _id: "$normalizedQuery",
            count: { $sum: 1 },
            intent: { $last: "$intent" },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AiKnowledgeEntry.countDocuments({}),
      AiKnowledgeEntry.countDocuments({ active: true }),
      AiConversation.countDocuments({ expiresAt: { $gt: new Date() } }),
    ]);

    const countByType = Object.fromEntries(
      (eventCountsAgg || []).map((row) => [row._id, row.count])
    );
    const totalSessions = Array.isArray(sessionHashes) ? sessionHashes.length : 0;
    const totalMessages = countByType.message_usage || 0;
    const chatOpenedCount = countByType.chat_opened || 0;
    const vendorSearches =
      (countByType.search || 0) +
      (countByType.vendor_results || 0) +
      (countByType.unanswered_query || 0);
    const vendorCardClicks = countByType.vendor_click || 0;
    const comparisonsPerformed = countByType.comparison || 0;
    const enquiriesGenerated = countByType.enquiry_generated || 0;
    const errorsCount = countByType.error || 0;

    // Only calculate conversion rate when underlying denominator (vendorClicks) is positive
    const enquiryConversionRate =
      vendorCardClicks > 0
        ? Math.round((enquiriesGenerated / vendorCardClicks) * 1000) / 10
        : null;

    return res.json({
      ok: true,
      data: {
        range,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        overview: {
          knowledgeEntriesTotal: knowledgeTotal,
          knowledgeEntriesActive: knowledgeActive,
          activeConversationsCount,
          providerMode: providerCfg.isConfigured ? providerCfg.configuredProvider : "deterministic",
          fallbackActive: !providerCfg.isConfigured,
        },
        summary: {
          totalSessions,
          chatOpenedCount,
          totalMessages,
          vendorSearches,
          vendorCardClicks,
          comparisonsPerformed,
          enquiriesGenerated,
          enquiryConversionRate,
          errorsCount,
          avgLatencyMs: latencyAgg?.[0]?.avgLatencyMs
            ? Math.round(latencyAgg[0].avgLatencyMs)
            : null,
        },
        funnel: [
          { stage: "chat_opened", count: chatOpenedCount },
          { stage: "vendor_searches", count: vendorSearches },
          { stage: "vendor_clicks", count: vendorCardClicks },
          { stage: "comparisons", count: comparisonsPerformed },
          { stage: "enquiries", count: enquiriesGenerated },
        ],
        dailyTrend: (trendAgg || []).map((row) => ({
          date: row._id,
          messages: row.messages,
          searches: row.searches,
          vendorClicks: row.vendorClicks,
          enquiries: row.enquiries,
        })),
        topSearches: (topSearchesAgg || []).map((row) => ({
          query: row._id,
          count: row.count,
          avgResults: Math.round((row.avgResults || 0) * 10) / 10,
          city: row.lastCity || "",
        })),
        popularCities: (popularCitiesAgg || []).map((row) => ({
          city: row._id,
          count: row.count,
        })),
        popularCategories: (popularCategoriesAgg || []).map((row) => ({
          categorySlug: row._id,
          count: row.count,
        })),
        faqUsage: (faqUsageAgg || []).map((row) => ({
          faqSlug: row._id,
          count: row.count,
        })),
        unansweredQueries: (unansweredAgg || []).map((row) => ({
          query: row._id,
          count: row.count,
          city: row.city || "",
          categorySlug: row.categorySlug || "",
        })),
        topQuestions: (topQuestionsAgg || []).map((row) => ({
          query: row._id,
          count: row.count,
          intent: row.intent || "",
        })),
        languageBreakdown: (languageAgg || []).map((row) => ({
          language: row._id || "unknown",
          count: row.count,
        })),
      },
    });
  } catch (err) {
    console.error("getAdminAiAnalytics error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load AI analytics" });
  }
}
