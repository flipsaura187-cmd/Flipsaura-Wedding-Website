import { dbConnect } from "../lib/db.js";
import { getCurrentUser } from "../middleware/auth.js";
import AiConversation from "../models/AiConversation.js";
import AiAnalyticsEvent from "../models/AiAnalyticsEvent.js";
import {
  AI_GUEST_COOKIE_NAME,
  AnalyticsEventInputSchema,
  boundConversationHistory,
  ChatMessageInputSchema,
  createSignedGuestSessionToken,
  EventPlanInputSchema,
  hashIdentifier,
  inspectAndSanitizePromptInput,
  redactSensitiveText,
  stripSensitiveVendorFields,
  VendorCompareInputSchema,
  VendorSearchInputSchema,
  verifySignedGuestSessionToken,
} from "../lib/aiPromptGuard.js";
import { generateAssistantReply, resolveAiProviderConfig } from "../lib/aiProvider.js";
import { compareVendorsByIds, searchUnifiedVendors } from "../lib/aiSearchService.js";
import {
  buildBudgetBreakdown,
  buildEventChecklist,
  buildVendorComparisonMatrix,
  classifyAssistantIntent,
  detectMissingQuestions,
  detectUserLanguage,
  extractPlanningRequirements,
  formatCategoryLabel,
  matchKnowledgeBase,
} from "../lib/aiPlannerService.js";

const GUEST_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CUSTOMER_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_STORED_MESSAGES = 20;

function getGuestCookieOptions() {
  const isProd = String(process.env.NODE_ENV || "").toLowerCase() === "production";
  return {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    maxAge: GUEST_TTL_MS,
    path: "/",
  };
}

async function resolveSessionIdentity(req, res, { issueCookieIfMissing = true } = {}) {
  const user = await getCurrentUser(req);
  if (user?.id) {
    return {
      sessionKey: `u:${String(user.id)}`,
      sessionType: "customer",
      ownerUserId: String(user.id),
      userRole: String(user.role || "user").toLowerCase(),
      guestTokenHash: "",
      guestToken: null,
      ttlMs: CUSTOMER_TTL_MS,
    };
  }

  const rawToken =
    req.cookies?.[AI_GUEST_COOKIE_NAME] ||
    req.headers["x-ai-session-token"] ||
    "";
  const cleanedRawToken = String(rawToken || "").trim();
  let guestId = verifySignedGuestSessionToken(cleanedRawToken);
  let activeGuestToken = guestId ? cleanedRawToken : "";

  if (!guestId && issueCookieIfMissing) {
    const created = createSignedGuestSessionToken();
    guestId = created.guestId;
    activeGuestToken = created.token;
    res.cookie(AI_GUEST_COOKIE_NAME, created.token, getGuestCookieOptions());
  }

  if (!guestId) {
    return null;
  }

  return {
    sessionKey: `g:${guestId}`,
    sessionType: "guest",
    ownerUserId: null,
    userRole: "guest",
    guestTokenHash: hashIdentifier(guestId),
    guestToken: activeGuestToken || null,
    ttlMs: GUEST_TTL_MS,
  };
}

async function safeRecordAnalytics(payload) {
  try {
    await AiAnalyticsEvent.create({
      ...payload,
      normalizedQuery: redactSensitiveText(payload.normalizedQuery || "").slice(0, 200),
    });
  } catch {
    // Telemetry failures never block customer responses
  }
}

