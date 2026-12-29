import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../..");
const frontendPublic = path.join(repoRoot, "frontend/public");
const frontendSrc = path.join(repoRoot, "frontend/src");

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error("  ", err?.message || err);
    failed++;
  }
}

runTest("BUG-007: planning-decor.jpg exists, is distinct from home-setup.jpg, and is optimized (<350KB)", () => {
  const p = path.join(frontendPublic, "images/categories/planning-decor.jpg");
  const h = path.join(frontendPublic, "images/categories/home-setup.jpg");
  assert.ok(fs.existsSync(p), "planning-decor.jpg must exist");
  const size = fs.statSync(p).size;
  assert.ok(size > 10000 && size < 350000, `Unexpected size: ${size} bytes`);
  const hash1 = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
  const hash2 = crypto.createHash("sha256").update(fs.readFileSync(h)).digest("hex");
  assert.notEqual(hash1, hash2, "planning-decor.jpg must not be a binary duplicate of home-setup.jpg");
  assert.equal(fs.existsSync(path.join(frontendPublic, "images/categories/.jpg")), false, "Orphaned categories/.jpg must be removed");
});

runTest("BUG-009: AboutPage renders HomePage and scrolls to #about without redirecting away", () => {
  const aboutSrc = fs.readFileSync(path.join(frontendSrc, "pages/about.jsx"), "utf8");
  assert.ok(aboutSrc.includes('document.getElementById("about")'), "AboutPage must scroll to #about");
  assert.ok(aboutSrc.includes("ResizeObserver") && aboutSrc.includes("stopFollowing"), "AboutPage must re-align #about during async content expansion and stop on user scroll");
  assert.ok(!aboutSrc.includes('navigate("/admin/dashboard"'), "AboutPage must not redirect away from /about");
  assert.ok(!aboutSrc.includes('navigate("/", { replace: true })'), "AboutPage must not redirect /about to /");

  const appRoutesSrc = fs.readFileSync(path.join(frontendSrc, "routes/AppRoutes.jsx"), "utf8");
  assert.ok(appRoutesSrc.includes('pathname !== "/about"'), "AppRoutes must not reset scroll to 0 on /about");

  const homeSrc = fs.readFileSync(path.join(frontendSrc, "pages/home.jsx"), "utf8");
  assert.ok(homeSrc.includes('id="about"') && homeSrc.includes("scroll-mt-24"), "Home #about section must have scroll-mt-24");
});

runTest("BUG-010: Updated locales and pages use Beplanr branding and contact@beplanr.com", () => {
  const checkedFiles = [
    "i18n/locales/en/auth.json",
    "i18n/locales/en/dashboard.json",
    "i18n/locales/en/listings.json",
    "i18n/locales/en/marketplace.json",
    "i18n/locales/en/pages.json",
    "i18n/locales/hi/auth.json",
    "i18n/locales/hi/dashboard.json",
    "i18n/locales/hi/listings.json",
    "i18n/locales/hi/marketplace.json",
    "i18n/locales/hi/pages.json",
    "pages/blogs.jsx",
    "pages/events.jsx",
    "pages/event-detail.jsx",
    "pages/event-success.jsx",
    "pages/admin/event-form.jsx",
    "components/admin/BlogForm.jsx",
    "components/admin/AdminHomeSetupFormModal.jsx",
    "components/admin/AdminMehandiFormModal.jsx",
    "components/admin/AdminPhotographyFormModal.jsx",
    "components/admin/AdminPlanningDecorFormModal.jsx",
    "components/admin/AdminVenueDetailsModal.jsx",
  ];

  for (const rel of checkedFiles) {
    const src = fs.readFileSync(path.join(frontendSrc, rel), "utf8");
    const badLines = src
      .split("\n")
      .filter((l) => /flipsaura/i.test(l) && !/cloudinary|flipsaura\/|flipsaura_/i.test(l));
    assert.equal(badLines.length, 0, `${rel} still contains legacy FlipsAura branding: ${badLines[0] || ""}`);
  }

  const eventFormSrc = fs.readFileSync(path.join(frontendSrc, "pages/admin/event-form.jsx"), "utf8");
  assert.ok(eventFormSrc.includes("contact@beplanr.com"), "event-form.jsx must default to contact@beplanr.com");
});

