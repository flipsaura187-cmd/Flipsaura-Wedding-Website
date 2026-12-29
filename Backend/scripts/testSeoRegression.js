#!/usr/bin/env node
/**
 * BUG-004 Regression Test Suite: SEO (robots.txt, sitemap.xml, canonical, OG, homepage H1)
 *
 * Read-only static + optional live verification. Never modifies data or calls destructive APIs.
 *
 * Usage:
 *   node scripts/testSeoRegression.js
 *   node scripts/testSeoRegression.js --live=https://www.beplanr.com
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(REPO_ROOT, "frontend");
const CANONICAL_ORIGIN = "https://www.beplanr.com";
const EXPECTED_SITEMAP_URLS = [
  `${CANONICAL_ORIGIN}/`,
  `${CANONICAL_ORIGIN}/events`,
  `${CANONICAL_ORIGIN}/blogs`,
  `${CANONICAL_ORIGIN}/contact`,
];

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function run() {
  console.log("Running BUG-004 SEO Regression Suite...\n");

  const robotsTxt = fs.readFileSync(path.join(FRONTEND_DIR, "public", "robots.txt"), "utf8");
  const sitemapXml = fs.readFileSync(path.join(FRONTEND_DIR, "public", "sitemap.xml"), "utf8");
  const indexHtml = fs.readFileSync(path.join(FRONTEND_DIR, "index.html"), "utf8");
  const appRoutesSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "routes", "AppRoutes.jsx"), "utf8");
  const homeSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "pages", "home.jsx"), "utf8");
  const heroSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "components", "Hero.jsx"), "utf8");

  await test("robots.txt points to https://www.beplanr.com/sitemap.xml with zero flipsaura.com references", () => {
    assert.ok(robotsTxt.includes("User-agent: *"), "Missing User-agent: *");
    assert.ok(robotsTxt.includes("Allow: /"), "Missing Allow: /");
    assert.ok(
      robotsTxt.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`),
      "robots.txt must reference https://www.beplanr.com/sitemap.xml"
    );
    assert.equal(/flipsaura\.com/i.test(robotsTxt), false, "robots.txt must not reference flipsaura.com");
  });

  await test("sitemap.xml is valid XML with exactly the 4 approved routes and zero flipsaura.com URLs", () => {
    assert.ok(sitemapXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), "Missing XML declaration");
    assert.ok(
      sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'),
      "Missing sitemap urlset root"
    );
    assert.ok(sitemapXml.trim().endsWith("</urlset>"), "Missing closing </urlset>");
    assert.equal(/flipsaura\.com/i.test(sitemapXml), false, "sitemap.xml must not reference flipsaura.com");

    const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    assert.deepEqual(locs, EXPECTED_SITEMAP_URLS, "sitemap.xml must contain exactly the 4 approved www.beplanr.com URLs");

    const urlOpenCount = (sitemapXml.match(/<url>/g) || []).length;
    const urlCloseCount = (sitemapXml.match(/<\/url>/g) || []).length;
    assert.equal(urlOpenCount, 4, "Expected 4 <url> opening tags");
    assert.equal(urlCloseCount, 4, "Expected 4 </url> closing tags");
  });

  await test("All 4 sitemap.xml routes exist in frontend/src/routes/AppRoutes.jsx", () => {
    for (const fullUrl of EXPECTED_SITEMAP_URLS) {
      const routePath = new URL(fullUrl).pathname;
      assert.ok(
        appRoutesSrc.includes(`path="${routePath}"`),
        `Route ${routePath} from sitemap.xml not found in AppRoutes.jsx`
      );
    }
  });

  await test("frontend/index.html uses https://www.beplanr.com for canonical, og:url, and og:image", () => {
    assert.ok(
      indexHtml.includes(`<link rel="canonical" href="${CANONICAL_ORIGIN}/" />`),
      "index.html canonical must be https://www.beplanr.com/"
    );
    assert.ok(
      indexHtml.includes(`<meta property="og:url" content="${CANONICAL_ORIGIN}/" />`),
      "index.html og:url must be https://www.beplanr.com/"
    );
    assert.ok(
      indexHtml.includes(`<meta property="og:image" content="${CANONICAL_ORIGIN}/Beplanr_logo_full_transparent.png" />`),
      "index.html og:image must use https://www.beplanr.com/"
    );
    assert.equal(/flipsaura\.com/i.test(indexHtml), false, "index.html must not reference flipsaura.com");
    assert.ok(
      fs.existsSync(path.join(FRONTEND_DIR, "public", "Beplanr_logo_full_transparent.png")),
      "og:image asset must exist in frontend/public/"
    );
  });

  await test("AppRoutes.jsx updates link[rel='canonical'] dynamically for public routes and skips admin/vendor/preview", () => {
    assert.ok(appRoutesSrc.includes('pathname.startsWith("/admin")'), "Must skip /admin routes");
    assert.ok(appRoutesSrc.includes('pathname.startsWith("/vendor")'), "Must skip /vendor routes");
    assert.ok(appRoutesSrc.includes('pathname.startsWith("/preview/")'), "Must skip /preview/ routes");
    assert.ok(
      appRoutesSrc.includes("`https://www.beplanr.com${normalizedPath}`"),
      "Must set canonical href to https://www.beplanr.com${normalizedPath}"
    );
    assert.ok(appRoutesSrc.includes('document.querySelector(\'link[rel="canonical"]\')'), "Must query existing canonical link");
  });

  await test("Homepage renders exactly one sr-only <h1> and Hero.jsx renders zero <h1> tags", () => {
    const homeH1s = homeSrc.match(/<h1\b[^>]*>/gi) || [];
    const heroH1s = heroSrc.match(/<h1\b[^>]*>/gi) || [];
    assert.equal(homeH1s.length, 1, `Expected exactly 1 <h1> in home.jsx, found ${homeH1s.length}`);
    assert.equal(heroH1s.length, 0, `Expected 0 <h1> in Hero.jsx, found ${heroH1s.length}`);
    assert.ok(homeH1s[0].includes('className="sr-only"'), "Homepage H1 must use sr-only to preserve visual layout");
    assert.ok(
      homeSrc.includes("Beplanr — Wedding Venues, Decor &amp; Event Planning"),
      "Homepage H1 text must match approved title"
    );
  });

  // Optional live check (--live=https://...)
  const liveArg = process.argv.find((a) => a.startsWith("--live="));
  if (liveArg) {
    const baseUrl = liveArg.split("=")[1].replace(/\/+$/, "");
    await test(`Live ${baseUrl}/robots.txt returns 200 with www.beplanr.com sitemap`, async () => {
      const r = await fetch(`${baseUrl}/robots.txt`);
      assert.equal(r.status, 200);
      const txt = await r.text();
      assert.ok(txt.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`));
      assert.equal(/flipsaura\.com/i.test(txt), false);
    });
    await test(`Live ${baseUrl}/sitemap.xml returns 200 with exact 4 www.beplanr.com URLs`, async () => {
      const r = await fetch(`${baseUrl}/sitemap.xml`);
      assert.equal(r.status, 200);
      const xml = await r.text();
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
      assert.deepEqual(locs, EXPECTED_SITEMAP_URLS);
    });
  }

  console.log(`\nALL ${passed} BUG-004 SEO REGRESSION TESTS PASSED.`);
}

run().catch((err) => {
  console.error("\nFAIL:", err.message || err);
  process.exit(1);
});