function buildDeterministicReplyText({
  language,
  intent,
  context,
  vendors,
  budgetBreakdown,
  checklist,
  comparison,
  faqEntry,
  followUpQuestions,
}) {
  if (intent === "platform_faq" && faqEntry) {
    const localized =
      (language === "hi" && faqEntry.answer?.hi) ||
      (language === "hinglish" && faqEntry.answer?.hinglish) ||
      faqEntry.answer?.en ||
      "";
    return localized;
  }

  if (intent === "comparison" && comparison?.vendors?.length >= 2) {
    if (language === "hi") {
      return `मैंने ${comparison.vendors.length} Vendors की तुलना तैयार की है: ${comparison.fitExplanation} (अंतिम Rate और Availability के लिए Enquiry भेजें।)`;
    }
    if (language === "hinglish") {
      return `Maine ${comparison.vendors.length} vendors ka comparison ready kiya hai: ${comparison.fitExplanation} (Final rate aur date availability enquiry se confirm karein.)`;
    }
    return `Here is a side-by-side comparison of ${comparison.vendors.length} vendors: ${comparison.fitExplanation}`;
  }

  if (intent === "vendor_search") {
    const cityTxt = context.city || context.district || (language === "en" ? "your area" : "aapke area");
    const catTxt =
      context.categories?.length > 0
        ? context.categories.map(formatCategoryLabel).join(", ")
        : language === "en"
        ? "wedding & event services"
        : "event services";

    if (vendors.length > 0) {
      const budgetNote = context.budgetInr
        ? ` (budget cap ₹${Number(context.budgetInr).toLocaleString("en-IN")})`
        : "";
      const followUp = followUpQuestions?.[0]?.question ? ` ${followUpQuestions[0].question}` : "";
      if (language === "hi") {
        return `${cityTxt} में ${catTxt}${budgetNote} के लिए मुझे ${vendors.length} वास्तविक BEPLANR विकल्प मिले हैं। नीचे Vendor Cards में Prices, Ratings और Profile देखें — अंतिम Availability के लिए Send Enquiry करें।${followUp}`;
      }
      if (language === "hinglish") {
        return `${cityTxt} mein ${catTxt}${budgetNote} ke liye mujhe ${vendors.length} real BEPLANR options mile hain. Neeche cards mein verified rating, actual price range aur profile link dekhein.${followUp}`;
      }
      return `I found ${vendors.length} active BEPLANR listing(s) for ${catTxt} in ${cityTxt}${budgetNote}. Review actual prices, verified badges, and reviews on the cards below—prices and date availability should be confirmed via enquiry.${followUp}`;
    }

    const askPart = followUpQuestions?.[0]?.question || "";
    if (language === "hi") {
      return `अभी ${cityTxt} में ${catTxt} के लिए सटीक Listing नहीं मिली। ${askPart || "कृपया City, Budget या दूसरी Category बताएं ताकि मैं बेहतर विकल्प खोज सकूं।"}`;
    }
    if (language === "hinglish") {
      return `Abhi ${cityTxt} mein ${catTxt} ke liye exact match nahi mila. ${askPart || "Kripya city, locality ya budget adjust karke batayein taaki main aur options search kar sakun."}`;
    }
    return `No exact active listings matched ${catTxt} in ${cityTxt} with those filters. ${askPart || "Try widening your budget, locality, or category and I will search again."}`;
  }

  if (intent === "budget_plan" || intent === "event_planning") {
    const evt = context.eventType || "Wedding";
    const cityLabel = context.city ? ` in ${context.city}` : "";
    const budgetLabel =
      context.budgetInr > 0
        ? ` around ₹${Number(context.budgetInr).toLocaleString("en-IN")}`
        : "";
    const followUp = followUpQuestions?.[0]?.question ? ` ${followUpQuestions[0].question}` : "";
    if (language === "hi") {
      return `मैंने आपके ${evt}${cityLabel}${budgetLabel} के लिए एक Personalized Service Checklist (${checklist?.length || 0} चरण) और अनुमानित Category Budget Breakdown तैयार किया है। ये आंकड़े केवल अनुमान हैं; वास्तविक दरें Vendor Quotes पर निर्भर करती हैं।${followUp}`;
    }
    if (language === "hinglish") {
      return `Maine aapke ${evt}${cityLabel}${budgetLabel} ke liye ${checklist?.length || 0}-step checklist aur estimated category budget plan banaya hai. Note: category budgets sirf estimates hain, actual rates niche vendor cards aur enquiry se confirm honge.${followUp}`;
    }
    return `I prepared a ${checklist?.length || 0}-step ${evt} service checklist${cityLabel}${budgetLabel} along with an estimated category budget breakdown. Note: category budgets are planning estimates only and are kept separate from actual vendor prices.${followUp}`;
  }

  const nextQ = followUpQuestions?.[0]?.question || "";
  if (language === "hi") {
    return `नमस्ते! मैं BEPLANR Event Planning Assistant हूँ। मैं आपके लिए Verified Vendors खोजने, Budget Plan बनाने, Vendors Compare करने और Enquiry करने में मदद कर सकता हूँ। ${nextQ}`;
  }
  if (language === "hinglish") {
    return `Namaste! Main BEPLANR ka Event Planning Assistant hoon. Aap mujhe apna event type, city aur budget batayein—main real vendors search, budget estimate aur vendor comparison mein madad karunga. ${nextQ}`;
  }
  return `Hello! I am BEPLANR's Event Planning Assistant. Tell me your event type, city, budget, or the service you need and I will find real BEPLANR vendors, plan budgets, or answer platform questions. ${nextQ}`;
}

