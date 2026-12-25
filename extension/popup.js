/**
 * Valorant 每日商店 Cookie 提取助手 — Popup 交互逻辑（Edge / Chrome 通用）
 */
import {
  RIOT_AUTHORIZE_URL,
  RIOT_COOKIE_QUERY_URL,
  extractRiotCookies,
  formatExpiryDate,
  isTokenRedirectUrl,
  normalizeStoreUrl,
} from "./core.js";

const $ = (id) => document.getElementById(id);

const els = {
  statusPill: $("status-pill"),
  statusDesc: $("status-desc"),
  valAsid: $("val-asid"),
  valSsid: $("val-ssid"),
  valMeta: $("val-meta"),
  expiryRow: $("expiry-row"),
  valExpiry: $("val-expiry"),
  toast: $("toast"),
  btnRefresh: $("btn-refresh"),
  btnCopy: $("btn-copy"),
  btnFill: $("btn-fill"),
  btnRiotLogin: $("btn-riot-login"),
  btnCopyTokenUrl: $("btn-copy-token-url"),
  previewBox: $("preview-box"),
  btnToggleRaw: $("btn-toggle-raw"),
  cookiePreview: $("cookie-preview"),
  storeUrl: $("store-url"),
  btnOpenStore: $("btn-open-store"),
  btnClearRiot: $("btn-clear-riot"),
};

let currentInfo = null;
let currentTokenUrl = null;
let showRaw = false;
let clearConfirmTimer = null;
let clearArmed = false;

function showToast(text, kind = "ok") {
  els.toast.textContent = text;
  els.toast.className = `toast toast--${kind}`;
  els.toast.hidden = false;
}

function hideToast() {
  els.toast.hidden = true;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 兜底：部分系统或权限场景下 clipboard API 受限时用 execCommand
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

/** 获取当前活动标签页对应的 Cookie Store ID（兼容普通窗口与无痕/InPrivate 窗口） */
async function resolveStoreId(activeTab) {
  if (!activeTab || typeof activeTab.id !== "number") return undefined;
  try {
    const stores = await chrome.cookies.getAllCookieStores();
    const matched = stores.find((s) => Array.isArray(s.tabIds) && s.tabIds.includes(activeTab.id));
    return matched?.id;
  } catch {
    return undefined;
  }
}

/** 顺手检查是否有已打开的 playvalorant.com/opt_in#access_token=... 跳转页作为备用方案 */
async function findOpenTokenRedirectUrl(activeTab) {
  if (isTokenRedirectUrl(activeTab?.url)) return activeTab.url;
  try {
    const tabs = await chrome.tabs.query({ url: "https://playvalorant.com/opt_in*" });
    for (const tab of tabs) {
      if (isTokenRedirectUrl(tab.url)) return tab.url;
    }
  } catch {
    // 无权限或未打开时忽略
  }
  return null;
}

function renderState(info, tokenUrl) {
  currentInfo = info;
  currentTokenUrl = tokenUrl;

  els.valAsid.textContent = info.hasAsid ? "已获取" : "缺失";
  els.valAsid.className = `metric__v ${info.hasAsid ? "metric__v--ok" : "metric__v--miss"}`;

  els.valSsid.textContent = info.hasSsid ? "已获取" : "缺失";
  els.valSsid.className = `metric__v ${info.hasSsid ? "metric__v--ok" : "metric__v--miss"}`;

  const clidPart = info.clid ? info.clid : "—";
  els.valMeta.textContent = info.count > 0 ? `${clidPart} · ${info.count}项` : "0 项";

  if (info.hasSsid) {
    els.expiryRow.hidden = false;
    els.valExpiry.textContent = formatExpiryDate(info.ssidExpiresAt);
  } else {
    els.expiryRow.hidden = true;
  }

  if (info.ready) {
    els.statusPill.textContent = "已就绪";
    els.statusPill.className = "pill pill--ok";
    els.statusDesc.textContent =
      "已检测到完整 Riot 会话（含 asid 与 ssid），可直接复制或一键填入 Valorant 每日商店。";
    els.btnCopy.disabled = false;
    els.btnFill.disabled = false;
    els.btnCopy.textContent = "复制完整 Cookie（asid + ssid）";
  } else if (info.status === "missing_asid") {
    els.statusPill.textContent = "缺少 asid";
    els.statusPill.className = "pill pill--warn";
    els.statusDesc.textContent =
      "已检测到 ssid 但缺少绑定的 asid（仅 ssid 会被 Riot 拒登）。请点击「打开 Riot 登录页」刷新一次授权会话即可自动补全。";
    els.btnCopy.disabled = true;
    els.btnFill.disabled = true;
    els.btnCopy.textContent = "缺少 asid（请先点下方打开 Riot 登录页）";
  } else {
    els.statusPill.textContent = "未登录";
    els.statusPill.className = "pill pill--err";
    els.statusDesc.textContent =
      "尚未检测到 Riot 登录会话。请先点击「打开 Riot 登录页」完成登录，再回来点刷新提取。";
    els.btnCopy.disabled = true;
    els.btnFill.disabled = true;
    els.btnCopy.textContent = "复制完整 Cookie（请先登录 Riot）";
  }

  if (info.count > 0) {
    els.previewBox.hidden = false;
    els.cookiePreview.value = showRaw ? info.cookieHeader : info.maskedPreview;
    els.btnToggleRaw.textContent = showRaw ? "隐藏原文" : "显示原文";
  } else {
    els.previewBox.hidden = true;
  }

  els.btnCopyTokenUrl.hidden = !tokenUrl;
}

async function refreshCookies() {
  hideToast();
  try {
    const activeTab = await getActiveTab();
    const storeId = await resolveStoreId(activeTab);
    const query = storeId ? { url: RIOT_COOKIE_QUERY_URL, storeId } : { url: RIOT_COOKIE_QUERY_URL };
    const [cookies, tokenUrl] = await Promise.all([
      chrome.cookies.getAll(query),
      findOpenTokenRedirectUrl(activeTab),
    ]);
    const info = extractRiotCookies(cookies);
    renderState(info, tokenUrl);

    // 顺手同步一次角标，保证与当前状态一致
    if (info.ready) {
      chrome.action.setBadgeText({ text: "OK" }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ color: "#1F8A65" }).catch(() => {});
    } else if (info.status === "missing_asid") {
      chrome.action.setBadgeText({ text: "!" }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ color: "#D97706" }).catch(() => {});
    } else {
      chrome.action.setBadgeText({ text: "" }).catch(() => {});
    }
  } catch (err) {
    showToast(`读取 Cookie 失败：${err?.message || String(err)}`, "err");
  }
}

