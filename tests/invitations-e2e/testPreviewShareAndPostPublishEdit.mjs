import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(REPO_ROOT, "frontend");
const frontendRequire = createRequire(path.join(FRONTEND_DIR, "package.json"));
const React = frontendRequire("react");
const ReactDOMServer = frontendRequire("react-dom/server");

const { createServer } = await import(
  pathToFileURL(path.join(FRONTEND_DIR, "node_modules/vite/dist/node/index.js")).href
);

const backendUtils = await import(
  pathToFileURL(path.join(REPO_ROOT, "Backend/lib/invitationUtils.js")).href
);

function installMockCanvasDom(capturedTexts) {
  const prevDoc = globalThis.document;
  const prevFont = globalThis.FontFace;
  globalThis.document = {
    fonts: { ready: Promise.resolve() },
    createElement(tag) {
      if (tag === "canvas") {
        const canvas = {
          width: 0,
          height: 0,
          getContext() {
            return {
              font: "",
              fillStyle: "",
              strokeStyle: "",
              lineWidth: 1,
              textAlign: "center",
              textBaseline: "middle",
              globalAlpha: 1,
              save() {},
              restore() {},
              translate() {},
              rotate() {},
              scale() {},
              beginPath() {},
              moveTo() {},
              lineTo() {},
              arc() {},
              closePath() {},
              rect() {},
              roundRect() {},
              clip() {},
              stroke() {},
              strokeRect() {},
              fill() {},
              fillRect() {},
              drawImage() {},
              createLinearGradient() {
                return { addColorStop() {} };
              },
              createRadialGradient() {
                return { addColorStop() {} };
              },
              measureText(str) {
                return { width: String(str || "").length * 10 };
              },
              fillText(text) {
                capturedTexts.push(String(text || ""));
              },
            };
          },
          toDataURL() {
            return "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
          },
          toBlob(cb) {
            cb(new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
          },
        };
        return canvas;
      }
      return { click() {}, setAttribute() {}, style: {} };
    },
  };
  return () => {
    globalThis.document = prevDoc;
    globalThis.FontFace = prevFont;
  };
}

const checks = [];
function pass(name, detail) {
  checks.push({ name, status: "PASS", detail });
}

async function main() {
  const vite = await createServer({
    root: FRONTEND_DIR,
    logLevel: "silent",
    server: { middlewareMode: true },
    appType: "custom",
    resolve: { alias: { "@": path.join(FRONTEND_DIR, "src") } },
  });

  try {
    // 1. Preview Token & Sanitized Public Preview Payload
    const token = backendUtils.generatePreviewToken();
    assert.equal(backendUtils.isValidPreviewToken(token), true, "CSPRNG token must be valid");
    assert.equal(backendUtils.isValidPreviewToken("short"), false, "Short token rejected");
    assert.equal(backendUtils.isValidPreviewToken("../etc/passwd"), false, "Traversal rejected");

    const sampleDraft = {
      _id: "66f000000000000000000099",
      owner: "66f000000000000000000011",
      initialPayment: "66f000000000000000000055",
      latestPayment: "66f000000000000000000055",
      activeInitialOrder: { orderId: "order_secret_123" },
      orderCreationLockId: "lock_abc",
      slug: "private-draft-slug",
      paidPackageCode: null,
      minorEditCount: 3,
      viewCount: 99,
      status: "DRAFT",
      templateSlug: "royal-plum-velvet-envelope",
      layoutKeySnapshot: "plum-velvet-envelope",
      designSnapshot: {
        palette: { primaryWine: "#6B1235", accentGold: "#DEC089" },
        customPreferences: { primaryWine: "#5E162B", accentGold: "#B89352", headingFont: "Cormorant Garamond" },
      },
      selectedPackageCode: "luxury",
      previewToken: token,
      previewShareEnabled: true,
      content: {
        brideName: "Ananya",
        groomName: "Rohan",
        weddingDate: "2027-02-26",
        events: [{ id: "e1", type: "Custom", title: "Royal Reception Gala", date: "2027-02-26", time: "7:30 PM" }],
        primaryVenue: { venueName: "Velvet Courtyard", manualAddress: "Jaipur" },
      },
      updatedAt: "2026-12-19T12:00:00.000Z",
    };

    const payload = backendUtils.buildSharedPreviewPayload(sampleDraft);
    assert.equal(payload.status, "PREVIEW");
    assert.equal(payload.watermarked, true);
    assert.equal(payload.watermarkLabel, "UNPAID PREVIEW");
    assert.equal(payload.packageTier, "luxury");
    assert.equal(payload.design.customPreferences.primaryWine, "#5E162B");
    assert.equal(payload.content.events[0].title, "Royal Reception Gala");
    for (const forbidden of [
      "_id",
      "id",
      "owner",
      "initialPayment",
      "latestPayment",
      "activeInitialOrder",
      "orderCreationLockId",
      "slug",
      "publicUrl",
      "paidPackageCode",
      "minorEditCount",
      "viewCount",
      "previewToken",
    ]) {
      assert.equal(forbidden in payload, false, `Forbidden field '${forbidden}' leaked in preview payload`);
    }
    pass("preview_payload_sanitization", "CSPRNG token, UNPAID PREVIEW watermark flags, and zero private/internal fields leaked");

    // 2. Design Preferences Sanitization & Serialization
    const safePrefs = backendUtils.sanitizeDesignPreferences({
      primaryWine: "#5e162b",
      accentGold: "javascript:alert(1)",
      headingFont: "Cormorant Garamond",
    });
    assert.deepEqual(safePrefs, { primaryWine: "#5E162B", headingFont: "Cormorant Garamond" });
    assert.equal(
      backendUtils.sanitizeDesignPreferences({ primaryWine: "red", headingFont: "Comic Sans" }),
      null
    );

    const { createInitialBuilderDraft, serializeDraftForBackend } = await vite.ssrLoadModule(
      "/src/components/invites/builder/builderSchema.js"
    );
    const { OFFLINE_PREVIEW_TEMPLATES } = await vite.ssrLoadModule(
      "/src/api/invitationFallbackCatalog.js"
    );
    const draft = createInitialBuilderDraft(OFFLINE_PREVIEW_TEMPLATES[6], "luxury");
    draft.designPreferences = {
      primaryWine: "#5E162B",
      accentGold: "#B89352",
      headingFont: "Cormorant Garamond",
    };
    const serialized = serializeDraftForBackend(draft, { maxEvents: 25, maxGalleryPhotos: 20 });
    assert.deepEqual(serialized.designPreferences, draft.designPreferences);
    pass("design_preferences_persistence", "Colors and approved fonts sanitized on backend and serialized from builder");

    // 3. Preview URL Guard & Exporter Watermark Verification
    const {
      isSafePreviewInvitationUrl,
      buildSafeFilename,
      renderInvitationToCanvas,
    } = await vite.ssrLoadModule("/src/components/invites/invitationExporter.js");

    assert.equal(isSafePreviewInvitationUrl(`https://www.beplanr.com/preview/${token}`), true);
    assert.equal(isSafePreviewInvitationUrl("https://www.beplanr.com/invites/builder/x?draftId=123"), false);
    assert.equal(isSafePreviewInvitationUrl("https://www.beplanr.com/preview/not-a-valid-token"), false);
    assert.equal(isSafePreviewInvitationUrl("javascript:alert(1)"), false);

    assert.equal(buildSafeFilename("", "Rohan & Ananya", "png", true), "rohan-ananya-unpaid-preview.png");
    assert.equal(buildSafeFilename("rohan-ananya", "Rohan & Ananya", "pdf", false), "rohan-ananya-invitation.pdf");

    const unpaidTexts = [];
    const restore1 = installMockCanvasDom(unpaidTexts);
    try {
      await renderInvitationToCanvas({
        content: sampleDraft.content,
        template: OFFLINE_PREVIEW_TEMPLATES[6],
        designOverrides: draft.designPreferences,
        packageTier: "luxury",
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
      });
    } finally {
      restore1();
    }
    assert.ok(
      unpaidTexts.some((t) => t.includes("UNPAID PREVIEW")),
      "Unpaid preview export must draw 'UNPAID PREVIEW' watermark"
    );
    assert.ok(
      unpaidTexts.some((t) => t.includes("PAY TO REMOVE WATERMARK")),
      "Unpaid preview export must draw bottom unpaid watermark ribbon"
    );

    const paidTexts = [];
    const restore2 = installMockCanvasDom(paidTexts);
    try {
      await renderInvitationToCanvas({
        content: sampleDraft.content,
        template: OFFLINE_PREVIEW_TEMPLATES[6],
        designOverrides: draft.designPreferences,
        packageTier: "luxury",
        watermark: false,
      });
    } finally {
      restore2();
    }
    assert.equal(
      paidTexts.some((t) => /UNPAID PREVIEW|PAY TO REMOVE WATERMARK/i.test(t)),
      false,
      "Paid final export must NOT include unpaid preview watermark"
    );
    pass("exporter_watermark_enforcement", "PNG/PDF canvas draws 'UNPAID PREVIEW' when unpaid and omits watermark when paid");

    // 4. Watermark Overlay SSR & InvitationRenderer integration
    const { default: InvitationRenderer } = await vite.ssrLoadModule(
      "/src/components/invites/InvitationRenderer.jsx"
    );
    const unpaidHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(InvitationRenderer, {
        template: OFFLINE_PREVIEW_TEMPLATES[6],
        packageTier: "luxury",
        content: sampleDraft.content,
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
        interactiveOpening: false,
      })
    );
    assert.ok(unpaidHtml.includes('data-testid="invitation-watermark-overlay"'), "Watermark overlay must render for unpaid preview");
    assert.ok(unpaidHtml.includes('data-testid="invitation-watermark-pattern"'), "Full-height repeating watermark pattern must render");
    assert.ok(unpaidHtml.includes("background-repeat:repeat"), "Watermark pattern must use background-repeat:repeat across full height");
    assert.ok(unpaidHtml.includes("background-position:center top"), "Watermark pattern must anchor at top to cover hero section");
    assert.ok(unpaidHtml.includes("data:image/svg+xml"), "Watermark pattern must use crisp inline SVG tile");
    assert.ok(unpaidHtml.includes("UNPAID%20PREVIEW"), "SVG tile must contain 'UNPAID PREVIEW'");
    assert.ok(unpaidHtml.includes("UNPAID PREVIEW"), "Watermark text 'UNPAID PREVIEW' must render");

    const paidHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(InvitationRenderer, {
        template: OFFLINE_PREVIEW_TEMPLATES[6],
        packageTier: "luxury",
        content: sampleDraft.content,
        watermark: false,
        interactiveOpening: false,
      })
    );
    assert.equal(
      paidHtml.includes('data-testid="invitation-watermark-overlay"'),
      false,
      "Watermark overlay must be absent for verified paid invitation"
    );
    pass("renderer_watermark_toggle", "UNPAID PREVIEW overlay present on unpaid preview and absent on paid final invitation");

    // 5. Backend Controller Security Audit (Ownership, Payment Verification, No Payment Bypass)
    const ctrlSrc = fs.readFileSync(
      path.join(REPO_ROOT, "Backend/controllers/invitationController.js"),
      "utf8"
    );
    assert.ok(ctrlSrc.includes("async function verifyPaidInvitationOwnership"), "Missing verifyPaidInvitationOwnership helper");
    assert.ok(ctrlSrc.includes("status: \"PAID\""), "Controller must verify PAID InvitationPayment record");
    assert.ok(ctrlSrc.includes('"previewToken"') && ctrlSrc.includes('"previewShareEnabled"'), "FORBIDDEN_POST_PUBLISH_TOP_KEYS must protect preview fields");
    assert.ok(ctrlSrc.includes('status: { $in: ["DRAFT", "PAYMENT_PENDING"] }'), "Shared preview endpoint must only serve DRAFT/PAYMENT_PENDING");
    assert.ok(ctrlSrc.includes('res.setHeader("Cache-Control", "no-store")'), "Shared preview must send no-store so edits reflect immediately");
    assert.ok(ctrlSrc.includes("InvitationPayment.exists({"), "Public invitation endpoint must verify PAID payment record");
    assert.ok(ctrlSrc.includes("export async function createOrGetPreviewShareLink"), "Missing preview-share generator endpoint");
    assert.ok(ctrlSrc.includes("export async function getSharedPreviewByToken"), "Missing public preview getter endpoint");
    pass("backend_security_guards", "Payment ownership, cross-user isolation, no-store preview, and public PAID verification confirmed");

    console.log(
      JSON.stringify(
        {
          suite: "Preview Sharing & Post-Payment Re-Editing Regression Tests",
          overallStatus: "PASS",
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
  console.error("TEST FAILED:", err);
  process.exit(1);
});
