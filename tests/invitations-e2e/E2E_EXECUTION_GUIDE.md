# Digital Wedding Invitation Upgrade — Authenticated E2E Execution Guide

**Branch:** `feature/digital-invitation-premium-upgrade`  
**Worktree:** `invite-upgrade-wt`  
**Harness Directory:** `tests/invitations-e2e/`

---

## 1. Strict Isolation & Pre-Run Safety Rules

Before running any authenticated E2E test, `safetyGuard.mjs` enforces **fail-closed** checks:

1. **Database Isolation:** `MONGODB_URI` must target **`flipsaura_invite_dev`** only. Any URI referencing production (`cluster0.uldltgr.mongodb.net`, `Flipsaura-Website`) or Photography Checkout staging (`flipsaura_staging`) aborts immediately.
2. **Cloudinary Isolation:** `CLOUDINARY_CLOUD_NAME` must be a dedicated dev/test cloud and **never** production cloud `dvvpsnea0`.
3. **Zero Real Payments:** `RAZORPAY_KEY_ID` must never use `rzp_live_`. Publishing tests use mocked dev payment transitions (`MOCK_PAYMENT_POLICY.allowRealRazorpayCalls === false`).
4. **Localhost Only:** `E2E_API_BASE_URL` and `E2E_WEB_BASE_URL` must target `localhost` or `127.0.0.1`.
5. **Disposable Records Only:** Every test user (`e2e_invite_qa_<runId>_*@example.test`) and test invitation (`e2e-invite-qa-<runId>-*`) carries an isolated prefix. Cleanup (`assertCleanupTargetSafe`) refuses to delete any record lacking this prefix.

---

## 2. Execution Commands

### A. Offline Harness Validation *(Zero DB / Zero Cloudinary / Safe Anytime)*
Validates all 12 test case definitions, isolation guards, cleanup safeguards, frontend `data-testid` selector parity, and backend fixture compatibility:
```bash
node tests/invitations-e2e/runAuthenticatedE2E.mjs --offline-validate
```

### B. Full Authenticated Local Dev E2E *(Requires Explicit Approval + Verified Dev `.env`)*
1. Verify `Backend/.env` isolation (`overallEnvReady: true`):
   ```bash
   node "<scratch>/verify_dev_env_isolation.cjs"
   ```
2. Seed the isolated dev catalog (`flipsaura_invite_dev` only):
   ```bash
   node Backend/scripts/seedInvitations.js
   ```
3. Start local Backend (`http://127.0.0.1:5000`) and Frontend (`http://127.0.0.1:5173`):
   ```bash
   npm --prefix Backend start
   npm --prefix frontend run dev
   ```
4. Execute the gated dev E2E runner:
   ```bash
   node tests/invitations-e2e/runAuthenticatedE2E.mjs --confirm-dev-e2e
   ```

---

## 3. Complete 12-Area Test Case Matrix

