import axios from "axios";

const rawApiUrl = (import.meta.env.VITE_API_URL || "").trim();
const isLocalTarget = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(rawApiUrl);
const resolvedBaseUrl =
  import.meta.env.DEV && (!rawApiUrl || isLocalTarget)
    ? ""
    : rawApiUrl;

const api = axios.create({
  baseURL: resolvedBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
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
  (response) => response,
  (error) => {
    const message = error.response?.data?.error || error.response?.data?.message;
    if (message) {
      error.message = message;
    } else if (!error.response) {
      error.message = "Unable to connect to the server. Please make sure the backend server is running and try again.";
    } else if (error.response.status === 502 || error.response.status === 504) {
      error.message = "Backend server is unreachable. Please ensure the backend is running on port 5000.";
    }
    return Promise.reject(error);
  }
);

export default api;
