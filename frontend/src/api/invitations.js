import api from "@/api/axios";

/**
 * Normalizes query parameters so only active filters are sent to the backend.
 */
function buildTemplateParams({ category, packageCode } = {}) {
  const params = {};
  if (category && category !== "all") {
    params.category = category;
  }
  if (packageCode && packageCode !== "all") {
    params.packageCode = packageCode;
  }
  return params;
}

function assertValidJsonEnvelope(response, contextLabel) {
  const payload = response?.data;
  if (!payload || typeof payload !== "object" || payload.ok !== true || !payload.data) {
    throw new Error(
      `Invitation API did not return valid JSON for ${contextLabel}. Ensure Backend API is running or VITE_API_URL is configured.`
    );
  }
  return payload.data;
}

/**
 * Fetches active digital invitation packages ordered by display order.
 * @returns {Promise<Array>}
 */
export async function getInvitationPackages() {
  const response = await api.get("/api/invitations/packages");
  const data = assertValidJsonEnvelope(response, "packages");
  if (!Array.isArray(data.packages)) {
    throw new Error("Invitation packages payload is malformed.");
  }
  return data.packages;
}

/**
 * Fetches active invitation templates with optional category and tier filtering.
 * @param {{ category?: string, packageCode?: string }} [filters]
 * @returns {Promise<Array>}
 */
export async function getInvitationTemplates(filters = {}) {
  const params = buildTemplateParams(filters);
  const response = await api.get("/api/invitations/templates", { params });
  const data = assertValidJsonEnvelope(response, "templates");
  if (!Array.isArray(data.templates)) {
    throw new Error("Invitation templates payload is malformed.");
  }
  return data.templates;
}

/**
 * Fetches full template metadata and sampleContent for live interactive previewing.
 * @param {string} slug
 * @returns {Promise<Object|null>}
 */
export async function getInvitationTemplateDetails(slug) {
  if (!slug || typeof slug !== "string") {
    throw new Error("Template slug is required.");
  }
  const response = await api.get(
    `/api/invitations/templates/${encodeURIComponent(slug.trim())}`
  );
  const data = assertValidJsonEnvelope(response, "template details");
  if (!data.template || typeof data.template !== "object") {
    throw new Error("Invitation template detail payload is malformed.");
  }
  return data.template;
}

/**
 * Checks custom invitation slug availability (requires authentication).
 */
export async function checkInvitationSlugAvailability(slug, excludeId = "") {
  const params = { slug };
  if (excludeId) params.excludeId = excludeId;
  const response = await api.get("/api/invitations/slug-availability", { params });
  return assertValidJsonEnvelope(response, "slug availability");
}

/**
 * Fetches curated/admin-published public digital invitation cards for customer browsing.
 */
export async function getPublicShowcaseInvitations() {
  const response = await api.get("/api/invitations/showcase");
  const data = assertValidJsonEnvelope(response, "showcase invitations");
  return Array.isArray(data.invitations) ? data.invitations : [];
}

/**
 * Fetches all invitations belonging to the currently authenticated user.
 */
export async function listMyInvitations() {
  const response = await api.get("/api/invitations/my");
  const data = assertValidJsonEnvelope(response, "my invitations");
  return Array.isArray(data.invitations) ? data.invitations : [];
}

/**
 * Fetches an authenticated owner's draft or published invitation.
 */
export async function getMyInvitationDetails(id) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.get(`/api/invitations/${encodeURIComponent(id)}`);
  const data = assertValidJsonEnvelope(response, "invitation detail");
  return data.invitation;
}

/**
 * Creates a server-persisted invitation draft (requires authenticated user).
 */
export async function createInvitationDraft(payload) {
  const response = await api.post("/api/invitations", payload);
  const data = assertValidJsonEnvelope(response, "create draft");
  return data.invitation;
}

/**
 * Updates an existing authenticated owner's invitation draft.
 */
export async function updateMyInvitationDraft(id, payload) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.patch(
    `/api/invitations/${encodeURIComponent(id)}`,
    payload
  );
  const data = assertValidJsonEnvelope(response, "update draft");
  return data.invitation;
}

