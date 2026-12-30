/**
 * Automated SEO regression test suite for all 38 Bihar districts x 15 BEPLANR service categories.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

const frontendSeo = await import(
  pathToFileURL(path.join(repoRoot, "frontend/src/lib/biharSeoData.js")).href
);
const backendSitemapSeo = await import(
  pathToFileURL(path.join(repoRoot, "Backend/lib/biharSeoSitemapData.js")).href
);

const {
  BIHAR_DISTRICTS,
  BIHAR_SEO_SERVICES,
  BIHAR_DIVISIONS,
  DISTRICT_BY_SLUG,
  SERVICE_BY_SLUG,
  formatDistrictWithHq,
  getDistrictSeoMeta,
  getDistrictServiceSeoMeta,
  getDistrictFaqs,
  getDistrictServiceFaqs,
  isItemLocalToDistrict,
  isVerifiedBiharSeoItem,
  resolveBiharServiceSlug,
} = frontendSeo;

const { BIHAR_DISTRICT_SLUGS, BIHAR_SEO_SERVICE_SLUGS } = backendSitemapSeo;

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

test("1. Exactly 38 unique official Bihar districts across all 9 divisions (frontend & backend parity)", () => {
  assert.equal(BIHAR_DISTRICTS.length, 38, "Must cover all 38 Bihar districts");
  assert.equal(BIHAR_DIVISIONS.length, 9, "Must cover all 9 Bihar administrative divisions");
  const slugs = BIHAR_DISTRICTS.map((d) => d.slug);
  assert.equal(new Set(slugs).size, 38, "District slugs must be unique");
  assert.deepEqual(slugs, BIHAR_DISTRICT_SLUGS, "Backend sitemap district slugs must match frontend exactly");

  for (const d of BIHAR_DISTRICTS) {
    assert.ok(BIHAR_DIVISIONS.includes(d.division), `Invalid division for ${d.name}`);
    assert.ok(d.hubs.length >= 2, `${d.name} must list real local hubs`);
    assert.ok(d.nearby.length >= 2, `${d.name} must list nearby districts for internal linking`);
    assert.ok(d.highlight.length >= 40, `${d.name} must have unique regional context`);
  }
});

test("2. All 15 required BEPLANR service categories covered (including Wedding Content Creator)", () => {
  assert.equal(BIHAR_SEO_SERVICES.length, 15, "Expected 15 service categories");
  const slugs = BIHAR_SEO_SERVICES.map((s) => s.slug);
  assert.equal(new Set(slugs).size, 15);
  assert.deepEqual(slugs, BIHAR_SEO_SERVICE_SLUGS, "Backend sitemap service slugs must match frontend exactly");

  const required = [
    "photographer-videographer",
    "wedding-content-creator",
    "mehndi-services",
    "makeup-grooming",
    "planning-decor",
    "venues",
    "hotels",
    "food-catering",
    "music-dance",
    "orchestra-live-band",
    "pandit-priest",
    "transport-car-bus-auto",
    "home-setup-pandal-tent-dj",
    "invites-gifts",
    "virtual-planning",
  ];
  for (const r of required) {
    assert.ok(slugs.includes(r), `Missing required service slug: ${r}`);
  }
});

test("3. Unique SEO titles, meta descriptions, H1s, and canonical URLs across all 38 district + 570 district-service pages (608 total)", () => {
  const titles = new Set();
  const descs = new Set();
  const h1s = new Set();
  const canonicals = new Set();

  for (const d of BIHAR_DISTRICTS) {
    const dm = getDistrictSeoMeta(d);
    assert.ok(dm.title.length >= 35 && dm.title.length <= 90, `Title length check failed for ${d.slug}: ${dm.title}`);
    assert.ok(dm.description.length >= 80 && dm.description.length <= 165, `Desc length check failed for ${d.slug}`);
    assert.ok(dm.canonical === `https://www.beplanr.com/bihar/${d.slug}`);
    assert.ok(getDistrictFaqs(d).length === 3);
    titles.add(dm.title);
    descs.add(dm.description);
    h1s.add(dm.h1);
    canonicals.add(dm.canonical);

    for (const s of BIHAR_SEO_SERVICES) {
      const sm = getDistrictServiceSeoMeta(d, s);
      assert.ok(sm.title.length >= 40 && sm.title.length <= 105, `Service title length check failed for ${d.slug}/${s.slug}`);
      assert.ok(sm.description.length >= 80 && sm.description.length <= 165, `Service desc length check failed for ${d.slug}/${s.slug}`);
      assert.ok(sm.canonical === `https://www.beplanr.com/bihar/${d.slug}/${s.slug}`);
      assert.ok(getDistrictServiceFaqs(d, s).length === 3);
      titles.add(sm.title);
      descs.add(sm.description);
      h1s.add(sm.h1);
      canonicals.add(sm.canonical);
    }
  }

  assert.equal(titles.size, 608, "Every one of the 608 district/service pages must have a unique <title>");
  assert.equal(descs.size, 608, "Every one of the 608 district/service pages must have a unique meta description");
  assert.equal(h1s.size, 608, "Every one of the 608 district/service pages must have a unique <h1>");
  assert.equal(canonicals.size, 608, "Every one of the 608 district/service pages must have a unique canonical URL");
});

test("4. Routes, Footer, Category page internal links, and Dynamic Sitemap are properly wired", () => {
  const routesSrc = fs.readFileSync(path.join(repoRoot, "frontend/src/routes/AppRoutes.jsx"), "utf8");
  assert.ok(routesSrc.includes('path="/bihar-wedding-services"'), "Missing /bihar-wedding-services route");
  assert.ok(routesSrc.includes('path="/bihar/:districtSlug"'), "Missing /bihar/:districtSlug route");
  assert.ok(routesSrc.includes('path="/bihar/:districtSlug/:serviceSlug"'), "Missing /bihar/:districtSlug/:serviceSlug route");

  const footerSrc = fs.readFileSync(path.join(repoRoot, "frontend/src/components/Footer.jsx"), "utf8");
  assert.ok(footerSrc.includes('href="/bihar-wedding-services"'), "Footer must link to /bihar-wedding-services");

  const catSrc = fs.readFileSync(path.join(repoRoot, "frontend/src/pages/category.jsx"), "utf8");
  assert.ok(catSrc.includes("BIHAR_DISTRICTS") && catSrc.includes("/bihar-wedding-services"), "Category page must link to Bihar district pages");

  const sitemapSrc = fs.readFileSync(path.join(repoRoot, "Backend/routes/sitemapRoutes.js"), "utf8");
  assert.ok(sitemapSrc.includes("BIHAR_DISTRICT_SLUGS") && sitemapSrc.includes("BIHAR_SEO_SERVICE_SLUGS"), "Dynamic sitemap must include all 38 Bihar districts and 15 services");
  assert.ok(sitemapSrc.includes("/bihar-wedding-services"), "Dynamic sitemap must include /bihar-wedding-services hub");

  const vehiclesSrc = fs.readFileSync(path.join(repoRoot, "frontend/src/pages/vehicles.jsx"), "utf8");
  assert.ok(vehiclesSrc.includes("BIHAR_DISTRICTS") && vehiclesSrc.includes("transport-car-bus-auto"), "Transportation page must link to all 38 Bihar districts");
  assert.ok(routesSrc.includes('path="/categories/hotels-stays"'), "Non-canonical /categories/hotels-stays must redirect to /categories/hotels");

  const usePageMetaSrc = fs.readFileSync(path.join(repoRoot, "frontend/src/lib/usePageMeta.js"), "utf8");
  assert.ok(
    usePageMetaSrc.includes("Promise.resolve().then(") && usePageMetaSrc.includes("if (!cancelled) applyPageMeta(meta)"),
    "usePageMeta must re-apply child route metadata in a cancellable microtask so parent AppShell cannot clobber /categories/hotels title on client-side navigation"
  );
});

test("5. Bihar SEO QA guards: no duplicate HQ labels, Wedding Content Creator isolated, Jamshedpur/dummy vendors filtered, strict local matching", () => {
  assert.equal(formatDistrictWithHq(DISTRICT_BY_SLUG.patna), "Patna", "Must not duplicate Patna (Patna)");
  assert.equal(formatDistrictWithHq(DISTRICT_BY_SLUG.nalanda), "Nalanda (Bihar Sharif)", "Must preserve distinct HQ for Nalanda");

  const contentCreator = SERVICE_BY_SLUG["wedding-content-creator"];
  assert.equal(contentCreator.apiCategory, "wedding-content-creator", "Wedding Content Creator must not map to photographer-videographer");
  assert.equal(
    isVerifiedBiharSeoItem(
      { title: "Nira Click Studio", city: "Patna", state: "Bihar", price: 102000, category: { slug: "photographer-videographer" } },
      contentCreator
    ),
    false,
    "Photography vendor must not be shown on Wedding Content Creator pages"
  );

  // Reject out-of-state Jamshedpur & dummy/test listings
  assert.equal(
    isVerifiedBiharSeoItem({ title: "sundar enterprises", city: "Jamshedpur", state: "Jharkhand", price: 59000 }),
    false,
    "Out-of-state Jamshedpur vendor must be excluded"
  );
  assert.equal(
    isVerifiedBiharSeoItem({ title: "Mehandi services", city: "Aurangabad", state: "Bihar", price: 1 }),
    false,
    "Dummy Rs. 1 listing must be excluded"
  );
  assert.equal(
    isVerifiedBiharSeoItem({ title: "Golu kumar", city: "Aurangabad", state: "Bihar", price: 100 }),
    false,
    "Dummy Rs. 100 listing must be excluded"
  );
  assert.equal(
    isVerifiedBiharSeoItem({ title: "Muskan Mehandi Studio", city: "Patna", state: "Bihar", price: 3500 }),
    true,
    "Genuine Bihar vendor must be allowed"
  );

  // Strict local district check
  assert.equal(
    isItemLocalToDistrict({ city: "Patna", locality: "Kankarbagh" }, DISTRICT_BY_SLUG.gaya),
    false,
    "Patna vendor must NOT be treated as local to Gaya"
  );
  assert.equal(
    isItemLocalToDistrict({ city: "Patna", locality: "Boring Road" }, DISTRICT_BY_SLUG.darbhanga),
    false,
    "Patna vendor must NOT be treated as local to Darbhanga"
  );
  assert.equal(
    isItemLocalToDistrict({ city: "Bihar Sharif", locality: "Ramchandrapur" }, DISTRICT_BY_SLUG.nalanda),
    true,
    "Bihar Sharif vendor must be treated as local to Nalanda"
  );

  // Shorthand Bihar service aliases resolve to canonical slugs (preventing unintended 404/noindex)
  assert.equal(resolveBiharServiceSlug("photographer"), "photographer-videographer");
  assert.equal(resolveBiharServiceSlug("photography"), "photographer-videographer");
  assert.equal(resolveBiharServiceSlug("mehndi"), "mehndi-services");
  assert.equal(resolveBiharServiceSlug("makeup"), "makeup-grooming");
  assert.equal(resolveBiharServiceSlug("catering"), "food-catering");
  assert.equal(resolveBiharServiceSlug("pandit"), "pandit-priest");
  assert.equal(resolveBiharServiceSlug("transport"), "transport-car-bus-auto");
  assert.equal(resolveBiharServiceSlug("invalid-service-xyz"), null, "Invalid service slugs must still return null for 404/noindex");
});

console.log(`\nBihar 38-District SEO tests passed: ${passed}/5`);
