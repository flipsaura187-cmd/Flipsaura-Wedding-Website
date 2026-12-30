/**
 * Website-wide SEO regression test suite covering all public routes beyond Bihar 38-district pages.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("1. All specialized category & listing views implement usePageMeta, canonical URLs, JSON-LD, and 38-district internal links", () => {
  const checks = [
    ["frontend/src/components/venue/VenueListingView.jsx", "CollectionPage", "/categories/venues", "BIHAR_DISTRICTS"],
    ["frontend/src/components/homesetup/HomeSetupListingView.jsx", "CollectionPage", "/categories/home-setup-pandal-tent-dj", "BIHAR_DISTRICTS"],
    ["frontend/src/pages/vehicles.jsx", "CollectionPage", "/vehicles", "BIHAR_DISTRICTS"],
    ["frontend/src/pages/category.jsx", "CollectionPage", "/categories/", "BIHAR_DISTRICTS"],
  ];
  for (const [file, schemaType, canonicalPart, internalLinks] of checks) {
    const src = read(file);
    assert.ok(src.includes("usePageMeta("), `${file} must call usePageMeta`);
    assert.ok(src.includes("BreadcrumbList") && src.includes(schemaType), `${file} must emit BreadcrumbList + ${schemaType} JSON-LD`);
    assert.ok(src.includes(canonicalPart), `${file} must set canonical containing ${canonicalPart}`);
    assert.ok(src.includes(internalLinks), `${file} must include Bihar 38-district internal links`);
  }
});

test("2. All dynamic detail pages implement usePageMeta, structured data, canonicals, and noindex on not-found", () => {
  const checks = [
    ["frontend/src/pages/venue-detail.jsx", "EventVenue", "/venue_details/"],
    ["frontend/src/pages/vehicle-detail.jsx", "Service", "/vehicles/"],
    ["frontend/src/pages/blog-detail.jsx", "BlogPosting", "/blogs/"],
    ["frontend/src/pages/event-detail.jsx", "Event", "/events/"],
    ["frontend/src/pages/product.jsx", "BreadcrumbList", "/product/"],
  ];
  for (const [file, schemaType, canonicalPart] of checks) {
    const src = read(file);
    assert.ok(src.includes("usePageMeta("), `${file} must call usePageMeta`);
    assert.ok(src.includes("BreadcrumbList") && src.includes(schemaType), `${file} must emit BreadcrumbList + ${schemaType} JSON-LD`);
    assert.ok(src.includes(canonicalPart), `${file} must set canonical containing ${canonicalPart}`);
    if (file !== "frontend/src/pages/product.jsx") {
      assert.ok(src.includes("noindex: true"), `${file} must set noindex: true on not-found state`);
    }
  }
});

test("3. Public informational, invitation, blog, event, and contact pages emit structured data and canonical URLs", () => {
  const checks = [
    ["frontend/src/pages/invites.jsx", "CreativeWork", "/invites"],
    ["frontend/src/pages/blogs.jsx", "Blog", "/blogs"],
    ["frontend/src/pages/events.jsx", "CollectionPage", "/events"],
    ["frontend/src/pages/contact.jsx", "ContactPage", "/contact"],
  ];
  for (const [file, schemaType, canonicalPart] of checks) {
    const src = read(file);
    assert.ok(src.includes("usePageMeta("), `${file} must call usePageMeta`);
    assert.ok(src.includes("BreadcrumbList") && src.includes(schemaType), `${file} must emit BreadcrumbList + ${schemaType} JSON-LD`);
    assert.ok(src.includes(canonicalPart), `${file} must set canonical containing ${canonicalPart}`);
  }
});

test("4. Technical SEO: duplicate URL redirects, transactional noindex, robots.txt disallow, and Cloudinary preconnect", () => {
  const routesSrc = read("frontend/src/routes/AppRoutes.jsx");
  assert.ok(routesSrc.includes('path="/categories/hotels-stays"'), "Must redirect /categories/hotels-stays");
  assert.ok(routesSrc.includes('path="/categories/home-setup"'), "Must redirect /categories/home-setup");
  assert.ok(routesSrc.includes("/events\\/[^/]+\\/register"), "Must apply noindex to /events/:slug/register");

  const robotsSrc = read("frontend/public/robots.txt");
  assert.ok(robotsSrc.includes("Disallow: /events/*/register"), "robots.txt must disallow /events/*/register");
  assert.ok(robotsSrc.includes("Sitemap: https://www.beplanr.com/sitemap.xml"), "robots.txt must reference static sitemap");
  assert.ok(robotsSrc.includes("Sitemap: https://www.beplanr.com/sitemap-dynamic.xml"), "robots.txt must reference dynamic sitemap");

  const htmlSrc = read("frontend/index.html");
  assert.ok(htmlSrc.includes('rel="preconnect" href="https://res.cloudinary.com"'), "index.html must preconnect to res.cloudinary.com");

  const inviteRendererSrc = read("frontend/src/components/invites/InvitationRenderer.jsx");
  assert.ok(inviteRendererSrc.includes('heroSummaryMode || compact ? "h2" : "h1"'), "InvitationRenderer must use h2 in preview/compact mode to avoid duplicate H1 on /invites");
  const burgundySrc = read("frontend/src/components/invites/cinema/BurgundyBlossomEditorialSuite.jsx");
  assert.ok(burgundySrc.includes("heroSummaryMode || compact ? ("), "BurgundyBlossomEditorialSuite must use h2 in preview/compact mode");
  const vehicleDetailSrc = read("frontend/src/pages/vehicle-detail.jsx");
  assert.ok(vehicleDetailSrc.includes("getSafeOwnerDisplayName") && vehicleDetailSrc.includes("rttyuijkl"), "vehicle-detail.jsx must mask placeholder owner names safely in UI");
});

console.log(`\nWebsite-wide SEO regression tests passed: ${passed}/4`);