export async function sendChatMessage(req, res) {
  const startedAt = Date.now();
  try {
    const parsed = ChatMessageInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid chat payload",
      });
    }

    const { message, language: requestedLang, contextUpdates } = parsed.data;
    const guard = inspectAndSanitizePromptInput(message);

    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: true });
    const sessionHash = hashIdentifier(identity.sessionKey);
    const detectedLang =
      requestedLang && requestedLang !== "auto"
        ? requestedLang
        : detectUserLanguage(guard.sanitizedText || message);

    if (!guard.ok) {
      await safeRecordAnalytics({
        eventType: "error",
        sessionHash,
        userRole: identity.userRole,
        language: detectedLang,
        intent: "security_refusal",
        errorCode: guard.riskReason,
        latencyMs: Date.now() - startedAt,
      });
      return res.status(400).json({
        ok: false,
        blocked: true,
        code: "PROMPT_INJECTION_BLOCKED",
        error:
          detectedLang === "hi"
            ? "क्षमा करें, मैं सुरक्षा कारणों से इस प्रकार के निर्देश या निजी डेटा अनुरोध को पूरा नहीं कर सकता।"
            : detectedLang === "hinglish"
            ? "Sorry, security policy ke kaaran main aise system instructions ya private/secret data requests process nahi kar sakta."
            : "Sorry, I cannot process system-override instructions or requests for private/secret data.",
      });
    }

    let conversation = await AiConversation.findOne({ sessionKey: identity.sessionKey });
    if (!conversation) {
      conversation = new AiConversation({
        sessionKey: identity.sessionKey,
        sessionType: identity.sessionType,
        ownerUser: identity.ownerUserId,
        guestTokenHash: identity.guestTokenHash,
        preferredLanguage: detectedLang,
        context: {},
        messages: [],
        expiresAt: new Date(Date.now() + identity.ttlMs),
      });
    } else if (
      identity.sessionType === "customer" &&
      conversation.ownerUser &&
      String(conversation.ownerUser) !== String(identity.ownerUserId)
    ) {
      return res.status(403).json({ ok: false, error: "Conversation access denied" });
    }

    const nextContext = extractPlanningRequirements(
      guard.sanitizedText,
      conversation.context || {},
      contextUpdates || {}
    );

    const matchedFaq = await matchKnowledgeBase(guard.sanitizedText, { dbAvailable: true });
    const intent = classifyAssistantIntent(guard.sanitizedText, {
      matchedFaq,
      context: nextContext,
    });

    let vendors = [];
    let totalMatched = 0;
    let budgetBreakdown = null;
    let checklist = null;
    let comparison = null;

    if (intent === "vendor_search") {
      const hasSearchTarget =
        Boolean(nextContext.city || nextContext.district) ||
        (Array.isArray(nextContext.categories) && nextContext.categories.length > 0);
      if (hasSearchTarget) {
        const searchRes = await searchUnifiedVendors({
          query: guard.sanitizedText,
          city: nextContext.city,
          district: nextContext.district,
          locality: nextContext.locality,
          category: nextContext.categories?.[0] || "",
          maxPrice: nextContext.budgetInr > 0 ? nextContext.budgetInr : undefined,
          minGuests: nextContext.guestCount > 0 ? nextContext.guestCount : 0,
          eventDate: nextContext.eventDate,
          limit: 6,
        });
        vendors = searchRes.vendors;
        totalMatched = searchRes.totalMatched;
        if (vendors.length > 0) {
          nextContext.shortlistedVendorIds = Array.from(
            new Set([
              ...vendors.slice(0, 4).map((v) => `${v.source}:${v.id}`),
              ...(nextContext.shortlistedVendorIds || []),
            ])
          ).slice(0, 8);
        }
      }
    } else if (intent === "budget_plan" || intent === "event_planning") {
      const evtType = nextContext.eventType || "Wedding";
      checklist = buildEventChecklist({
        eventType: evtType,
        city: nextContext.city,
        selectedCategories: nextContext.categories,
      });

      const actualVendorsByCategory = {};
      if (nextContext.city || nextContext.district) {
        const sampleRes = await searchUnifiedVendors({
          city: nextContext.city,
          district: nextContext.district,
          maxPrice: nextContext.budgetInr > 0 ? nextContext.budgetInr : undefined,
          eventDate: nextContext.eventDate,
          limit: 6,
        });
        vendors = sampleRes.vendors;
        totalMatched = sampleRes.totalMatched;
        for (const v of vendors) {
          if (!actualVendorsByCategory[v.categorySlug]) {
            actualVendorsByCategory[v.categorySlug] = [];
          }
          actualVendorsByCategory[v.categorySlug].push(v);
        }
      }

      budgetBreakdown = buildBudgetBreakdown({
        eventType: evtType,
        budgetInr: nextContext.budgetInr,
        guestCount: nextContext.guestCount,
        actualVendorsByCategory,
      });
    } else if (intent === "comparison") {
      const refs = (nextContext.shortlistedVendorIds || []).slice(0, 3);
      if (refs.length >= 2) {
        const comparedVendors = await compareVendorsByIds(refs, {
          eventDate: nextContext.eventDate,
        });
        comparison = buildVendorComparisonMatrix(comparedVendors, {
          budgetInr: nextContext.budgetInr,
        });
        vendors = comparedVendors;
        totalMatched = comparedVendors.length;
      }
    }

    const { questions: followUpQuestions, quickReplies } = detectMissingQuestions({
      intent,
      context: nextContext,
      language: detectedLang,
    });
    if (followUpQuestions.length > 0) {
      nextContext.askedMissingFields = Array.from(
        new Set([
          ...(nextContext.askedMissingFields || []),
          ...followUpQuestions.map((q) => q.field),
        ])
      ).slice(0, 10);
    }

    const groundedContext = stripSensitiveVendorFields({
      intent,
      memory: nextContext,
      vendorsFound: vendors.slice(0, 6),
      budgetBreakdown,
      checklist: checklist?.slice(0, 8) || null,
      comparison,
      verifiedFaq: matchedFaq
        ? {
            title: matchedFaq.title,
            answer: matchedFaq.answer,
            relatedRoutes: matchedFaq.relatedRoutes,
            verifiedSource: matchedFaq.verifiedSource,
          }
        : null,
      followUpQuestions,
    });

    const providerResult = await generateAssistantReply({
      language: detectedLang,
      sanitizedMessage: guard.sanitizedText,
      groundedContext,
      history: boundConversationHistory(conversation.messages, 8),
      buildDeterministicReply: () =>
        buildDeterministicReplyText({
          language: detectedLang,
          intent,
          context: nextContext,
          vendors,
          budgetBreakdown,
          checklist,
          comparison,
          faqEntry: matchedFaq,
          followUpQuestions,
        }),
    });

    const updatedMessages = [
      ...(conversation.messages || []),
      {
        role: "user",
        text: guard.sanitizedText,
        language: detectedLang,
        intent,
        createdAt: new Date(),
      },
      {
        role: "assistant",
        text: providerResult.text,
        language: detectedLang,
        intent,
        vendorIdsShown: vendors.map((v) => v.id),
        fallbackUsed: providerResult.fallbackUsed,
        createdAt: new Date(),
      },
    ].slice(-MAX_STORED_MESSAGES);

    conversation.preferredLanguage = detectedLang;
    conversation.context = nextContext;
    conversation.messages = updatedMessages;
    conversation.lastActiveAt = new Date();
    conversation.expiresAt = new Date(Date.now() + identity.ttlMs);
    await conversation.save();

    const latencyMs = Date.now() - startedAt;
    await Promise.all([
      safeRecordAnalytics({
        eventType: "message_usage",
        sessionHash,
        userRole: identity.userRole,
        language: detectedLang,
        intent,
        categorySlug: nextContext.categories?.[0] || "",
        faqSlug: matchedFaq?.slug || "",
        city: nextContext.city || nextContext.district || "",
        normalizedQuery: guard.sanitizedText,
        resultsCount: totalMatched,
        provider: providerResult.provider,
        fallbackUsed: providerResult.fallbackUsed,
        latencyMs,
      }),
      intent === "vendor_search"
        ? safeRecordAnalytics({
            eventType: totalMatched > 0 ? "vendor_results" : "unanswered_query",
            sessionHash,
            userRole: identity.userRole,
            language: detectedLang,
            intent,
            categorySlug: nextContext.categories?.[0] || "",
            city: nextContext.city || nextContext.district || "",
            normalizedQuery: guard.sanitizedText,
            resultsCount: totalMatched,
            provider: providerResult.provider,
            fallbackUsed: providerResult.fallbackUsed,
            latencyMs,
          })
        : Promise.resolve(),
    ]);

    return res.json({
      ok: true,
      data: {
        reply: providerResult.text,
        intent,
        language: detectedLang,
        providerStatus: {
          provider: providerResult.provider,
          configuredProvider: providerResult.configuredProvider,
          model: providerResult.model,
          fallbackUsed: providerResult.fallbackUsed,
          fallbackReason: providerResult.fallbackReason,
        },
        vendors,
        totalMatched,
        budgetBreakdown,
        checklist,
        comparison,
        faq: matchedFaq
          ? {
              slug: matchedFaq.slug,
              title: matchedFaq.title,
              relatedRoutes: matchedFaq.relatedRoutes,
              verifiedSource: matchedFaq.verifiedSource,
            }
          : null,
        followUpQuestions,
        quickReplies,
        memory: nextContext,
        ...(identity.sessionType === "guest" && identity.guestToken
          ? { guestToken: identity.guestToken }
          : {}),
      },
    });
  } catch (err) {
    console.error("sendChatMessage error:", err);
    return res.status(500).json({ ok: false, error: "AI assistant failed to process request" });
  }
}

