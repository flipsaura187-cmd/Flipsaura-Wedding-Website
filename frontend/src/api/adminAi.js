import api from "./axios";

function unwrap(response, fallbackError = "Admin AI request failed") {
  const body = response?.data;
  if (!body || body.ok === false) {
    throw new Error(body?.error || fallbackError);
  }
  return body.data || {};
}

export async function fetchAdminAiKnowledge(params = {}) {
  const response = await api.get("/api/admin/ai/knowledge", { params });
  return unwrap(response, "Failed to load FAQ knowledge entries");
}

export async function createAdminAiKnowledge(payload) {
  const response = await api.post("/api/admin/ai/knowledge", payload);
  return unwrap(response, "Failed to create FAQ entry");
}

export async function updateAdminAiKnowledge(id, payload) {
  const response = await api.put(`/api/admin/ai/knowledge/${encodeURIComponent(id)}`, payload);
  return unwrap(response, "Failed to update FAQ entry");
}

export async function toggleAdminAiKnowledge(id, active) {
  const response = await api.patch(
    `/api/admin/ai/knowledge/${encodeURIComponent(id)}/toggle`,
    active !== undefined ? { active } : {}
  );
  return unwrap(response, "Failed to update FAQ status");
}

export async function deleteAdminAiKnowledge(id) {
  const response = await api.delete(`/api/admin/ai/knowledge/${encodeURIComponent(id)}`);
  return unwrap(response, "Failed to delete FAQ entry");
}

export async function seedAdminAiVerifiedDefaults() {
  const response = await api.post("/api/admin/ai/knowledge/seed-verified");
  return unwrap(response, "Failed to load verified default FAQs");
}

export async function fetchAdminAiAnalytics(params = {}) {
  const response = await api.get("/api/admin/ai/analytics", { params });
  return unwrap(response, "Failed to load AI analytics");
}
