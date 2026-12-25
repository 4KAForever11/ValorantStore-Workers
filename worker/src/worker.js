/**
 * ============================================================================
 * Valorant Daily Store — Cloudflare Workers 单文件版本 (index.js)
 * ============================================================================
 *
 * 【快速部署指南（直接复制到 Cloudflare Workers 控制台）】
 * 1. 创建 Worker，将本文件完整代码粘贴进 Worker 编辑器并保存部署。
 * 2. 在 Worker 设置 -> 绑定（Bindings）中添加 1 个 KV Namespace：
 *      变量名（Variable name）: STORE_KV
 * 3. 在 Worker 设置 -> 变量和机密（Variables and Secrets）中添加：
 *      - AUTH_USERNAME   （必填，建议纯文本或机密）公网网页登录账号
 *      - AUTH_PASSWORD   （必填，建议设为机密 Secret）公网网页登录密码
 *      - AUTH_SECRET     （可选，建议设为机密 Secret）Cookie 签名密钥（至少 32 位随机串）
 *      - ENCRYPTION_KEY  （可选，建议设为机密 Secret）KV 敏感数据加密密钥（修改登录密码不影响已存 Riot 会话）
 * 4. 【可选】开启每日自动刷新与心愿微信推送：
 *      在 Worker 设置 -> 触发器（Triggers）-> Cron 触发器 添加：
 *      0 1 * * *   （每天 UTC 01:00 = 北京时间 09:00 自动拉取商店并推送命中的心愿皮肤）
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 内嵌前端静态资源（由 scripts/build.mjs 自动注入）
// ---------------------------------------------------------------------------
const EMBEDDED_ASSETS = /* __EMBEDDED_ASSETS__ */ {};

// ---------------------------------------------------------------------------
// 常量配置
// ---------------------------------------------------------------------------
const CONFIG = Object.freeze({
  AUTH_BASE: "https://auth.riotgames.com",
  ENTITLEMENTS_BASE: "https://entitlements.auth.riotgames.com",
  PD_BASE_TEMPLATE: "https://pd.{shard}.a.pvp.net",
  VALORANT_API: "https://valorant-api.com/v1",

  AUTH_BASIC: "Basic cmlvdC1jbGllbnQ6",
  AUTH_BODY: {
    client_id: "play-valorant-web-prod",
    nonce: "1",
    redirect_uri: "https://playvalorant.com/opt_in",
    response_type: "token id_token",
    scope: "openid account",
  },
  AUTHORIZE_PARAMS: {
    client_id: "play-valorant-web-prod",
    nonce: "1",
    redirect_uri: "https://playvalorant.com/opt_in",
    response_type: "token id_token",
    scope: "account openid",
  },
  CLIENT_PLATFORM:
    "ew0KICJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KICJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0K" +
    "ICJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCiAicGxh" +
    "dGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9",
  FALLBACK_CLIENT_VERSION: "release-09.10-shipping-12-2915000",
  USER_AGENT: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) valorant-daily-store/2.0",

  REGION_TO_SHARD: {
    na: "na",
    latam: "na",
    br: "na",
    eu: "eu",
    ap: "ap",
    kr: "kr",
  },
  SHARD_CANDIDATES: ["ap", "na", "eu", "kr", "br", "latam"],
  REGIONS: [
    { id: "ap", label: "亚太（Asia Pacific，国内默认）" },
    { id: "na", label: "北美（North America）" },
    { id: "eu", label: "欧洲（Europe）" },
    { id: "kr", label: "韩国（Korea）" },
    { id: "latam", label: "拉美（Latin America）" },
    { id: "br", label: "巴西（Brazil）" },
  ],

  CURRENCY_VP: "85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741",
  CURRENCY_RP: "e59aa87c-4cbf-517a-5983-6e81511be9b7",

  RESET_HOUR_UTC: 0,
  AUTO_REFRESH_HOUR_LOCAL: 9,

  HISTORY_MAX_DAYS: 365,
  NOTIFY_STATE_KEEP_DAYS: 30,
  CATALOG_CACHE_TTL: 7 * 24 * 3600,
  RELOGIN_BACKOFF_MS: [1000, 2000, 4000],

  SERVERCHAN_API: "https://sctapi.ftqq.com/{key}.send",
  SERVERCHAN_TIMEOUT_MS: 15000,
  HTTP_TIMEOUT_MS: 20000,

  SESSION_COOKIE: "vds_session",
  SESSION_MAX_AGE: 30 * 24 * 3600,
  LOGIN_RATE_LIMIT_MAX: 10,
  LOGIN_RATE_LIMIT_WINDOW_SEC: 15 * 60,
  MFA_TTL_SEC: 10 * 60,
});

const SECURITY_HEADERS = Object.freeze({
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
});

const PLACEHOLDER_NAMES = new Set(["", "浏览器登录（免密码）", "Cookie 登录（免密码）"]);

const RIOT_ERROR_HINTS = Object.freeze({
  auth_failure: "账号与密码不匹配",
  rate_limited: "尝试过于频繁，被 Riot 限流，请过几分钟再试",
  captcha_required: "Riot 要求完成人机验证，请改用浏览器 Cookie 或跳转链接登录",
  invalid_session_id: "登录会话未正确初始化（没取到 Riot 的 cookie）",
  account_not_found: "Riot 没有找到这个账号",
  invalid_credentials: "账号与密码不匹配",
  weak_password: "密码不符合 Riot 的复杂度要求，请在官网修改后再试",
});

const USERNAME_HINT =
  "（登录要填 Riot 用户名或注册邮箱，不是游戏内的 Riot ID「名称#标签」；" +
  "不确定就去 account.riotgames.com 登录看 Settings 第一行）";

// ---------------------------------------------------------------------------
// 日志与通用工具
// ---------------------------------------------------------------------------
function logInfo(message, extra = {}) {
  console.log(JSON.stringify({ level: "info", message, ...extra }));
}

function logWarn(message, extra = {}) {
  console.warn(JSON.stringify({ level: "warn", message, ...extra }));
}

function logError(message, extra = {}) {
  console.error(JSON.stringify({ level: "error", message, ...extra }));
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 ? "=".repeat(4 - (normalized.length % 4)) : "";
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToBytes(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Bytes(input) {
  const data = typeof input === "string" ? textEncoder.encode(input) : input;
  const buf = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(buf);
}

function timingSafeEqualBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function timingSafeEqualStrings(a, b) {
  const [ha, hb] = await Promise.all([sha256Bytes(String(a ?? "")), sha256Bytes(String(b ?? ""))]);
  return timingSafeEqualBytes(ha, hb);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isKvRateLimitError(err) {
  const msg = String(err?.message || err || "");
  return msg.includes("429") || msg.toLowerCase().includes("too many requests");
}

/**
 * 带 429 自动退避重试的 KV 写入封装。
 * Cloudflare KV 限制同一个 key 每秒最多写入 1 次；遇到 429 时等待 >1s 重试，
 * 非关键缓存类写入可通过 bestEffort=true 降级跳过，绝不拖垮主流程。
 */
async function safeKvPut(kv, key, value, options = undefined, { bestEffort = false } = {}) {
  const retryDelays = [1100, 1500];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      if (options !== undefined) {
        await kv.put(key, value, options);
      } else {
        await kv.put(key, value);
      }
      return true;
    } catch (err) {
      if (isKvRateLimitError(err) && attempt < retryDelays.length) {
        logWarn("kv put rate-limited, retrying", { key, attempt: attempt + 1 });
        await sleep(retryDelays[attempt]);
        continue;
      }
      if (bestEffort) {
        logWarn("kv put best-effort skipped", { key, error: err?.message || String(err) });
        return false;
      }
      throw err;
    }
  }
  return false;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function apiErrorResponse(status, code, message, extra = {}) {
  return jsonResponse({ error: { code, message }, ...extra }, status);
}

function parseRequestCookies(request) {
  const header = request.headers.get("Cookie") || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function buildSetCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || "/"}`);
  if (options.httpOnly !== false) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure) parts.push("Secure");
  if (typeof options.maxAge === "number") {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }
  return parts.join("; ");
}

function getSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function mergeSetCookies(cookieJar, headers) {
  const next = { ...cookieJar };
  for (const line of getSetCookieHeaders(headers)) {
    const firstPart = line.split(";", 1)[0];
    const eq = firstPart.indexOf("=");
    if (eq <= 0) continue;
    const name = firstPart.slice(0, eq).trim();
    const val = firstPart.slice(eq + 1).trim();
    if (name) {
      next[name] = val;
    }
  }
  return next;
}

function serializeCookies(cookieJar) {
  return Object.entries(cookieJar || {})
    .filter(([k, v]) => k && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function fetchWithTimeout(url, options = {}, timeoutMs = CONFIG.HTTP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// 纯函数工具（与原 backend/app/utils.py 保持一致）
// ---------------------------------------------------------------------------
function parseTokenFragment(uri) {
  if (!uri) return null;
  let raw = String(uri);
  if (!raw.includes("#") && raw.includes("access_token=")) {
    raw = "#" + raw;
  }
  const hashIdx = raw.indexOf("#");
  if (hashIdx < 0) return null;
  const fragment = raw.slice(hashIdx + 1);
  const params = new URLSearchParams(fragment);
  const accessToken = params.get("access_token");
  if (!accessToken) return null;
  const expiresRaw = Number.parseInt(params.get("expires_in") || "3600", 10);
  return {
    access_token: accessToken,
    id_token: params.get("id_token") || "",
    token_type: params.get("token_type") || "Bearer",
    expires_in: Number.isFinite(expiresRaw) && expiresRaw > 0 ? expiresRaw : 3600,
  };
}

function normalizeRegion(region) {
  const r = String(region || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(CONFIG.REGION_TO_SHARD, r) ? r : "ap";
}

function regionToShard(region) {
  const r = String(region || "").trim().toLowerCase();
  return CONFIG.REGION_TO_SHARD[r] || "ap";
}

function maskUsername(username) {
  const s = String(username || "");
  if (!s) return "";
  if (s.length <= 2) return s[0] + "*";
  return s[0] + "*".repeat(s.length - 2) + s[s.length - 1];
}

function extractVp(cost) {
  if (!cost || typeof cost !== "object") return null;
  const val = cost[CONFIG.CURRENCY_VP];
  if (val === undefined || val === null) return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

function extractItemIds(rewards) {
  const out = [];
  if (!Array.isArray(rewards)) return out;
  for (const reward of rewards) {
    if (reward && reward.ItemID) {
      out.push(reward.ItemID);
    }
  }
  return out;
}

function nextResetUtc(now = new Date()) {
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), CONFIG.RESET_HOUR_UTC, 0, 0, 0),
  );
  if (reset.getTime() <= now.getTime()) {
    reset.setUTCDate(reset.getUTCDate() + 1);
  }
  return reset;
}

function rotationDate(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayLocalBeijing(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const m = String(bj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bj.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatBeijingTimestamp(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const mo = String(bj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bj.getUTCDate()).padStart(2, "0");
  const h = String(bj.getUTCHours()).padStart(2, "0");
  const mi = String(bj.getUTCMinutes()).padStart(2, "0");
  const s = String(bj.getUTCSeconds()).padStart(2, "0");
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

function parseCookieInput(raw) {
  if (!raw) return {};
  let text = String(raw).replace(/\r/g, " ").replace(/\n/g, " ").trim();
  if (text.toLowerCase().startsWith("cookie:")) {
    text = text.slice("cookie:".length).trim();
  }
  text = text.replace(/^["']+|["']+$/g, "").trim();
  if (!text) return {};
  if (!text.includes("=")) {
    return { ssid: text };
  }
  const out = {};
  for (const part of text.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const name = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (name) out[name] = value;
  }
  return out;
}

function humanizeError(payload) {
  if (payload && typeof payload === "object") {
    for (const key of ["error", "errorCode", "message", "error_description"]) {
      if (payload[key]) return String(payload[key]);
    }
  }
  if (typeof payload === "string") return payload.slice(0, 200);
  return "未知错误";
}

function toCssColor(value) {
  if (!value) return null;
  let text = String(value).trim().replace(/^#/, "");
  if (text.length === 8) text = text.slice(0, 6);
  if (text.length !== 6) return null;
  if (!/^[0-9a-fA-F]{6}$/.test(text)) return null;
  return `#${text}`;
}

function maskSendKey(key) {
  if (!key) return null;
  const s = String(key);
  const tail = s.length > 4 ? s.slice(-4) : s;
  return `${"*".repeat(Math.max(0, s.length - 4))}${tail}`;
}

function looksLikeSendKey(value) {
  const text = String(value || "").trim();
  return text.length >= 8 && !/\s/.test(text);
}

// ---------------------------------------------------------------------------
// 异常类型
// ---------------------------------------------------------------------------
class AuthError extends Error {
  constructor(message, code = "auth_error", detail = null) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.detail = detail;
  }
}