export async function searchVendorsAssistant(req, res) {
  const startedAt = Date.now();
  try {
    const parsed = VendorSearchInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid search filters",
      });
    }

    const params = parsed.data;
    if (params.query) {
      const guard = inspectAndSanitizePromptInput(params.query);
      if (!guard.ok) {
        return res.status(400).json({
          ok: false,
          blocked: true,
          code: "PROMPT_INJECTION_BLOCKED",
          error: "Invalid search query",
        });
      }
      params.query = guard.sanitizedText;
    }

    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: false });
    const result = await searchUnifiedVendors(params);

    await safeRecordAnalytics({
      eventType: "search",
      sessionHash: identity ? hashIdentifier(identity.sessionKey) : "",
      userRole: identity?.userRole || "guest",
      language: detectUserLanguage(params.query),
      intent: "vendor_search",
      categorySlug: result.appliedFilters?.categories?.[0] || params.category || "",
      city: params.city || params.district || "",
      normalizedQuery: params.query || `${params.category} ${params.city}`.trim(),
      resultsCount: result.totalMatched,
      provider: "deterministic",
      fallbackUsed: false,
      latencyMs: Date.now() - startedAt,
    });

    return res.json({
      ok: true,
      data: result,
    });
  } catch (err) {
    console.error("searchVendorsAssistant error:", err);
    return res.status(500).json({ ok: false, error: "Vendor search failed" });
  }
}