/**
 * Deletes an unpaid draft on the backend server.
 */
export async function deleteDraftInvitation(id) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.delete(`/api/invitations/${encodeURIComponent(id)}`);
  return assertValidJsonEnvelope(response, "delete draft");
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Validates file type/size locally before requesting a signed Cloudinary upload signature.
 */
export function validateInvitationImageFile(file) {
  if (!file) {
    return { valid: false, reason: "Please choose an image file." };
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      reason: "Only JPEG, PNG, or WEBP images are permitted.",
    };
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      reason: "Image size must be 10 MB or smaller.",
    };
  }
  return { valid: true, reason: "" };
}

/**
 * Verifies uploaded media URLs match backend Phase 3 Cloudinary HTTPS delivery rules.
 */
export function isApprovedCloudinaryImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.hostname.toLowerCase() !== "res.cloudinary.com") return false;
    const parts = parsed.pathname.split("/").filter(Boolean);
    return parts.length >= 4 && parts[1] === "image" && parts[2] === "upload";
  } catch {
    return false;
  }
}

/**
 * Uploads an image via the authenticated backend `/api/invitations/upload-signature` endpoint
 * directly to Cloudinary without touching backend storage or exposing secrets.
 */
export async function uploadInvitationMediaFile(file, onProgress) {
  const check = validateInvitationImageFile(file);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  onProgress?.(10);
  const sigRes = await api.post("/api/invitations/upload-signature", {
    fileType: file.type,
    fileSizeBytes: file.size,
  });
  const sig = assertValidJsonEnvelope(sigRes, "upload signature");

  if (!sig.uploadUrl || !sig.signature || !sig.apiKey || !sig.timestamp) {
    throw new Error("Upload signature payload is incomplete.");
  }

  onProgress?.(35);
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", String(sig.apiKey));
  formData.append("timestamp", String(sig.timestamp));
  formData.append("signature", String(sig.signature));
  if (sig.folder) formData.append("folder", String(sig.folder));
  if (sig.allowedFormats) formData.append("allowed_formats", String(sig.allowedFormats));
  if (sig.uploadPreset) formData.append("upload_preset", String(sig.uploadPreset));
  if (sig.publicId) formData.append("public_id", String(sig.publicId));

  const uploadRes = await fetch(sig.uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!uploadRes.ok) {
    const errBody = await uploadRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || "Cloudinary upload failed. Please try again."
    );
  }

  onProgress?.(90);
  const uploaded = await uploadRes.json();
  const secureUrl = uploaded?.secure_url || "";
  if (!isApprovedCloudinaryImageUrl(secureUrl)) {
    throw new Error("Uploaded image URL failed security validation.");
  }

  onProgress?.(100);
  return secureUrl;
}

/**
 * Requests a Razorpay publish order from the authoritative backend endpoint.
 */
export async function createInvitationPaymentOrder(id, payload) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/payment/create-order`,
    payload
  );
  return assertValidJsonEnvelope(response, "create payment order");
}

/**
 * Verifies completed Razorpay payment signature against backend payment controller.
 */
export async function verifyInvitationPayment(id, payload) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/payment/verify`,
    payload
  );
  return assertValidJsonEnvelope(response, "verify payment");
}

/**
 * Publishes an invitation on the server after verified payment.
 */
export async function publishInvitationDraft(id, payload = {}) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/publish`,
    payload
  );
  return assertValidJsonEnvelope(response, "publish invitation");
}

/**
 * Reports failed or cancelled Razorpay checkout back to backend for clean retry recovery.
 */
export async function reportInvitationPaymentFailure(id, payload = {}) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/payment/failure`,
    payload
  );
  return assertValidJsonEnvelope(response, "report payment failure");
}

/**
 * Initiates a package upgrade Razorpay order for an already-published invitation.
 */
