import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(__dirname, "../src");
const LOCALES_DIR = path.join(SRC_DIR, "i18n/locales");
const NAMESPACES = [
  "common",
  "home",
  "pages",
  "auth",
  "marketplace",
  "listings",
  "invites",
  "dashboard",
];

function flattenKeys(obj, prefix = "") {
  const out = {};
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const nextKey = `${prefix}[${idx}]`;
      if (item && typeof item === "object") {
        Object.assign(out, flattenKeys(item, nextKey));
      } else {
        out[nextKey] = item;
      }
    });
    return out;
  }
  for (const [k, v] of Object.entries(obj || {})) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") {
      Object.assign(out, flattenKeys(v, nextKey));
    } else {
      out[nextKey] = v;
    }
  }
  return out;
}

function walkFiles(dir, exts = [".js", ".jsx"]) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
}

function hasKey(obj, dotPath) {
  const parts = dotPath.split(".");
  let curr = obj;
  for (const p of parts) {
    if (curr == null || typeof curr !== "object" || !(p in curr)) return false;
    curr = curr[p];
  }
  return true;
}

function extractPlaceholders(str) {
  const matches = String(str || "").match(/\{\{[a-zA-Z0-9_]+\}\}/g) || [];
  return Array.from(new Set(matches)).sort();
}

