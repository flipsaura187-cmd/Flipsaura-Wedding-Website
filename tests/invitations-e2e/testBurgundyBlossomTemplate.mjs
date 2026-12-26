import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(REPO, "frontend");
const frontendRequire = createRequire(path.join(FRONTEND_DIR, "package.json"));
const React = frontendRequire("react");
const ReactDOMServer = frontendRequire("react-dom/server");
const toUrl = (p) => pathToFileURL(path.join(REPO, p)).href;

const { createServer } = await import(toUrl("frontend/node_modules/vite/dist/node/index.js"));
const { DEFAULT_INVITATION_TEMPLATES, DEFAULT_INVITATION_PACKAGES } = await import(
  toUrl("Backend/scripts/seedInvitations.js")
);
const backendUtils = await import(toUrl("Backend/lib/invitationUtils.js"));

const vite = await createServer({
  root: FRONTEND_DIR,
  logLevel: "silent",
  server: { middlewareMode: true },
  appType: "custom",
  resolve: { alias: { "@": path.join(FRONTEND_DIR, "src") } },
});

function installMockCanvasDom(capturedTexts) {
  const prevDoc = globalThis.document;
  const prevImg = globalThis.Image;
  const mockCtx = {
    font: "", fillStyle: "", strokeStyle: "", lineWidth: 1,
    globalAlpha: 1, globalCompositeOperation: "source-over",
    textAlign: "left", textBaseline: "alphabetic",
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}, fill() {},
    strokeRect() {}, fillRect() {}, clip() {}, quadraticCurveTo() {}, closePath() {},
    drawImage() {},
    measureText(s) { return { width: String(s || "").length * 10 }; },
    fillText(t) { capturedTexts.push(String(t || "")); },
  };
  globalThis.document = {
    createElement() { return { width: 1200, height: 1500, getContext: () => mockCtx }; },
  };
  globalThis.Image = class MockImage {
    set src(_) { setTimeout(() => this.onerror?.(), 0); }
  };
  return () => { globalThis.document = prevDoc; globalThis.Image = prevImg; };
}

