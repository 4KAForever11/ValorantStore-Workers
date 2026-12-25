/**
 * Manifest V3 后台 Service Worker（Edge / Chrome 通用）
 * 仅监听 riotgames.com 的关键会话 Cookie 变化并更新插件图标角标，空闲自动休眠。
 */
import { RIOT_COOKIE_QUERY_URL, extractRiotCookies } from "./core.js";

async function refreshBadge() {
  try {
    const cookies = await chrome.cookies.getAll({ url: RIOT_COOKIE_QUERY_URL });
    const info = extractRiotCookies(cookies);

    if (info.ready) {
      await chrome.action.setBadgeText({ text: "OK" });
      await chrome.action.setBadgeBackgroundColor({ color: "#1F8A65" });
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
      }
    } else if (info.status === "missing_asid") {
      await chrome.action.setBadgeText({ text: "!" });
      await chrome.action.setBadgeBackgroundColor({ color: "#D97706" });
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
      }
    } else {
      await chrome.action.setBadgeText({ text: "" });
    }
  } catch {
    // 忽略浏览器启动瞬间偶发的 API 异常
  }
}

chrome.runtime.onInstalled.addListener(() => {
  refreshBadge();
});

chrome.runtime.onStartup.addListener(() => {
  refreshBadge();
});

chrome.cookies.onChanged.addListener((changeInfo) => {
  const cookie = changeInfo?.cookie;
  if (!cookie) return;
  const domain = String(cookie.domain || "").toLowerCase();
  if (!domain.includes("riotgames.com")) return;
  if (cookie.name === "asid" || cookie.name === "ssid" || cookie.name === "clid") {
    refreshBadge();
  }
});
