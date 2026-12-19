/**
 * Regression test suite for Custom Event Name display & persistence on `main` across:
 * - Shared event display resolver (`eventDisplay.js`)
 * - Builder schema serialization, validation & localStorage persistence (`builderSchema.js`)
 * - Backend sanitization, package validation & read normalization (`Backend/lib/invitationUtils.js`)
 * - Shared InvitationRenderer across ALL 7 templates (each tested ONLY with its supportedPackages tiers)
 *   covering builder preview, template preview (default + custom sample), published views,
 *   Royal Plum Velvet Section 8B dress-code summary & cover customization, and EN/HI locales
 * - PNG & A4 PDF export canvas rendering (`invitationExporter.js`) across ALL 7 templates
 * - Previously saved / legacy invitation records & Save -> Reopen -> Edit -> Publish roundtrip
 *
 * Runs 100% offline with zero DB, Cloudinary, or Razorpay mutations.
 */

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
    DEFAULT_INVITATION_TEMPLATES.length === 7,
    `Expected 7 templates on main, found ${DEFAULT_INVITATION_TEMPLATES.length}`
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
    const { default: i18n } = await vite.ssrLoadModule("/src/i18n/index.js");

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
    const {
      renderInvitationToCanvas,
      exportInvitationPng,
      exportInvitationPdf,
      buildPdfFromJpegPages,
    } = await vite.ssrLoadModule("/src/components/invites/invitationExporter.js");

    assert(
      OFFLINE_PREVIEW_TEMPLATES.length === 7,
      `Expected 7 offline templates, found ${OFFLINE_PREVIEW_TEMPLATES.length}`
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
    assert(customWedding.heading === "Wedding Celebration", "Heading matches custom title");
    assert(customWedding.categoryLabel === "Ceremony", "Category label uses fallback");
    assert(customWedding.summaryLabel === "Wedding Celebration", "Summary label uses custom title");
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

    const customPhraseTitle = resolveEventDisplay(
      { type: "Custom", title: "Custom Cocktail Night" },
      "Ceremony"
    );
    assert(customPhraseTitle.isCustom === true, "Marks 'Custom Cocktail Night' as Custom event");
    assert(
      customPhraseTitle.heading === "Custom Cocktail Night",
      "Preserves custom title containing word 'Custom' ('Custom Cocktail Night')"
    );
    assert(
      customPhraseTitle.categoryLabel === "Ceremony",
      "Uses fallback category label for 'Custom Cocktail Night'"
    );
    assert(
      customPhraseTitle.summaryLabel === "Custom Cocktail Night",
      "Uses exact title in summaryLabel for 'Custom Cocktail Night'"
    );

    const nullEventDisplay = resolveEventDisplay(null, "Ceremony");
    assert(nullEventDisplay.isCustom === false, "null event is not custom");
    assert(nullEventDisplay.heading === "Ceremony", "null event heading falls back to Ceremony");
    assert(nullEventDisplay.categoryLabel === "Ceremony", "null event categoryLabel falls back to Ceremony");
    assert(nullEventDisplay.summaryLabel === "Ceremony", "null event summaryLabel falls back to Ceremony");

    const undefinedEventDisplay = resolveEventDisplay(undefined, "Ceremony");
    assert(undefinedEventDisplay.isCustom === false, "undefined event is not custom");
    assert(undefinedEventDisplay.heading === "Ceremony", "undefined event heading falls back to Ceremony");
    assert(
      undefinedEventDisplay.categoryLabel === "Ceremony",
      "undefined event categoryLabel falls back to Ceremony"
    );
    assert(
      undefinedEventDisplay.summaryLabel === "Ceremony",
      "undefined event summaryLabel falls back to Ceremony"
    );

    const emptyTypeWithTitle = resolveEventDisplay(
      { type: "", title: "Sagai Evening" },
      "Ceremony"
    );
    assert(emptyTypeWithTitle.isCustom === false, "Empty type is not custom");
    assert(emptyTypeWithTitle.heading === "Sagai Evening", "Empty type preserves non-empty title as heading");
    assert(emptyTypeWithTitle.categoryLabel === "Ceremony", "Empty type categoryLabel falls back to Ceremony");
    assert(emptyTypeWithTitle.summaryLabel === "Sagai Evening", "Empty type summaryLabel falls back to title");

    const whitespaceTypeEmptyTitle = resolveEventDisplay({ type: "   ", title: "" }, "Ceremony");
    assert(whitespaceTypeEmptyTitle.isCustom === false, "Whitespace type is not custom");
    assert(whitespaceTypeEmptyTitle.heading === "Ceremony", "Whitespace type + empty title falls back to Ceremony");
    assert(
      whitespaceTypeEmptyTitle.categoryLabel === "Ceremony",
      "Whitespace type categoryLabel falls back to Ceremony"
    );
    assert(
      whitespaceTypeEmptyTitle.summaryLabel === "Ceremony",
      "Whitespace type + empty title summaryLabel falls back to Ceremony"
    );

    const missingTypeAndTitle = resolveEventDisplay({}, "Ceremony");
    assert(missingTypeAndTitle.isCustom === false, "Empty object event is not custom");
    assert(missingTypeAndTitle.heading === "Ceremony", "Missing type & title heading falls back to Ceremony");
    assert(
      missingTypeAndTitle.categoryLabel === "Ceremony",
      "Missing type & title categoryLabel falls back to Ceremony"
    );
    assert(
      missingTypeAndTitle.summaryLabel === "Ceremony",
      "Missing type & title summaryLabel falls back to Ceremony"
    );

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

    pass(
      "shared_resolver_unit",
      "Custom, Custom phrase preservation, null/undefined/missing-type fallbacks, Hindi fallback, and all 5 predefined types verified"
    );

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
    // 3. Render ALL 7 Templates x ONLY Supported Package Tiers
    //    (Builder Preview, Template Preview, Published, Royal Plum Velvet, EN + HI)
    // ------------------------------------------------------------------
    const customTestContent = {
      ...normalizedReopen,
      coverTagline: "Royal Heritage Edition",
      formalInviteLabel: "With Blessings & Joy",
      dressCodeNote: "", // Blank so Section 8B dress-code summary exercises event labels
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
      const supportedTiers = Array.isArray(tpl.supportedPackages) ? tpl.supportedPackages : ["basic"];

      for (const tier of supportedTiers) {
        // 3a. Builder Preview & Published Invitation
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
          if (tpl.layoutKey === "plum-velvet-envelope") {
            assert(
              visibleText.includes("Wedding Celebration: Royal Ethnic"),
              `[${tpl.slug}/${tier}] Section 8B dress-code summary must show 'Wedding Celebration: Royal Ethnic'`
            );
            assert(
              visibleText.includes("Haldi: Sunshine Yellow"),
              `[${tpl.slug}/${tier}] Section 8B dress-code summary must preserve predefined 'Haldi: Sunshine Yellow'`
            );
            assert(
              visibleText.includes("Royal Heritage Edition") &&
                visibleText.includes("With Blessings & Joy"),
              `[${tpl.slug}/${tier}] Royal Plum Velvet custom cover text must remain intact`
            );
          }
          renderCombinations += 1;
        }

        // 3b. Template Preview (default demo + custom sample)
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

    // 3c. Hindi locale rendering across Basic, Premium, and Luxury (Royal Plum Velvet)
    await i18n.changeLanguage("hi");
    try {
      const hiCases = [
        { tpl: OFFLINE_PREVIEW_TEMPLATES[0], tier: "basic" },
        { tpl: OFFLINE_PREVIEW_TEMPLATES[2], tier: "premium" },
        { tpl: OFFLINE_PREVIEW_TEMPLATES[6], tier: "luxury" },
      ];
      for (const { tpl, tier } of hiCases) {
        const hiHtml = ReactDOMServer.renderToStaticMarkup(
          React.createElement(InvitationRenderer, {
            template: tpl,
            packageTier: tier,
            content: customTestContent,
            watermark: false,
            interactiveOpening: false,
            demoShowcase: false,
          })
        );
        const hiText = stripHtmlTags(hiHtml);
        assert(
          hiHtml.includes(">Wedding Celebration</h3>"),
          `[hi/${tpl.slug}/${tier}] Custom title must render as <h3>`
        );
        assert(
          hiText.includes("समारोह"),
          `[hi/${tpl.slug}/${tier}] Localized fallback 'समारोह' must render for Custom eyebrow`
        );
        assert(
          !/\bcustom\b/i.test(hiText),
          `[hi/${tpl.slug}/${tier}] Literal 'CUSTOM' must never appear in Hindi locale`
        );
      }
    } finally {
      await i18n.changeLanguage("en");
    }

    pass(
      "all_7_templates_rendered",
      `Verified ${renderCombinations} EN renders + 3 HI renders across all 7 templates (supported tiers only), Royal Plum Velvet cover customization & Section 8B dress-code summary, builder/template preview & published views with zero 'CUSTOM' text`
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
        { id: "leg_4", title: "Sagai Evening", date: "2026-12-12", time: "7:00 PM" },
        { id: "leg_5", type: "", title: "Welcome Dinner", date: "2026-12-12", time: "8:30 PM" },
      ],
    });
    assert(
      legacySavedContent.events[3].type === "Wedding",
      "Backend read normalizer falls back missing event type to 'Wedding'"
    );
    assert(
      legacySavedContent.events[3].title === "Sagai Evening",
      "Backend read normalizer preserves title when event type is missing"
    );
    assert(
      legacySavedContent.events[4].type === "Wedding",
      "Backend read normalizer falls back empty event type to 'Wedding'"
    );
    assert(
      legacySavedContent.events[4].title === "Welcome Dinner",
      "Backend read normalizer preserves title when event type is empty"
    );

    const legacyHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(InvitationRenderer, {
        template: OFFLINE_PREVIEW_TEMPLATES[6],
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
    // 5. PNG & A4 PDF Export Rendering across ALL 7 Templates
    // ------------------------------------------------------------------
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
        assert(canvas.width === 1200 && canvas.height >= 1500, `[${tpl.slug}] Canvas dimensions valid`);
        assert(
          capturedTexts.includes("Wedding Celebration"),
          `[${tpl.slug}] Export canvas must draw 'Wedding Celebration'`
        );
        assert(
          capturedTexts.some((txt) => txt.includes("CEREMONY  •  2026-12-14  •  7:30 PM")),
          `[${tpl.slug}] Export canvas meta line should show 'CEREMONY  •  2026-12-14  •  7:30 PM'`
        );
        assert(
          capturedTexts.some((txt) => txt.startsWith("HALDI  •")),
          `[${tpl.slug}] Export canvas must preserve predefined 'HALDI'`
        );
        const leakedCustom = capturedTexts.filter((txt) => /\bcustom\b/i.test(txt));
        assert(
          leakedCustom.length === 0,
          `[${tpl.slug}] Export canvas leaked literal CUSTOM: ${JSON.stringify(leakedCustom)}`
        );

        const pngRes = await exportInvitationPng({
          content: customTestContent,
          template: tpl,
          packageTier: tier,
          watermark: false,
          slug: "rohan-weds-ananya-qa",
          coupleTitle: "Rohan & Ananya",
          autoDownload: false,
        });
        assert(
          pngRes.width === 1200 && pngRes.filename.endsWith(".png") && pngRes.blob instanceof Blob,
          `[${tpl.slug}] exportInvitationPng returned valid PNG metadata`
        );

        const pdfRes = await exportInvitationPdf({
          content: customTestContent,
          template: tpl,
          packageTier: tier,
          watermark: false,
          slug: "rohan-weds-ananya-qa",
          coupleTitle: "Rohan & Ananya",
          autoDownload: false,
        });
        assert(
          pdfRes.pageCount >= 1 && pdfRes.filename.endsWith(".pdf") && pdfRes.blob instanceof Blob,
          `[${tpl.slug}] exportInvitationPdf returned valid PDF metadata`
        );

        const pdfBytes = buildPdfFromJpegPages([
          { jpegBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), widthPx: canvas.width, heightPx: 1740 },
        ]);
        const pdfHead = new TextDecoder().decode(pdfBytes.slice(0, 8));
        const pdfTail = new TextDecoder().decode(pdfBytes.slice(-5));
        assert(pdfHead.startsWith("%PDF-1.4"), `[${tpl.slug}] Valid PDF 1.4 header`);
        assert(pdfTail === "%%EOF", `[${tpl.slug}] Valid PDF EOF trailer`);
        exportedTemplates += 1;
      } finally {
        restoreDom();
      }
    }

    pass(
      "png_pdf_exports_all_7_templates",
      `Verified PNG & A4 PDF canvas export rendering across all ${exportedTemplates} templates with zero 'CUSTOM' text`
    );

    console.log(
      JSON.stringify(
        {
          suite: "Custom Event Name Display & Persistence Regression Tests (main)",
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
