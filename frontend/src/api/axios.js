import axios, { AxiosError } from "axios";
import { Capacitor, CapacitorHttp } from "@capacitor/core";

const DEFAULT_PRODUCTION_API_URL = "https://flipsaura-wedding-website.onrender.com";

export function resolveApiBaseUrl({
  rawApiUrl = (import.meta.env?.VITE_API_URL || "").trim(),
  isDev = Boolean(import.meta.env?.DEV),
  isNative = isNativeRuntime(),
  appMode = String(import.meta.env?.VITE_APP_MODE || "").trim().toLowerCase(),
} = {}) {
  const cleaned = String(rawApiUrl || "").trim().replace(/\/+$/, "");
  const isLocalTarget = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned);
  const isHttpsUrl = /^https:\/\/[^/\s]+/i.test(cleaned);

  // Android / native customer builds MUST NEVER use localhost or cleartext http://
  if (isNative || appMode === "customer") {
    if (isHttpsUrl && !isLocalTarget) {
      return cleaned;
    }
    return DEFAULT_PRODUCTION_API_URL;
  }

  // Standard website behavior preserved unchanged
  if (isDev && (!cleaned || isLocalTarget)) {
    return "";
  }
  return cleaned;
}

const resolvedBaseUrl = resolveApiBaseUrl();

function safeParseJsonPayload(payload) {
  if (typeof payload !== "string") return payload;
  const trimmed = payload.trim();
  if (!trimmed) return payload;
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      // Guard against double-encoded JSON strings from native HTTP bridges
      if (typeof parsed === "string") {
        const inner = parsed.trim();
        if (
          (inner.startsWith("{") && inner.endsWith("}")) ||
          (inner.startsWith("[") && inner.endsWith("]"))
        ) {
          return JSON.parse(inner);
        }
      }
      return parsed;
    } catch {
      return payload;
    }
  }
  return payload;
}

function buildFullRequestUrl(config) {
  const rawUrl = String(config.url || "");
  let fullUrl = /^https?:\/\//i.test(rawUrl)
    ? rawUrl
    : `${String(config.baseURL || "").replace(/\/+$/, "")}/${rawUrl.replace(/^\/+/, "")}`;

  if (config.params && typeof config.params === "object") {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(config.params)) {
      if (v !== undefined && v !== null) search.append(k, String(v));
    }
    const qs = search.toString();
    if (qs) {
      fullUrl += (fullUrl.includes("?") ? "&" : "?") + qs;
    }
  }
  return fullUrl;
}

function isNativeRuntime() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function normalizeNativeHeaders(rawHeaders, stripContentType = false) {
  const headers = {};
  const plain =
    rawHeaders && typeof rawHeaders.toJSON === "function"
      ? rawHeaders.toJSON()
      : rawHeaders || {};

  for (const [key, value] of Object.entries(plain)) {
    if (value === undefined || value === null) continue;
    const lower = key.toLowerCase();
    // CapacitorHttpUrlConnection checks exact "Content-Type" casing on Android
    if (lower === "content-type") {
      if (!stripContentType) {
        headers["Content-Type"] = String(value);
      }
    } else if (lower === "authorization") {
      headers["Authorization"] = String(value);
    } else {
      headers[key] = String(value);
    }
  }
  return headers;
}

const NATIVE_DEFAULT_TIMEOUT_MS = 60000;
const NATIVE_COLD_START_RETRY_DELAY_MS = 1500;
const RETRYABLE_HTTP_STATUSES = new Set([502, 503, 504]);

function isRetryableNativeGetFailure(method, url, error) {
  if (method !== "GET") return false;
  if (/payment|razorpay/i.test(String(url || ""))) return false;
  const status = Number(error?.response?.status || 0);
  if (RETRYABLE_HTTP_STATUSES.has(status)) return true;
  const code = String(error?.code || "");
  if (code === AxiosError.ERR_NETWORK || code === AxiosError.ECONNABORTED) return true;
  if (!error?.response && /timeout|timed out|network/i.test(String(error?.message || ""))) {
    return true;
  }
  return false;
}

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Native Android/iOS Axios adapter backed directly by CapacitorHttp.request().
 * Avoids Capacitor's XMLHttpRequest monkey-patch double-JSON-encoding and error-shape quirks
 * on POST/PUT/PATCH/DELETE calls while keeping standard web Axios 100% untouched.
 */