export async function createInvitationUpgradeOrder(id, payload) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/upgrade/create-order`,
    payload
  );
  return assertValidJsonEnvelope(response, "create upgrade order");
}

/**
 * Fetches a permanently published public digital wedding invitation by slug.
 */
export async function getPublicInvitationBySlug(slug) {
  if (!slug || typeof slug !== "string") {
    throw new Error("Invitation slug is required.");
  }
  const response = await api.get(
    `/api/invitations/public/${encodeURIComponent(slug.trim())}`
  );
  const data = assertValidJsonEnvelope(response, "public invitation");
  if (!data.invitation || data.invitation.status !== "PUBLISHED") {
    throw new Error("Invitation not found or not yet published.");
  }
  return data.invitation;
}

/**
 * Fetches authenticated share link, WhatsApp share text, and OG metadata for a published invitation.
 */
export async function getInvitationShareInfo(id) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.get(`/api/invitations/${encodeURIComponent(id)}/share`);
  return assertValidJsonEnvelope(response, "share info");
}

/**
 * Generates or retrieves an unguessable shareable preview link for an unpaid draft invitation.
 * Always remains watermarked until payment verification completes.
 */
export async function createInvitationPreviewShareLink(id) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/preview-share`
  );
  return assertValidJsonEnvelope(response, "preview share link");
}

/**
 * Fetches an unpaid watermarked shared preview by opaque token (no login required).
 * Always enforces watermarked === true on the client as defense-in-depth.
 */
export async function getSharedInvitationPreview(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Preview token is required.");
  }
  const response = await api.get(
    `/api/invitations/preview/${encodeURIComponent(token.trim())}`
  );
  const data = assertValidJsonEnvelope(response, "shared preview");
  if (!data.preview) {
    throw new Error("Preview link not found or expired.");
  }
  return {
    ...data.preview,
    status: "PREVIEW",
    watermarked: true,
    watermarkLabel: "UNPAID PREVIEW",
  };
}

/**
 * Switches template within the same paid tier at zero extra charge.
 */
export async function switchPublishedTemplateSameTier(id, targetTemplateSlug) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.post(
    `/api/invitations/${encodeURIComponent(id)}/switch-template`,
    { targetTemplateSlug }
  );
  const data = assertValidJsonEnvelope(response, "switch template");
  return data.invitation;
}

/**
 * Dynamically loads the official Razorpay Checkout SDK once per session.
 */
export function loadRazorpayCheckoutSdk() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (typeof window.Razorpay === "function") {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(typeof window.Razorpay === "function"));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === "function");
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Validates that a dynamic asset URL uses a safe web scheme or single-slash relative path.
 * Blocks javascript:, data:, vbscript:, and protocol-relative // URLs.
 * @param {string} url
 * @returns {string}
 */
export function sanitizeAssetUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }

  return "";
}

/**
 * Extracts 1-2 uppercase initials from couple names in Bride-first order for monograms and seals.
 * @param {string} groomName
 * @param {string} brideName
 * @returns {string}
 */
export function buildCoupleMonogram(groomName = "", brideName = "") {
  const b = String(brideName || "").trim().charAt(0).toUpperCase();
  const g = String(groomName || "").trim().charAt(0).toUpperCase();
  if (b && g) return `${b} & ${g}`;
  if (b || g) return b || g;
  return "A & R";
}

/**
 * Public guest RSVP submission for published Luxury invitations.
 */
export async function submitPublicInvitationRsvp(slug, payload) {
  if (!slug) throw new Error("Invitation slug is required.");
  const response = await api.post(
    `/api/invitations/public/${encodeURIComponent(slug)}/rsvp`,
    payload
  );
  return assertValidJsonEnvelope(response, "submit invitation rsvp");
}

/**
 * Public Guest Wishes wall lookup for published Luxury invitations.
 */
export async function getPublicInvitationWishes(slug) {
  if (!slug) throw new Error("Invitation slug is required.");
  const response = await api.get(
    `/api/invitations/public/${encodeURIComponent(slug)}/wishes`
  );
  const data = assertValidJsonEnvelope(response, "guest wishes");
  return Array.isArray(data.wishes) ? data.wishes : [];
}

