/**
 * Regression test suite for Custom Event Name display & persistence across:
 * - Shared event display resolver (`eventDisplay.js`)
 * - Builder schema serialization, validation & localStorage persistence (`builderSchema.js`)
 * - Backend sanitization, package validation & read normalization (`Backend/lib/invitationUtils.js`)
 * - Shared InvitationRenderer across ALL configured templates & ALL 3 package tiers (Basic/Premium/Luxury)
 *   covering builder preview, template preview (default + custom sample), and published views
 * - Previously saved / legacy invitation records & Save -> Reopen -> Edit -> Publish roundtrip
 * - Optional PNG/PDF keepsake exporter (`invitationExporter.js`) when present on the branch
 * - EN/HI locale key parity check for `frontend/src/i18n/locales/en.js` & `hi.js`
 *
 * Runs 100% offline with zero DB, Cloudinary, or Razorpay mutations.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(ROOT, "frontend");

const frontendRequire = createRequire(path.join(FRONTEND_DIR, "package.json"));

function assert(cond, message) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function stripHtmlTags(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&mdash;/g, "—")
    .replace(/&bull;/g, "•")
    .replace(/&middot;/g, "·")
    .replace(/\s+/g, " ")
    .trim();
}

function flattenKeys(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      Object.assign(out, flattenKeys(v, next));
    } else {
      out[next] = v;
    }
  }
  return out;
}

function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(String(key));
    },
  };
}

function installMockCanvasDom(capturedTexts) {
  const prevDocument = globalThis.document;
  const prevImage = globalThis.Image;

  const makeMockContext = () => ({
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    font: "",
    textAlign: "left",
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    roundRect() {},
    clip() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    translate() {},
    scale() {},
    rotate() {},
    drawImage() {},
    measureText(text) {
      return { width: String(text || "").length * 10 };
    },
    fillText(text) {
      capturedTexts.push(String(text ?? ""));
    },
  });

  globalThis.document = {
    fonts: { ready: Promise.resolve() },
    createElement(tag) {
      if (tag === "canvas") {
        return {
          width: 1200,
          height: 1600,
          getContext() {
            return makeMockContext();
          },
          toDataURL() {
            return "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==";
          },
          toBlob(cb) {
            cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
          },
        };
      }
      return {
        style: {},
        click() {},
        setAttribute() {},
      };
    },
    body: {
      appendChild() {},
      removeChild() {},
    },
  };

  globalThis.Image = undefined;

  return () => {
    globalThis.document = prevDocument;
    globalThis.Image = prevImage;
  };
}

async function main() {
  const checks = [];
  const pass = (name, detail) => {
    checks.push({ name, status: "PASS", detail });
  };

  const React = frontendRequire("react");
  const ReactDOMServer = frontendRequire("react-dom/server");
  const { createServer } = await import(
    pathToFileURL(path.join(FRONTEND_DIR, "node_modules", "vite", "dist", "node", "index.js")).href
  );

  process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "dev-test-cloud";
  const backendUtils = await import(
    pathToFileURL(path.join(ROOT, "Backend", "lib", "invitationUtils.js")).href
  );
  const { DEFAULT_INVITATION_PACKAGES, DEFAULT_INVITATION_TEMPLATES } = await import(
    pathToFileURL(path.join(ROOT, "Backend", "scripts", "seedInvitations.js")).href
  );

  assert(
    DEFAULT_INVITATION_TEMPLATES.length >= 6,
    `Expected at least 6 templates, found ${DEFAULT_INVITATION_TEMPLATES.length}`
  );

  const pkgByCode = Object.fromEntries(DEFAULT_INVITATION_PACKAGES.map((p) => [p.code, p]));

  const vite = await createServer({
    root: FRONTEND_DIR,
    logLevel: "error",
    resolve: {
      alias: {
        "@": path.join(FRONTEND_DIR, "src"),
      },
    },
    server: { middlewareMode: true },
    appType: "custom",
  });

  try {
    await vite.ssrLoadModule("/src/i18n/index.js");

    const { resolveEventDisplay, isCustomEventType } = await vite.ssrLoadModule(
      "/src/components/invites/eventDisplay.js"
    );
    const {
      createInitialBuilderDraft,
      serializeDraftForBackend,
      validateBuilderStep,
      saveLocalBuilderDraft,
      loadLocalBuilderDraft,
    } = await vite.ssrLoadModule("/src/components/invites/builder/builderSchema.js");
    const { OFFLINE_PREVIEW_TEMPLATES } = await vite.ssrLoadModule(
      "/src/api/invitationFallbackCatalog.js"
    );
    const { default: InvitationRenderer } = await vite.ssrLoadModule(
      "/src/components/invites/InvitationRenderer.jsx"
    );

    assert(
      OFFLINE_PREVIEW_TEMPLATES.length === DEFAULT_INVITATION_TEMPLATES.length,
      `Template catalog parity mismatch (${OFFLINE_PREVIEW_TEMPLATES.length} vs ${DEFAULT_INVITATION_TEMPLATES.length})`
    );

    // ------------------------------------------------------------------
    // 1. Unit tests for shared resolveEventDisplay helper
    // ------------------------------------------------------------------
    assert(isCustomEventType("Custom") === true, "Recognizes 'Custom'");
    assert(isCustomEventType("custom") === true, "Recognizes lowercase 'custom'");
    assert(isCustomEventType("  CUSTOM  ") === true, "Recognizes uppercase/padded 'CUSTOM'");
    assert(isCustomEventType("Wedding") === false, "Does not treat 'Wedding' as custom");

    const customWedding = resolveEventDisplay(
      { type: "Custom", title: "Wedding Celebration" },
      "Ceremony"
    );
    assert(customWedding.isCustom === true, "Marks Custom event");
    assert(
      customWedding.heading === "Wedding Celebration",
      `Expected heading 'Wedding Celebration', got '${customWedding.heading}'`
    );
    assert(
      customWedding.categoryLabel === "Ceremony",
      `Expected categoryLabel 'Ceremony', got '${customWedding.categoryLabel}'`
    );
    assert(
      customWedding.summaryLabel === "Wedding Celebration",
      `Expected summaryLabel 'Wedding Celebration', got '${customWedding.summaryLabel}'`
    );
    assert(
      !/custom/i.test(
        `${customWedding.heading} ${customWedding.categoryLabel} ${customWedding.summaryLabel}`
      ),
      "Custom event display must never emit literal 'CUSTOM'"
    );

    const customEmptyTitle = resolveEventDisplay({ type: "Custom", title: "   " }, "Ceremony");
    assert(customEmptyTitle.heading === "Ceremony", "Empty custom title falls back to Ceremony");
    assert(customEmptyTitle.categoryLabel === "Ceremony", "Empty custom eyebrow falls back to Ceremony");
    assert(customEmptyTitle.summaryLabel === "Ceremony", "Empty custom summary falls back to Ceremony");

    const customLiteralTitle = resolveEventDisplay({ type: "Custom", title: "CUSTOM" }, "Ceremony");
    assert(customLiteralTitle.heading === "Ceremony", "Literal 'CUSTOM' title falls back to Ceremony");

    const customHindi = resolveEventDisplay(
      { type: "Custom", title: "Sagai & Ring Ceremony" },
      "समारोह"
    );
    assert(customHindi.heading === "Sagai & Ring Ceremony", "Preserves entered title in Hindi mode");
    assert(customHindi.categoryLabel === "समारोह", "Uses localized fallback category in Hindi mode");

    for (const predefined of ["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception"]) {
      const withTitle = resolveEventDisplay(
        { type: predefined, title: `Royal ${predefined} Evening` },
        "Ceremony"
      );
      assert(withTitle.isCustom === false, `${predefined} is not custom`);
      assert(withTitle.categoryLabel === predefined, `${predefined} preserves eyebrow type`);
      assert(withTitle.heading === `Royal ${predefined} Evening`, `${predefined} preserves title`);
      assert(withTitle.summaryLabel === predefined, `${predefined} preserves summary label`);

      const withoutTitle = resolveEventDisplay({ type: predefined, title: "" }, "Ceremony");
      assert(withoutTitle.heading === predefined, `${predefined} without title falls back to type`);
    }

    pass("shared_resolver_unit", "Custom, empty/legacy custom, Hindi fallback, and all 5 predefined types verified");

    // ------------------------------------------------------------------
    // 2. Save, Reopen, Edit & Publish Persistence Roundtrip
    // ------------------------------------------------------------------
    const storage = createMemoryStorage();
    const userId = "user_qa_custom_event_01";
    const sampleTemplate = OFFLINE_PREVIEW_TEMPLATES[0];

    const initialDraft = createInitialBuilderDraft(sampleTemplate, "luxury");
    initialDraft.ownerId = userId;
    initialDraft.content.events = [
      {
        id: "evt_custom_1",
        type: "Custom",
        title: "Wedding Celebration",
        date: "2026-12-14",
        time: "7:30 PM",
        venueName: "The Heritage Courtyard",
        manualAddress: "Patna, Bihar",
        dressCode: "Traditional Royal",
      },
      {
        id: "evt_predef_2",
        type: "Reception",
        title: "Grand Dinner Reception",
        date: "2026-12-15",
        time: "8:00 PM",
        venueName: "Crystal Banquet",
        manualAddress: "Patna, Bihar",
        dressCode: "Evening Formal",
      },
    ];

    const stepErrors = validateBuilderStep(2, initialDraft);
    assert(stepErrors.length === 0, `Step 3 validation failed: ${stepErrors.join(", ")}`);

    assert(saveLocalBuilderDraft(initialDraft, userId, storage) === true, "Local draft save succeeded");
    const reopenedLocal = loadLocalBuilderDraft(sampleTemplate.slug, userId, storage);
    assert(reopenedLocal?.content?.events?.[0]?.type === "Custom", "Local reopen preserves type='Custom'");
    assert(
      reopenedLocal?.content?.events?.[0]?.title === "Wedding Celebration",
      "Local reopen preserves title='Wedding Celebration'"
    );

    const savePayload = serializeDraftForBackend(reopenedLocal, pkgByCode.luxury.limits);
    assert(savePayload.content.events[0].type === "Custom", "Serialized event preserves type='Custom'");
    assert(
      savePayload.content.events[0].title === "Wedding Celebration",
      "Serialized event preserves title='Wedding Celebration'"
    );

    const sanitizedSave = backendUtils.sanitizeContentPayload(savePayload.content);
    assert(sanitizedSave.ok === true, `Backend sanitize failed: ${sanitizedSave.error}`);
    const pkgCheck = backendUtils.validateContentAgainstPackage(sanitizedSave.content, pkgByCode.luxury);
    assert(pkgCheck.ok === true, `Backend package validation failed: ${pkgCheck.errors.join(", ")}`);

    const normalizedReopen = backendUtils.normalizeInvitationContentForRead(sanitizedSave.content);
    assert(normalizedReopen.events[0].type === "Custom", "DB read preserves type='Custom'");
    assert(
      normalizedReopen.events[0].title === "Wedding Celebration",
      "DB read preserves title='Wedding Celebration'"
    );
    assert(normalizedReopen.events[1].type === "Reception", "DB read preserves predefined type='Reception'");

    const editedDraft = {
      ...reopenedLocal,
      content: {
        ...normalizedReopen,
        events: normalizedReopen.events.map((ev, i) =>
          i === 0 ? { ...ev, title: "Sagai & Wedding Celebration" } : ev
        ),
      },
    };
    const editPayload = serializeDraftForBackend(editedDraft, pkgByCode.luxury.limits);
    const sanitizedEdit = backendUtils.sanitizeContentPayload(editPayload.content, sanitizedSave.content);
    assert(sanitizedEdit.ok === true, `Edited sanitize failed: ${sanitizedEdit.error}`);

    const publishedDoc = {
      _id: "65f000000000000000000001",
      slug: "rohan-weds-ananya-qa",
      status: "PUBLISHED",
      templateSlug: sampleTemplate.slug,
      layoutKeySnapshot: sampleTemplate.layoutKey,
      designSnapshot: sampleTemplate.designConfig,
      selectedPackageCode: "luxury",
      paidPackageCode: "luxury",
      publishedAt: new Date().toISOString(),
      content: sanitizedEdit.content,
    };
    const publicPayload = backendUtils.buildPublicInvitationPayload(publishedDoc);
    assert(
      publicPayload.content.events[0].type === "Custom" &&
        publicPayload.content.events[0].title === "Sagai & Wedding Celebration",
      "Published payload preserves edited custom event title with ampersand"
    );

    const legacySerialized = serializeDraftForBackend(
      {
        ...initialDraft,
        content: {
          ...initialDraft.content,
          events: [{ id: "legacy_1", type: "Sagai", title: "", date: "2026-12-10" }],
        },
      },
      pkgByCode.luxury.limits
    );
    assert(
      legacySerialized.content.events[0].type === "Custom" &&
        legacySerialized.content.events[0].title === "Sagai",
      "Legacy non-enum type is safely preserved into title when coerced to Custom"
    );

    pass(
      "persistence_save_reopen_edit_publish",
      "Save, local/DB reopen, edit (with &), publish payload, and legacy migration verified"
    );

    // ------------------------------------------------------------------
    // 3. Render ALL Templates x Supported Package Tiers (Builder, Template Preview & Published)
    // ------------------------------------------------------------------
    const customTestContent = {
      ...normalizedReopen,
      events: [
        {
          id: "evt_custom_main",
          type: "Custom",
          title: "Wedding Celebration",
          date: "2026-12-14",
          time: "7:30 PM",
          venueName: "The Heritage Courtyard",
          manualAddress: "Patna, Bihar",
          dressCode: "Royal Ethnic",
        },
        {
          id: "evt_haldi_std",
          type: "Haldi",
          title: "Morning Haldi Ceremony",
          date: "2026-12-13",
          time: "10:30 AM",
          venueName: "Garden Lawn",
          manualAddress: "Patna, Bihar",
          dressCode: "Sunshine Yellow",
        },
      ],
    };

    let renderCombinations = 0;

    for (const tpl of OFFLINE_PREVIEW_TEMPLATES) {
      const tiers = Array.isArray(tpl.supportedPackages) ? tpl.supportedPackages : ["basic"];

      for (const tier of tiers) {
        for (const isPublished of [false, true]) {
          const html = ReactDOMServer.renderToStaticMarkup(
            React.createElement(InvitationRenderer, {
              template: tpl,
              packageTier: tier,
              content: customTestContent,
              watermark: !isPublished,
              interactiveOpening: false,
              demoShowcase: false,
              showCountdown: tier !== "basic",
              showLoveStory: tier !== "basic",
              allowRsvp: tier === "luxury",
              allowGuestWishes: tier === "luxury",
            })
          );
          const visibleText = stripHtmlTags(html);

          assert(
            html.includes(">Wedding Celebration</h3>"),
            `[${tpl.slug}/${tier}/${isPublished ? "published" : "builder"}] Missing <h3> heading 'Wedding Celebration'`
          );
          assert(
            !/\bcustom\b/i.test(visibleText),
            `[${tpl.slug}/${tier}/${isPublished ? "published" : "builder"}] Literal 'CUSTOM' leaked into rendered text`
          );
          assert(
            visibleText.includes("Haldi") && visibleText.includes("Morning Haldi Ceremony"),
            `[${tpl.slug}/${tier}] Predefined Haldi event missing`
          );
          renderCombinations += 1;
        }

        const tplPreviewHtml = ReactDOMServer.renderToStaticMarkup(
          React.createElement(InvitationRenderer, {
            template: tpl,
            packageTier: tier,
            watermark: true,
            interactiveOpening: false,
            demoShowcase: true,
          })
        );
        const tplPreviewText = stripHtmlTags(tplPreviewHtml);
        assert(
          !/\bcustom\b/i.test(tplPreviewText),
          `[${tpl.slug}/${tier}/template-preview] Literal 'CUSTOM' found in template preview`
        );
        assert(
          tplPreviewText.includes("Haldi"),
          `[${tpl.slug}/${tier}/template-preview] Predefined demo events missing`
        );
        renderCombinations += 1;

        const tplWithCustomSample = {
          ...tpl,
          sampleContent: {
            ...(tpl.sampleContent || {}),
            events: [
              {
                id: "sample_custom_1",
                type: "Custom",
                title: "Wedding Celebration",
                date: "2026-12-14",
                time: "7:30 PM",
                venueName: "Heritage Courtyard",
                dressCode: "Festive Couture",
              },
            ],
          },
        };
        const tplCustomPreviewHtml = ReactDOMServer.renderToStaticMarkup(
          React.createElement(InvitationRenderer, {
            template: tplWithCustomSample,
            packageTier: tier,
            watermark: true,
            interactiveOpening: false,
            demoShowcase: true,
          })
        );
        const tplCustomPreviewText = stripHtmlTags(tplCustomPreviewHtml);
        assert(
          tplCustomPreviewHtml.includes(">Wedding Celebration</h3>"),
          `[${tpl.slug}/${tier}/template-preview-custom] Custom sample event title missing as <h3>`
        );
        assert(
          !/\bcustom\b/i.test(tplCustomPreviewText),
          `[${tpl.slug}/${tier}/template-preview-custom] Literal 'CUSTOM' leaked in template preview`
        );
        renderCombinations += 1;
      }
    }

    pass(
      "all_templates_rendered",
      `Verified ${renderCombinations} renders across all ${OFFLINE_PREVIEW_TEMPLATES.length} templates on this branch, all supported tiers (Basic/Premium/Luxury), builder preview, template preview (default + custom sample), and published views with zero 'CUSTOM' text`
    );

    // ------------------------------------------------------------------
    // 4. Previously Saved Legacy Custom Event Data Rendering
    // ------------------------------------------------------------------
    const legacySavedContent = backendUtils.normalizeInvitationContentForRead({
      brideName: "Ananya",
      groomName: "Rohan",
      weddingDate: "2026-12-14",
      primaryVenue: { venueName: "Palace Lawn", manualAddress: "Jaipur" },
      events: [
        { id: "leg_1", type: "Custom", title: "Baraat Welcome &amp; Swagat", date: "2026-12-14", time: "6:00 PM" },
        { id: "leg_2", type: "custom", title: "Cocktail Soiree", date: "2026-12-13", time: "8:00 PM" },
        { id: "leg_3", type: "Custom", title: "", date: "2026-12-15", time: "11:00 AM" },
      ],
    });

    const legacyHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(InvitationRenderer, {
        template: OFFLINE_PREVIEW_TEMPLATES[OFFLINE_PREVIEW_TEMPLATES.length - 1],
        packageTier: "luxury",
        content: legacySavedContent,
        watermark: false,
        interactiveOpening: false,
        demoShowcase: false,
      })
    );
    const legacyText = stripHtmlTags(legacyHtml);
    assert(
      legacyText.includes("Baraat Welcome & Swagat"),
      "Legacy saved Custom event with HTML-encoded ampersand renders cleanly"
    );
    assert(legacyText.includes("Cocktail Soiree"), "Legacy lowercase 'custom' type renders cleanly");
    assert(!/\bcustom\b/i.test(legacyText), "Legacy saved records never display literal 'CUSTOM'");
    pass("legacy_saved_records", "Previously saved Custom/custom/empty-title records render cleanly without migration");

    // ------------------------------------------------------------------
    // 5. Optional Exporter Check (runs automatically when invitationExporter.js exists)
    // ------------------------------------------------------------------
    const exporterPath = path.join(FRONTEND_DIR, "src", "components", "invites", "invitationExporter.js");
    if (fs.existsSync(exporterPath)) {
      const { renderInvitationToCanvas, buildPdfFromJpegPages } = await vite.ssrLoadModule(
        "/src/components/invites/invitationExporter.js"
      );
      let exportedTemplates = 0;
      for (const tpl of OFFLINE_PREVIEW_TEMPLATES) {
        const capturedTexts = [];
        const restoreDom = installMockCanvasDom(capturedTexts);
        try {
          const tier = tpl.minPackageCode || "luxury";
          const { canvas } = await renderInvitationToCanvas({
            content: customTestContent,
            template: tpl,
            packageTier: tier,
            watermark: false,
          });
          assert(capturedTexts.includes("Wedding Celebration"), `[${tpl.slug}] Export draws 'Wedding Celebration'`);
          const leakedCustom = capturedTexts.filter((txt) => /\bcustom\b/i.test(txt));
          assert(leakedCustom.length === 0, `[${tpl.slug}] Export leaked CUSTOM: ${JSON.stringify(leakedCustom)}`);
          const pdfBytes = buildPdfFromJpegPages([
            { jpegBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), widthPx: canvas.width, heightPx: 1740 },
          ]);
          assert(new TextDecoder().decode(pdfBytes.slice(0, 8)).startsWith("%PDF-1.4"), "Valid PDF header");
          exportedTemplates += 1;
        } finally {
          restoreDom();
        }
      }
      pass("png_pdf_exports", `Verified PNG/PDF export across all ${exportedTemplates} templates with zero 'CUSTOM'`);
    }

    // ------------------------------------------------------------------
    // 6. EN/HI Locale Parity Audit (charu-task en.js & hi.js)
    // ------------------------------------------------------------------
    const enJsPath = path.join(FRONTEND_DIR, "src", "i18n", "locales", "en.js");
    const hiJsPath = path.join(FRONTEND_DIR, "src", "i18n", "locales", "hi.js");
    if (fs.existsSync(enJsPath) && fs.existsSync(hiJsPath)) {
      const { default: enLocale } = await vite.ssrLoadModule("/src/i18n/locales/en.js");
      const { default: hiLocale } = await vite.ssrLoadModule("/src/i18n/locales/hi.js");
      const flatEn = flattenKeys(enLocale);
      const flatHi = flattenKeys(hiLocale);
      const enKeys = Object.keys(flatEn);
      const hiKeys = Object.keys(flatHi);
      const missingInHi = enKeys.filter((k) => !(k in flatHi));
      const missingInEn = hiKeys.filter((k) => !(k in flatEn));
      assert(missingInHi.length === 0, `Missing Hindi locale keys: ${missingInHi.slice(0, 10).join(", ")}`);
      assert(missingInEn.length === 0, `Extra Hindi locale keys not in EN: ${missingInEn.slice(0, 10).join(", ")}`);
      pass(
        "en_hi_locale_parity",
        `EN/HI locale parity 100% (${enKeys.length} EN keys, ${hiKeys.length} HI keys, 0 missing)`
      );
    }

    console.log(
      JSON.stringify(
        {
          suite: "Custom Event Name Display & Persistence Regression Tests",
          overallStatus: "PASS",
          templateCountTested: OFFLINE_PREVIEW_TEMPLATES.length,
          passedCount: checks.length,
          failedCount: 0,
          checks,
        },
        null,
        2
      )
    );
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error("REGRESSION TEST FAILED:", err?.stack || err?.message || err);
  process.exit(1);
});