runTest("BUG-011: Vite manualChunks splits firebase/i18n/capacitor/locales and optimized JPEGs are under 700KB", () => {
  const viteCfg = fs.readFileSync(path.join(repoRoot, "frontend/vite.config.js"), "utf8");
  assert.ok(viteCfg.includes('"firebase"') && viteCfg.includes('"i18n"') && viteCfg.includes('"locales-en"'), "vite.config.js must split heavy vendor and locale chunks");

  const imgCheck = [
    "images/categories/orchestra.jpg",
    "images/categories/home-setup.jpg",
    "images/categories/planning-decor.jpg",
    "images/categories/transport.jpg",
    "images/hero/beplanr-goes-live-bihar.webp",
    "images/hero/beplanr-goes-live-bihar.jpg",
    "images/hero/beplanr-bihar-wedding-celebration.webp",
    "images/hero/beplanr-bihar-wedding-celebration.jpg",
    "images/hero/Beplanr_Shaadi_Hai_2x1.webp",
  ];
  for (const rel of imgCheck) {
    const full = path.join(frontendPublic, rel);
    assert.ok(fs.existsSync(full), `${rel} must exist`);
    const size = fs.statSync(full).size;
    assert.ok(size < 400000, `${rel} should be <400KB after optimization (got ${size})`);
  }

  const i18nSrc = fs.readFileSync(path.join(frontendSrc, "i18n/index.js"), "utf8");
  assert.ok(!i18nSrc.includes('import hiCommon from'), "Hindi locales must not be statically imported at startup");
  assert.ok(i18nSrc.includes('import("./locales/hi/common.json")'), "Hindi locales must be dynamically imported on demand");

  const appRoutesSrc = fs.readFileSync(path.join(frontendSrc, "routes/AppRoutes.jsx"), "utf8");
  assert.ok(appRoutesSrc.includes('lazyWithRetry(() => import("@/components/chat/BeplanrChatWidget"))'), "BeplanrChatWidget must be lazy-loaded");

  const homeSrc = fs.readFileSync(path.join(frontendSrc, "pages/home.jsx"), "utf8");
  assert.ok(!homeSrc.includes("/images/categories/home-setup.webp"), "Broken home-setup.webp fallback must be replaced with .jpg");

  const itemCardSrc = fs.readFileSync(path.join(frontendSrc, "components/ItemCard.jsx"), "utf8");
  assert.ok(itemCardSrc.includes("filterAuthenticVendorImages") && itemCardSrc.includes("category-neutral-placeholder"), "ItemCard must filter generic/blocked images and render neutral placeholder");
  assert.ok(itemCardSrc.includes("card-top-badges") && itemCardSrc.includes("hasDoubleTopBadges"), "ItemCard must handle double top-left badges cleanly on mobile");
  assert.ok(!itemCardSrc.includes("/images/categories/venues.webp"), "ItemCard must not hardcode venues.webp for all categories");

  const productSrc = fs.readFileSync(path.join(frontendSrc, "pages/product.jsx"), "utf8");
  assert.ok(productSrc.includes("filterAuthenticVendorImages") && productSrc.includes("detail-neutral-placeholder"), "Product detail hero gallery must filter generic/blocked images and show neutral placeholder");
  assert.ok(!productSrc.includes("/images/categories/venues.webp"), "Product detail gallery must not fall back to hardcoded venues.webp");

  const heroSrc = fs.readFileSync(path.join(frontendSrc, "components/Hero.jsx"), "utf8");
  assert.ok(heroSrc.includes("loadedSlides"), "HeroSlideshow must defer downloading non-active slides on initial load");
});

