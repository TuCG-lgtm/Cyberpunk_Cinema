// Central API client for CyberpunkCinema.
// In dev, Vite proxies /api -> http://localhost:4000 (see vite.config.js).
// In production (frontend on Vercel, backend on Render), VITE_API_URL
// points at the deployed backend, e.g. https://lotus-cinema-backend.onrender.com

const API_BASE = import.meta.env.VITE_API_URL || "";
// make a server-relative asset path (e.g. an avatar) work in dev and production
export const assetUrl = (u) => (u && u.startsWith("/") ? API_BASE + u : u);

const TOKEN_KEY = "lotus_token";
const USER_KEY = "lotus_user";

export const Auth = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event("auth-change"));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event("auth-change"));
  },
};

export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (Auth.token) headers.Authorization = `Bearer ${Auth.token}`;

  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong");
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

// convenience helpers
export const MoviesAPI = {
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api(`/movies${qs ? "?" + qs : ""}`);
  },
  get: (id) => api(`/movies/${id}`),
  genres: () => api(`/movies/genres`),
  addReview: (id, stars, comment) =>
    api(`/movies/${id}/reviews`, { method: "POST", body: { stars, comment } }),
  // manager
  create: (m) => api(`/movies`, { method: "POST", body: m }),
  update: (id, m) => api(`/movies/${id}`, { method: "PUT", body: m }),
  archive: (id) => api(`/movies/${id}`, { method: "DELETE" }),
  setStatus: (id, status) =>
    api(`/movies/${id}/status`, { method: "PATCH", body: { status } }),

  // manager: upload an image, returns { url }
  upload: async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API_BASE}/api/uploads`, {
      method: "POST",
      headers: Auth.token ? { Authorization: `Bearer ${Auth.token}` } : {},
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Upload failed");
    return data.url && data.url.startsWith("/") ? { ...data, url: API_BASE + data.url } : data;
  },
  // manager: permanently delete (the existing `archive` only hides the movie)
  destroy: (id) => api(`/movies/${id}/permanent`, { method: "DELETE" }),
  };

export const BannerAPI = {
  live: () => api(`/banner`),
  draft: () => api(`/banner/draft`),
  saveDraft: (slides) => api(`/banner/draft`, { method: "PUT", body: { slides } }),
  publish: () => api(`/banner/publish`, { method: "POST" }),
  revert: () => api(`/banner/revert`, { method: "POST" }),
};

export const HomeLocationsAPI = {
  get: () => api(`/home-locations`),
  save: (cards) => api(`/home-locations`, { method: "PUT", body: { cards } }),
};

export const PopupAPI = {
  get: () => api(`/popup`),
  save: (popup) => api(`/popup`, { method: "PUT", body: popup }),
};

export const ShowtimesAPI = {
  seats: (id) => api(`/showtimes/${id}/seats`),
  halls: () => api(`/showtimes/meta/halls`),
  byDate: (date) => api(`/showtimes/by-date/${date}`),
  calendar: (from, to) => api(`/showtimes/calendar/${from}/${to}`),
  create: (s) => api(`/showtimes`, { method: "POST", body: s }),
  createBulk: (slots) => api(`/showtimes/bulk`, { method: "POST", body: { slots } }),
  // manager
  list: () => api(`/showtimes`),
  update: (id, s) => api(`/showtimes/${id}`, { method: "PUT", body: s }),
  remove: (id) => api(`/showtimes/${id}`, { method: "DELETE" }),
};

export const BookingsAPI = {
  create: (b) => api(`/bookings`, { method: "POST", body: b }),
  mine: () => api(`/bookings/mine`),
  get: (id) => api(`/bookings/${id}`),
  cancel: (id) => api(`/bookings/${id}/cancel`, { method: "POST" }),
};

export const NotificationsAPI = {
  list: () => api(`/notifications`),
};

export const CollectionAPI = {
  get: () => api(`/collection`),
  redeem: (rewardKey) => api(`/collection/redeem`, { method: "POST", body: { rewardKey } }),
};

export const FavoritesAPI = {
  list: () => api(`/favorites`),
  add: (movieId) => api(`/favorites/${movieId}`, { method: "POST" }),
  remove: (movieId) => api(`/favorites/${movieId}`, { method: "DELETE" }),
};

// Snacks & drinks (concessions)
export const ConcessionsAPI = {
  list: () => api(`/concessions`),
  listAll: () => api(`/concessions?all=1`),
  // manager
  create: (i) => api(`/concessions`, { method: "POST", body: i }),
  update: (id, i) => api(`/concessions/${id}`, { method: "PUT", body: i }),
  remove: (id) => api(`/concessions/${id}`, { method: "DELETE" }),
  destroy: (id) => api(`/concessions/${id}/permanent`, { method: "DELETE" }),
};

export const HomeCombosAPI = {
  get: () => api(`/home-combos`),
  save: (body) => api(`/home-combos`, { method: "PUT", body }),
};

export const OffersAPI = {
  list: () => api(`/offers`),
  adminList: () => api(`/offers/admin`),
  create: (body) => api(`/offers`, { method: "POST", body }),
  update: (id, body) => api(`/offers/${id}`, { method: "PUT", body }),
  remove: (id) => api(`/offers/${id}`, { method: "DELETE" }),
  checkCode: (code) => api(`/offers/check-code`, { method: "POST", body: { code } }),
};

export const LocationsAPI = {
  list: () => api(`/locations`),
  adminList: () => api(`/locations/admin`),
  create: (body) => api(`/locations`, { method: "POST", body }),
  update: (id, body) => api(`/locations/${id}`, { method: "PUT", body }),
  remove: (id) => api(`/locations/${id}`, { method: "DELETE" }),
};

export const MessagesAPI = {
  mine: (after = 0) => api(`/messages/mine${after ? `?after=${after}` : ""}`),
  send: (body) => api(`/messages`, { method: "POST", body: { body } }),
  unreadCount: () => api(`/messages/unread-count`),
  conversations: ({ q = "", status = "ALL" } = {}) =>
    api(`/messages/conversations?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`),
  conversation: (id, after = 0) =>
    api(`/messages/conversations/${id}${after ? `?after=${after}` : ""}`),
  reply: (id, body) => api(`/messages/conversations/${id}/reply`, { method: "POST", body: { body } }),
  setStatus: (id, status) =>
    api(`/messages/conversations/${id}/status`, { method: "PATCH", body: { status } }),
};

export const BakongAPI = {
  status: () => api(`/bakong/status`),
  check: (bookingId) => api(`/bakong/check/${bookingId}`),
};

export const AcledaAPI = {
  status: () => api(`/acleda/status`),
  pay: (bookingId) => api(`/acleda/pay/${bookingId}`, { method: "POST" }),
  check: (bookingId) => api(`/acleda/check/${bookingId}`),
};

export const ManagerAPI = {
  dashboard: () => api(`/manager/dashboard`),
  bookings: () => api(`/manager/bookings`),
  occupancy: () => api(`/manager/occupancy`),
  reports: () => api(`/manager/reports`),
};

export const AuthAPI = {
  login: (email, password) =>
    api(`/auth/login`, { method: "POST", body: { email, password } }),
  register: (payload) => api(`/auth/register`, { method: "POST", body: payload }),
  otpRequest: (payload) => api(`/auth/otp/request`, { method: "POST", body: payload }),
  otpVerify: (payload) => api(`/auth/otp/verify`, { method: "POST", body: payload }),
  phoneCheck: (payload) => api(`/auth/phone/check`, { method: "POST", body: payload }),
  firebaseVerify: (payload) => api(`/auth/firebase`, { method: "POST", body: payload }),
  googleVerify: (payload) => api(`/auth/google`, { method: "POST", body: payload }),
  me: () => api(`/auth/me`),
  updateMe: (payload) => api(`/auth/me`, { method: "PUT", body: payload }),
  deleteMe: () => api(`/auth/me`, { method: "DELETE", body: { confirm: "DELETE" } }),
  membership: () => api(`/auth/membership`),
  uploadAvatar: async (blob) => {
    const fd = new FormData();
    fd.append("file", blob, "avatar.jpg");
    const res = await fetch(`${API_BASE}/api/auth/avatar`, {
      method: "POST",
      headers: Auth.token ? { Authorization: `Bearer ${Auth.token}` } : {},
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Upload failed");
    return data.user;
  },
  removeAvatar: () => api(`/auth/avatar`, { method: "DELETE" }).then((d) => d.user),
  changePassword: (current, next) =>
    api(`/auth/password`, { method: "POST", body: { current, next } }),
};
