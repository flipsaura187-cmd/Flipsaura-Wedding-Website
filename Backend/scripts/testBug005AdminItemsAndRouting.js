#!/usr/bin/env node
/**
 * BUG-005 Regression Test Suite: Admin /admin Index Redirect & /admin/items Pagination/Search/Category Filter
 *
 * Strictly read-only static + optional live public read-only API contract checks.
 *
 * Usage:
 *   node scripts/testBug005AdminItemsAndRouting.js
 *   node scripts/testBug005AdminItemsAndRouting.js --live-api=https://flipsaura-wedding-website.onrender.com
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(REPO_ROOT, "frontend");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function run() {
  console.log("Running BUG-005 Admin Routing & Items Pagination Regression Suite...\n");

  const appRoutesSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "routes", "AppRoutes.jsx"), "utf8");
  const adminLayoutSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "pages", "admin", "layout.jsx"), "utf8");
  const adminItemsSrc = fs.readFileSync(path.join(FRONTEND_DIR, "src", "pages", "admin", "items.jsx"), "utf8");

  await test("AppRoutes.jsx redirects /admin index to /admin/dashboard inside AdminLayout", () => {
    const adminRouteMatch = appRoutesSrc.match(
      /<Route\s+path="\/admin"\s+element=\{<AdminLayout\s*\/>\}>([\s\S]*?)<\/Route>/
    );
    assert.ok(adminRouteMatch, 'Missing <Route path="/admin" element={<AdminLayout />}> block');
    const block = adminRouteMatch[1];
    assert.ok(
      block.includes('<Route index element={<Navigate to="/admin/dashboard" replace />} />'),
      "Missing /admin index redirect to /admin/dashboard"
    );
    assert.ok(block.includes('<Route path="dashboard" element={<AdminDashboard />} />'), "Missing dashboard child route");
    assert.ok(block.includes('<Route path="items" element={<AdminItems />} />'), "Missing items child route");
  });

  await test("AdminLayout preserves authentication and admin role-based access protection", () => {
    assert.ok(
      adminLayoutSrc.includes('router.push(`/login?next=${encodeURIComponent(path)}`)'),
      "Unauthenticated users must still be redirected to /login"
    );
    assert.ok(
      adminLayoutSrc.includes('String(user.role || "").toLowerCase() !== "admin"'),
      "Non-admin role guard must remain intact"
    );
    assert.ok(adminLayoutSrc.includes('router.push("/account")'), "Non-admin users must still be redirected to /account");
  });

  await test("AdminItems removes hardcoded limit=48 and wires page, limit, q, and category params", () => {
    assert.equal(adminItemsSrc.includes("/api/items?limit=48"), false, "Hardcoded /api/items?limit=48 must be removed");
    assert.ok(adminItemsSrc.includes('page: String(targetPage)'), "Must pass page query param");
    assert.ok(adminItemsSrc.includes('limit: String(PAGE_SIZE)'), "Must pass limit query param");
    assert.ok(adminItemsSrc.includes('params.set("q", targetSearch)'), "Must pass q search param");
    assert.ok(adminItemsSrc.includes('params.set("category", targetCategory)'), "Must pass category filter param");
    assert.ok(adminItemsSrc.includes("j.data?.total"), "Must read total from API response");
    assert.ok(adminItemsSrc.includes("j.data?.totalPages"), "Must read totalPages from API response");
  });

  await test("AdminItems implements debounced search, filter reset to page 1, Clear Filters, and pagination controls", () => {
    assert.ok(adminItemsSrc.includes("setTimeout("), "Search input must be debounced");
    assert.ok(adminItemsSrc.includes("setPage(1)"), "Changing search/category or clearing filters must reset page to 1");
    assert.ok(adminItemsSrc.includes("Clear Filters"), "Must provide Clear Filters button");
    assert.ok(adminItemsSrc.includes("Previous") && adminItemsSrc.includes("Next"), "Must render Previous/Next pagination controls");
    assert.ok(
      adminItemsSrc.includes("items.length === 1 && page > 1"),
      "Deleting last item on a page > 1 must step back to previous valid page"
    );
  });

  await test("AdminItems reuses existing categories fetch and preserves Add New, Edit, Delete, and ItemForm", () => {
    const catFetchMatches = adminItemsSrc.match(/\/api\/categories/g) || [];
    assert.equal(catFetchMatches.length, 1, "Must reuse single /api/categories fetch (no duplicate fetch)");
    assert.ok(adminItemsSrc.includes("handleCreate"), "Add New handler must be preserved");
    assert.ok(adminItemsSrc.includes("handleEdit"), "Edit handler must be preserved");
    assert.ok(adminItemsSrc.includes('confirm(t("admin.items.confirmDelete"))'), "Delete confirmation must be preserved");
    assert.ok(adminItemsSrc.includes("api.delete(`/api/items/${id}`)"), "Delete API call must be preserved");
    assert.ok(adminItemsSrc.includes("<ItemForm"), "ItemForm modal integration must be preserved");
    assert.ok(adminItemsSrc.includes("categories={categories}"), "ItemForm categories prop must be preserved");
  });

  // Optional live public read-only API contract checks
  const liveApiArg = process.argv.find((a) => a.startsWith("--live-api="));
  if (liveApiArg) {
    const base = liveApiArg.split("=")[1].replace(/\/+$/, "");

    await test(`Live API pagination returns page 1 & page 2 with total > 48 at ${base}`, async () => {
      const p1 = await (await fetch(`${base}/api/items?page=1&limit=20`)).json();
      const p2 = await (await fetch(`${base}/api/items?page=2&limit=20`)).json();
      assert.equal(p1.ok, true);
      assert.equal(p2.ok, true);
      assert.equal(p1.data.items.length, 20);
      assert.equal(p2.data.items.length, 20);
      assert.ok(p1.data.total > 48, `Expected total > 48, got ${p1.data.total}`);
      assert.ok(p1.data.totalPages >= 3, `Expected totalPages >= 3, got ${p1.data.totalPages}`);
      assert.notEqual(p1.data.items[0]._id, p2.data.items[0]._id, "Page 1 and Page 2 must return distinct items");
    });

    await test(`Live API search & category filters work independently, combined, and on empty results`, async () => {
      const sejal = await (await fetch(`${base}/api/items?q=Sejal&limit=20`)).json();
      assert.equal(sejal.ok, true);
      assert.ok(sejal.data.items.some((i) => /sejal/i.test(i.title || "")), "Search q=Sejal must return Makeup by Sejal");

      const makeup = await (await fetch(`${base}/api/items?category=makeup-grooming&limit=20`)).json();
      assert.equal(makeup.ok, true);
      assert.ok(makeup.data.total >= 1, "Category makeup-grooming must return listings");

      const combined = await (await fetch(`${base}/api/items?category=planning-decor&q=planner&limit=20`)).json();
      assert.equal(combined.ok, true);
      assert.ok(combined.data.items.some((i) => /planner/i.test(i.title || "")), "Combined planning-decor + planner must match");

      const empty = await (await fetch(`${base}/api/items?q=__nonexistent_bug005_query_xyz__&limit=20`)).json();
      assert.equal(empty.ok, true);
      assert.equal(empty.data.items.length, 0, "Non-matching query must return 0 items cleanly");
      assert.equal(empty.data.total, 0);
    });
  }

  console.log(`\nALL ${passed} BUG-005 ADMIN ROUTING & ITEMS TESTS PASSED.`);
}

run().catch((err) => {
  console.error("\nFAIL:", err.message || err);
  process.exit(1);
});