try {
  const { default: i18n } = await vite.ssrLoadModule("/src/i18n/index.js");
  await i18n.changeLanguage("en");

  const { OFFLINE_PREVIEW_TEMPLATES } = await vite.ssrLoadModule("/src/api/invitationFallbackCatalog.js");
  const { createInitialBuilderDraft, serializeDraftForBackend } = await vite.ssrLoadModule(
    "/src/components/invites/builder/builderSchema.js"
  );
  const { default: InvitationRenderer } = await vite.ssrLoadModule(
    "/src/components/invites/InvitationRenderer.jsx"
  );
  const { default: BurgundyBlossomEnvelope3D } = await vite.ssrLoadModule(
    "/src/components/invites/cinema/BurgundyBlossomEnvelope3D.jsx"
  );
  const { default: StepCoupleDetails } = await vite.ssrLoadModule(
    "/src/components/invites/builder/StepCoupleDetails.jsx"
  );
  const { default: StepVenueDetails } = await vite.ssrLoadModule(
    "/src/components/invites/builder/StepVenueDetails.jsx"
  );
  const { default: StepDesignPersonalization } = await vite.ssrLoadModule(
    "/src/components/invites/builder/StepDesignPersonalization.jsx"
  );
  const { default: StepFamilyAndGallery } = await vite.ssrLoadModule(
    "/src/components/invites/builder/StepFamilyAndGallery.jsx"
  );
  const { renderInvitationToCanvas } = await vite.ssrLoadModule(
    "/src/components/invites/invitationExporter.js"
  );

  const checks = [];
  const pass = (name) => checks.push({ name, status: "PASS" });

  // 1. Catalog registration & ₹699 Luxury mapping (seed + fallback)
  assert.equal(DEFAULT_INVITATION_TEMPLATES.length, 8, "Expected 8 templates in seed catalog");
  const seedT8 = DEFAULT_INVITATION_TEMPLATES.find((t) => t.slug === "burgundy-blossom-atelier");
  assert.ok(seedT8, "Template #8 missing from seedInvitations.js");
  assert.equal(seedT8.sortOrder, 8);
  assert.equal(seedT8.layoutKey, "burgundy-blossom-3d");
  assert.equal(seedT8.category, "Luxury");
  assert.deepEqual(seedT8.supportedPackages, ["luxury"]);
  assert.equal(seedT8.minPackageCode, "luxury");
  const luxuryPkg = DEFAULT_INVITATION_PACKAGES.find((p) => p.code === "luxury");
  assert.equal(luxuryPkg.priceInr, 699);

  const fbT8 = OFFLINE_PREVIEW_TEMPLATES.find((t) => t.slug === "burgundy-blossom-atelier");
  assert.ok(fbT8, "Template #8 missing from fallback catalog");
  pass("catalog_registration_and_699_luxury");

  // 2. Dynamic builder content & schema parity with Template 7
  const dynamicContent = {
    brideName: "Anvi",
    groomName: "Kabir",
    headerBlessing: "With Joyful Blessings",
    weddingDate: "2027-04-18",
    weddingTime: "7:00 PM",
    coverHeadline: "Join Our Royal Celebration",
    familyDetails: {
      brideParents: "Mrs. Meera & Mr. Arjun Kapoor",
      brideFamilyNote: "Warm welcomes from the bride's side",
      groomParents: "Mrs. Rekha & Mr. Vikram Singh",
      groomFamilyNote: "Blessings from the groom's side",
    },
    events: [
      { id: "e1", type: "Custom", title: "Blossom Sangeet Night", date: "2027-04-17", time: "7:00 PM", venueName: "Rose Courtyard", dressCode: "Blush & Gold" },
      { id: "e2", type: "Wedding", title: "Royal Varmala", date: "2027-04-18", time: "7:00 PM", venueName: "Grand Pavilion", dressCode: "Burgundy Couture" },
    ],
    primaryVenue: { venueName: "Lotus Heritage Estate", manualAddress: "Udaipur, Rajasthan" },
    dressCodeNote: "Burgundy, Cream & Antique Gold",
    specialNotes: "Valet parking from 5:30 PM.",
    thankYouNote: "Grateful for your love and blessings.",
  };

  const draft = createInitialBuilderDraft(fbT8, "luxury");
  assert.equal(draft.designPreferences.showDressCode, true);
  assert.equal(draft.designPreferences.showHospitality, true);
  assert.equal(draft.designPreferences.familyDisplayOrder, "groom-first");
  draft.designPreferences.familyDisplayOrder = "bride-first";
  draft.designPreferences.showHospitality = false;
  draft.content.dressCodeNote = "";
  draft.content.specialNotes = "";
  const serialized = serializeDraftForBackend(draft, { allowLoveStory: true });
  assert.equal(serialized.content.dressCodeNote, "");
  assert.equal(serialized.content.specialNotes, "");
  assert.equal(serialized.designPreferences.familyDisplayOrder, "bride-first");
  assert.equal(serialized.designPreferences.showHospitality, false);
  const sanitizedPrefs = backendUtils.sanitizeDesignPreferences(serialized.designPreferences);
  assert.equal(sanitizedPrefs.familyDisplayOrder, "bride-first");
  assert.equal(sanitizedPrefs.showHospitality, false);
  pass("builder_schema_and_backend_prefs_parity");

  // 3. Beginning 3D Experience (BurgundyBlossomEnvelope3D) + transparent Ganesha PNG
  const envHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(BurgundyBlossomEnvelope3D, {
      groomName: "Kabir",
      brideName: "Anvi",
      monogram: "K & A",
      headerBlessing: "With Joyful Blessings",
      phase: "closed",
    })
  );
  assert.ok(envHtml.includes('data-testid="burgundy-blossom-3d-stage"'));
  assert.ok(envHtml.includes('data-testid="blossom-envelope-ganesha"'));
  assert.ok(envHtml.includes("/images/invites/royal-plum-ganesha.png"));
  assert.ok(envHtml.includes('data-testid="blossom-envelope-seal-btn"'));
  assert.ok(envHtml.includes("Kabir") && envHtml.includes("Anvi"));
  pass("beginning_3d_envelope_and_ganesha");

  // 4. Opened Invitation: Hero Ganesha + Middle 3D Interlude + End 3D Closing + Bride-First + Auto-Hide
  const openedHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(InvitationRenderer, {
      template: fbT8,
      packageTier: "luxury",
      content: dynamicContent,
      designOverrides: { familyDisplayOrder: "bride-first", showDressCode: true, showHospitality: true },
      watermark: true,
      watermarkLabel: "UNPAID PREVIEW",
      interactiveOpening: false,
    })
  );
  assert.ok(openedHtml.includes('data-testid="plum-hero-ganesha"'), "Hero Ganesha missing");
  assert.ok(openedHtml.includes("/images/invites/royal-plum-ganesha.png"));
  assert.ok(openedHtml.includes('data-testid="burgundy-blossom-middle-3d"'), "Middle 3D keepsake missing");
  assert.ok(openedHtml.includes('data-testid="invitation-thank-you-footer"'), "Closing 3D footer missing");
  assert.ok(openedHtml.includes("Blossom Sangeet Night"), "Custom event title missing");
  assert.ok(!/\bCUSTOM\b/.test(openedHtml.replace(/<[^>]+>/g, " ")), "Literal CUSTOM leaked");
  assert.ok(
    openedHtml.indexOf("Mrs. Meera &amp; Mr. Arjun Kapoor") <
      openedHtml.indexOf("Mrs. Rekha &amp; Mr. Vikram Singh"),
    "Bride family must render before Groom family"
  );
  assert.ok(openedHtml.includes('data-testid="invitation-watermark-overlay"'), "Watermark missing on unpaid");
  pass("opened_3d_middle_end_custom_event_family_order");

  // 5. Empty Dress Code & Hidden Hospitality -> event dress codes hidden & zero empty Section 8B
  const emptyHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(InvitationRenderer, {
      template: fbT8,
      packageTier: "luxury",
      content: { ...dynamicContent, dressCodeNote: "" },
      designOverrides: { showDressCode: true, showHospitality: false },
      watermark: false,
      interactiveOpening: false,
    })
  );
  assert.equal(emptyHtml.includes('data-testid="dress-code-notes-section"'), false, "Empty Section 8B must unmount");
  assert.equal(emptyHtml.includes("Blush &amp; Gold"), false, "Event-wise dress code must hide when main empty");
  assert.equal(emptyHtml.includes("Valet parking from 5:30 PM."), false, "Hidden hospitality must not render");
  assert.equal(emptyHtml.includes('data-testid="invitation-watermark-overlay"'), false, "Paid invite must not show watermark");
  pass("dress_code_and_hospitality_zero_empty_space");

  // 6. Templates 1–7 remain untouched (no Middle 3D keepsake leaked)
  const otherTemplates = OFFLINE_PREVIEW_TEMPLATES.filter((t) => t.slug !== "burgundy-blossom-atelier");
  assert.equal(otherTemplates.length, 7);
  for (const tpl of otherTemplates) {
    const tier = tpl.supportedPackages?.[tpl.supportedPackages.length - 1] || "basic";
    const h = ReactDOMServer.renderToStaticMarkup(
      React.createElement(InvitationRenderer, {
        template: tpl,
        packageTier: tier,
        content: dynamicContent,
        watermark: false,
        interactiveOpening: false,
      })
    );
    assert.equal(h.includes('data-testid="burgundy-blossom-middle-3d"'), false, `Middle 3D leaked to ${tpl.slug}`);
  }
  pass("templates_1_to_7_untouched");

  // 7. Exporter static rendering (PNG/PDF canvas) respects bride-first & hidden dress code
  const texts = [];
  const restore = installMockCanvasDom(texts);
  try {
    await renderInvitationToCanvas({
      content: { ...dynamicContent, dressCodeNote: "" },
      template: fbT8,
      designOverrides: { familyDisplayOrder: "bride-first", showHospitality: false },
      packageTier: "luxury",
      watermark: false,
    });
  } finally {
    restore();
  }
  assert.ok(texts.indexOf("BRIDE'S FAMILY") >= 0 && texts.indexOf("GROOM'S FAMILY") > texts.indexOf("BRIDE'S FAMILY"));
  assert.equal(texts.some((t) => t.includes("Blush & Gold")), false);
  assert.equal(texts.some((t) => t.includes("Valet parking")), false);
  assert.equal(texts.some((t) => t.includes("Blossom Sangeet Night")), true);
  pass("exporter_static_rendering");

  // 8. Template 8 exposes exactly 3 photo upload options (Bride, Groom, Gallery) & hides Venue/Cover; Templates 1-7 keep all 5
  const mockLimits = { allowPortraitPhotos: true, allowVenuePhoto: true, allowPhotoCrop: true, allowLoveStory: true, maxGalleryPhotos: 20 };
  const t8CoupleHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepCoupleDetails, { content: draft.content, layoutKey: "burgundy-blossom-3d", pkgLimits: mockLimits, onUpdateContent: () => {} })
  );
  const t8VenueHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepVenueDetails, { draft, pkgLimits: mockLimits, isBurgundyBlossom: true, onUpdateContent: () => {}, onUpdateDraftMeta: () => {} })
  );
  const t8DesignHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepDesignPersonalization, { draft, templates: OFFLINE_PREVIEW_TEMPLATES, pkgLimits: mockLimits, isBurgundyBlossom: true, isPlumVelvet: true, onUpdateDesign: () => {}, onUpdateContent: () => {} })
  );
  const t8FamilyHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepFamilyAndGallery, { content: draft.content, pkgLimits: mockLimits, isBurgundyBlossom: true, isPlumVelvet: true, designPreferences: draft.designPreferences, onUpdateContent: () => {}, onUpdateDesign: () => {} })
  );
  assert.ok(t8CoupleHtml.includes('data-testid="bride-photo-uploader"'), "T8 Bride portrait uploader missing");
  assert.ok(t8CoupleHtml.includes('data-testid="groom-photo-uploader"'), "T8 Groom portrait uploader missing");
  assert.equal(t8VenueHtml.includes('data-testid="venue-photo-uploader"'), false, "T8 must hide venue photo uploader");
  assert.equal(t8DesignHtml.includes('data-testid="cover-photo-uploader"'), false, "T8 must hide cover photo uploader");
  assert.ok(t8FamilyHtml.includes('type="file"'), "T8 Couple photo gallery uploader missing");

  // Confirm Template 7 still renders venue & cover uploaders untouched
  const t7VenueHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepVenueDetails, { draft, pkgLimits: mockLimits, isBurgundyBlossom: false, onUpdateContent: () => {}, onUpdateDraftMeta: () => {} })
  );
  const t7DesignHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StepDesignPersonalization, { draft, templates: OFFLINE_PREVIEW_TEMPLATES, pkgLimits: mockLimits, isBurgundyBlossom: false, isPlumVelvet: true, onUpdateDesign: () => {}, onUpdateContent: () => {} })
  );
  assert.ok(t7VenueHtml.includes('data-testid="venue-photo-uploader"'), "T7 venue photo uploader must remain intact");
  assert.ok(t7DesignHtml.includes('data-testid="cover-photo-uploader"'), "T7 cover photo uploader must remain intact");

  // Backward compatibility: legacy saved coverImageUrl & venuePhoto do not crash Template 8,
  // and separate Venue Photo / Cover Photo containers are completely omitted from Template 8 rendering
  const legacySavedHtml = ReactDOMServer.renderToStaticMarkup(
    React.createElement(InvitationRenderer, {
      template: fbT8,
      packageTier: "luxury",
      content: {
        ...dynamicContent,
        coverImageUrl: "https://res.cloudinary.com/demo/image/upload/legacy-cover.jpg",
        venuePhoto: { url: "https://res.cloudinary.com/demo/image/upload/legacy-venue.jpg", focalX: 50, focalY: 50, zoom: 1 },
        bridePhoto: { url: "https://res.cloudinary.com/demo/image/upload/test-bride.jpg", focalX: 50, focalY: 50, zoom: 1 },
        groomPhoto: { url: "https://res.cloudinary.com/demo/image/upload/test-groom.jpg", focalX: 50, focalY: 50, zoom: 1 },
        gallery: [{ url: "https://res.cloudinary.com/demo/image/upload/test-gallery-1.jpg", caption: "First Moment", category: "couple" }],
      },
      watermark: false,
      interactiveOpening: false,
    })
  );
  assert.equal(legacySavedHtml.includes("legacy-venue.jpg"), false, "Template 8 must not render Venue Photo");
  assert.equal(legacySavedHtml.includes("legacy-cover.jpg"), false, "Template 8 must not render separate Cover Photo");
  assert.equal(legacySavedHtml.includes('data-testid="blossom-together-feature"'), false, "Duplicate Together/Cover block must be removed");
  assert.ok(legacySavedHtml.includes("test-bride.jpg"), "Template 8 Bride Portrait must render");
  assert.ok(legacySavedHtml.includes("test-groom.jpg"), "Template 8 Groom Portrait must render");
  assert.ok(legacySavedHtml.includes("test-gallery-1.jpg"), "Template 8 Couple Photo Gallery must render");
  assert.ok(legacySavedHtml.includes("Lotus Heritage Estate"), "Template 8 Venue text details must remain intact");
  pass("template8_3_photo_uploads_and_t7_isolation");

  console.log(JSON.stringify({
    suite: "Template #8 (Burgundy Blossom Atelier) Verification",
    overallStatus: "PASS",
    passedCount: checks.length,
    failedCount: 0,
    checks,
  }, null, 2));
} finally {
  await vite.close();
}