/** 注入当前商店标签页：自动切到 Cookie 登录 tab 并填充 React 受控 textarea */
function injectCookieIntoPage(cookieStr) {
  const findTextarea = () => {
    const byClass = document.querySelector("textarea.input--area");
    if (byClass) return byClass;
    const all = Array.from(document.querySelectorAll("textarea"));
    return (
      all.find((el) => /asid|ssid|cookie|access_token/i.test(el.placeholder || "")) ||
      all[0] ||
      null
    );
  };

  const applyValue = (textarea) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
    if (setter) {
      setter.call(textarea, cookieStr);
    } else {
      textarea.value = cookieStr;
    }
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));
    textarea.focus();
    textarea.scrollIntoView({ behavior: "smooth", block: "center" });

    const prevShadow = textarea.style.boxShadow;
    textarea.style.boxShadow = "inset 0 0 0 2px #8fd9c0";
    setTimeout(() => {
      textarea.style.boxShadow = prevShadow;
    }, 1500);
    return { ok: true };
  };

  const existing = findTextarea();
  if (existing) {
    return applyValue(existing);
  }

  // 若用户当前停在「账号密码」tab，自动帮其切回「浏览器 Cookie」tab
  const tabs = Array.from(document.querySelectorAll('button[role="tab"]'));
  const cookieTab = tabs.find((btn) => /cookie|浏览器/i.test(btn.textContent || ""));
  if (cookieTab) {
    cookieTab.click();
    return new Promise((resolve) => {
      setTimeout(() => {
        const ta = findTextarea();
        if (ta) {
          resolve(applyValue(ta));
        } else {
          resolve({ ok: false, reason: "已切换标签但未找到 Cookie 输入框" });
        }
      }, 120);
    });
  }

  return {
    ok: false,
    reason: "当前页面未找到 Cookie 粘贴框。请先打开 Valorant 每日商店的「连接 Riot 账号」页再试。",
  };
}

async function handleFillActiveTab() {
  if (!currentInfo?.ready) return;
  const activeTab = await getActiveTab();
  if (!activeTab?.id) {
    showToast("未找到当前活动标签页。", "err");
    return;
  }
  const url = String(activeTab.url || "");
  if (/^(chrome|edge|about|chrome-extension|extension):/i.test(url)) {
    showToast("请先切换到你的 Valorant 每日商店网页，再点「一键填入当前页」。", "warn");
    return;
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      func: injectCookieIntoPage,
      args: [currentInfo.cookieHeader],
    });
    const res = results?.[0]?.result;
    if (res?.ok) {
      showToast("已自动填入当前页面的 Cookie 输入框！确认区域后点登录即可。", "ok");
    } else {
      showToast(res?.reason || "当前页面无法自动填入，请改用「复制完整 Cookie」。", "warn");
    }
  } catch (err) {
    showToast(`无法注入当前页面（请改用复制粘贴）：${err?.message || String(err)}`, "warn");
  }
}