class CredentialsInvalid extends AuthError {
  constructor(message, detail = null) {
    super(message, "credentials_invalid", detail);
  }
}

class MFARequired extends AuthError {
  constructor(message, pendingCookies = null) {
    super(message, "mfa_required", null);
    this.pendingCookies = pendingCookies;
  }
}

class SessionExpired extends AuthError {
  constructor(message, detail = null) {
    super(message, "session_expired", detail);
  }
}

class SessionInvalid extends AuthError {
  constructor(message, detail = null) {
    super(message, "session_invalid", detail);
  }
}

class NeedsLogin extends AuthError {
  constructor(message) {
    super(message, "needs_login", null);
  }
}

class RateLimited extends AuthError {
  constructor(message, detail = null) {
    super(message, "rate_limited", detail);
  }
}

class NetworkError extends AuthError {
  constructor(message, detail = null) {
    super(message, "network_error", detail);
  }
}

class StoreUnavailable extends AuthError {
  constructor(message, detail = null) {
    super(message, "store_unavailable", detail);
  }
}

function authErrorToResponse(exc, extra = {}) {
  const statusMap = {
    needs_login: 401,
    credentials_invalid: 400,
    mfa_required: 428,
    rate_limited: 429,
    network_error: 502,
    store_unavailable: 502,
  };
  const status = statusMap[exc.code] || 400;
  return apiErrorResponse(status, exc.code || "auth_error", exc.message, extra);
}

// ---------------------------------------------------------------------------
// 公网网页访问鉴权（账号密码 + HMAC-SHA256 HttpOnly Cookie + 防爆破限流）
// ---------------------------------------------------------------------------
class WebAuthService {
  constructor(env) {
    this.env = env || {};
    this.kv = this.env.STORE_KV || null;
  }

  hasKv() {
    return Boolean(this.kv);
  }

  isConfigured() {
    return Boolean(String(this.env.AUTH_USERNAME || "").trim() && String(this.env.AUTH_PASSWORD || ""));
  }

  hasDedicatedEncryptionKey() {
    return Boolean(String(this.env.ENCRYPTION_KEY || "").trim());
  }

  async _signingKey() {
    const base = String(this.env.AUTH_SECRET || "") || String(this.env.AUTH_PASSWORD || "");
    const raw = await sha256Bytes(`vds-cookie-signing-v1:${base}`);
    return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  }

  async getSessionVersion() {
    if (!this.kv) return "1";
    const v = await this.kv.get("auth:session_version");
    return v || "1";
  }

  async bumpSessionVersion() {
    if (!this.kv) return "1";
    const cur = Number.parseInt((await this.getSessionVersion()) || "1", 10);
    const next = String((Number.isFinite(cur) ? cur : 1) + 1);
    await safeKvPut(this.kv, "auth:session_version", next);
    return next;
  }

