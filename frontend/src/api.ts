import type {
  Account,
  AppSettings,
  CatalogSkin,
  HistoryStats,
  Meta,
  RefreshResult,
  ServerChanSettings,
  StoreView,
  WebAuthSession,
  WishItem,
} from "./types";

const BASE = "/api";

export class ApiClientError extends Error {
  code: string;
  status: number;
  accountId?: string;

  constructor(message: string, code: string, status: number, accountId?: string) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.accountId = accountId;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(BASE + path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiClientError("无法连接服务端，请检查网络连接后重试", "network_error", 0);
  }
  const text = await resp.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }
  if (!resp.ok) {
    const payload = data as {
      error?: { code?: string; message?: string };
      detail?: string;
      account_id?: string;
    };
    throw new ApiClientError(
      payload.error?.message || payload.detail || `请求失败（HTTP ${resp.status}）`,
      payload.error?.code || "http_error",
      resp.status,
      payload.account_id,
    );
  }
  return data as T;
}

const qs = (accountId?: string | null) =>
  accountId ? `?account_id=${encodeURIComponent(accountId)}` : "";

export const api = {
  /* ------------------------------ 公网网页鉴权 ------------------------------ */
  getAuthSession: () => request<WebAuthSession>("/auth/session"),

  webLogin: (username: string, password: string, remember = true) =>
    request<{ authenticated: boolean; username: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password, remember }),
    }),

  webLogout: () =>
    request<{ authenticated: boolean }>("/auth/logout", { method: "POST" }),

  revokeAllSessions: () =>
    request<{ revoked: boolean; authenticated: boolean }>("/auth/revoke-all", {
      method: "POST",
    }),

  /* ------------------------------ 基础 ------------------------------ */
  getMeta: () => request<Meta>("/meta"),

  listAccounts: () =>
    request<{ accounts: Account[]; active_account_id: string | null }>("/accounts"),

  login: (username: string, password: string, region: string) =>
    request<{ account: Account; store: StoreView }>("/accounts/login", {
      method: "POST",
      body: JSON.stringify({ username, password, region }),
    }),

  loginWithCookie: (cookie: string, region: string) =>
    request<{ account: Account; store: StoreView }>("/accounts/login-cookie", {
      method: "POST",
      body: JSON.stringify({ cookie, region }),
    }),

  submitMfa: (accountId: string, code: string) =>
    request<{ store: StoreView }>(`/accounts/${accountId}/mfa`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  activateAccount: (accountId: string) =>
    request<{ active_account_id: string }>(`/accounts/${accountId}/activate`, { method: "POST" }),

  relogin: (accountId: string) =>
    request<{ store: StoreView }>(`/accounts/${accountId}/relogin`, { method: "POST" }),

  deleteAccount: (accountId: string) =>
    request<{ deleted: string }>(`/accounts/${accountId}`, { method: "DELETE" }),

  getStore: (accountId?: string) =>
    request<{ account_id: string; store: StoreView }>(`/store${qs(accountId)}`),

  refreshStore: () =>
    request<{ results: RefreshResult[] }>("/store/refresh", { method: "POST" }),

  /* ------------------------------ 历史 ------------------------------ */
  getHistory: (accountId?: string | null) =>
    request<{ account_id: string | null; stats: HistoryStats }>(`/history${qs(accountId)}`),

  clearHistory: (accountId?: string | null) =>
    request<{ removed: number }>(`/history${qs(accountId)}`, { method: "DELETE" }),

  /* ------------------------------ 心愿 ------------------------------ */
  getWishlist: () => request<{ items: WishItem[] }>("/wishlist"),

  addWish: (skinUuid: string) =>
    request<{ item: WishItem }>("/wishlist", {
      method: "POST",
      body: JSON.stringify({ skin_uuid: skinUuid }),
    }),

  removeWish: (skinUuid: string) =>
    request<{ removed: string }>(`/wishlist/${encodeURIComponent(skinUuid)}`, {
      method: "DELETE",
    }),

  getSkins: () => request<{ items: CatalogSkin[]; total: number }>("/skins"),

  /* ------------------------------ 设置 ------------------------------ */
  getSettings: () => request<AppSettings>("/settings"),

  saveServerChan: (key: string) =>
    request<{ serverchan: ServerChanSettings }>("/settings/serverchan", {
      method: "PUT",
      body: JSON.stringify({ key }),
    }),

  clearServerChan: () =>
    request<{ serverchan: ServerChanSettings }>("/settings/serverchan", { method: "DELETE" }),

  testServerChan: () =>
    request<{ sent: boolean }>("/settings/serverchan/test", { method: "POST" }),
};