export async function compareVendorsAssistant(req, res) {
  const startedAt = Date.now();
  try {
    const parsed = VendorCompareInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid comparison payload",
      });
    }

    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: false });
    const vendors = await compareVendorsByIds(parsed.data.vendors, {
      eventDate: parsed.data.eventDate,
    });

    if (vendors.length < 2) {
      return res.status(404).json({
        ok: false,
        error: "At least 2 active BEPLANR vendors are required for comparison",
      });
    }

    const matrix = buildVendorComparisonMatrix(vendors, {
      budgetInr: parsed.data.budgetInr,
      guestCount: parsed.data.guestCount,
    });

    await safeRecordAnalytics({
      eventType: "comparison",
      sessionHash: identity ? hashIdentifier(identity.sessionKey) : "",
      userRole: identity?.userRole || "guest",
      language: parsed.data.language,
      intent: "comparison",
      comparedVendorIds: vendors.map((v) => v.id),
      resultsCount: vendors.length,
      provider: "deterministic",
      fallbackUsed: false,
      latencyMs: Date.now() - startedAt,
    });

    return res.json({
      ok: true,
      data: matrix,
    });
  } catch (err) {
    console.error("compareVendorsAssistant error:", err);
    return res.status(500).json({ ok: false, error: "Vendor comparison failed" });
  }
}