  async _rateLimitKey(request) {
    const ip =
      request.headers.get("CF-Connecting-IP") ||
      (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
      "unknown";
    const digest = bytesToHex(await sha256Bytes(`vds-rl:${ip}`)).slice(0, 32);
    return `ratelimit:login:${digest}`;
  }

  async checkLoginRateLimit(request) {
    if (!this.kv) return { blocked: false, count: 0 };
    const key = await this._rateLimitKey(request);
    const raw = await this.kv.get(key);
    const count = raw ? Number.parseInt(raw, 10) : 0;
    return { blocked: count >= CONFIG.LOGIN_RATE_LIMIT_MAX, count, key };
  }

  async recordLoginFailure(request) {
    if (!this.kv) return;
    const key = await this._rateLimitKey(request);
    const raw = await this.kv.get(key);
    const next = (raw ? Number.parseInt(raw, 10) : 0) + 1;
    await safeKvPut(
      this.kv,
      key,
      String(next),
      { expirationTtl: CONFIG.LOGIN_RATE_LIMIT_WINDOW_SEC },
      { bestEffort: true },
    );
  }

  async clearLoginFailures(request, existingCount = 1) {
    if (!this.kv || !existingCount) return;
    const key = await this._rateLimitKey(request);
    try {
      await this.kv.delete(key);
    } catch (err) {
      logWarn("clear login failure counter failed", { error: err?.message || String(err) });
    }
  }

  async verifyCredentials(username, password) {
    if (!this.isConfigured()) return false;
    const expectedUser = String(this.env.AUTH_USERNAME || "").trim();
    const expectedPass = String(this.env.AUTH_PASSWORD || "");
    const [userOk, passOk] = await Promise.all([
      timingSafeEqualStrings(String(username || "").trim(), expectedUser),
      timingSafeEqualStrings(String(password || ""), expectedPass),
    ]);
    return userOk && passOk;
  }

  async issueSessionCookie(request, remember = true) {
    const nowSec = Math.floor(Date.now() / 1000);
    const maxAge = remember ? CONFIG.SESSION_MAX_AGE : 12 * 3600;
    const version = await this.getSessionVersion();
    const payload = {
      u: String(this.env.AUTH_USERNAME || "").trim(),
      iat: nowSec,
      exp: nowSec + maxAge,
      v: version,
    };
    const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
    const key = await this._signingKey();
    const sigBuf = await crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64));
    const token = `${payloadB64}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
    const isHttps = new URL(request.url).protocol === "https:";
    return buildSetCookie(CONFIG.SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttps,
      path: "/",
      maxAge: remember ? CONFIG.SESSION_MAX_AGE : undefined,
    });
  }

  clearSessionCookie(request) {
    const isHttps = new URL(request.url).protocol === "https:";
    return buildSetCookie(CONFIG.SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttps,
      path: "/",
      maxAge: 0,
    });
  }

  async verifyRequest(request) {
    if (!this.isConfigured() || !this.hasKv()) {
      return { authenticated: false, username: null };
    }
    const cookies = parseRequestCookies(request);
    const token = cookies[CONFIG.SESSION_COOKIE];
    if (!token || !token.includes(".")) {
      return { authenticated: false, username: null };
    }
    const dot = token.indexOf(".");
    const payloadB64 = token.slice(0, dot);
    const sigB64 = token.slice(dot + 1);
    if (!payloadB64 || !sigB64) return { authenticated: false, username: null };

    try {
      const key = await this._signingKey();
      const expectedSig = new Uint8Array(
        await crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64)),
      );
      const actualSig = base64UrlToBytes(sigB64);
      if (!timingSafeEqualBytes(actualSig, expectedSig)) {
        return { authenticated: false, username: null };
      }

      const payload = JSON.parse(textDecoder.decode(base64UrlToBytes(payloadB64)));
      const nowSec = Math.floor(Date.now() / 1000);
      if (!payload || typeof payload.exp !== "number" || payload.exp <= nowSec) {
        return { authenticated: false, username: null };
      }

      const expectedUser = String(this.env.AUTH_USERNAME || "").trim();
      const userMatches = await timingSafeEqualStrings(payload.u || "", expectedUser);
      if (!userMatches) return { authenticated: false, username: null };

      const currentVersion = await this.getSessionVersion();
      if (String(payload.v || "") !== currentVersion) {
        return { authenticated: false, username: null };
      }

      return { authenticated: true, username: expectedUser };
    } catch {
      return { authenticated: false, username: null };
    }
  }
}

// ---------------------------------------------------------------------------
// KV 加密保险库（AES-256-GCM 加密敏感凭证、登录态与 Server 酱 SendKey）
// ---------------------------------------------------------------------------
class KvVault {
  constructor(kv, env) {
    this.kv = kv;
    this.env = env || {};
    this._aesKeyPromise = null;
    // 仅限单次请求生命周期的内存镜像：避免 KV 最终一致性导致“刚写完立刻读不到”及重复写入
    this._accountsMem = undefined;
    this._activeMem = undefined;
    this._secretsMem = new Map();
  }

  _getAesKey() {
    if (!this._aesKeyPromise) {
      const secret =
        String(this.env.ENCRYPTION_KEY || "").trim() ||
        String(this.env.AUTH_SECRET || "").trim() ||
        String(this.env.AUTH_PASSWORD || "").trim();
      this._aesKeyPromise = sha256Bytes(`vds-vault-aes256gcm-v1:${secret}`).then((raw) =>
        crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]),
      );
    }
    return this._aesKeyPromise;
  }

  async _encrypt(obj) {
    const key = await this._getAesKey();
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const plaintext = textEncoder.encode(JSON.stringify(obj));
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
    return JSON.stringify({
      v: 1,
      iv: bytesToBase64Url(iv),
      data: bytesToBase64Url(new Uint8Array(cipherBuf)),
    });
  }

  async _decrypt(raw) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.v !== 1 || !parsed.iv || !parsed.data) return null;
      const key = await this._getAesKey();
      const iv = base64UrlToBytes(parsed.iv);
      const data = base64UrlToBytes(parsed.data);
      const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
      return JSON.parse(textDecoder.decode(new Uint8Array(plainBuf)));
    } catch {
      logWarn("vault decrypt failed (key changed or corrupted)");
      return null;
    }
  }

  async listAccounts() {
    if (this._accountsMem !== undefined) {
      return this._accountsMem.map((a) => ({ ...a }));
    }
    const raw = await this.kv.get("vault:accounts", "json");
    const list = Array.isArray(raw) ? raw : [];
    this._accountsMem = list.map((a) => ({ ...a }));
    return list;
  }

  async _saveAccounts(accounts) {
    this._accountsMem = accounts.map((a) => ({ ...a }));
    await safeKvPut(this.kv, "vault:accounts", JSON.stringify(accounts));
  }

  async getAccount(accountId) {
    const accounts = await this.listAccounts();
    return accounts.find((a) => a.id === accountId) || null;
  }

  async getActiveAccountId() {
    if (this._activeMem !== undefined) return this._activeMem;
    const val = (await this.kv.get("vault:active_account")) || null;
    this._activeMem = val;
    return val;
  }

  async setActiveAccountId(accountId) {
    const normalized = accountId || null;
    const current = await this.getActiveAccountId();
    if (current === normalized) return;
    this._activeMem = normalized;
    if (!normalized) {
      await this.kv.delete("vault:active_account");
    } else {
      await safeKvPut(this.kv, "vault:active_account", normalized);
    }
  }

  async createAccount(username, password, region, { shard = null, session = null } = {}) {
    const normRegion = normalizeRegion(region);
    const record = {
      id: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
      username,
      region: normRegion,
      shard: shard || regionToShard(normRegion),
      created_at: new Date().toISOString(),
    };
    const accounts = await this.listAccounts();
    accounts.push(record);
    await this._saveAccounts(accounts);
    const writes = [this._setSecret(record.id, "credentials", { username, password })];
    if (session) {
      writes.push(this._setSecret(record.id, "session", session));
    }
    await Promise.all(writes);
    return record;
  }

  async updateUsername(accountId, username) {
    const accounts = await this.listAccounts();
    const target = accounts.find((a) => a.id === accountId);
    if (!target || target.username === username) return;
    target.username = username;
    await this._saveAccounts(accounts);
  }

  async updateShard(accountId, shard) {
    const accounts = await this.listAccounts();
    const target = accounts.find((a) => a.id === accountId);
    if (!target || target.shard === shard) return;
    target.shard = shard;
    await this._saveAccounts(accounts);
  }

  async deleteAccount(accountId) {
    const accounts = await this.listAccounts();
    const remaining = accounts.filter((a) => a.id !== accountId);
    if (remaining.length === accounts.length) return false;
    await this._saveAccounts(remaining);
    this._secretsMem.delete(`${accountId}:credentials`);
    this._secretsMem.delete(`${accountId}:session`);
    await Promise.all([
      this.kv.delete(`vault:secret:${accountId}:credentials`),
      this.kv.delete(`vault:secret:${accountId}:session`),
      this.kv.delete(`vault:mfa:${accountId}`),
    ]);
    const active = await this.getActiveAccountId();
    if (active === accountId) {
      await this.setActiveAccountId(remaining[0]?.id || null);
    }
    return true;
  }

  async _setSecret(scope, key, value, options = undefined) {
    this._secretsMem.set(`${scope}:${key}`, value);
    const encrypted = await this._encrypt(value);
    await safeKvPut(this.kv, `vault:secret:${scope}:${key}`, encrypted, options);
  }

  async _getSecret(scope, key) {
    const cacheKey = `${scope}:${key}`;
    if (this._secretsMem.has(cacheKey)) {
      return this._secretsMem.get(cacheKey);
    }
    const raw = await this.kv.get(`vault:secret:${scope}:${key}`);
    const val = await this._decrypt(raw);
    this._secretsMem.set(cacheKey, val);
    return val;
  }

  async _deleteSecret(scope, key) {
    this._secretsMem.delete(`${scope}:${key}`);
    await this.kv.delete(`vault:secret:${scope}:${key}`);
  }

  async getCredentials(accountId) {
    return this._getSecret(accountId, "credentials");
  }

  async saveSession(accountId, session) {
    await this._setSecret(accountId, "session", session);
  }

  async loadSession(accountId) {
    return this._getSecret(accountId, "session");
  }

  async savePendingMfa(accountId, cookies) {
    const encrypted = await this._encrypt({ cookies });
    await safeKvPut(this.kv, `vault:mfa:${accountId}`, encrypted, { expirationTtl: CONFIG.MFA_TTL_SEC });
  }

  async loadPendingMfa(accountId) {
    const raw = await this.kv.get(`vault:mfa:${accountId}`);
    const data = await this._decrypt(raw);
    return data?.cookies || null;
  }

  async clearPendingMfa(accountId) {
    await this.kv.delete(`vault:mfa:${accountId}`);
  }

  async getSetting(key) {
    const data = await this._getSecret("__app__", key);
    return data ? data.value : null;
  }

  async setSetting(key, value) {
    await this._setSecret("__app__", key, { value });
  }

  async deleteSetting(key) {
    await this._deleteSecret("__app__", key);
  }
}

function toPublicMaskedAccount(account) {
  return {
    id: account.id,
    masked_username: maskUsername(account.username || ""),
    region: account.region,
    shard: account.shard,
    created_at: account.created_at,
  };
}

// ---------------------------------------------------------------------------
// Riot 登录链路（基于 Web Fetch，手动维护 Cookie Jar）
// ---------------------------------------------------------------------------
function classifyAuthFailure(status, body) {
  const errorCode =
    body && typeof body === "object" ? String(body.error || "").trim().toLowerCase() : "";
  const bodyStr = typeof body === "string" ? body.toLowerCase() : JSON.stringify(body || {}).toLowerCase();

  if (errorCode === "rate_limited" || bodyStr.includes("rate_limited")) {
    return new RateLimited(RIOT_ERROR_HINTS.rate_limited, errorCode);
  }
  if (errorCode === "captcha_required") {
    return new RateLimited(RIOT_ERROR_HINTS.captcha_required, errorCode);
  }
  if (
    errorCode === "multifactor" ||
    errorCode === "mfa_required" ||
    (body && typeof body === "object" && String(body.type) === "multifactor")
  ) {
    return new MFARequired("该账号开启了两步验证，需要验证码");
  }

  const hint = RIOT_ERROR_HINTS[errorCode];
  if (errorCode === "auth_failure" || hint === RIOT_ERROR_HINTS.auth_failure) {
    return new CredentialsInvalid(`Riot 返回 auth_failure：账号与密码不匹配。${USERNAME_HINT}`, errorCode);
  }
  if (status === 401) {
    return new SessionExpired("登录态已失效", errorCode);
  }
  if (bodyStr.includes("multifactor") || bodyStr.includes("2fa") || bodyStr.includes("mfa")) {
    return new MFARequired("该账号开启了两步验证，需要验证码");
  }
  if (hint) {
    return new CredentialsInvalid(`Riot 返回 ${errorCode}：${hint}`, errorCode);
  }
  return new CredentialsInvalid(`账号或密码错误，请检查后重试。${USERNAME_HINT}`, errorCode);
}

function extractFragmentUri(payload) {
  if (typeof payload === "string") return payload.includes("#") ? payload : null;
  if (payload && typeof payload === "object") {
    if (typeof payload.uri === "string" && payload.uri.includes("#")) return payload.uri;
    const response = payload.response;
    if (response && typeof response === "object") {
      const params = response.parameters;
      if (params && typeof params === "object") {
        for (const k of ["uri", "fragment", "redirect"]) {
          if (typeof params[k] === "string" && params[k].includes("access_token")) return params[k];
        }
      }
      for (const k of ["uri", "fragment"]) {
        if (typeof response[k] === "string" && response[k].includes("access_token")) return response[k];
      }
    }
    if (typeof payload.data === "string" && payload.data.includes("access_token")) return payload.data;
  }
  return null;
}

class RiotAuth {
  constructor(initialCookies = {}) {
    this.cookies = { ...(initialCookies || {}) };
    this._fragment = null;
  }

  async _authorizationRequest(body, method = "PUT") {
    const headers = {
      Authorization: CONFIG.AUTH_BASIC,
      "Content-Type": "application/json",
      "User-Agent": CONFIG.USER_AGENT,
    };
    const cookieHeader = serializeCookies(this.cookies);
    if (cookieHeader) headers.Cookie = cookieHeader;

    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/api/v1/authorization`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new NetworkError(`无法连接 Riot 登录服务：${err?.name || "FetchError"}`);
    }

    this.cookies = mergeSetCookies(this.cookies, resp.headers);

    let payload = {};
    try {
      payload = await resp.json();
    } catch {
      payload = {};
    }

    const respType = payload && typeof payload === "object" ? payload.type : null;
    logInfo("riot authorization request", { method, status: resp.status, type: respType });

    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, payload);
    }
    if (method === "POST") {
      return payload;
    }
    if (respType === "multifactor") {
      throw new MFARequired("该账号开启了两步验证，需要验证码", { ...this.cookies });
    }
    if (respType === "error" || (payload && payload.error)) {
      throw classifyAuthFailure(resp.status, payload);
    }
    if (respType === "response") {
      return payload;
    }
    throw classifyAuthFailure(resp.status, payload);
  }

  async _fetchEntitlements(accessToken) {
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.ENTITLEMENTS_BASE}/api/token/v1`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "User-Agent": CONFIG.USER_AGENT,
        },
        body: "{}",
      });
    } catch (err) {
      throw new NetworkError(`无法连接 entitlements 服务：${err?.name || "FetchError"}`);
    }
    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }
    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, data);
    }
    if (!data.entitlements_token) {
      throw new AuthError("entitlements 响应缺少 token");
    }
    return data.entitlements_token;
  }

  async _fetchPuuid(accessToken) {
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/userinfo`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": CONFIG.USER_AGENT,
        },
      });
    } catch (err) {
      throw new NetworkError(`无法获取用户信息：${err?.name || "FetchError"}`);
    }
    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }
    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, data);
    }
    if (!data.sub) {
      throw new AuthError("userinfo 响应缺少 puuid");
    }
    return data.sub;
  }

  async _finish(region, shard) {
    const uri = extractFragmentUri(this._fragment);
    const fragment = parseTokenFragment(uri || "");
    if (!fragment) {
      throw new AuthError("授权响应中未找到 access_token");
    }
    const [entitlements, puuid] = await Promise.all([
      this._fetchEntitlements(fragment.access_token),
      this._fetchPuuid(fragment.access_token),
    ]);
    const expiresAt = new Date(Date.now() + Math.max(60, fragment.expires_in - 120) * 1000).toISOString();
    return {
      cookies: { ...this.cookies },
      access_token: fragment.access_token,
      entitlements_token: entitlements,
      puuid,
      region,
      shard,
      expires_at: expiresAt,
    };
  }

  async fullLogin(username, password, region, shard) {
    await this._authorizationRequest(CONFIG.AUTH_BODY, "POST");
    const flatBody = { type: "auth", username, password, remember: true };
    let payload;
    try {
      payload = await this._authorizationRequest(flatBody, "PUT");
    } catch (firstErr) {
      if (firstErr instanceof MFARequired) {
        firstErr.pendingCookies = { ...this.cookies };
        throw firstErr;
      }
      if (!(firstErr instanceof AuthError) || firstErr.code !== "credentials_invalid") {
        throw firstErr;
      }
      logInfo("flat login rejected, retrying with riot_identity payload");
      try {
        payload = await this._authorizationRequest(
          {
            type: "auth",
            language: "en_US",
            remember: true,
            riot_identity: { captcha: "", username, password },
          },
          "PUT",
        );
      } catch (secondErr) {
        if (secondErr instanceof MFARequired) {
          secondErr.pendingCookies = { ...this.cookies };
          throw secondErr;
        }
        throw firstErr;
      }
    }
    this._fragment = payload;
    return this._finish(region, shard);
  }

  async submitMfa(code, region, shard) {
    let payload;
    try {
      payload = await this._authorizationRequest(
        { type: "multifactor", code, rememberDevice: true },
        "PUT",
      );
    } catch (err) {
      if (err instanceof CredentialsInvalid || err instanceof MFARequired) {
        throw new CredentialsInvalid("验证码错误或已过期，请重新输入");
      }
      throw err;
    }
    this._fragment = payload;
    return this._finish(region, shard);
  }

  async _probeSessionError() {
    try {
      await this._authorizationRequest({}, "PUT");
    } catch (err) {
      if (err instanceof AuthError) return String(err.detail || err.code);
      return "unknown";
    }
    return "no_error";
  }

  async loginWithCookies(cookies, region, shard) {
    const parsed = { ...(cookies || {}) };
    if (!parsed.ssid) {
      throw new SessionExpired("缺少 ssid：请确认复制的是 auth.riotgames.com 下的 ssid cookie");
    }
    this.cookies = parsed;

    if (!parsed.asid) {
      try {
        await this._authorizationRequest(CONFIG.AUTH_BODY, "POST");
      } catch (err) {
        logWarn("cookie login init request failed", { error: err?.message });
      }
    }

    const qs = new URLSearchParams(CONFIG.AUTHORIZE_PARAMS).toString();
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/authorize?${qs}`, {
        method: "GET",
        redirect: "manual",
        headers: {
          Cookie: serializeCookies(this.cookies),
          "User-Agent": CONFIG.USER_AGENT,
        },
      });
    } catch (err) {
      throw new NetworkError(`无法连接 Riot 登录服务：${err?.name || "FetchError"}`);
    }

    this.cookies = mergeSetCookies(this.cookies, resp.headers);
    const location = resp.headers.get("location") || "";
    logInfo("cookie reauth response", { status: resp.status, redirect: location.split("#", 1)[0] });

    if (!location.includes("access_token=")) {
      const code = await this._probeSessionError();
      throw new SessionExpired(
        `这个 cookie 没能通过 Riot 校验（Riot 返回 ${code}）。` +
          "请把 auth.riotgames.com 下的 Cookie 整段复制过来（必须同时含 asid 和 ssid，" +
          "asid 与 ssid 是绑定的一套会话，只给 ssid 会被判无效），并确认浏览器里已登录成功。",
      );
    }

    this._fragment = location;
    return this._finish(region, shard);
  }

  async loginWithTokenUrl(tokenUrl, region, shard) {
    const fragment = parseTokenFragment(tokenUrl || "");
    if (!fragment) {
      throw new AuthError("没解析到 access_token：请确认复制的是跳转后地址栏里的完整链接");
    }
    const [entitlements, puuid] = await Promise.all([
      this._fetchEntitlements(fragment.access_token),
      this._fetchPuuid(fragment.access_token),
    ]);
    const expiresAt = new Date(Date.now() + Math.max(60, fragment.expires_in - 120) * 1000).toISOString();
    return {
      cookies: {},
      access_token: fragment.access_token,
      entitlements_token: entitlements,
      puuid,
      region,
      shard,
      expires_at: expiresAt,
    };
  }

  async reauth(cookies, region, shard) {
    try {
      return await this.loginWithCookies(cookies, region, shard);
    } catch (err) {
      if (err instanceof SessionExpired) throw err;
      if (err instanceof AuthError) {
        throw new SessionExpired(`重认证失败：${humanizeError(err.detail || err.message)}`);
      }
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// 皮肤元数据目录（KV 紧凑缓存，降低 Workers CPU 耗时）
// ---------------------------------------------------------------------------
const CATALOG_SCHEMA = 3;
const EMPTY_SKIN = Object.freeze({
  name: "未知皮肤",
  icon: null,
  tier_uuid: null,
  tier_name: null,
  tier_color: null,
  kind: "unknown",
  parent_uuid: null,
});
const NON_SKIN = Object.freeze({
  name: "其他物品",
  icon: null,
  tier_uuid: null,
  tier_name: null,
  tier_color: null,
  kind: "unknown",
  parent_uuid: null,
});

class SkinCatalog {
  constructor(kv) {
    this.kv = kv;
    this._indexMem = null; // 仅限单次请求生命周期内复用，不跨请求存全局
    this._indexPromise = null; // 合并同一次请求内的并发拉取，防止并发重复写 KV 触发 429
    this._bundlesMem = null;
    this._bundlesPromise = null;
    this._versionMem = null;
    this._versionPromise = null;
  }

  async _getData(url) {
    try {
      const resp = await fetchWithTimeout(url, { headers: { "User-Agent": CONFIG.USER_AGENT } }, 25000);
      if (resp.status !== 200) return null;
      const json = await resp.json();
      return json?.data ?? null;
    } catch (err) {
      logWarn("valorant-api fetch failed", { url, error: err?.name || String(err) });
      return null;
    }
  }

  async clientVersion() {
    if (this._versionMem) return this._versionMem;
    if (!this._versionPromise) {
      this._versionPromise = (async () => {
        const cached = await this.kv.get("catalog:version", "json");
        if (cached && cached.version && Date.now() / 1000 - (cached.fetched_at || 0) < CONFIG.CATALOG_CACHE_TTL) {
          this._versionMem = cached.version;
          return cached.version;
        }
        const data = (await this._getData(`${CONFIG.VALORANT_API}/version`)) || {};
        const candidates = [
          String(data.riotClientVersion || ""),
          String(data.version || ""),
          String(data.branch || ""),
        ];
        let chosen = "";
        for (const val of candidates) {
          if (val.includes("shipping") || val.split(".").length >= 3) {
            chosen = val;
            break;
          }
        }
        chosen = chosen || cached?.version || CONFIG.FALLBACK_CLIENT_VERSION;
        this._versionMem = chosen;
        await safeKvPut(
          this.kv,
          "catalog:version",
          JSON.stringify({ version: chosen, fetched_at: Math.floor(Date.now() / 1000) }),
          { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
          { bestEffort: true },
        );
        return chosen;
      })().finally(() => {
        this._versionPromise = null;
      });
    }
    return this._versionPromise;
  }

  async bundleName(bundleId) {
    if (!bundleId) return null;
    if (!this._bundlesMem) {
      if (!this._bundlesPromise) {
        this._bundlesPromise = (async () => {
          const cached = await this.kv.get("catalog:bundles", "json");
          if (cached && cached.bundles && Date.now() / 1000 - (cached.fetched_at || 0) < CONFIG.CATALOG_CACHE_TTL) {
            this._bundlesMem = cached.bundles;
            return this._bundlesMem;
          }
          const data = await this._getData(`${CONFIG.VALORANT_API}/bundles?language=zh-CN`);
          if (Array.isArray(data) && data.length > 0) {
            const map = {};
            for (const b of data) {
              if (b && b.uuid && b.displayName) map[b.uuid] = b.displayName;
            }
            this._bundlesMem = map;
            await safeKvPut(
              this.kv,
              "catalog:bundles",
              JSON.stringify({ bundles: map, fetched_at: Math.floor(Date.now() / 1000) }),
              { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
              { bestEffort: true },
            );
          } else {
            this._bundlesMem = cached?.bundles || {};
          }
          return this._bundlesMem;
        })().finally(() => {
          this._bundlesPromise = null;
        });
      }
      await this._bundlesPromise;
    }
    return this._bundlesMem[bundleId] || null;
  }

  async _ensureIndex() {
    if (this._indexMem) return this._indexMem;
    if (!this._indexPromise) {
      this._indexPromise = (async () => {
        const cached = await this.kv.get("catalog:v3", "json");
        const nowSec = Math.floor(Date.now() / 1000);
        if (
          cached &&
          cached.schema === CATALOG_SCHEMA &&
          cached.skins &&
          nowSec - (cached.index_at || 0) < CONFIG.CATALOG_CACHE_TTL
        ) {
          this._indexMem = cached;
          return cached;
        }

        const [tiersRaw, skinsRaw] = await Promise.all([
          this._getData(`${CONFIG.VALORANT_API}/contenttiers?language=zh-CN`),
          this._getData(`${CONFIG.VALORANT_API}/weapons/skins?language=zh-CN`),
        ]);
        if (!Array.isArray(skinsRaw) || skinsRaw.length === 0) {
          logWarn("failed to fetch full skin catalog");
          return cached || null;
        }

        const tiers = {};
        for (const t of tiersRaw || []) {
          if (t && t.uuid) {
            tiers[t.uuid] = [t.displayName || null, t.highlightColor || null];
          }
        }
        const skins = {};
        const levels = {};
        for (const skin of skinsRaw) {
          if (!skin || !skin.uuid) continue;
          const name = skin.displayName || "未知皮肤";
          const icon = skin.displayIcon || null;
          const tierUuid = skin.contentTierUuid || null;
          skins[skin.uuid] = [name, icon, tierUuid];
          for (const level of skin.levels || []) {
            if (level && level.uuid) {
              levels[level.uuid] = [skin.uuid, level.displayIcon || null];
            }
          }
        }

        const index = {
          schema: CATALOG_SCHEMA,
          index_at: nowSec,
          tiers,
          skins,
          levels,
        };
        this._indexMem = index;
        await safeKvPut(
          this.kv,
          "catalog:v3",
          JSON.stringify(index),
          { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
          { bestEffort: true },
        );
        logInfo("skin catalog indexed", { skins: Object.keys(skins).length, levels: Object.keys(levels).length });
        return index;
      })().finally(() => {
        this._indexPromise = null;
      });
    }
    return this._indexPromise;
  }

  _lookupInIndex(index, uuid) {
    if (!index) return null;
    const skinEntry = index.skins[uuid];
    if (skinEntry) {
      const [name, icon, tierUuid] = skinEntry;
      const tier = tierUuid ? index.tiers[tierUuid] : null;
      return {
        name,
        icon,
        tier_uuid: tierUuid,
        tier_name: tier ? tier[0] : null,
        tier_color: tier ? tier[1] : null,
        kind: "skin",
        parent_uuid: uuid,
      };
    }
    const levelEntry = index.levels[uuid];
    if (levelEntry) {
      const [parentUuid, levelIcon] = levelEntry;
      const parent = index.skins[parentUuid];
      if (parent) {
        const [name, skinIcon, tierUuid] = parent;
        const tier = tierUuid ? index.tiers[tierUuid] : null;
        return {
          name,
          icon: levelIcon || skinIcon,
          tier_uuid: tierUuid,
          tier_name: tier ? tier[0] : null,
          tier_color: tier ? tier[1] : null,
          kind: "level",
          parent_uuid: parentUuid,
        };
      }
    }
    return null;
  }

  async skinInfo(uuid) {
    const index = await this._ensureIndex();
    const hit = this._lookupInIndex(index, uuid);
    if (hit) return hit;

    const urls = [`${CONFIG.VALORANT_API}/weapons/skins/${uuid}?language=zh-CN`];
    if (!index) {
      urls.push(`${CONFIG.VALORANT_API}/weapons/skinlevels/${uuid}?language=zh-CN`);
    }
    for (const url of urls) {
      const data = await this._getData(url);
      if (data && typeof data === "object") {
        const tierObj = data.contentTier;
        const tierUuid = tierObj?.uuid || data.contentTierUuid || null;
        const knownTier = tierUuid && index?.tiers ? index.tiers[tierUuid] : null;
        return {
          name: data.displayName || "未知皮肤",
          icon: data.displayIcon || null,
          tier_uuid: tierUuid,
          tier_name: tierObj?.displayName || (knownTier ? knownTier[0] : null),
          tier_color: tierObj?.highlightColor || (knownTier ? knownTier[1] : null),
          kind: "unknown",
          parent_uuid: null,
        };
      }
    }
    return index ? { ...NON_SKIN } : { ...EMPTY_SKIN };
  }

  async allSkins() {
    const index = await this._ensureIndex();
    if (!index) return [];
    const out = [];
    for (const [uuid, entry] of Object.entries(index.skins)) {
      const [name, icon, tierUuid] = entry;
      const tier = tierUuid ? index.tiers[tierUuid] : null;
      out.push({
        skin_uuid: uuid,
        name: name || "未知皮肤",
        icon: icon || null,
        tier_name: tier ? tier[0] : null,
        tier_color: toCssColor(tier ? tier[1] : null),
      });
    }
    out.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    return out;
  }
}

// ---------------------------------------------------------------------------
// Riot 玩家数据（PD）客户端（自动重登状态机）
// ---------------------------------------------------------------------------
function isSessionExpired(session, skewSeconds = 60) {
  if (!session || !session.expires_at) return true;
  const exp = Date.parse(session.expires_at);
  if (Number.isNaN(exp)) return true;
  return exp <= Date.now() + skewSeconds * 1000;
}

class RiotClient {
  constructor(vault, catalog) {
    this.vault = vault;
    this.catalog = catalog;
  }

  async ensureSession(accountId, forceRefresh = false) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");

    const session = await this.vault.loadSession(accountId);
    if (!forceRefresh && session && !isSessionExpired(session)) {
      return session;
    }

    if (session && session.cookies && Object.keys(session.cookies).length > 0) {
      try {
        logInfo("reauthenticating account via cookie", { account_id: accountId });
        const fresh = await new RiotAuth().reauth(session.cookies, account.region, account.shard);
        await this.vault.saveSession(accountId, fresh);
        return fresh;
      } catch (err) {
        if (err instanceof NetworkError) throw err;
        logInfo("cookie reauth failed, falling back to password", { account_id: accountId });
      }
    }

    const creds = await this.vault.getCredentials(accountId);
    if (!creds) throw new NeedsLogin("该账号没有已存凭证，请重新登录");
    if (!creds.password) {
      throw new SessionExpired("该账号用浏览器 Cookie 登录，服务端不保存密码，请重新粘贴一次 Cookie 续期");
    }

    try {
      const fresh = await new RiotAuth().fullLogin(creds.username, creds.password, account.region, account.shard);
      await this.vault.saveSession(accountId, fresh);
      return fresh;
    } catch (err) {
      if (err instanceof MFARequired && err.pendingCookies) {
        await this.vault.savePendingMfa(accountId, err.pendingCookies);
      }
      throw err;
    }
  }

  async loginWithCookies(accountId, cookies) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");
    const fresh = await new RiotAuth().loginWithCookies(cookies, account.region, account.shard);
    await this.vault.saveSession(accountId, fresh);
    return fresh;
  }

  async loginWithTokenUrl(accountId, tokenUrl) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");
    const fresh = await new RiotAuth().loginWithTokenUrl(tokenUrl, account.region, account.shard);
    await this.vault.saveSession(accountId, fresh);
    return fresh;
  }

  async submitMfa(accountId, code) {
    const pendingCookies = await this.vault.loadPendingMfa(accountId);
    if (!pendingCookies) {
      throw new AuthError("当前没有待处理的两步验证或已过期，请重新触发登录");
    }
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");

    const auth = new RiotAuth(pendingCookies);
    try {
      const fresh = await auth.submitMfa(code, account.region, account.shard);
      await this.vault.clearPendingMfa(accountId);
      await this.vault.saveSession(accountId, fresh);
      return fresh;
    } catch (err) {
      if (err instanceof CredentialsInvalid) {
        // 验证码输入错误时保留待处理 MFA cookies 以便重试
        await this.vault.savePendingMfa(accountId, auth.cookies);
      } else {
        await this.vault.clearPendingMfa(accountId);
      }
      throw err;
    }
  }

  async _pdHeaders(session) {
    return {
      Authorization: `Bearer ${session.access_token}`,
      "X-Riot-Entitlements-JWT": session.entitlements_token,
      "X-Riot-ClientPlatform": CONFIG.CLIENT_PLATFORM,
      "X-Riot-ClientVersion": await this.catalog.clientVersion(),
      "User-Agent": CONFIG.USER_AGENT,
    };
  }

  async probeShard(session) {
    if (!session || !session.puuid) return null;
    const headers = {
      ...(await this._pdHeaders(session)),
      "Content-Type": "application/json",
    };
    for (const shard of CONFIG.SHARD_CANDIDATES) {
      try {
        const url = `${CONFIG.PD_BASE_TEMPLATE.replace("{shard}", shard)}/store/v3/storefront/${session.puuid}`;
        const resp = await fetchWithTimeout(url, { method: "POST", headers, body: "{}" }, 15000);
        if (resp.status === 200) return shard;
      } catch {
        continue;
      }
    }
    return null;
  }

  async fetchDisplayName(session) {
    const url = `${CONFIG.PD_BASE_TEMPLATE.replace("{shard}", session.shard)}/name-service/v2/players`;
    try {
      const resp = await fetchWithTimeout(url, {
        method: "PUT",
        headers: {
          ...(await this._pdHeaders(session)),
          "Content-Type": "application/json",
        },
        body: JSON.stringify([session.puuid]),
      });
      if (resp.status >= 400) return null;
      const data = await resp.json();
      for (const item of data || []) {
        if (item?.GameName && item?.TagLine) {
          return `${item.GameName}#${item.TagLine}`;
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  async _pdRequest(session, method, path, body = undefined) {
    const headers = await this._pdHeaders(session);
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const url = CONFIG.PD_BASE_TEMPLATE.replace("{shard}", session.shard) + path;
    let resp;
    try {
      resp = await fetchWithTimeout(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new NetworkError(`无法连接玩家数据服务：${err?.name || "FetchError"}`);
    }

    if (resp.status === 401 || resp.status === 403) {
      throw new SessionInvalid("登录态在请求时失效");
    }
    if (resp.status === 429) {
      throw classifyAuthFailure(429, { error: "rate_limited" });
    }
    if (resp.status >= 400) {
      const text = (await resp.text()).slice(0, 300).replace(/\n/g, " ");
      logWarn("PD API error", { method, path, status: resp.status, body: text });
      throw new StoreUnavailable(`商店接口返回 HTTP ${resp.status}：${text}`);
    }
    try {
      return await resp.json();
    } catch {
      throw new StoreUnavailable("商店接口响应不是合法 JSON");
    }
  }

  async fetchStoreRaw(accountId, { initialSession = null } = {}) {
    let lastErr = null;
    let shardFixed = false;
    const delays = [0, ...CONFIG.RELOGIN_BACKOFF_MS];

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt] > 0) {
        await sleep(delays[attempt]);
      }
      try {
        const session =
          attempt === 0 && initialSession
            ? initialSession
            : await this.ensureSession(accountId, attempt > 0);
        const puuid = session.puuid;
        const storefront = await this._pdRequest(session, "POST", `/store/v3/storefront/${puuid}`, {});
        const panel = storefront?.SkinsPanelLayout || {};
        const offers = {
          Offers: (panel.SingleItemStoreOffers || []).filter((o) => o && typeof o === "object"),
        };
        const wallet = await this._pdRequest(session, "GET", `/store/v1/wallet/${puuid}`);
        return { session, storefront, offers, wallet };
      } catch (err) {
        if (err instanceof MFARequired || err instanceof NeedsLogin) throw err;
        lastErr = err;
        logWarn("fetchStoreRaw attempt failed", {
          account_id: accountId,
          attempt: attempt + 1,
          error: err?.message || String(err),
        });
        if (String(err?.message || "").includes("404") && !shardFixed) {
          shardFixed = true;
          const stored = (await this.vault.loadSession(accountId)) || initialSession;
          const found = await this.probeShard(stored);
          if (found && stored) {
            logWarn("corrected account shard", { account_id: accountId, shard: found });
            stored.shard = found;
            await this.vault.saveSession(accountId, stored);
            await this.vault.updateShard(accountId, found);
          }
        }
      }
    }
    throw new StoreUnavailable(`多次重试后仍无法获取商店：${lastErr?.message || "未知错误"}`);
  }
}

