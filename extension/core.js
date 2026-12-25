/**
 * Valorant 每日商店 Cookie 提取核心纯函数模块（Edge / Chrome 通用，可独立单测）。
 */

export const RIOT_AUTHORIZE_URL =
  "https://auth.riotgames.com/authorize?client_id=play-valorant-web-prod" +
  "&nonce=1&redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in" +
  "&response_type=token%20id_token&scope=account%20openid";

export const RIOT_COOKIE_QUERY_URL = "https://auth.riotgames.com/authorize";

export const PRIORITY_COOKIES = Object.freeze([
  "asid",
  "clid",
  "ssid",
  "tdid",
  "csid",
  "sub",
  "did",
  "__Secure-id_token",
  "__Secure-access_token",
]);

const IGNORED_EXACT = new Set([
  "OptanonConsent",
  "OptanonAlertBoxClosed",
  "osano_consentmanager",
  "osano_consentmanager_uuid",
  "_ga",
  "_gid",
  "_gat",
  "_fbp",
  "_gcl_au",
]);

function isIgnoredCookie(name) {
  if (!name) return true;
  if (IGNORED_EXACT.has(name)) return true;
  if (name.startsWith("_ga_")) return true;
  return false;
}

/**
 * 计算单个 Cookie 针对 auth.riotgames.com 的匹配优先级：
 * 精确主域名 auth.riotgames.com > 父域 .riotgames.com；更长 path 优先。
 */
export function cookieSpecificityScore(cookie) {
  const domain = String(cookie?.domain || "").toLowerCase();
  const path = String(cookie?.path || "/");
  let score = 0;
  if (domain === "auth.riotgames.com" || cookie?.hostOnly === true) {
    score += 10000;
  } else if (domain === ".auth.riotgames.com") {
    score += 8000;
  } else if (domain === ".riotgames.com" || domain === "riotgames.com") {
    score += 5000;
  }
  score += Math.min(path.length, 500) * 10;
  if (cookie?.httpOnly) score += 5;
  if (cookie?.secure) score += 2;
  return score;
}

export function maskCookieValue(name, value) {
  const str = String(value || "");
  if (!str) return "";
  // clid 这类极短非敏感区域标识可原样展示
  if (name === "clid" && str.length <= 12) return str;
  if (str.length <= 8) return `${str.slice(0, 2)}****`;
  return `${str.slice(0, 6)}…${str.slice(-4)}`;
}

/**
 * 将 chrome.cookies.getAll({ url: "https://auth.riotgames.com/authorize" })
 * 返回的数组去重、按优先级排序，并校验是否满足 Valorant 每日商店的登录要求（同时含 asid 与 ssid）。
 */
export function extractRiotCookies(rawCookies) {
  const list = Array.isArray(rawCookies) ? rawCookies : [];
  const bestByName = new Map();

  for (const cookie of list) {
    const name = String(cookie?.name || "").trim();
    const value = String(cookie?.value || "").trim();
    if (!name || !value || isIgnoredCookie(name)) continue;

    const score = cookieSpecificityScore(cookie);
    const prev = bestByName.get(name);
    if (!prev || score > prev.score) {
      bestByName.set(name, { cookie, score });
    }
  }

  const ordered = [];
  const added = new Set();
  for (const key of PRIORITY_COOKIES) {
    if (bestByName.has(key)) {
      ordered.push(bestByName.get(key).cookie);
      added.add(key);
    }
  }
  const rest = Array.from(bestByName.keys())
    .filter((k) => !added.has(k))
    .sort((a, b) => a.localeCompare(b));
  for (const key of rest) {
    ordered.push(bestByName.get(key).cookie);
  }

  const byName = Object.fromEntries(ordered.map((c) => [c.name, c]));
  const hasAsid = Boolean(byName.asid?.value);
  const hasSsid = Boolean(byName.ssid?.value);
  const hasClid = Boolean(byName.clid?.value);
  const hasTdid = Boolean(byName.tdid?.value);
  const ready = hasAsid && hasSsid;

  let status = "empty";
  if (ready) status = "ready";
  else if (hasSsid && !hasAsid) status = "missing_asid";
  else if (hasAsid && !hasSsid) status = "missing_ssid";

  let ssidExpiresAt = null;
  if (typeof byName.ssid?.expirationDate === "number" && byName.ssid.expirationDate > 0) {
    ssidExpiresAt = new Date(byName.ssid.expirationDate * 1000).toISOString();
  }

  const cookieHeader = ordered.map((c) => `${c.name}=${c.value}`).join("; ");
  const maskedPreview = ordered.map((c) => `${c.name}=${maskCookieValue(c.name, c.value)}`).join("; ");

  return {
    ready,
    status,
    hasAsid,
    hasSsid,
    hasClid,
    hasTdid,
    clid: byName.clid?.value || null,
    ssidExpiresAt,
    count: ordered.length,
    names: ordered.map((c) => c.name),
    cookieHeader,
    maskedPreview,
  };
}

export function isTokenRedirectUrl(url) {
  return typeof url === "string" && url.includes("access_token=") && url.includes("#");
}

export function normalizeStoreUrl(raw) {
  let text = String(raw || "").trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) {
    const isLocal = /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(text);
    text = (isLocal ? "http://" : "https://") + text;
  }
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function formatExpiryDate(iso) {
  if (!iso) return "会话级（关闭浏览器失效）";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "未知";
  const diffDays = Math.max(0, Math.round((ts - Date.now()) / (24 * 3600 * 1000)));
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}（剩余约 ${diffDays} 天）`;
}