/**
 * Public Guest Wish submission for published Luxury invitations.
 */
export async function submitPublicInvitationWish(slug, payload) {
  if (!slug) throw new Error("Invitation slug is required.");
  const response = await api.post(
    `/api/invitations/public/${encodeURIComponent(slug)}/wishes`,
    payload
  );
  return assertValidJsonEnvelope(response, "submit guest wish");
}

/**
 * Fetches RSVPs (with private guest contact info) & Guest Wishes for the authenticated Luxury owner.
 */
export async function getMyInvitationResponses(id) {
  if (!id) throw new Error("Invitation ID is required.");
  const response = await api.get(
    `/api/invitations/${encodeURIComponent(id)}/responses`
  );
  return assertValidJsonEnvelope(response, "invitation responses");
}

export async function deleteMyInvitationRsvp(id, rsvpId) {
  const response = await api.delete(
    `/api/invitations/${encodeURIComponent(id)}/rsvps/${encodeURIComponent(rsvpId)}`
  );
  return assertValidJsonEnvelope(response, "delete rsvp");
}

export async function deleteMyInvitationWish(id, wishId) {
  const response = await api.delete(
    `/api/invitations/${encodeURIComponent(id)}/wishes/${encodeURIComponent(wishId)}`
  );
  return assertValidJsonEnvelope(response, "delete wish");
}

// ---------------------------------------------------------------------------
// Admin Digital Invitations Manager APIs
// ---------------------------------------------------------------------------

export async function getAdminInvitationsList(params = {}) {
  const response = await api.get("/api/admin/invitations", { params });
  return assertValidJsonEnvelope(response, "admin invitations list");
}

export async function getAdminInvitationDetails(id) {
  const response = await api.get(`/api/admin/invitations/${encodeURIComponent(id)}`);
  return assertValidJsonEnvelope(response, "admin invitation details");
}

export async function createAdminInvitationRecord(payload) {
  const response = await api.post("/api/admin/invitations", payload);
  return assertValidJsonEnvelope(response, "create admin invitation");
}

export async function updateAdminInvitationRecord(id, payload) {
  const response = await api.put(`/api/admin/invitations/${encodeURIComponent(id)}`, payload);
  return assertValidJsonEnvelope(response, "update admin invitation");
}

export async function publishAdminInvitationDirect(id, payload = {}) {
  const response = await api.post(
    `/api/admin/invitations/${encodeURIComponent(id)}/publish`,
    payload
  );
  return assertValidJsonEnvelope(response, "admin publish invitation");
}

export async function toggleAdminInvitationArchive(id) {
  const response = await api.patch(
    `/api/admin/invitations/${encodeURIComponent(id)}/toggle`
  );
  return assertValidJsonEnvelope(response, "toggle admin invitation");
}

export async function deleteAdminInvitationRecord(id) {
  const response = await api.delete(`/api/admin/invitations/${encodeURIComponent(id)}`);
  return assertValidJsonEnvelope(response, "delete admin invitation");
}

export async function getAdminInvitationCatalogData() {
  const response = await api.get("/api/admin/invitations/catalog");
  return assertValidJsonEnvelope(response, "admin invitation catalog");
}

export async function createAdminTemplateRecord(payload) {
  const response = await api.post("/api/admin/invitations/templates", payload);
  return assertValidJsonEnvelope(response, "create admin template");
}

export async function updateAdminTemplateRecord(id, payload) {
  const response = await api.put(
    `/api/admin/invitations/templates/${encodeURIComponent(id)}`,
    payload
  );
  return assertValidJsonEnvelope(response, "update admin template");
}

export async function toggleAdminTemplateRecord(id) {
  const response = await api.patch(
    `/api/admin/invitations/templates/${encodeURIComponent(id)}/toggle`
  );
  return assertValidJsonEnvelope(response, "toggle admin template");
}

export async function updateAdminPackageRecord(id, payload) {
  const response = await api.put(
    `/api/admin/invitations/packages/${encodeURIComponent(id)}`,
    payload
  );
  return assertValidJsonEnvelope(response, "update admin package");
}