runTest("BUG-012: Fixed content images have non-empty meaningful alt attributes", () => {
  const targets = [
    "pages/admin/events.jsx",
    "components/ItemForm.jsx",
    "components/MehandiOverviewSection.jsx",
    "components/PhotographyOverviewSection.jsx",
    "components/admin/AdminMehandiFormModal.jsx",
    "components/admin/AdminPhotographyFormModal.jsx",
  ];
  for (const rel of targets) {
    const src = fs.readFileSync(path.join(frontendSrc, rel), "utf8");
    const imgs = src.match(/<img\b[\s\S]*?\/>/g) || [];
    for (const tag of imgs) {
      if (tag.includes('aria-hidden="true"')) continue;
      assert.ok(/\balt\s*=/.test(tag) && !/\balt\s*=\s*""/.test(tag), `${rel} still has empty/missing alt: ${tag.slice(0, 80)}`);
    }
  }
});

runTest("BUG-013: All 8 invitationFallbackCatalog previewImage paths exist in frontend/public", () => {
  const catalogSrc = fs.readFileSync(path.join(frontendSrc, "api/invitationFallbackCatalog.js"), "utf8");
  const matches = [...catalogSrc.matchAll(/previewImage:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(matches.length, 8, `Expected 8 template previewImage entries, found ${matches.length}`);
  for (const imgPath of matches) {
    assert.ok(!imgPath.includes("/placeholders/"), `Placeholder path still present: ${imgPath}`);
    const full = path.join(frontendPublic, imgPath.replace(/^\/+/, ""));
    assert.ok(fs.existsSync(full), `Missing invitation fallback asset: ${imgPath}`);
  }
});

const { pathToFileURL } = await import("node:url");
const fallbackMod = await import(pathToFileURL(path.join(frontendSrc, "lib/categoryFallback.js")).href);

runTest("SMOKE-FIX: filterAuthenticVendorImages skips WeddingWire & generic URLs across 1, 5, and 12+ URL arrays while preserving authentic photos", () => {
  const { isBlockedExternalImage, filterAuthenticVendorImages } = fallbackMod;

  assert.equal(isBlockedExternalImage("https://cdn0.weddingwire.in/vendor/5053/3_2/960/jpg/a.webp"), true);
  assert.equal(isBlockedExternalImage("https://cdn1.weddingwire.com/photo.jpg"), true);
  assert.equal(isBlockedExternalImage("https://res.cloudinary.com/dvvpsnea0/image/upload/v1/flipsaura/photography/real.jpg"), false);
  assert.equal(isBlockedExternalImage("/images/categories/photography.jpg"), false);

  // 1 URL (blocked)
  assert.deepEqual(filterAuthenticVendorImages(["https://cdn0.weddingwire.in/vendor/1.webp"]), []);
  // 5 URLs (blocked + generic)
  assert.deepEqual(
    filterAuthenticVendorImages([
      "/images/categories/photography.jpg",
      "https://cdn0.weddingwire.in/vendor/1.webp",
      "https://cdn0.weddingwire.in/vendor/2.webp",
      "https://cdn0.weddingwire.in/vendor/3.webp",
      "https://res.cloudinary.com/dvvpsnea0/image/upload/v1/flipsaura/categories/category_mehndi-services.png",
    ]),
    []
  );
  // 12 URLs (11 blocked + 1 authentic working Cloudinary URL)
  const twelve = Array.from({ length: 11 }, (_, i) => `https://cdn0.weddingwire.in/vendor/img_${i}.webp`);
  const realUrl = "https://res.cloudinary.com/dvvpsnea0/image/upload/v1/flipsaura/photography/authentic_portfolio.jpg";
  twelve.push(realUrl);
  assert.deepEqual(filterAuthenticVendorImages(twelve), [realUrl]);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
