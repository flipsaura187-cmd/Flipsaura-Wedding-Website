import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(FRONTEND_DIR, "public");

const TARGET_MAX_BYTES = 150 * 1024; // 150 KB
const DEFAULT_QUALITY = 78;

const IMAGE_GROUPS = [
  { dir: path.join(PUBLIC_DIR, "images", "hero"), maxWidth: 1600, label: "hero" },
  { dir: path.join(PUBLIC_DIR, "images", "categories"), maxWidth: 800, label: "categories" },
  { dir: path.join(PUBLIC_DIR, "images", "rooms"), maxWidth: 800, label: "rooms" },
];

// Navbar displays logo at max xl:h-14 (56px height, ~127px width at 1x -> 280px wide for sharp 2x Retina)
const LOGO_TARGET_WIDTH = 280;

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function encodeWebpUnderTarget(inputBuffer, maxWidth) {
  const widths = maxWidth > 1200 ? [maxWidth, 1200, 1000] : [maxWidth];
  const qualities = [DEFAULT_QUALITY, 72, 66, 60];
  let bestBuffer = null;
  let bestQuality = DEFAULT_QUALITY;

  for (const w of widths) {
    for (const quality of qualities) {
      const out = await sharp(inputBuffer)
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality, effort: 5 })
        .toBuffer();

      bestBuffer = out;
      bestQuality = quality;
      if (out.length <= TARGET_MAX_BYTES) {
        return { buffer: out, quality };
      }
    }
  }

  return { buffer: bestBuffer, quality: bestQuality };
}

async function processDirectoryGroup({ dir, maxWidth, label }) {
  if (!fs.existsSync(dir)) return { origBytes: 0, webpBytes: 0, count: 0 };

  const files = fs.readdirSync(dir).sort();
  let origBytes = 0;
  let webpBytes = 0;
  let count = 0;

  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (!fs.statSync(fullPath).isFile()) continue;

    // Flag empty-basename / hidden dotfile like ".jpg" without deleting or failing
    const ext = path.extname(file).toLowerCase();
    const base = path.basename(file, ext);
    if (file.startsWith(".") || !base || !ext) {
      const size = fs.statSync(fullPath).size;
      console.warn(`[FLAGGED] Empty filename in ${label}: ${file} (${formatKB(size)}) — left untouched.`);
      continue;
    }

    if (ext === ".webp") continue;
    if (![".jpg", ".jpeg", ".png"].includes(ext)) continue;

    const inputBuffer = fs.readFileSync(fullPath);
    const meta = await sharp(inputBuffer).metadata();
    const webpPath = path.join(dir, `${base}.webp`);

    const { buffer: outBuffer, quality } = await encodeWebpUnderTarget(inputBuffer, maxWidth);
    fs.writeFileSync(webpPath, outBuffer);

    origBytes += inputBuffer.length;
    webpBytes += outBuffer.length;
    count += 1;

    const outMeta = await sharp(outBuffer).metadata();
    console.log(
      `[${label}] ${file} (${meta.width}x${meta.height}, ${formatKB(inputBuffer.length)}) -> ${base}.webp (${outMeta.width}x${outMeta.height}, ${formatKB(outBuffer.length)}, q=${quality})`
    );
  }

  return { origBytes, webpBytes, count };
}

async function processLogos() {
  let origBytes = 0;
  let webpBytes = 0;

  // 1. Resize logo.png to largest displayed 2x Retina size & emit logo.webp (logo-original.png remains untouched)
  const logoPngPath = path.join(PUBLIC_DIR, "logo.png");
  if (fs.existsSync(logoPngPath)) {
    const inputBuffer = fs.readFileSync(logoPngPath);
    const beforeMeta = await sharp(inputBuffer).metadata();
    origBytes += inputBuffer.length;

    const resizedPng = await sharp(inputBuffer)
      .resize({ width: LOGO_TARGET_WIDTH, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer();
    fs.writeFileSync(logoPngPath, resizedPng);

    const logoWebpPath = path.join(PUBLIC_DIR, "logo.webp");
    const { buffer: logoWebp, quality } = await encodeWebpUnderTarget(inputBuffer, LOGO_TARGET_WIDTH);
    fs.writeFileSync(logoWebpPath, logoWebp);
    webpBytes += logoWebp.length;

    const afterMeta = await sharp(resizedPng).metadata();
    console.log(
      `[logo] logo.png (${beforeMeta.width}x${beforeMeta.height}, ${formatKB(inputBuffer.length)}) -> resized PNG (${afterMeta.width}x${afterMeta.height}, ${formatKB(resizedPng.length)}) + logo.webp (${formatKB(logoWebp.length)}, q=${quality})`
    );
  }

  // 2. Emit WebP for Beplanr_logo_full_transparent.png (used in Navbar) while keeping original PNG untouched
  const navLogoPath = path.join(PUBLIC_DIR, "Beplanr_logo_full_transparent.png");
  if (fs.existsSync(navLogoPath)) {
    const inputBuffer = fs.readFileSync(navLogoPath);
    const meta = await sharp(inputBuffer).metadata();
    origBytes += inputBuffer.length;

    const navLogoWebpPath = path.join(PUBLIC_DIR, "Beplanr_logo_full_transparent.webp");
    const { buffer: navWebp, quality } = await encodeWebpUnderTarget(inputBuffer, LOGO_TARGET_WIDTH);
    fs.writeFileSync(navLogoWebpPath, navWebp);
    webpBytes += navWebp.length;

    const outMeta = await sharp(navWebp).metadata();
    console.log(
      `[logo] Beplanr_logo_full_transparent.png (${meta.width}x${meta.height}, ${formatKB(inputBuffer.length)}) -> Beplanr_logo_full_transparent.webp (${outMeta.width}x${outMeta.height}, ${formatKB(navWebp.length)}, q=${quality})`
    );
  }

  return { origBytes, webpBytes };
}

async function main() {
  console.log("Optimizing images in frontend/public...\n");
  let totalOrig = 0;
  let totalWebp = 0;

  for (const group of IMAGE_GROUPS) {
    const res = await processDirectoryGroup(group);
    totalOrig += res.origBytes;
    totalWebp += res.webpBytes;
  }

  const logoRes = await processLogos();
  totalOrig += logoRes.origBytes;
  totalWebp += logoRes.webpBytes;

  const pct = totalOrig > 0 ? (((totalOrig - totalWebp) / totalOrig) * 100).toFixed(1) : "0.0";
  console.log("\n=== SUMMARY ===");
  console.log(`Original images total: ${formatKB(totalOrig)} (${(totalOrig / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Generated WebP total : ${formatKB(totalWebp)} (${(totalWebp / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Reduction            : ${pct}%`);
}

main().catch((err) => {
  console.error("Failed to optimize images:", err);
  process.exit(1);
});
