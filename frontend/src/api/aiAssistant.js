import api from "./axios";

const AI_GUEST_TOKEN_KEY = "beplanr_ai_guest_token";
const SIGNED_GUEST_TOKEN_RE = /^[a-f0-9]{24,64}\.[a-f0-9]{64}$/i;

function isAuthenticatedCustomer() {
  if (typeof window === "undefined") return false;
  return Boolean(window.localStorage?.getItem("fa_token"));
}

export function getStoredGuestToken() {
  if (typeof window === "undefined" || isAuthenticatedCustomer()) return "";
  try {
    const raw = String(window.sessionStorage?.getItem(AI_GUEST_TOKEN_KEY) || "").trim();
    return SIGNED_GUEST_TOKEN_RE.test(raw) ? raw : "";
  } catch {
    return "";
  }
}

export function storeGuestToken(token) {
  if (typeof window === "undefined" || isAuthenticatedCustomer()) return;
  const clean = String(token || "").trim();
  if (!SIGNED_GUEST_TOKEN_RE.test(clean)) return;
  try {
    window.sessionStorage?.setItem(AI_GUEST_TOKEN_KEY, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredGuestToken() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage?.removeItem(AI_GUEST_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildGuestRequestConfig() {
  const token = getStoredGuestToken();
  return token ? { headers: { "x-ai-session-token": token } } : undefined;
}

function unwrapResponse(response, fallbackError = "AI assistant request failed") {
  const payload = response?.data;
  if (!payload || payload.ok === false) {
    throw new Error(payload?.error || fallbackError);
  }
  const data = payload.data || {};
  if (data.sessionType === "guest" && data.guestToken) {
    storeGuestToken(data.guestToken);
  } else if (data.sessionType === "customer") {
    clearStoredGuestToken();
  }
  if (data.guestToken) {
    const { guestToken: _omitted, ...safeData } = data;
    return safeData;
  }
  return data;
}

export async function fetchAiConversation() {
  const response = await api.get("/api/ai-assistant/conversation", buildGuestRequestConfig());
  return unwrapResponse(response, "Failed to load conversation");
}

export async function sendAiMessage({ message, language = "auto", contextUpdates } = {}) {
  const response = await api.post(
    "/api/ai-assistant/message",
    {
      message,
      language,
      ...(contextUpdates ? { contextUpdates } : {}),
    },
    buildGuestRequestConfig()
  );
  return unwrapResponse(response, "Failed to send message");
}

export async function searchAiVendors(filters = {}) {
  const response = await api.post("/api/ai-assistant/search", filters, buildGuestRequestConfig());
  return unwrapResponse(response, "Vendor search failed");
}

export async function compareAiVendors({
  vendors = [],
  eventDate = "",
  budgetInr = 0,
  guestCount = 0,
  language = "en",
} = {}) {
  const response = await api.post(
    "/api/ai-assistant/compare",
    {
      vendors,
      eventDate,
      budgetInr,
      guestCount,
      language,
    },
    buildGuestRequestConfig()
  );
  return unwrapResponse(response, "Vendor comparison failed");
}

export async function generateAiEventPlan(planInput = {}) {
  const response = await api.post("/api/ai-assistant/plan", planInput, buildGuestRequestConfig());
  return unwrapResponse(response, "Failed to generate event plan");
}

export async function clearAiConversation() {
  const response = await api.delete("/api/ai-assistant/conversation", buildGuestRequestConfig());
  clearStoredGuestToken();
  return unwrapResponse(response, "Failed to clear conversation");
}

export async function trackAiAnalytics({
  eventType,
  vendorId = "",
  vendorSource = "",
  categorySlug = "",
  city = "",
} = {}) {
  try {
    await api.post(
      "/api/ai-assistant/analytics/event",
      {
        eventType,
        vendorId,
        vendorSource,
        categorySlug,
        city,
      },
      buildGuestRequestConfig()
    );
  } catch {
    // Non-blocking analytics
  }
}

export async function submitAiVendorEnquiry(payload) {
  const response = await api.post(
    "/api/enquiries",
    {
      ...payload,
      source: "ai_chatbox",
    },
    buildGuestRequestConfig()
  );
  const body = response?.data;
  if (!body || body.ok === false) {
    throw new Error(body?.error || "Failed to submit enquiry");
  }
  return body;
}