// ---------------------------------------------------------------------------
// 商店视图构建（纯函数 + 聚合服务）
// ---------------------------------------------------------------------------
function buildOfferIndex(offersPayload) {
  const byOffer = {};
  const costByItem = {};
  for (const offer of offersPayload?.Offers || []) {
    if (!offer || !offer.OfferID) continue;
    byOffer[offer.OfferID] = offer;
    const vp = extractVp(offer.Cost);
    for (const itemId of extractItemIds(offer.Rewards)) {
      if (!(itemId in costByItem)) {
        costByItem[itemId] = vp !== null ? vp : 0;
      }
    }
  }
  return { byOffer, costByItem };
}

function priceFor(itemId, offerId, index) {
  if (offerId && index.byOffer[offerId]) {
    const vp = extractVp(index.byOffer[offerId].Cost);
    if (vp !== null) return vp;
  }
  return itemId in index.costByItem ? index.costByItem[itemId] : null;
}

function buildStoreView(storefront, offersPayload, walletPayload, skinMeta, bundleName = null, now = new Date()) {
  const index = buildOfferIndex(offersPayload);
  const sf = storefront || {};
  const balances = walletPayload?.Balances || {};

  const panel = sf.SkinsPanelLayout || {};
  const itemIds = Array.isArray(panel.SingleItemOffers) ? panel.SingleItemOffers : [];
  const offerIds = (panel.SingleItemStoreOffers || []).map((entry) =>
    entry && typeof entry === "object" ? entry.OfferID : entry,
  );

  const daily = itemIds.map((itemId, i) => {
    const offerId = i < offerIds.length ? offerIds[i] : null;
    const meta = skinMeta[itemId] || {};
    return {
      item_id: itemId,
      skin_uuid: meta.parent_uuid || null,
      name: meta.name || "未知皮肤",
      icon: meta.icon || null,
      tier_name: meta.tier_name || null,
      tier_color: toCssColor(meta.tier_color),
      price_vp: priceFor(itemId, offerId, index),
    };
  });

  let nightMarket = null;
  const bonus = sf.BonusStore;
  if (bonus) {
    const nmOffers = [];
    for (const entry of bonus.BonusStoreOffers || []) {
      const offer = entry?.Offer || {};
      const rewards = extractItemIds(offer.Rewards);
      const itemId = rewards[0] || null;
      if (!itemId) continue;
      const meta = skinMeta[itemId] || {};
      nmOffers.push({
        item_id: itemId,
        skin_uuid: meta.parent_uuid || null,
        name: meta.name || "未知皮肤",
        icon: meta.icon || null,
        tier_name: meta.tier_name || null,
        tier_color: toCssColor(meta.tier_color),
        original_vp: extractVp(offer.Cost),
        final_vp: extractVp(entry.DiscountCosts || {}),
        discount_percent: entry.DiscountPercent ?? null,
      });
    }
    nightMarket = {
      remaining_seconds: bonus.BonusStoreRemainingDurationInSeconds ?? null,
      offers: nmOffers,
    };
  }

  let featuredBundle = null;
  const fb = sf.FeaturedBundle || {};
  const bundle = fb.Bundle || null;
  if (bundle) {
    const items = [];
    for (const entry of bundle.Items || []) {
      const itemId = entry?.Item?.ItemID;
      if (!itemId) continue;
      const meta = skinMeta[itemId] || {};
      const basePrice = entry.BasePrice || 0;
      const discounted = entry.DiscountedPrice || 0;
      const hasItemDiscount = discounted > 0 && discounted < basePrice;
      items.push({
        item_id: itemId,
        skin_uuid: meta.parent_uuid || null,
        name: meta.name || "未知皮肤",
        icon: meta.icon || null,
        tier_name: meta.tier_name || null,
        tier_color: toCssColor(meta.tier_color),
        price_vp: hasItemDiscount ? discounted : basePrice || null,
        discount_percent: hasItemDiscount ? (entry.DiscountPercent ?? null) : null,
      });
    }
    if (items.length > 0) {
      const originalTotal = extractVp(bundle.TotalBaseCost);
      const finalTotal = extractVp(bundle.TotalDiscountedCost);
      let percent = null;
      if (
        typeof originalTotal === "number" &&
        typeof finalTotal === "number" &&
        finalTotal > 0 &&
        finalTotal < originalTotal
      ) {
        percent = Math.round((1 - finalTotal / originalTotal) * 100);
      }
      featuredBundle = {
        name: bundleName || "当前捆绑包",
        remaining_seconds: fb.BundleRemainingDurationInSeconds ?? bundle.DurationRemainingInSeconds ?? null,
        original_vp: originalTotal,
        final_vp: finalTotal,
        discount_percent: percent,
        items,
      };
    }
  }

  return {
    generated_at: now.toISOString(),
    next_reset_at: nextResetUtc(now).toISOString(),
    daily_offers: daily,
    daily_remaining_seconds: panel.SingleItemOffersRemainingDurationInSeconds ?? null,
    night_market: nightMarket,
    featured_bundle: featuredBundle,
    wallet: {
      vp: balances[CONFIG.CURRENCY_VP] ?? null,
      rp: balances[CONFIG.CURRENCY_RP] ?? null,
    },
  };
}