export async function capacitorNativeAdapter(config) {
  // Let FormData / Blob / binary uploads use the standard adapter
  if (
    (typeof FormData !== "undefined" && config.data instanceof FormData) ||
    (typeof Blob !== "undefined" && config.data instanceof Blob) ||
    config.responseType === "blob" ||
    config.responseType === "arraybuffer"
  ) {
    const defaultAdapter = axios.getAdapter(axios.defaults.adapter);
    return defaultAdapter(config);
  }

  const url = buildFullRequestUrl(config);
  const method = String(config.method || "GET").toUpperCase();
  const isBodyless = method === "GET" || method === "HEAD";
  const headers = normalizeNativeHeaders(config.headers, isBodyless);

  let requestData = isBodyless ? undefined : config.data;
  if (!isBodyless && requestData !== undefined && requestData !== null) {
    if (typeof requestData === "string") {
      const parsed = safeParseJsonPayload(requestData);
      if (parsed && typeof parsed === "object") {
        requestData = parsed;
      }
    }
    if (!headers["Content-Type"] && typeof requestData === "object") {
      headers["Content-Type"] = "application/json";
    }
  }

  const configuredTimeout = Number(config.timeout);
  const timeoutMs =
    configuredTimeout > NATIVE_DEFAULT_TIMEOUT_MS
      ? configuredTimeout
      : NATIVE_DEFAULT_TIMEOUT_MS;

  const requestOptions = {
    url,
    method,
    headers,
    connectTimeout: timeoutMs,
    readTimeout: timeoutMs,
    ...(requestData !== undefined ? { data: requestData } : {}),
  };

  const executeOnce = async () => {
    let nativeRes;
    try {
      nativeRes = await CapacitorHttp.request(requestOptions);
    } catch (netErr) {
      const msg = netErr?.message || "Network Error";
      const isTimeout = /timeout|timed out/i.test(msg);
      throw new AxiosError(
        msg,
        isTimeout ? AxiosError.ECONNABORTED : AxiosError.ERR_NETWORK,
        config
      );
    }

    const status = Number(nativeRes?.status || 0);
    const parsedData = safeParseJsonPayload(nativeRes?.data);
    const response = {
      data: parsedData,
      status,
      statusText: status >= 200 && status < 300 ? "OK" : "Error",
      headers: nativeRes?.headers || {},
      config,
    };

    const validateStatus =
      typeof config.validateStatus === "function"
        ? config.validateStatus
        : (s) => s >= 200 && s < 300;

    if (!validateStatus(status)) {
      throw new AxiosError(
        `Request failed with status code ${status}`,
        status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response
      );
    }

    return response;
  };

  const maxRetries = isRetryableNativeGetFailure(method, url, { code: AxiosError.ERR_NETWORK }) ? 2 : 0;
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await executeOnce();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isRetryableNativeGetFailure(method, url, err)) {
        await delayMs(NATIVE_COLD_START_RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function runtimeAdaptiveAdapter(config) {
  if (isNativeRuntime()) {
    return capacitorNativeAdapter(config);
  }
  const defaultAdapter = axios.getAdapter(axios.defaults.adapter);
  return defaultAdapter(config);
}

const api = axios.create({
  baseURL: resolvedBaseUrl,
  withCredentials: true,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
  adapter: runtimeAdaptiveAdapter,
});

// Attach the stored JWT to every backend request when available.
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("fa_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response && typeof response.data === "string") {
      response.data = safeParseJsonPayload(response.data);
    }
    return response;
  },
  (error) => {
    if (error?.response && typeof error.response.data === "string") {
      error.response.data = safeParseJsonPayload(error.response.data);
    }
    const message = error.response?.data?.error || error.response?.data?.message;
    if (message) {
      error.message = message;
    } else if (!error.response) {
      error.message = "Unable to connect to the server. Please check your internet connection and try again.";
    } else if (error.response.status === 502 || error.response.status === 504) {
      error.message = "Backend server is waking up or temporarily unreachable. Please try again in a few seconds.";
    }
    return Promise.reject(error);
  }
);

export default api;
