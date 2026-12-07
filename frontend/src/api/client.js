import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "/api";
const ACCESS = "ep.access";
const REFRESH = "ep.refresh";

export const tokens = {
  get access() { return localStorage.getItem(ACCESS); },
  get refresh() { return localStorage.getItem(REFRESH); },
  set({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

const api = axios.create({ baseURL: API_URL, headers: { "Content-Type": "application/json" } });

api.interceptors.request.use((config) => {
  const access = tokens.access;
  if (access) config.headers.Authorization = `Bearer ${access}`;
  return config;
});

// Single in-flight refresh shared by all requests that hit a 401 at the same time.
let refreshing = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.includes("/auth/login") || original?.url?.includes("/auth/refresh");
    if (error.response?.status === 401 && !original._retry && !isAuthCall && tokens.refresh) {
      original._retry = true;
      try {
        refreshing =
          refreshing ||
          axios.post(`${API_URL}/auth/refresh/`, { refresh: tokens.refresh }).then((r) => {
            tokens.set(r.data);
            return r.data.access;
          });
        const access = await refreshing;
        original.headers.Authorization = `Bearer ${access}`;
        return api(original);
      } catch (e) {
        tokens.clear();
        window.dispatchEvent(new Event("ep:logout"));
        return Promise.reject(e);
      } finally {
        refreshing = null;
      }
    }
    return Promise.reject(error);
  }
);

/** Convert any DRF error payload into a readable message. */
export function errorMessage(err) {
  const data = err?.response?.data;
  if (!data) return err?.message || "Network error";
  if (typeof data === "string") return data.slice(0, 300);
  if (data.detail) return data.detail;
  if (Array.isArray(data)) return data.join(" ");
  return Object.entries(data)
    .map(([k, v]) => {
      const msg = Array.isArray(v) ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : x)).join(" ") : typeof v === "object" ? JSON.stringify(v) : v;
      return k === "non_field_errors" ? msg : `${k}: ${msg}`;
    })
    .join(" · ");
}

export default api;