class StoreService {
  constructor(catalog) {
    this.catalog = catalog;
  }

  async aggregate(raw) {
    const storefront = raw?.storefront || {};
    const itemIds = new Set(storefront?.SkinsPanelLayout?.SingleItemOffers || []);
    for (const entry of storefront?.BonusStore?.BonusStoreOffers || []) {
      for (const id of extractItemIds(entry?.Offer?.Rewards)) {
        itemIds.add(id);
      }
    }
    for (const entry of storefront?.FeaturedBundle?.Bundle?.Items || []) {
      const id = entry?.Item?.ItemID;
      if (id) itemIds.add(id);
    }

    const ids = Array.from(itemIds);
    const metas = await Promise.all(ids.map((id) => this.catalog.skinInfo(id)));
    const skinMeta = {};
    ids.forEach((id, idx) => {
      skinMeta[id] = metas[idx];
    });

    const bundle = storefront?.FeaturedBundle?.Bundle || {};
    let bName = null;
    for (const key of ["DataAssetID", "ID"]) {
      if (bundle[key]) {
        bName = await this.catalog.bundleName(bundle[key]);
        if (bName) break;
      }
    }

    return buildStoreView(storefront, raw?.offers, raw?.wallet, skinMeta, bName);
  }
}

// ---------------------------------------------------------------------------
// 历史记录与统计（KV 持久化）
// ---------------------------------------------------------------------------
class StoreHistory {
  constructor(kv, maxDays = CONFIG.HISTORY_MAX_DAYS) {
    this.kv = kv;
    this.maxDays = maxDays;
    this._mem = null;
  }

