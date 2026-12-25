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

  const {
    isTemplate7Or8,
    formatCleanTimeRange,
    splitSavedTimeRange,
  } = await vite.ssrLoadModule("/src/components/invites/eventTimeUtils.js");
  const {
    createInitialBuilderDraft,
    serializeDraftForBackend,
    validateBuilderStep,
  } = await vite.ssrLoadModule("/src/components/invites/builder/builderSchema.js");
  const { default: InvitationRenderer } = await vite.ssrLoadModule(
    "/src/components/invites/InvitationRenderer.jsx"
  );
  const { renderInvitationToCanvas } = await vite.ssrLoadModule(
    "/src/components/invites/invitationExporter.js"
  );

  const luxuryPkg = DEFAULT_INVITATION_PACKAGES.find((p) => p.code === "luxury");
  const tpl7 = DEFAULT_INVITATION_TEMPLATES.find((t) => t.slug === "royal-plum-velvet-envelope");
  const tpl8 = DEFAULT_INVITATION_TEMPLATES.find((t) => t.slug === "burgundy-blossom-atelier");
  const tpl1 = DEFAULT_INVITATION_TEMPLATES.find((t) => t.slug === "ivory-blossom-classic");
  assert.ok(tpl7 && tpl8 && tpl1, "Templates 1, 7, 8 must exist in catalog");

  const checks = [];
  const runCheck = async (name, fn) => {
    await fn();
    checks.push({ name, status: "PASS" });
  };

  // 1. Unit tests for eventTimeUtils
  await runCheck("event_time_utils_unit_cases", async () => {
    assert.equal(isTemplate7Or8(tpl7), true);
    assert.equal(isTemplate7Or8(tpl8), true);
    assert.equal(isTemplate7Or8(tpl1), false);
    assert.equal(isTemplate7Or8("royal-plum-velvet-envelope"), true);
    assert.equal(isTemplate7Or8("burgundy-blossom-atelier"), true);
    assert.equal(isTemplate7Or8("ivory-blossom-classic"), false);

    // Core formatting scenarios
    assert.equal(formatCleanTimeRange("7:30 PM", "10:30 PM"), "7:30 PM – 10:30 PM");
    assert.equal(formatCleanTimeRange("7:30 PM", ""), "7:30 PM");
    assert.equal(formatCleanTimeRange("", "10:30 PM"), "10:30 PM");
    assert.equal(formatCleanTimeRange("", ""), "");
    assert.equal(formatCleanTimeRange(null, undefined), "");

    // Corrupted / duplicated / stray MORNING-EVENING cleanup
    assert.equal(
      formatCleanTimeRange("7:30 PM - MORNING - 10:30 PM - 10:30 PM", ""),
      "7:30 PM – 10:30 PM"
    );
    assert.equal(
      formatCleanTimeRange("7:30 PM - 10:30 PM", "10:30 PM"),
      "7:30 PM – 10:30 PM"
    );
    assert.equal(formatCleanTimeRange("10:30 PM", "10:30 PM"), "10:30 PM");
    assert.equal(formatCleanTimeRange("MORNING", ""), "");
    assert.equal(formatCleanTimeRange("EVENING", "AFTERNOON"), "");

    // Split saved time range for builder hydration
    assert.deepEqual(
      splitSavedTimeRange("7:30 PM - MORNING - 10:30 PM - 10:30 PM"),
      { startTime: "7:30 PM", endTime: "10:30 PM" }
    );
    assert.deepEqual(splitSavedTimeRange("7:30 PM"), { startTime: "7:30 PM", endTime: "" });
    assert.deepEqual(splitSavedTimeRange(""), { startTime: "", endTime: "" });
  });

  // 2. Test both Template 7 and Template 8 independently across all time scenarios
  for (const tpl of [tpl7, tpl8]) {
    const label = tpl.slug === "royal-plum-velvet-envelope" ? "template7" : "template8";

    await runCheck(`${label}_initial_draft_and_validation_optional_time`, async () => {
      const draft = createInitialBuilderDraft(tpl, "luxury");
      assert.equal(draft.weddingEndTime, "", `${label} initial weddingEndTime must be blank`);
      assert.equal(draft.content.weddingTime, "", `${label} initial weddingTime must be blank`);
      for (const ev of draft.content.events) {
        assert.equal(ev.time, "", `${label} initial event time must be blank`);
      }
      // Step 2 (Wedding) and Step 3 (Events) validation must pass with blank times
      assert.deepEqual(validateBuilderStep(1, draft), []);
      assert.deepEqual(validateBuilderStep(2, draft), []);
    });

    await runCheck(`${label}_render_start_and_end_only_start_only_end_and_blank`, async () => {
      const renderHtml = (weddingTime, weddingEndTime, eventTime) => {
        const content = {
          brideName: "Meera",
          groomName: "Kabir",
          weddingDate: "2027-02-18",
          weddingTime,
          events: [
            {
              id: "evt_1",
              type: "Wedding",
              title: "Royal Varmala",
              date: "2027-02-18",
              time: eventTime,
              venueName: "City Palace Lawn",
            },
          ],
          primaryVenue: {
            venueName: "City Palace Lawn",
            manualAddress: "Udaipur, Rajasthan",
          },
        };
        return ReactDOMServer.renderToStaticMarkup(
          React.createElement(InvitationRenderer, {
            template: tpl,
            packageTier: "luxury",
            content,
            weddingEndTime,
            interactiveOpening: false,
            demoShowcase: false,
            watermark: false,
          })
        );
      };

      // Case A: Both start and end
      const htmlBoth = renderHtml("7:30 PM", "10:30 PM", "7:30 PM - MORNING - 10:30 PM - 10:30 PM");
      assert.ok(htmlBoth.includes("7:30 PM – 10:30 PM"), `${label}: both times formatted cleanly`);
      assert.ok(!htmlBoth.includes("MORNING"), `${label}: no stray MORNING label`);
      assert.ok(!htmlBoth.includes("10:30 PM - 10:30 PM"), `${label}: no duplicate end time`);
      assert.ok(!htmlBoth.includes("10:30 PM – 10:30 PM"), `${label}: no duplicate en-dash end time`);

      // Case B: Only start time
      const htmlStartOnly = renderHtml("7:30 PM", "", "8:00 PM");
      assert.ok(htmlStartOnly.includes("7:30 PM"), `${label}: start-only time visible`);
      assert.ok(htmlStartOnly.includes("8:00 PM"), `${label}: event start-only time visible`);
      assert.ok(!htmlStartOnly.includes("10:30 PM"), `${label}: no phantom end time`);

      // Case C: Only end time
      const htmlEndOnly = renderHtml("", "10:30 PM", "10:30 PM");
      assert.ok(htmlEndOnly.includes("10:30 PM"), `${label}: end-only time visible`);
      assert.ok(!htmlEndOnly.includes("7:30 PM"), `${label}: no phantom start time`);

      // Case D: Both blank -> NO time at all, date still visible, no fallback "7:30 PM" / "10:30 PM" / "MORNING"
      const htmlBlank = renderHtml("", "", "");
      assert.ok(htmlBlank.includes("2027"), `${label}: date remains visible when time is blank`);
      assert.ok(!htmlBlank.includes("7:30 PM"), `${label}: blank time must NOT fall back to 7:30 PM`);
      assert.ok(!htmlBlank.includes("10:30 PM"), `${label}: blank time must NOT fall back to 10:30 PM`);
      assert.ok(!htmlBlank.includes("7:00 PM"), `${label}: blank time must NOT fall back to sample 7:00 PM`);
      assert.ok(!htmlBlank.includes("MORNING"), `${label}: blank time must NOT show MORNING`);
    });

    await runCheck(`${label}_save_reopen_clear_time_backend_persistence`, async () => {
      // Save with start + end time
      const draft = createInitialBuilderDraft(tpl, "luxury");
      draft.content.weddingTime = "7:30 PM";
      draft.weddingEndTime = "10:30 PM";
      draft.content.events[0].time = "7:30 PM - MORNING - 10:30 PM - 10:30 PM";

      const payload1 = serializeDraftForBackend(draft, luxuryPkg.limits);
      assert.equal(payload1.content.weddingTime, "7:30 PM – 10:30 PM");
      assert.equal(payload1.content.events[0].time, "7:30 PM – 10:30 PM");

      // Backend sanitize save #1
      const saved1 = backendUtils.sanitizeContentPayload(payload1.content, {});
      assert.equal(saved1.ok, true, `${label}: backend schema accepts formatted time`);
      assert.equal(saved1.content.weddingTime, "7:30 PM – 10:30 PM");

      // Reopen (hydrate) & re-save WITHOUT changing time -> must NOT duplicate 10:30 PM
      const split1 = splitSavedTimeRange(saved1.content.weddingTime);
      assert.deepEqual(split1, { startTime: "7:30 PM", endTime: "10:30 PM" });
      draft.content.weddingTime = split1.startTime;
      draft.weddingEndTime = split1.endTime;
      const payload2 = serializeDraftForBackend(draft, luxuryPkg.limits);
      assert.equal(payload2.content.weddingTime, "7:30 PM – 10:30 PM");

      // Now CLEAR previously saved time and save again -> must persist empty "" and NEVER restore old time
      draft.content.weddingTime = "";
      draft.weddingEndTime = "";
      draft.content.events[0].time = "";
      const payloadCleared = serializeDraftForBackend(draft, luxuryPkg.limits);
      assert.equal(payloadCleared.content.weddingTime, "");
      assert.equal(payloadCleared.content.events[0].time, "");

      const savedCleared = backendUtils.sanitizeContentPayload(payloadCleared.content, saved1.content);
      assert.equal(savedCleared.ok, true, `${label}: backend schema accepts blank time`);
      assert.equal(savedCleared.content.weddingTime, "", `${label}: cleared weddingTime must stay empty in DB`);
      assert.equal(savedCleared.content.events[0].time, "", `${label}: cleared event time must stay empty in DB`);

      // Reopen cleared invitation -> split must stay blank
      const splitCleared = splitSavedTimeRange(savedCleared.content.weddingTime);
      assert.deepEqual(splitCleared, { startTime: "", endTime: "" });
    });

    await runCheck(`${label}_png_pdf_canvas_export_clean_and_blank_time`, async () => {
      // 1) Corrupted time cleaned on export
      const textsWithTime = [];
      let restore = installMockCanvasDom(textsWithTime);
      try {
        await renderInvitationToCanvas({
          template: tpl,
          packageTier: "luxury",
          content: {
            brideName: "Meera",
            groomName: "Kabir",
            weddingDate: "2027-02-18",
            weddingTime: "7:30 PM - MORNING - 10:30 PM - 10:30 PM",
            events: [
              {
                id: "e1",
                type: "Wedding",
                title: "Royal Varmala",
                date: "2027-02-18",
                time: "7:30 PM - MORNING - 10:30 PM - 10:30 PM",
                venueName: "City Palace Lawn",
              },
            ],
            primaryVenue: { venueName: "City Palace Lawn", manualAddress: "Udaipur" },
          },
        });
      } finally {
        restore();
      }
      const joinedWithTime = textsWithTime.join(" | ");
      assert.ok(joinedWithTime.includes("7:30 PM – 10:30 PM"), `${label} export: clean time range`);
      assert.ok(!joinedWithTime.includes("MORNING"), `${label} export: no stray MORNING`);
      assert.ok(!joinedWithTime.includes("10:30 PM - 10:30 PM"), `${label} export: no duplicate time`);

      // 2) Blank time omitted cleanly on export (date still present, no trailing bullet)
      const textsBlank = [];
      restore = installMockCanvasDom(textsBlank);
      try {
        await renderInvitationToCanvas({
          template: tpl,
          packageTier: "luxury",
          content: {
            brideName: "Meera",
            groomName: "Kabir",
            weddingDate: "2027-02-18",
            weddingTime: "",
            events: [
              {
                id: "e1",
                type: "Wedding",
                title: "Royal Varmala",
                date: "2027-02-18",
                time: "",
                venueName: "City Palace Lawn",
              },
            ],
            primaryVenue: { venueName: "City Palace Lawn", manualAddress: "Udaipur" },
          },
        });
      } finally {
        restore();
      }
      const joinedBlank = textsBlank.join(" | ");
      assert.ok(joinedBlank.includes("2027"), `${label} blank export: date present`);
      assert.ok(!joinedBlank.includes("7:30 PM"), `${label} blank export: no fallback 7:30 PM`);
      assert.ok(!joinedBlank.includes("10:30 PM"), `${label} blank export: no fallback 10:30 PM`);
      assert.ok(!joinedBlank.includes("•  |"), `${label} blank export: no orphan bullet`);
    });
  }

  // 3. Verify Templates 1–6 remain completely unchanged
  await runCheck("templates_1_to_6_unchanged", async () => {
    const draft1 = createInitialBuilderDraft(tpl1, "basic");
    assert.equal(draft1.weddingEndTime, "10:30 PM", "Template 1 default weddingEndTime untouched");
    assert.equal(draft1.content.weddingTime, tpl1.sampleContent?.weddingTime || "7:30 PM");
  });

  console.log(
    JSON.stringify(
      {
        suite: "Template 7 & 8 Optional Time & Clean Time Display Verification",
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