function main() {
  const enData = {};
  const hiData = {};
  const namespaceSummary = {};
  let totalEnKeys = 0;
  let totalHiKeys = 0;
  const missingInHi = [];
  const missingInEn = [];
  const emptyInEn = [];
  const emptyInHi = [];
  const placeholderMismatches = [];

  let totalDevanagariKeysInHi = 0;

  for (const ns of NAMESPACES) {
    const enPath = path.join(LOCALES_DIR, "en", `${ns}.json`);
    const hiPath = path.join(LOCALES_DIR, "hi", `${ns}.json`);
    const enJson = JSON.parse(fs.readFileSync(enPath, "utf8").replace(/^\uFEFF/, ""));
    const hiJson = JSON.parse(fs.readFileSync(hiPath, "utf8").replace(/^\uFEFF/, ""));
    enData[ns] = enJson;
    hiData[ns] = hiJson;

    const flatEn = flattenKeys(enJson);
    const flatHi = flattenKeys(hiJson);
    const enKeys = Object.keys(flatEn);
    const hiKeys = Object.keys(flatHi);

    totalEnKeys += enKeys.length;
    totalHiKeys += hiKeys.length;

    for (const k of enKeys) {
      if (!(k in flatHi)) {
        missingInHi.push(`${ns}:${k}`);
      } else {
        const enVars = extractPlaceholders(flatEn[k]);
        const hiVars = extractPlaceholders(flatHi[k]);
        if (JSON.stringify(enVars) !== JSON.stringify(hiVars)) {
          placeholderMismatches.push({
            key: `${ns}:${k}`,
            enVars,
            hiVars,
          });
        }
      }
      if (String(flatEn[k] ?? "").trim() === "") emptyInEn.push(`${ns}:${k}`);
    }
    for (const k of hiKeys) {
      if (!(k in flatEn)) missingInEn.push(`${ns}:${k}`);
      const hiVal = String(flatHi[k] ?? "");
      if (hiVal.trim() === "") emptyInHi.push(`${ns}:${k}`);
      if (/[\u0900-\u097F]/.test(hiVal)) {
        totalDevanagariKeysInHi += 1;
      }
    }

    namespaceSummary[ns] = {
      enKeys: enKeys.length,
      hiKeys: hiKeys.length,
      parity: enKeys.length === hiKeys.length && !enKeys.some((k) => !(k in flatHi)),
    };
  }

  // Scan source files for useTranslation adoption and literal t("...") key verification
  const pagesFiles = walkFiles(path.join(SRC_DIR, "pages"));
  const compFiles = walkFiles(path.join(SRC_DIR, "components"));
  const allFiles = [...pagesFiles, ...compFiles];

  const translatedPages = [];
  const untranslatedPages = [];
  const translatedComponents = [];
  const missingReferencedKeys = [];

  for (const file of allFiles) {
    const rel = path.relative(SRC_DIR, file).replace(/\\/g, "/");
    const content = fs.readFileSync(file, "utf8");
    const usesI18n = content.includes("useTranslation(") || content.includes("useTranslation ()");
    if (rel.startsWith("pages/")) {
      if (usesI18n) translatedPages.push(rel);
      else untranslatedPages.push(rel);
    } else if (usesI18n) {
      translatedComponents.push(rel);
    }

    if (!usesI18n) continue;

    // Detect default namespace(s) from useTranslation("ns") or useTranslation(["ns1", "ns2"])
    const nsMatch = content.match(/useTranslation\(\s*(?:\[([^\]]+)\]|["']([^"']+)["'])/);
    let defaultNs = ["common"];
    if (nsMatch) {
      if (nsMatch[1]) {
        defaultNs = nsMatch[1]
          .split(",")
          .map((s) => s.trim().replace(/['"]/g, ""))
          .filter(Boolean);
      } else if (nsMatch[2]) {
        defaultNs = [nsMatch[2]];
      }
    }

    // Match static literal t("some.key") calls (skip dynamic template literals with ${})
    const tRegex = /\bt\(\s*["']([a-zA-Z0-9_.:-]+)["']\s*(?:,|\))/g;
    let m;
    while ((m = tRegex.exec(content)) !== null) {
      const rawKey = m[1];
      let nsList = [...defaultNs, "common"];
      let keyPath = rawKey;
      if (rawKey.includes(":")) {
        const [explicitNs, rest] = rawKey.split(":", 2);
        nsList = [explicitNs];
        keyPath = rest;
      }
      const foundEn = nsList.some((ns) => enData[ns] && hasKey(enData[ns], keyPath));
      const foundHi = nsList.some((ns) => hiData[ns] && hasKey(hiData[ns], keyPath));
      if (!foundEn || !foundHi) {
        missingReferencedKeys.push({ file: rel, key: rawKey, foundEn, foundHi });
      }
    }
  }

  const report = {
    totalPagesInspected: pagesFiles.length,
    translatedPagesCount: translatedPages.length,
    untranslatedPages,
    totalComponentsInspected: compFiles.length,
    translatedComponentsCount: translatedComponents.length,
    totalEnKeys,
    totalHiKeys,
    enCoveragePercent: totalEnKeys > 0 ? 100 : 0,
    hiCoveragePercent:
      totalEnKeys > 0
        ? Number((((totalEnKeys - missingInHi.length) / totalEnKeys) * 100).toFixed(2))
        : 0,
    missingInHiCount: missingInHi.length,
    missingInEnCount: missingInEn.length,
    emptyInEnCount: emptyInEn.length,
    emptyInHiCount: emptyInHi.length,
    devanagariKeysInHiCount: totalDevanagariKeysInHi,
    placeholderMismatchCount: placeholderMismatches.length,
    missingReferencedKeysCount: missingReferencedKeys.length,
    missingInHi: missingInHi.slice(0, 30),
    missingInEn: missingInEn.slice(0, 30),
    placeholderMismatches: placeholderMismatches.slice(0, 30),
    missingReferencedKeys: missingReferencedKeys.slice(0, 30),
    namespaces: namespaceSummary,
  };

  if (process.argv.includes("--dump-missing")) {
    const grouped = {};
    for (const m of missingReferencedKeys) {
      grouped[m.file] = grouped[m.file] || new Set();
      grouped[m.file].add(m.key);
    }
    const out = Object.fromEntries(
      Object.entries(grouped).map(([f, s]) => [f, [...s]])
    );
    fs.writeFileSync(
      path.resolve(__dirname, "../i18n-missing-keys.json"),
      JSON.stringify(out, null, 2)
    );
  }

  console.log(JSON.stringify(report, null, 2));
  if (
    missingInHi.length > 0 ||
    missingInEn.length > 0 ||
    emptyInEn.length > 0 ||
    emptyInHi.length > 0 ||
    placeholderMismatches.length > 0 ||
    missingReferencedKeys.length > 0
  ) {
    process.exitCode = 1;
  }
}

main();