| ID | Area | Primary Selectors / Endpoints | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-01** | User Auth & Builder Access | `POST /api/auth/register`, `/invites/builder` | Disposable owner signs in; builder loads with owner-scoped local storage (`beplanr_invite_builder_draft_v1:<userId>:<slug>`). |
| **TC-02** | Plan Selection (`₹299`/`₹499`/`₹699`) | `builder-pkg-basic`, `builder-pkg-premium`, `builder-pkg-luxury`, `POST /api/invitations` | Prices display `₹299`, `₹499`, `₹699`; forged Basic payloads with portraits/venue/crop/music return HTTP `403`. |
| **TC-03** | Bride, Groom, Venue & Cover Uploads | `POST /api/invitations/upload-signature`, `bride-photo-uploader`, `groom-photo-uploader`, `venue-photo-uploader`, `cover-photo-uploader` | Valid JPEG/PNG/WEBP (`<= 5 MB`) upload to dev Cloudinary under `beplanr/invitations/<userId>`; invalid MIME (`.svg`) or `> 5 MB` rejected. |
| **TC-04** | Crop, Zoom, Reposition, Replace & Remove | Drag frame, Horizontal/Vertical/Zoom sliders, `Replace`, `Remove`, `renderer-couple-portraits`, `renderer-venue-photo` | Framing (`focalX`, `focalY`, `zoom`) updates live preview; Replace swaps image URL & resets crop; Remove clears slot cleanly. |
| **TC-05** | 6-Tune Music Library & Restrictions | `music-library-locked`, `music-library-picker`, `audition-track-*`, `invitation-music-toggle` | Basic locks all 6 tunes with `Unlock Premium (₹499)`; Premium/Luxury unlock all 6, Audition/Pause toggles cleanly, Live Preview dock syncs track name. |
| **TC-06** | Draft Persistence & Reload | `PATCH /api/invitations/:id`, `page.reload()` | Hard refresh restores all uploaded Cloudinary URLs, crop coordinates, and selected music track from `flipsaura_invite_dev`. |
| **TC-07** | Invitation Publishing (Mocked Payment) | `status: "PUBLISHED"` (zero Razorpay charges) | Published invitation removes watermark strictly on `PUBLISHED` and generates `/i/<slug>`. |
| **TC-08** | High-Res PNG & Multi-Page A4 PDF | `download-png-btn`, `download-pdf-btn` on `/i/<slug>` | PNG downloads at `1200px` retina width with uploaded photos & zero UI controls; PDF downloads valid multi-page A4 binary (`%PDF-1.4`) for 6+ ceremonies. |
| **TC-09** | WhatsApp & Native Sharing | `share-whatsapp-btn`, `share-native-btn`, `share-copy-link-btn` | `wa.me/?text=...` properly URI-encodes special chars & public URL; Web Share falls back to clipboard on desktop; draft URLs strictly blocked. |
| **TC-10** | Post-Publish Media Mutation Lock | `PATCH /api/invitations/:id` on published invite | Attempting to mutate `bridePhoto`, `groomPhoto`, `venuePhoto`, `coverPhotoCrop`, `gallery`, or `music` returns HTTP `403`. |
| **TC-11** | Mobile Responsiveness (`360`/`390`/`768px`) | Viewports `360×800`, `390×844`, `768×1024`, `1440×900` | Zero horizontal overflow (`body.width <= viewport`), zero overlapping controls, readable pricing/music/download buttons. |
| **TC-12** | User Ownership & Authorization | Secondary user `GET`/`PATCH`/`DELETE` `/api/invitations/:id` | Non-owner receives HTTP `403 Forbidden`; cannot read, edit, share, or delete owner's invitation. |

---

## 4. Standardized Failure Reporting Format

Every test failure must be logged in this structure (never including passwords, tokens, or raw `.env` strings):

```json
{
  "caseId": "TC-03",
  "area": "Bride, Groom, Venue & Cover Uploads",
  "severity": "HIGH",
  "status": "FAIL",
  "expected": "HTTP 200 signed Cloudinary payload for JPEG <= 5MB",
  "actual": "HTTP 503 Image upload storage is currently unavailable",
  "timestamp": "2026-12-10T00:00:00.000Z"
}
```

---

## 5. Cleanup & Isolation Instructions

1. **Scoped Deletion Only:** Cleanup queries filter strictly by:
   - Users: `{ email: /^e2e_invite_qa_<runId>_.*@example\.test$/ }`
   - Invitations: `{ slug: /^e2e-invite-qa-<runId>-/ }`
2. **Pre-Delete Guard:** Every target document is checked with `assertCleanupTargetSafe(record)` before deletion. Any record lacking the disposable prefix aborts cleanup immediately.
3. **Media Cleanup:** Test images uploaded to the dedicated dev Cloudinary cloud live exclusively under `beplanr/invitations/<disposableUserId>` and never touch production cloud `dvvpsnea0`.