async function clearRiotSessionCookies() {
  const activeTab = await getActiveTab();
  const storeId = await resolveStoreId(activeTab);
  const query = storeId ? { domain: "riotgames.com", storeId } : { domain: "riotgames.com" };
  const list = await chrome.cookies.getAll(query);
  const seen = new Set();
  let removed = 0;

  for (const c of list) {
    const key = `${c.domain}|${c.path}|${c.name}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const host = c.domain.startsWith(".") ? c.domain.slice(1) : c.domain;
    const protocol = c.secure ? "https://" : "http://";
    const removeOpts = { url: `${protocol}${host}${c.path}`, name: c.name };
    if (storeId) removeOpts.storeId = storeId;
    try {
      const res = await chrome.cookies.remove(removeOpts);
      if (res) removed += 1;
    } catch {
      // 忽略个别受限项
    }
  }
  return removed;
}

/* ------------------------------ 事件绑定 ------------------------------ */
els.btnRefresh.addEventListener("click", () => {
  refreshCookies();
});

els.btnCopy.addEventListener("click", async () => {
  if (!currentInfo?.ready) return;
  const ok = await copyText(currentInfo.cookieHeader);
  if (ok) {
    showToast(`已复制完整 Cookie（含 asid + ssid，共 ${currentInfo.count} 项），可直接粘贴到商店页。`, "ok");
  } else {
    showToast("剪贴板写入失败，请点击「显示原文」手动全选复制。", "err");
  }
});

els.btnFill.addEventListener("click", () => {
  handleFillActiveTab();
});

els.btnRiotLogin.addEventListener("click", async () => {
  await chrome.tabs.create({ url: RIOT_AUTHORIZE_URL });
});

els.btnCopyTokenUrl.addEventListener("click", async () => {
  if (!currentTokenUrl) return;
  const ok = await copyText(currentTokenUrl);
  if (ok) {
    showToast("已复制跳转链接（#access_token），约 1 小时有效。", "ok");
  } else {
    showToast("复制失败，请手动从浏览器地址栏复制。", "err");
  }
});

els.btnToggleRaw.addEventListener("click", () => {
  showRaw = !showRaw;
  if (currentInfo) {
    els.cookiePreview.value = showRaw ? currentInfo.cookieHeader : currentInfo.maskedPreview;
    els.btnToggleRaw.textContent = showRaw ? "隐藏原文" : "显示原文";
  }
});

els.storeUrl.addEventListener("change", async () => {
  const raw = els.storeUrl.value.trim();
  if (!raw) {
    await chrome.storage.local.remove("storeUrl");
    return;
  }
  const norm = normalizeStoreUrl(raw);
  if (norm) {
    els.storeUrl.value = norm;
    await chrome.storage.local.set({ storeUrl: norm });
  }
});

els.btnOpenStore.addEventListener("click", async () => {
  const norm = normalizeStoreUrl(els.storeUrl.value);
  if (!norm) {
    showToast("请先输入你的每日商店网址（例如 https://vl.example.com）。", "warn");
    els.storeUrl.focus();
    return;
  }
  els.storeUrl.value = norm;
  await chrome.storage.local.set({ storeUrl: norm });
  await chrome.tabs.create({ url: norm });
});

// 两段式内联确认（避免 window.confirm 导致 Edge/Chrome 弹窗关闭）
els.btnClearRiot.addEventListener("click", async () => {
  if (!clearArmed) {
    clearArmed = true;
    els.btnClearRiot.textContent = "再点一次确认清除 Riot 会话";
    clearTimeout(clearConfirmTimer);
    clearConfirmTimer = setTimeout(() => {
      clearArmed = false;
      els.btnClearRiot.textContent = "清除 Riot 登录态（换号用）";
    }, 5000);
    return;
  }
  clearTimeout(clearConfirmTimer);
  clearArmed = false;
  els.btnClearRiot.textContent = "清除中…";
  try {
    const count = await clearRiotSessionCookies();
    await refreshCookies();
    showToast(`已清除 ${count} 条 Riot Cookie，现在可以点「打开 Riot 登录页」登录新账号。`, "ok");
  } catch (err) {
    showToast(`清除失败：${err?.message || String(err)}`, "err");
  } finally {
    els.btnClearRiot.textContent = "清除 Riot 登录态（换号用）";
  }
});

/* ------------------------------ 初始化 ------------------------------ */
async function init() {
  try {
    const saved = await chrome.storage.local.get("storeUrl");
    if (saved?.storeUrl) {
      els.storeUrl.value = saved.storeUrl;
    }
  } catch {
    // 忽略 storage 读取异常
  }
  await refreshCookies();
}

init();