  async _load() {
    if (this._mem) return this._mem;
    const raw = await this.kv.get("store:history", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.rotations)) {
      this._mem = { version: 1, rotations: [] };
      return this._mem;
    }
    this._mem = raw;
    return raw;
  }

  async _save(data) {
    let rotations = Array.isArray(data.rotations) ? data.rotations : [];
    if (this.maxDays && rotations.length > this.maxDays) {
      rotations = [...rotations]
        .sort((a, b) => String(b.rotation_date || "").localeCompare(String(a.rotation_date || "")))
        .slice(0, this.maxDays);
      data.rotations = rotations;
    }
    this._mem = data;
    await safeKvPut(this.kv, "store:history", JSON.stringify(data));
  }

  static _sameOffers(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (
        a[i]?.item_id !== b[i]?.item_id ||
        a[i]?.skin_uuid !== b[i]?.skin_uuid ||
        a[i]?.name !== b[i]?.name ||
        a[i]?.price_vp !== b[i]?.price_vp
      ) {
        return false;
      }
    }
    return true;
  }

  async record(accountId, dailyOffers, now = new Date()) {
    if (!accountId || !Array.isArray(dailyOffers) || dailyOffers.length === 0) return false;
    const date = rotationDate(now);
    const stamp = now.toISOString();
    const offers = dailyOffers
      .filter((o) => o && typeof o === "object")
      .map((o) => ({
        item_id: o.item_id ?? null,
        skin_uuid: o.skin_uuid ?? null,
        name: o.name ?? null,
        icon: o.icon ?? null,
        tier_name: o.tier_name ?? null,
        tier_color: o.tier_color ?? null,
        price_vp: o.price_vp ?? null,
      }));
    if (offers.length === 0) return false;

    const data = await this._load();
    const existing = data.rotations.find(
      (entry) => entry.account_id === accountId && entry.rotation_date === date,
    );
    if (existing) {
      // 当天轮换皮肤未发生变化时跳过 KV 写入，节省配额并避免频繁刷新触发 429
      if (StoreHistory._sameOffers(existing.offers, offers)) {
        return false;
      }
      existing.last_seen_at = stamp;
      existing.offers = offers;
      await this._save(data);
      return false;
    }

    data.rotations.push({
      account_id: accountId,
      rotation_date: date,
      first_seen_at: stamp,
      last_seen_at: stamp,
      offers,
    });
    await this._save(data);
    return true;
  }

  async stats(accountId = null) {
    const data = await this._load();
    const rotations = data.rotations
      .filter((r) => !accountId || r.account_id === accountId)
      .sort((a, b) => String(a.rotation_date || "").localeCompare(String(b.rotation_date || "")));

    const buckets = new Map();
    for (const entry of rotations) {
      const date = entry.rotation_date;
      for (const offer of entry.offers || []) {
        if (!offer || typeof offer !== "object") continue;
        const key = offer.skin_uuid || offer.item_id || offer.name || "unknown";
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            key,
            skin_uuid: offer.skin_uuid ?? null,
            item_id: offer.item_id ?? null,
            name: offer.name || "未知皮肤",
            icon: offer.icon ?? null,
            tier_name: offer.tier_name ?? null,
            tier_color: offer.tier_color ?? null,
            count: 0,
            dates: [],
            last_price_vp: null,
          };
          buckets.set(key, bucket);
        }
        bucket.count += 1;
        if (date && !bucket.dates.includes(date)) {
          bucket.dates.push(date);
        }
        for (const field of ["name", "icon", "tier_name", "tier_color", "price_vp"]) {
          const val = offer[field];
          if (val !== undefined && val !== null && val !== "") {
            bucket[field === "price_vp" ? "last_price_vp" : field] = val;
          }
        }
      }
    }

    const skins = Array.from(buckets.values());
    for (const skin of skins) {
      skin.dates.sort((a, b) => b.localeCompare(a));
      skin.last_date = skin.dates[0] || null;
    }
    skins.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const dCmp = String(b.last_date || "").localeCompare(String(a.last_date || ""));
      if (dCmp !== 0) return dCmp;
      return String(a.name || "").localeCompare(String(b.name || ""), "zh-CN");
    });

    return {
      rotation_count: rotations.length,
      first_date: rotations[0]?.rotation_date || null,
      last_date: rotations[rotations.length - 1]?.rotation_date || null,
      total_appearances: skins.reduce((sum, s) => sum + s.count, 0),
      unique_skins: skins.length,
      skins,
    };
  }

  async clear(accountId = null) {
    const data = await this._load();
    const before = data.rotations.length;
    data.rotations = accountId ? data.rotations.filter((r) => r.account_id !== accountId) : [];
    await this._save(data);
    return before - data.rotations.length;
  }

  async lastSeen(skinUuid, accountId = null) {
    if (!skinUuid) return null;
    const data = await this._load();
    const sorted = [...data.rotations].sort((a, b) =>
      String(b.rotation_date || "").localeCompare(String(a.rotation_date || "")),
    );
    for (const entry of sorted) {
      if (accountId && entry.account_id !== accountId) continue;
      for (const offer of entry.offers || []) {
        if (offer?.skin_uuid === skinUuid) return entry.rotation_date || null;
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// 心愿皮肤（KV 持久化）
// ---------------------------------------------------------------------------
class Wishlist {
  constructor(kv) {
    this.kv = kv;
  }

  async _load() {
    const raw = await this.kv.get("store:wishlist", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.items)) {
      return { version: 1, items: [] };
    }
    return raw;
  }

  async _save(data) {
    await safeKvPut(this.kv, "store:wishlist", JSON.stringify(data));
  }

  async list() {
    const data = await this._load();
    return data.items
      .filter((i) => i && typeof i === "object")
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh-CN"));
  }

  async add(skinUuid, name, { icon = null, tier_name = null, tier_color = null } = {}) {
    const id = String(skinUuid || "").trim();
    if (!id) throw new Error("skin_uuid 不能为空");
    const data = await this._load();
    const existing = data.items.find((i) => i.skin_uuid === id);
    if (existing) {
      existing.name = name || existing.name || "未知皮肤";
      existing.icon = icon || existing.icon || null;
      existing.tier_name = tier_name || existing.tier_name || null;
      existing.tier_color = tier_color || existing.tier_color || null;
      await this._save(data);
      return existing;
    }
    const record = {
      skin_uuid: id,
      name: name || "未知皮肤",
      icon: icon || null,
      tier_name: tier_name || null,
      tier_color: tier_color || null,
      added_at: new Date().toISOString(),
    };
    data.items.push(record);
    await this._save(data);
    return record;
  }

  async remove(skinUuid) {
    const data = await this._load();
    const before = data.items.length;
    data.items = data.items.filter((i) => i.skin_uuid !== skinUuid);
    if (data.items.length === before) return false;
    await this._save(data);
    return true;
  }

  async match(offers) {
    const items = await this.list();
    if (items.length === 0 || !Array.isArray(offers) || offers.length === 0) return [];
    const byUuid = new Map();
    const byName = new Map();
    for (const item of items) {
      if (item.skin_uuid) byUuid.set(item.skin_uuid, item);
      if (item.name) byName.set(item.name.trim(), item);
    }

    const hits = [];
    const seen = new Set();
    for (const offer of offers) {
      if (!offer || typeof offer !== "object") continue;
      let wish = offer.skin_uuid ? byUuid.get(offer.skin_uuid) : null;
      if (!wish && offer.name) {
        wish = byName.get(String(offer.name).trim()) || null;
      }
      if (!wish || seen.has(wish.skin_uuid)) continue;
      seen.add(wish.skin_uuid);
      hits.push({ ...wish, offer });
    }
    return hits;
  }
}

// ---------------------------------------------------------------------------
// Server 酱推送与去重（KV 持久化）
// ---------------------------------------------------------------------------
class ServerChanNotifier {
  constructor(vault, kv) {
    this.vault = vault;
    this.kv = kv;
  }

  async isConfigured() {
    const key = await this.vault.getSetting("serverchan_key");
    return Boolean(String(key || "").trim());
  }

  async maskedKey() {
    const key = await this.vault.getSetting("serverchan_key");
    return maskSendKey(key);
  }

  async setKey(key) {
    const text = String(key || "").trim();
    if (!text) throw new Error("SendKey 不能为空");
    if (!looksLikeSendKey(text)) throw new Error("SendKey 看起来不合法（不应包含空格）");
    await this.vault.setSetting("serverchan_key", text);
  }

  async clearKey() {
    await this.vault.deleteSetting("serverchan_key");
  }

  async _loadState() {
    const raw = await this.kv.get("notify:state", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !raw.sent) {
      return { version: 1, sent: {} };
    }
    return raw;
  }

  async _saveState(data) {
    const cutoffMs = Date.now() - CONFIG.NOTIFY_STATE_KEEP_DAYS * 86400 * 1000;
    const kept = {};
    for (const [k, v] of Object.entries(data.sent || {})) {
      const datePart = k.split(":").pop();
      const parsed = Date.parse(`${datePart}T00:00:00Z`);
      if (Number.isNaN(parsed) || parsed >= cutoffMs) {
        kept[k] = v;
      }
    }
    data.sent = kept;
    await safeKvPut(this.kv, "notify:state", JSON.stringify(data));
  }

  async send(title, desp = "") {
    const key = String((await this.vault.getSetting("serverchan_key")) || "").trim();
    if (!key) return { ok: false, reason: "还没有配置 Server 酱 SendKey" };

    const url = CONFIG.SERVERCHAN_API.replace("{key}", encodeURIComponent(key));
    const body = new URLSearchParams({ title: String(title || "").slice(0, 32), desp: String(desp || "") });
    let resp;
    try {
      resp = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        },
        CONFIG.SERVERCHAN_TIMEOUT_MS,
      );
    } catch (err) {
      logWarn("serverchan network error", { error: err?.name || String(err) });
      return { ok: false, reason: `网络错误：${err?.name || "FetchError"}` };
    }

    if (resp.status !== 200) {
      logWarn("serverchan non-200", { status: resp.status });
      return { ok: false, reason: `Server 酱返回 HTTP ${resp.status}` };
    }
    let payload;
    try {
      payload = await resp.json();
    } catch {
      return { ok: false, reason: "Server 酱返回内容无法解析" };
    }
    if (payload.code === 0) return { ok: true, reason: "" };
    const reason = payload.message || payload.info || `code=${payload.code}`;
    logWarn("serverchan rejected", { reason });
    return { ok: false, reason: `Server 酱返回：${reason}` };
  }

  static buildWishMessage(hits, { accountLabel, rotDate, at = new Date() }) {
    const names = hits.map((h) => String(h.name || "未知皮肤")).join("、");
    let title = `瓦罗兰特每日商店：${names} 出现了`;
    if (title.length > 32) {
      title = `每日商店：${names}`.slice(0, 32);
    }
    const lines = [`## 你许愿的皮肤出现了（${hits.length} 款）`, ""];
    for (const hit of hits) {
      const offer = hit.offer || {};
      const tier = hit.tier_name || offer.tier_name || "未知品质";
      const price = offer.price_vp;
      const priceText = typeof price === "number" ? `${price} VP` : "价格未知";
      lines.push(`- **${hit.name || "未知皮肤"}**（${tier}）— ${priceText}`);
    }
    lines.push(
      "",
      `- 账号：${accountLabel}`,
      `- 商店轮换日：${rotDate}（UTC）`,
      `- 刷新时间：${formatBeijingTimestamp(at)}（北京时间）`,
      "",
      "> 每日商店于北京时间 08:00 轮换，本提醒由 Cloudflare Workers 定时任务自动刷新后发出。",
    );
    return { title, desp: lines.join("\n") };
  }

  async notifyWishHits(hits, { accountId, accountLabel, rotDate, at = new Date() }) {
    if (!hits || hits.length === 0) {
      return { sent: false, reason: "没有命中的心愿皮肤", fresh: [] };
    }
    const scope = `${accountId}:${rotDate}`;
    const state = await this._loadState();
    const sentSet = new Set(state.sent[scope] || []);
    const fresh = hits.filter((h) => h.skin_uuid && !sentSet.has(h.skin_uuid));
    if (fresh.length === 0) {
      return { sent: false, reason: "本轮已提醒过", fresh: [] };
    }

    const { title, desp } = ServerChanNotifier.buildWishMessage(fresh, { accountLabel, rotDate, at });
    const res = await this.send(title, desp);
    if (res.ok) {
      for (const h of fresh) sentSet.add(h.skin_uuid);
      state.sent[scope] = Array.from(sentSet).sort();
      await this._saveState(state);
    }
    return { sent: res.ok, reason: res.reason, fresh };
  }
}

