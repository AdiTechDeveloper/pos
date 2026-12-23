import axios from "axios";
import { toast } from "react-toastify";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;
axios.defaults.baseURL = BASE_URL;

axios.interceptors.request.use((config) => {
  const user_detail = localStorage.getItem("user_detail");
  const user = user_detail ? JSON.parse(user_detail) : null;
  const token = user?.token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (!config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }
  return config;
});

/* ---------- Double click guard (poore POS ke liye) ----------
 * Koi save / create / delete request (same method + URL + data) abhi chal hi rahi ho aur wahi
 * dobara aa jaye (button par do baar click, Enter + click), to doosri server par nahi jaati aur
 * chupchap ruk jaati hai: ek click = ek bill / ek payment. Doosre click ka handler aage nahi badhta,
 * isliye uske baad wale kaam (photo upload, payment, toast) bhi do baar nahi hote.
 * Jo request jaan-boojh kar ek saath do baar chalani ho, uske config mein `allowDuplicate: true` do.
 */
const MUTATING = new Set(["post", "put", "patch", "delete"]);
// Ye POST sirf data padhte hain: same barcode do baar scan karna ya report dobara mangna sahi hai
const READ_ONLY_POSTS = [
  /\/scan(\?|$)/,
  /\/reports\//,
  /\/print-data(\?|$)/,
  /\/match-for-purchase(\?|$)/,
  /\/pos-terminals\/resolve(\?|$)/,
];
const STALE_MS = 2 * 60 * 1000; // itni der baad bhi entry padi ho to use bhool jao (atki request)
const inFlight = new Map(); // key -> start time

const bodyKey = (data) => {
  if (data == null) return "";
  if (typeof data === "string") return data;
  if (typeof FormData !== "undefined" && data instanceof FormData) {
    const parts = [];
    for (const [k, v] of data.entries()) {
      parts.push(
        `${k}=${typeof v === "string" ? v : `file:${v.name}:${v.size}:${v.lastModified}`}`,
      );
    }
    return `fd:${parts.join("&")}`;
  }
  if (typeof Blob !== "undefined" && data instanceof Blob) {
    return `blob:${data.size}:${data.type}`;
  }
  try {
    return JSON.stringify(data);
  } catch (e) {
    return null; // pehchaan nahi bani: is request ko mat roko
  }
};

const releaseKey = (config) => {
  if (config?.__dupKey) inFlight.delete(config.__dupKey);
};

axios.interceptors.request.use((config) => {
  const method = String(config.method || "get").toLowerCase();
  const url = String(config.url || "");
  if (
    !MUTATING.has(method) ||
    config.allowDuplicate ||
    READ_ONLY_POSTS.some((re) => re.test(url))
  ) {
    return config;
  }

  const body = bodyKey(config.data);
  if (body == null) return config;
  const key = `${method} ${axios.getUri(config)} ${body}`;

  const startedAt = inFlight.get(key);
  if (startedAt && Date.now() - startedAt < STALE_MS) {
    console.warn("Duplicate request roki gayi (pehli abhi chal rahi hai):", method.toUpperCase(), url);
    config.adapter = () => new Promise(() => {}); // kabhi poori nahi hoti: doosre click ka koi asar nahi
    return config;
  }

  inFlight.set(key, Date.now());
  config.__dupKey = key;
  return config;
});

axios.interceptors.response.use(
  (response) => {
    releaseKey(response.config);
    return response;
  },
  (error) => {
    releaseKey(error?.config);
    return Promise.reject(error);
  },
);

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error?.config?.url || "");
    const isLoginCall = requestUrl.endsWith("/api/login");

    if (
      error.response &&
      error.response.status === 401 &&
      !isLoginCall
    ) {
      localStorage.removeItem("user_detail");
      localStorage.removeItem("cart_detail");
      toast.error("Session Expired. Please login again.");
      window.location.href = "/";
      return Promise.reject(error);
    }
    return Promise.reject(error);
  },
);

export default axios;