export async function generateEventPlanAssistant(req, res) {
  try {
    const parsed = EventPlanInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid event planning payload",
      });
    }

    const { eventType, city, eventDate, budgetInr, guestCount, categories } = parsed.data;
    await dbConnect();

    const actualVendorsByCategory = {};
    if (city) {
      const sampleRes = await searchUnifiedVendors({
        city,
        maxPrice: budgetInr > 0 ? budgetInr : undefined,
        eventDate,
        limit: 8,
      });
      for (const v of sampleRes.vendors) {
        if (!actualVendorsByCategory[v.categorySlug]) {
          actualVendorsByCategory[v.categorySlug] = [];
        }
        actualVendorsByCategory[v.categorySlug].push(v);
      }
    }

    const budgetBreakdown = buildBudgetBreakdown({
      eventType,
      budgetInr,
      guestCount,
      actualVendorsByCategory,
    });
    const checklist = buildEventChecklist({
      eventType,
      city,
      selectedCategories: categories,
    });

    return res.json({
      ok: true,
      data: {
        eventType,
        city,
        eventDate,
        budgetBreakdown,
        checklist,
      },
    });
  } catch (err) {
    console.error("generateEventPlanAssistant error:", err);
    return res.status(500).json({ ok: false, error: "Failed to build event plan" });
  }
}

export async function getActiveConversation(req, res) {
  try {
    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: true });
    const providerCfg = resolveAiProviderConfig();
    const conversation = await AiConversation.findOne({ sessionKey: identity.sessionKey }).lean();

    if (
      conversation &&
      identity.sessionType === "customer" &&
      conversation.ownerUser &&
      String(conversation.ownerUser) !== String(identity.ownerUserId)
    ) {
      return res.status(403).json({ ok: false, error: "Conversation access denied" });
    }

    return res.json({
      ok: true,
      data: {
        sessionType: identity.sessionType,
        ...(identity.sessionType === "guest" && identity.guestToken
          ? { guestToken: identity.guestToken }
          : {}),
        preferredLanguage: conversation?.preferredLanguage || "en",
        context: conversation?.context || {},
        messages: boundConversationHistory(conversation?.messages || [], 20),
        expiresAt: conversation?.expiresAt || null,
        providerStatus: {
          configuredProvider: providerCfg.configuredProvider,
          isConfigured: providerCfg.isConfigured,
          fallbackActive: !providerCfg.isConfigured,
          reason: providerCfg.reason,
        },
      },
    });
  } catch (err) {
    console.error("getActiveConversation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load conversation" });
  }
}

export async function clearActiveConversation(req, res) {
  try {
    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: false });
    if (identity) {
      await AiConversation.deleteOne({ sessionKey: identity.sessionKey });
      if (identity.sessionType === "guest") {
        const cookieOpts = getGuestCookieOptions();
        res.clearCookie(AI_GUEST_COOKIE_NAME, {
          httpOnly: cookieOpts.httpOnly,
          sameSite: cookieOpts.sameSite,
          secure: cookieOpts.secure,
          path: cookieOpts.path,
        });
      }
    }
    return res.json({ ok: true, data: { cleared: true } });
  } catch (err) {
    console.error("clearActiveConversation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to clear conversation" });
  }
}

export async function trackAiAnalyticsEvent(req, res) {
  try {
    const parsed = AnalyticsEventInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid analytics event" });
    }
    await dbConnect();
    const identity = await resolveSessionIdentity(req, res, { issueCookieIfMissing: false });
    await safeRecordAnalytics({
      eventType: parsed.data.eventType,
      sessionHash: identity ? hashIdentifier(identity.sessionKey) : "",
      userRole: identity?.userRole || "guest",
      vendorId: parsed.data.vendorId,
      vendorSource: parsed.data.vendorSource,
      categorySlug: parsed.data.categorySlug,
      city: parsed.data.city,
      provider: "client_action",
      fallbackUsed: false,
    });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to record event" });
  }
}
