#!/usr/bin/env node
/**
 * Regression Suite: Invitation Builder (INV-01..INV-14) + Website SEO (SEO-01..SEO-11)
 * Strictly read-only static + unit verification.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..", "..");
const FE = path.join(REPO, "frontend");
const BE = path.join(REPO, "Backend");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL  ${name}: ${err?.message || err}`);
    failed++;
  }
}

console.log("Running Invitation Builder + Website SEO Regression Suite...\n");

const invCtrl = fs.readFileSync(path.join(BE, "controllers/invitationController.js"), "utf8");
const seedInv = fs.readFileSync(path.join(BE, "scripts/seedInvitations.js"), "utf8");
const stepCouple = fs.readFileSync(path.join(FE, "src/components/invites/builder/StepCoupleDetails.jsx"), "utf8");
const stepDesign = fs.readFileSync(path.join(FE, "src/components/invites/builder/StepDesignPersonalization.jsx"), "utf8");
const stepPreview = fs.readFileSync(path.join(FE, "src/components/invites/builder/StepPreviewAndPackage.jsx"), "utf8");
const builderSrc = fs.readFileSync(path.join(FE, "src/pages/invite-builder.jsx"), "utf8");
const myInvSrc = fs.readFileSync(path.join(FE, "src/components/invites/MyInvitationsSection.jsx"), "utf8");
const rendererSrc = fs.readFileSync(path.join(FE, "src/components/invites/InvitationRenderer.jsx"), "utf8");
const blossomSrc = fs.readFileSync(path.join(FE, "src/components/invites/cinema/BurgundyBlossomEditorialSuite.jsx"), "utf8");
const exporterSrc = fs.readFileSync(path.join(FE, "src/components/invites/invitationExporter.js"), "utf8");
const schemaSrc = fs.readFileSync(path.join(FE, "src/components/invites/builder/builderSchema.js"), "utf8");
const appRoutesSrc = fs.readFileSync(path.join(FE, "src/routes/AppRoutes.jsx"), "utf8");
const indexHtml = fs.readFileSync(path.join(FE, "index.html"), "utf8");
const robotsTxt = fs.readFileSync(path.join(FE, "public/robots.txt"), "utf8");
const navbarSrc = fs.readFileSync(path.join(FE, "src/components/Navbar.jsx"), "utf8");
const footerSrc = fs.readFileSync(path.join(FE, "src/components/Footer.jsx"), "utf8");
const categorySrc = fs.readFileSync(path.join(FE, "src/pages/category.jsx"), "utf8");
const productSrc = fs.readFileSync(path.join(FE, "src/pages/product.jsx"), "utf8");
const checkoutSrc = fs.readFileSync(path.join(FE, "src/pages/checkout.jsx"), "utf8");
const vehicleDetailSrc = fs.readFileSync(path.join(FE, "src/pages/vehicle-detail.jsx"), "utf8");
const backendIndex = fs.readFileSync(path.join(BE, "index.js"), "utf8");
const sitemapRoute = fs.readFileSync(path.join(BE, "routes/sitemapRoutes.js"), "utf8");
const vercelJson = JSON.parse(fs.readFileSync(path.join(REPO, "vercel.json"), "utf8"));

const eventDisplayMod = await import(pathToFileURL(path.join(FE, "src/components/invites/eventDisplay.js")).href);

// === INVITATION BUILDER ===
test("INV-01: Template 8 colorTheme is accepted in DesignPreferencesSchema and synced via onUpdateDesign", () => {
  assert.ok(invCtrl.includes('colorTheme: z.enum(["burgundy-gold", "cream-blush-botanical"]).optional()'));
  assert.ok(stepCouple.includes("onUpdateDesign({ colorTheme: theme.id })"));
  assert.ok(builderSrc.includes("onUpdateDesign={updateDesignPreferences}"));
});

test("INV-02 & INV-08: Account MyInvitationsSection passes allowDownload/invitationContent/template while preserving Basic allowDownload=false", () => {
  assert.ok(myInvSrc.includes("share-download-btn-"));
  assert.ok(myInvSrc.includes("allowDownload=") && myInvSrc.includes("invitationContent={shareModalInvite.content}"));
  assert.ok(seedInv.includes("allowDownload: false"), "Basic ₹299 entitlement must remain untouched");
});

test("INV-03: WatermarkOverlay respects Template 8 light theme (isDark false on cream-blush-botanical)", () => {
  assert.ok(rendererSrc.includes('blossomColorTheme === "burgundy-gold"'));
});

test("INV-04: Template 8 gates stock demo portraits behind demoShowcase", () => {
  assert.ok(blossomSrc.includes('demoShowcase ? "/images/invites/blossom-atelier/bride-editorial-portrait.jpg" : ""'));
  assert.ok(blossomSrc.includes('demoShowcase ? "/images/invites/blossom-atelier/couple-hero-portrait.jpg" : ""'));
});

test("INV-05: Saved draft hydration splits weddingTime for all templates (not only 7-8)", () => {
  assert.ok(builderSrc.includes('const splitTime = splitSavedTimeRange(serverContent.weddingTime || "");'));
});

test("INV-06: All seedInvitations.js previewImage paths exist in frontend/public", () => {
  const matches = [...seedInv.matchAll(/previewImage:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(matches.length, 8);
  for (const p of matches) {
    assert.ok(!p.includes("/placeholders/"), `Broken placeholder path still in seedInvitations.js: ${p}`);
    assert.ok(fs.existsSync(path.join(FE, "public", p.replace(/^\/+/, ""))), `Missing file: ${p}`);
  }
});

test("INV-07 & INV-11: Published editing locks template switch, desiredSlug, hides Discard Draft, and updates draft.status on verify", () => {
  assert.ok(stepDesign.includes("const disabledSwitch = Boolean(isPublished && !active)"));
  assert.ok(stepPreview.includes("disabled={isPublished}"));
  assert.ok(builderSrc.includes(") : !isPublished ? ("));
  assert.ok(builderSrc.includes('status: "PUBLISHED"'));
});

test("INV-09 & INV-10: Standalone invites hide BeplanrChatWidget, Builder has Full-Screen modal, and Template 8 lightbox shows watermark", () => {
  assert.ok(appRoutesSrc.includes("{!isStandaloneInvite && ("));
  assert.ok(builderSrc.includes("builder-fullscreen-preview-modal"));
  assert.ok(blossomSrc.includes("lightbox-watermark-guard"));
});

test("INV-12: resolveEventDisplay suppresses duplicate categoryLabel and strips literal Custom; exporter respects light Template 8", () => {
  const custom = eventDisplayMod.resolveEventDisplay({ type: "Custom", title: "Sufi Night" });
  assert.equal(custom.heading, "Sufi Night");
  assert.equal(custom.showCategoryLabel, false);
  const dup = eventDisplayMod.resolveEventDisplay({ type: "Wedding", title: "Wedding" });
  assert.equal(dup.showCategoryLabel, false);
  const distinct = eventDisplayMod.resolveEventDisplay({ type: "Wedding", title: "Shubh Vivah" });
  assert.equal(distinct.showCategoryLabel, true);
  assert.ok(exporterSrc.includes('designOverrides?.colorTheme === "burgundy-gold"'));
});

test("INV-13 & INV-14: Cleared optional fields serialize explicitly and unpaid drafts hide RSVPs & Wishes", () => {
  assert.ok(schemaSrc.includes('brideBio: String(content.brideBio || "").slice(0, 320)'));
  assert.ok(schemaSrc.includes('thankYouNote: String(content.thankYouNote || "").slice(0, 320)'));
  const draftSection = myInvSrc.slice(myInvSrc.indexOf("share-preview-draft-"), myInvSrc.indexOf("handleDeleteDraft"));
  assert.ok(!draftSection.includes("setResponsesInvite"), "Unpaid drafts must not render RSVPs & Wishes button");
});

// === WEBSITE SEO ===
test("SEO-01 & SEO-07: usePageMeta, index.html Twitter Cards & Bihar/Patna keywords, and AppRoutes dynamic meta are wired", () => {
  assert.ok(fs.existsSync(path.join(FE, "src/lib/usePageMeta.js")));
  assert.ok(indexHtml.includes('name="twitter:card"') && indexHtml.includes('property="og:site_name"'));
  assert.ok(indexHtml.includes("Patna") && indexHtml.includes("Bihar"));
  assert.ok(appRoutesSrc.includes("applyPageMeta("));
});

test("SEO-02: Dynamic Backend /api/sitemap.xml mounted and robots.txt disallows private routes", () => {
  assert.ok(backendIndex.includes('app.use("/api/sitemap.xml", sitemapRoutes)'));
  assert.ok(sitemapRoute.includes("https://www.beplanr.com") && !sitemapRoute.includes("/admin"));
  assert.ok(robotsTxt.includes("Disallow: /admin") && robotsTxt.includes("Disallow: /cart") && robotsTxt.includes("Disallow: /login"));
});

test("SEO-04 & SEO-05: Canonical www origin unified, NotFoundPage replaces catch-all redirect, and noindex + X-Robots-Tag configured", () => {
  assert.ok(exporterSrc.includes('const CANONICAL_PUBLIC_ORIGIN = "https://www.beplanr.com"'));
  assert.ok(appRoutesSrc.includes("function NotFoundPage()") && appRoutesSrc.includes('element={<NotFoundPage />}'));
  assert.ok(appRoutesSrc.includes("isTransactionalOrPrivate"));
  const hasXRobots = (vercelJson.headers || []).some((h) =>
    (h.headers || []).some((x) => x.key === "X-Robots-Tag" && x.value === "noindex, nofollow")
  );
  assert.ok(hasXRobots, "vercel.json must set X-Robots-Tag: noindex, nofollow on private/auth routes");
});

test("SEO-06, SEO-08, SEO-09, SEO-10, SEO-11: JSON-LD, Navbar slug, Footer headings, Category breadcrumbs/copy, and alt fixes", () => {
  assert.ok(indexHtml.includes('"@type": "Organization"') && indexHtml.includes('"@type": "WebSite"'));
  assert.ok(categorySrc.includes('aria-label="Breadcrumb"') && categorySrc.includes('"@type": "CollectionPage"'));
  assert.ok(productSrc.includes('"@type": "Service"') && productSrc.includes('"@type": "BreadcrumbList"'));
  assert.ok(!navbarSrc.includes("/categories/music-singers") && navbarSrc.includes("/categories/music-dance"));
  assert.ok(!footerSrc.includes("<h4"));
  assert.ok(!checkoutSrc.includes('alt=""'));
  assert.ok(!vehicleDetailSrc.includes("Thumb ${i}"));
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
