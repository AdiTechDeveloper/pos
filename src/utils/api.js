import axios from "axios";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;
console.log("BASE_URL:", BASE_URL);
console.log("LOGIN URL:", `${BASE_URL}/api/login`);

const getAuthHeader = () => {
  const user_detail = localStorage.getItem("user_detail");
  const user = user_detail ? JSON.parse(user_detail) : null;
  const token = user?.token;

  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : {};
};

export const getProducts = (params = {}) =>
  axios.get(`${BASE_URL}/api/products`, {
    headers: getAuthHeader(),
    params: params,
  });

export const getCategories = (config = {}) =>
  axios.get(`${BASE_URL}/api/categories`, {
    headers: getAuthHeader(),
    ...config,
  });

export const getBrands = (config = {}) =>
  axios.get(`${BASE_URL}/api/brands`, {
    headers: getAuthHeader(),
    ...config,
  });

export const scanBarcode = (barcode, branchId) =>
  axios.post(
    `${BASE_URL}/api/sales/scan`,
    { barcode, ...(branchId ? { branch_id: branchId } : {}) },
    { headers: getAuthHeader() },
  );

const generateIdempotencyKey = () =>
  "idemp_" +
  Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

export const createSalesBill = async (payload) => {
  const body = Array.isArray(payload) ? { lines: payload } : payload;

  let key = localStorage.getItem("store_idemp_key");
  if (!key) {
    key = generateIdempotencyKey();
    localStorage.setItem("store_idemp_key", key);
  }
  try {
    const res = await axios.post(`${BASE_URL}/api/sales-bills`, body, {
      headers: {
        ...getAuthHeader(),
        "Idempotency-Key": key,
      },
    });
    localStorage.removeItem("store_idemp_key");
    return res;
  } catch (err) {
    if (err.response) localStorage.removeItem("store_idemp_key");
    throw err;
  }
};

export const fetchProfitLoss = (params = {}) =>
  axios.get(`${BASE_URL}/api/profit-loss`, {
    headers: getAuthHeader(),
    params: params,
  });

export const paySalesBill = async (sales_bill_id, payments, options = {}) => {
  let key = localStorage.getItem("pay_idemp_key");
  if (!key) {
    key = generateIdempotencyKey();
    localStorage.setItem("pay_idemp_key", key);
  }

  const res = await axios.post(
    `${BASE_URL}/api/sales-bills/pay`,
    { sales_bill_id, payments, ...options },
    {
      headers: {
        ...getAuthHeader(),
        "Idempotency-Key": key,
      },
    },
  );

  localStorage.removeItem("pay_idemp_key");

  return res;
};

export const addCustomerAdvance = (payload) =>
  axios.post(`${BASE_URL}/api/customers/advance`, payload, {
    headers: getAuthHeader(),
  });

export const getCustomerWalletBalance = (mobile) =>
  axios.get(`${BASE_URL}/api/customers/wallet-balance/${mobile}`, {
    headers: getAuthHeader(),
  });

export const getAiInsights = (token, branchId) =>
  axios.get(`${BASE_URL}/api/ai-insights`, {
    headers: { Authorization: `Bearer ${token}` },
    params: { branch_id: branchId },
  });

export const refreshAiInsights = (token, branchId) =>
  axios.post(
    `${BASE_URL}/api/ai-insights/refresh`,
    { branch_id: branchId },
    { headers: { Authorization: `Bearer ${token}` } },
  );

export const getAiInsightBranches = (token) =>
  axios.get(`${BASE_URL}/api/ai-insights/branches`, {
    headers: { Authorization: `Bearer ${token}` },
  });


  export const ledgerGet = (path, params = {}) =>
  axios.get(`${BASE_URL}/api/ledger/${path}`, {
    headers: getAuthHeader(),
    params: params,
  });