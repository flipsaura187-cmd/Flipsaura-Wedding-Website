import api from "./axios";

function unwrapResponse(response, fallbackError = "AI assistant request failed") {
  const payload = response?.data;
  if (!payload || payload.ok === false) {
    throw new Error(payload?.error || fallbackError);
  }
  return payload.data || {};
}

export async function fetchAiConversation() {
  const response = await api.get("/api/ai-assistant/conversation");
  return unwrapResponse(response, "Failed to load conversation");
}

export async function sendAiMessage({ message, language = "auto", contextUpdates } = {}) {
  const response = await api.post("/api/ai-assistant/message", {
    message,
    language,
    ...(contextUpdates ? { contextUpdates } : {}),
  });
  return unwrapResponse(response, "Failed to send message");
}

export async function searchAiVendors(filters = {}) {
  const response = await api.post("/api/ai-assistant/search", filters);
  return unwrapResponse(response, "Vendor search failed");
}

export async function compareAiVendors({
  vendors = [],
  eventDate = "",
  budgetInr = 0,
  guestCount = 0,
  language = "en",
} = {}) {
  const response = await api.post("/api/ai-assistant/compare", {
    vendors,
    eventDate,
    budgetInr,
    guestCount,
    language,
  });
  return unwrapResponse(response, "Vendor comparison failed");
}

export async function generateAiEventPlan(planInput = {}) {
  const response = await api.post("/api/ai-assistant/plan", planInput);
  return unwrapResponse(response, "Failed to generate event plan");
}

export async function clearAiConversation() {
  const response = await api.delete("/api/ai-assistant/conversation");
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
    await api.post("/api/ai-assistant/analytics/event", {
      eventType,
      vendorId,
      vendorSource,
      categorySlug,
      city,
    });
  } catch {
    // Non-blocking analytics
  }
}

export async function submitAiVendorEnquiry(payload) {
  const response = await api.post("/api/enquiries", {
    ...payload,
    source: "ai_chatbox",
  });
  const body = response?.data;
  if (!body || body.ok === false) {
    throw new Error(body?.error || "Failed to submit enquiry");
  }
  return body;
}