// ---------------------------------------------------------------------------
// 刷新与定时任务协调器
// ---------------------------------------------------------------------------
class StoreCoordinator {
  constructor(kv, env) {
    this.kv = kv;
    this.vault = new KvVault(kv, env);
    this.catalog = new SkinCatalog(kv);
    this.riot = new RiotClient(this.vault, this.catalog);
    this.storeService = new StoreService(this.catalog);
    this.history = new StoreHistory(kv);
    this.wishlist = new Wishlist(kv);
    this.notifier = new ServerChanNotifier(this.vault, kv);
  }

  async applyDisplayName(accountId, session) {
    const account = await this.vault.getAccount(accountId);
    if (!account) return null;
    if (!PLACEHOLDER_NAMES.has(String(account.username || "").trim())) return account;
    const display = await this.riot.fetchDisplayName(session);
    if (display) {
      await this.vault.updateUsername(accountId, display);
      return (await this.vault.getAccount(accountId)) || account;
    }
    return account;
  }

  async resolveAccountId(requestedId) {
    const accounts = await this.vault.listAccounts();
    if (accounts.length === 0) return null;
    if (requestedId && accounts.some((a) => a.id === requestedId)) return requestedId;
    const active = await this.vault.getActiveAccountId();
    if (active && accounts.some((a) => a.id === active)) return active;
    return accounts[0].id;
  }

  async refreshAll(reason = "manual") {
    const accounts = await this.vault.listAccounts();
    const results = [];
    const rotDate = rotationDate();

    for (const account of accounts) {
      const entry = { account_id: account.id, ok: true, wish_hits: [] };
      try {
        const raw = await this.riot.fetchStoreRaw(account.id);
        const view = await this.storeService.aggregate(raw);
        entry.store = view;

        const daily = view.daily_offers || [];
        await this.history.record(account.id, daily);
        await this.applyDisplayName(account.id, raw.session);

        const hits = await this.wishlist.match(daily);
        if (hits.length > 0) {
          entry.wish_hits = hits.map((h) => ({
            skin_uuid: h.skin_uuid,
            name: h.name,
            tier_name: h.tier_name,
            tier_color: h.tier_color,
            icon: h.icon,
            price_vp: h.offer?.price_vp ?? null,
          }));
          const configured = await this.notifier.isConfigured();
          if (!configured) {
            entry.notify = { configured: false, sent: false, reason: "未配置 Server 酱 SendKey" };
          } else {
            const label = account.username || account.id;
            const notifyRes = await this.notifier.notifyWishHits(hits, {
              accountId: account.id,
              accountLabel: label,
              rotDate,
            });
            entry.notify = { configured: true, sent: notifyRes.sent, reason: notifyRes.reason };
          }
        }
      } catch (err) {
        logWarn("account refresh failed", { account_id: account.id, reason, error: err?.message });
        entry.ok = false;
        entry.error = err?.message || String(err);
      }
      results.push(entry);
    }
    return results;
  }

  async getAutoRefreshStatus() {
    const state = (await this.kv.get("auto_refresh:state", "json")) || {};
    return {
      hour_local: CONFIG.AUTO_REFRESH_HOUR_LOCAL,
      enabled: true,
      catch_up: false,
      last_date: state.last_auto_date || null,
      last_at: state.last_auto_at || null,
      last_error: state.last_error || null,
      today: todayLocalBeijing(),
    };
  }

  async runScheduledRefresh(now = new Date()) {
    const date = todayLocalBeijing(now);
    const state = {
      last_auto_date: date,
      last_auto_at: now.toISOString(),
      last_error: null,
    };

    const accounts = await this.vault.listAccounts();
    if (accounts.length === 0) {
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logInfo("scheduled refresh skipped: no accounts");
      return [];
    }

    try {
      const results = await this.refreshAll("auto");
      const failures = results.filter((r) => !r.ok);
      state.last_error = failures.length > 0 ? `${failures.length} 个账号失败` : null;
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logInfo("scheduled refresh finished", { date, total: results.length, failures: failures.length });
      return results;
    } catch (err) {
      state.last_error = err?.message || String(err);
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logError("scheduled refresh error", { error: state.last_error });
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// 静态资源托管（从内嵌前端包提供 HTML / CSS / JS / 自托管字体）
// ---------------------------------------------------------------------------
function serveStaticAsset(pathname, method) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  let asset = EMBEDDED_ASSETS[cleanPath];
  let isFallback = false;

  if (!asset && !cleanPath.startsWith("/assets/")) {
    asset = EMBEDDED_ASSETS["/index.html"];
    isFallback = true;
  }

  if (!asset) {
    return new Response("Not Found", { status: 404, headers: SECURITY_HEADERS });
  }

  const headers = {
    "Content-Type": asset.contentType,
    "Cache-Control": asset.immutable && !isFallback ? "public, max-age=31536000, immutable" : "no-cache",
    ...SECURITY_HEADERS,
  };

  if (method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }

  if (asset.encoding === "base64") {
    return new Response(base64ToBytes(asset.body), { status: 200, headers });
  }
  return new Response(asset.body, { status: 200, headers });
}

// ---------------------------------------------------------------------------
// HTTP 路由处理
// ---------------------------------------------------------------------------
async function readJsonBody(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const webAuth = new WebAuthService(env);

  // 1. 公开端点：健康检查 & 公网账号密码登录会话接口
  if (path === "/api/health" && method === "GET") {
    return jsonResponse({ status: "ok", runtime: "cloudflare-workers" });
  }

  if (path === "/api/auth/session" && method === "GET") {
    const check = await webAuth.verifyRequest(request);
    return jsonResponse({
      authenticated: check.authenticated,
      configured: webAuth.isConfigured(),
      kv_bound: webAuth.hasKv(),
      username: check.authenticated ? check.username : null,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  if (path === "/api/auth/login" && method === "POST") {
    if (!webAuth.hasKv()) {
      return apiErrorResponse(
        503,
        "kv_not_bound",
        "尚未绑定 KV Namespace（STORE_KV），请在 Cloudflare Workers 设置 -> 绑定中添加后再试。",
      );
    }
    if (!webAuth.isConfigured()) {
      return apiErrorResponse(
        503,
        "auth_not_configured",
        "尚未配置环境变量 AUTH_USERNAME 和 AUTH_PASSWORD，请在 Cloudflare Workers 设置 -> 变量和机密中添加。",
      );
    }

    const limit = await webAuth.checkLoginRateLimit(request);
    if (limit.blocked) {
      return apiErrorResponse(429, "rate_limited", "登录失败次数过多，请 15 分钟后再试");
    }

    const body = await readJsonBody(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const remember = body.remember !== false;

    if (!username || !password) {
      return apiErrorResponse(400, "invalid_input", "请输入访问账号和密码");
    }

    const valid = await webAuth.verifyCredentials(username, password);
    if (!valid) {
      await webAuth.recordLoginFailure(request);
      logWarn("web login failed", { attempts: limit.count + 1 });
      return apiErrorResponse(401, "invalid_credentials", "账号或密码不正确");
    }

    await webAuth.clearLoginFailures(request, limit.count);
    const setCookie = await webAuth.issueSessionCookie(request, remember);
    logInfo("web login succeeded");
    return jsonResponse(
      { authenticated: true, username: String(env.AUTH_USERNAME).trim() },
      200,
      { "Set-Cookie": setCookie },
    );
  }

  if (path === "/api/auth/logout" && method === "POST") {
    return jsonResponse(
      { authenticated: false },
      200,
      { "Set-Cookie": webAuth.clearSessionCookie(request) },
    );
  }

  // 2. 强制公网访问鉴权守卫（其余所有 /api/* 必须通过登录校验）
  if (!webAuth.hasKv()) {
    return apiErrorResponse(
      503,
      "kv_not_bound",
      "尚未绑定 KV Namespace（STORE_KV），请在 Cloudflare Workers 设置中完成绑定。",
    );
  }
  if (!webAuth.isConfigured()) {
    return apiErrorResponse(
      503,
      "auth_not_configured",
      "尚未配置公网访问账号密码（AUTH_USERNAME / AUTH_PASSWORD）。",
    );
  }

  const authCheck = await webAuth.verifyRequest(request);
  if (!authCheck.authenticated) {
    return apiErrorResponse(401, "auth_required", "请先使用账号密码登录");
  }

  // 注销所有已登录设备（使全部现有 Cookie 立即失效）
  if (path === "/api/auth/revoke-all" && method === "POST") {
    await webAuth.bumpSessionVersion();
    logInfo("all web sessions revoked");
    return jsonResponse(
      { revoked: true, authenticated: false },
      200,
      { "Set-Cookie": webAuth.clearSessionCookie(request) },
    );
  }

  const app = new StoreCoordinator(env.STORE_KV, env);

  // 3. 基础元信息
  if (path === "/api/meta" && method === "GET") {
    return jsonResponse({
      regions: CONFIG.REGIONS,
      reset_hour_utc: CONFIG.RESET_HOUR_UTC,
      vault_backend: "cloudflare-kv-aes256gcm",
      auto_refresh_hour_local: CONFIG.AUTO_REFRESH_HOUR_LOCAL,
      auto_refresh: await app.getAutoRefreshStatus(),
      auth_username: authCheck.username,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  // 4. Riot 账号管理
  if (path === "/api/accounts" && method === "GET") {
    const [accounts, activeId] = await Promise.all([
      app.vault.listAccounts(),
      app.vault.getActiveAccountId(),
    ]);
    return jsonResponse({
      accounts: accounts.map(toPublicMaskedAccount),
      active_account_id: activeId || accounts[0]?.id || null,
    });
  }

  if (path === "/api/accounts/login" && method === "POST") {
    const body = await readJsonBody(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const region = normalizeRegion(String(body.region || "ap"));
    const shard = regionToShard(region);
    if (!username || !password) {
      return apiErrorResponse(400, "invalid_input", "用户名和密码不能为空");
    }
    if (username.includes("#")) {
      return apiErrorResponse(
        400,
        "riot_id_not_username",
        "这里要填 Riot 用户名或注册邮箱，不是游戏内的 Riot ID（名称#标签）。" +
          "不确定就打开 account.riotgames.com 登录，Settings 第一行即为用户名；直接用注册邮箱登录也可以。",
      );
    }

    // 先完成 Riot 认证再写 KV：避免失败回滚或回填时对 vault:accounts 连续写入触发 KV 429
    let session;
    try {
      session = await new RiotAuth().fullLogin(username, password, region, shard);
    } catch (err) {
      if (err instanceof MFARequired) {
        const account = await app.vault.createAccount(username, password, region, { shard });
        await app.vault.setActiveAccountId(account.id);
        if (err.pendingCookies) {
          await app.vault.savePendingMfa(account.id, err.pendingCookies);
        }
        return authErrorToResponse(err, { account_id: account.id });
      }
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }

    const account = await app.vault.createAccount(username, password, region, { shard, session });
    await app.vault.setActiveAccountId(account.id);
    try {
      const raw = await app.riot.fetchStoreRaw(account.id, { initialSession: session });
      const view = await app.storeService.aggregate(raw);
      await app.history.record(account.id, view.daily_offers || []);
      return jsonResponse({ account: toPublicMaskedAccount(account), store: view });
    } catch (err) {
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }
  }

  if (path === "/api/accounts/login-cookie" && method === "POST") {
    const body = await readJsonBody(request);
    const rawCookie = String(body.cookie || "").trim();
    const region = normalizeRegion(String(body.region || "ap"));
    const shard = regionToShard(region);

    const isTokenUrl = rawCookie.startsWith("http") || rawCookie.includes("#access_token=");
    const cookies = isTokenUrl ? {} : parseCookieInput(rawCookie);

    if (isTokenUrl) {
      if (!rawCookie.includes("access_token=")) {
        return apiErrorResponse(
          400,
          "invalid_token_url",
          "这是链接但里面没有 access_token：请打开登录页完成登录后，复制跳转后的地址栏链接",
        );
      }
    } else if (!cookies.ssid) {
      return apiErrorResponse(
        400,
        "missing_ssid",
        "没解析到 ssid：请复制 auth.riotgames.com 的整段 Cookie 请求头（必须同时含 asid 和 ssid）",
      );
    } else if (!cookies.asid) {
      return apiErrorResponse(
        400,
        "missing_asid",
        "缺少 asid：asid 与 ssid 是绑定的一套会话，只粘 ssid 一定失败。" +
          "请从 F12 → Network 里复制 auth.riotgames.com 请求的整行 Cookie 请求头（形如 asid=…; clid=…; ssid=…）",
      );
    }

    // 先完成 Riot Cookie 校验与 Riot ID 查询，再一次性落库 KV（只写 1 次 vault:accounts，彻底避免 429）
    let session;
    try {
      const auth = new RiotAuth();
      session = isTokenUrl
        ? await auth.loginWithTokenUrl(rawCookie, region, shard)
        : await auth.loginWithCookies(cookies, region, shard);
    } catch (err) {
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }

    const displayName = (await app.riot.fetchDisplayName(session)) || "Cookie 登录（免密码）";
    const account = await app.vault.createAccount(displayName, "", region, { shard: session.shard, session });
    await app.vault.setActiveAccountId(account.id);

    try {
      const raw = await app.riot.fetchStoreRaw(account.id, { initialSession: session });
      const view = await app.storeService.aggregate(raw);
      await app.history.record(account.id, view.daily_offers || []);
      return jsonResponse({ account: toPublicMaskedAccount(account), store: view });
    } catch (err) {
      if (err instanceof AuthError) {
        logWarn("cookie login ok but store fetch failed", { error: err.message });
        return authErrorToResponse(err);
      }
      throw err;
    }
  }

  // /api/accounts/:id/mfa | activate | relogin | DELETE
  const accountMatch = path.match(/^\/api\/accounts\/([^/]+)(?:\/(mfa|activate|relogin))?$/);
  if (accountMatch) {
    const accountId = decodeURIComponent(accountMatch[1]);
    const action = accountMatch[2] || "";

    if (action === "mfa" && method === "POST") {
      const body = await readJsonBody(request);
      const code = String(body.code || "").trim();
      if (!code) return apiErrorResponse(400, "invalid_input", "验证码不能为空");
      try {
        const session = await app.riot.submitMfa(accountId, code);
        const raw = await app.riot.fetchStoreRaw(accountId, { initialSession: session });
        const view = await app.storeService.aggregate(raw);
        await app.history.record(accountId, view.daily_offers || []);
        return jsonResponse({ store: view });
      } catch (err) {
        if (err instanceof AuthError) return authErrorToResponse(err);
        throw err;
      }
    }

    if (action === "activate" && method === "POST") {
      const exists = await app.vault.getAccount(accountId);
      if (!exists) return apiErrorResponse(404, "not_found", "账号不存在");
      await app.vault.setActiveAccountId(accountId);
      return jsonResponse({ active_account_id: accountId });
    }

    if (action === "relogin" && method === "POST") {
      try {
        const session = await app.riot.ensureSession(accountId, true);
        const raw = await app.riot.fetchStoreRaw(accountId, { initialSession: session });
        const view = await app.storeService.aggregate(raw);
        await app.history.record(accountId, view.daily_offers || []);
        return jsonResponse({ store: view });
      } catch (err) {
        if (err instanceof AuthError) {
          return authErrorToResponse(err, err.code === "mfa_required" ? { account_id: accountId } : {});
        }
        throw err;
      }
    }

    if (!action && method === "DELETE") {
      const ok = await app.vault.deleteAccount(accountId);
      if (!ok) return apiErrorResponse(404, "not_found", "账号不存在");
      return jsonResponse({ deleted: accountId });
    }
  }

  // 5. 商店
  if (path === "/api/store" && method === "GET") {
    const requestedId = url.searchParams.get("account_id");
    const targetId = await app.resolveAccountId(requestedId);
    if (!targetId) return apiErrorResponse(404, "no_account", "尚未添加任何账号");
    await app.vault.setActiveAccountId(targetId);

    try {
      const raw = await app.riot.fetchStoreRaw(targetId);
      const view = await app.storeService.aggregate(raw);
      await app.history.record(targetId, view.daily_offers || []);
      await app.applyDisplayName(targetId, raw.session);
      return jsonResponse({ account_id: targetId, store: view });
    } catch (err) {
      if (err instanceof AuthError) {
        return authErrorToResponse(err, err.code === "mfa_required" ? { account_id: targetId } : {});
      }
      throw err;
    }
  }

  if (path === "/api/store/refresh" && method === "POST") {
    const results = await app.refreshAll("manual");
    return jsonResponse({ results });
  }

  // 6. 历史记录
  if (path === "/api/history" && method === "GET") {
    const requestedId = url.searchParams.get("account_id");
    const targetId = requestedId || (await app.resolveAccountId(null));
    const stats = await app.history.stats(targetId);
    return jsonResponse({ account_id: targetId, stats });
  }

  if (path === "/api/history" && method === "DELETE") {
    const requestedId = url.searchParams.get("account_id");
    const removed = await app.history.clear(requestedId || null);
    return jsonResponse({ removed });
  }

  // 7. 心愿皮肤与皮肤目录
  if (path === "/api/wishlist" && method === "GET") {
    const items = await app.wishlist.list();
    for (const item of items) {
      item.last_seen = await app.history.lastSeen(item.skin_uuid || "");
    }
    return jsonResponse({ items });
  }

  if (path === "/api/wishlist" && method === "POST") {
    const body = await readJsonBody(request);
    const skinUuid = String(body.skin_uuid || "").trim();
    if (!skinUuid) return apiErrorResponse(400, "invalid_input", "缺少 skin_uuid");
    let { name, icon, tier_name, tier_color } = body;
    if (!name) {
      const meta = await app.catalog.skinInfo(skinUuid);
      name = meta.name;
      icon = icon || meta.icon;
      tier_name = tier_name || meta.tier_name;
      tier_color = tier_color || toCssColor(meta.tier_color);
    }
    const item = await app.wishlist.add(skinUuid, name || "未知皮肤", { icon, tier_name, tier_color });
    item.last_seen = await app.history.lastSeen(skinUuid);
    return jsonResponse({ item });
  }

  const wishDeleteMatch = path.match(/^\/api\/wishlist\/([^/]+)$/);
  if (wishDeleteMatch && method === "DELETE") {
    const skinUuid = decodeURIComponent(wishDeleteMatch[1]);
    const removed = await app.wishlist.remove(skinUuid);
    if (!removed) return apiErrorResponse(404, "not_found", "心愿里没有这款皮肤");
    return jsonResponse({ removed: skinUuid });
  }

  if (path === "/api/skins" && method === "GET") {
    const limitParam = Number.parseInt(url.searchParams.get("limit") || "3000", 10);
    const limit = Math.max(1, Math.min(Number.isFinite(limitParam) ? limitParam : 3000, 5000));
    const items = await app.catalog.allSkins();
    return jsonResponse({ items: items.slice(0, limit), total: items.length });
  }

  // 8. 设置（Server 酱 + 自动刷新状态）
  if (path === "/api/settings" && method === "GET") {
    const [configured, maskedKey, autoRefresh] = await Promise.all([
      app.notifier.isConfigured(),
      app.notifier.maskedKey(),
      app.getAutoRefreshStatus(),
    ]);
    return jsonResponse({
      serverchan: { configured, masked_key: maskedKey },
      auto_refresh: autoRefresh,
      vault_backend: "cloudflare-kv-aes256gcm",
      auth_username: authCheck.username,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  if (path === "/api/settings/serverchan" && method === "PUT") {
    const body = await readJsonBody(request);
    try {
      await app.notifier.setKey(String(body.key || "").trim());
    } catch (err) {
      return apiErrorResponse(400, "invalid_key", err?.message || "SendKey 无效");
    }
    return jsonResponse({
      serverchan: {
        configured: await app.notifier.isConfigured(),
        masked_key: await app.notifier.maskedKey(),
      },
    });
  }

  if (path === "/api/settings/serverchan" && method === "DELETE") {
    await app.notifier.clearKey();
    return jsonResponse({
      serverchan: {
        configured: false,
        masked_key: null,
      },
    });
  }

  if (path === "/api/settings/serverchan/test" && method === "POST") {
    if (!(await app.notifier.isConfigured())) {
      return apiErrorResponse(400, "not_configured", "还没有配置 Server 酱 SendKey");
    }
    const res = await app.notifier.send(
      "瓦罗兰特每日商店：测试推送",
      "这是一条测试消息。\n\n收到就说明 Server 酱配置成功了 —— " +
        "之后每日商店刷出你许愿的皮肤时，Cloudflare Workers 定时任务会自动推给你。",
    );
    if (!res.ok) {
      return apiErrorResponse(502, "send_failed", res.reason);
    }
    return jsonResponse({ sent: true });
  }

  return apiErrorResponse(404, "not_found", "接口不存在");
}

// ---------------------------------------------------------------------------
// Cloudflare Worker 入口
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) {
        return await handleApi(request, env, url);
      }
      if (request.method === "GET" || request.method === "HEAD") {
        return serveStaticAsset(url.pathname, request.method);
      }
      return new Response("Method Not Allowed", { status: 405, headers: SECURITY_HEADERS });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logError("unhandled worker error", { path: url.pathname, method: request.method, error: message });
      return apiErrorResponse(500, "internal_error", "服务器内部错误，请查看 Worker 日志");
    }
  },

  async scheduled(controller, env, ctx) {
    if (!env || !env.STORE_KV) {
      logError("scheduled trigger skipped: STORE_KV not bound");
      return;
    }
    const app = new StoreCoordinator(env.STORE_KV, env);
    ctx.waitUntil(
      app.runScheduledRefresh(new Date(controller?.scheduledTime || Date.now())).catch((err) => {
        logError("scheduled refresh unhandled error", { error: err?.message || String(err) });
      }),
    );
  },
};

export const __testing = Object.freeze({
  CONFIG,
  parseTokenFragment,
  normalizeRegion,
  regionToShard,
  maskUsername,
  extractVp,
  extractItemIds,
  nextResetUtc,
  rotationDate,
  todayLocalBeijing,
  parseCookieInput,
  toCssColor,
  maskSendKey,
  looksLikeSendKey,
  buildStoreView,
  WebAuthService,
  KvVault,
  StoreHistory,
  Wishlist,
  ServerChanNotifier,
  RiotAuth,
  SkinCatalog,
  StoreService,
  safeKvPut,
});
