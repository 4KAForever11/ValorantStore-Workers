import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  RIOT_AUTHORIZE_URL,
  extractRiotCookies,
  formatExpiryDate,
  isTokenRedirectUrl,
  maskCookieValue,
  normalizeStoreUrl,
} from "../../extension/core.js";
import { __testing as workerTesting } from "../src/worker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT_DIR = path.resolve(__dirname, "..", "..", "extension");

test("extension manifest.json is valid MV3 and compatible with Chrome and Edge", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.background.type, "module");
  assert.ok(manifest.permissions.includes("cookies"));
  assert.ok(manifest.permissions.includes("activeTab"));
  assert.ok(manifest.permissions.includes("scripting"));
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.host_permissions.includes("https://auth.riotgames.com/*"));

  // 验证所有引用的文件与图标真实存在且为合法 PNG
  for (const rel of [
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
  ]) {
    const abs = path.join(EXT_DIR, rel);
    assert.ok(fs.existsSync(abs), `missing extension file: ${rel}`);
    if (rel.endsWith(".png")) {
      const buf = fs.readFileSync(abs);
      assert.deepEqual(Array.from(buf.subarray(0, 4)), [137, 80, 78, 71], `invalid PNG header: ${rel}`);
    }
  }

  // MV3 CSP 安全校验：popup.html 不含内联事件处理器或内联脚本
  const html = fs.readFileSync(path.join(EXT_DIR, "popup.html"), "utf8");
  assert.equal(/<script[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(html), false);
  assert.equal(/\son[a-z]+\s*=/i.test(html), false);
});

test("extractRiotCookies deduplicates by host specificity, ignores trackers, and outputs Worker-compatible header", () => {
  const raw = [
    { name: "asid", value: "parent_domain_old_asid", domain: ".riotgames.com", path: "/", hostOnly: false },
    { name: "asid", value: "exact_auth_asid_12345", domain: "auth.riotgames.com", path: "/", hostOnly: true, httpOnly: true, secure: true },
    { name: "clid", value: "ap", domain: "auth.riotgames.com", path: "/", hostOnly: true },
    { name: "ssid", value: "super_long_ssid_token_98765", domain: "auth.riotgames.com", path: "/", hostOnly: true, httpOnly: true, secure: true, expirationDate: 1900000000 },
    { name: "tdid", value: "tdid_val", domain: ".riotgames.com", path: "/", hostOnly: false },
    { name: "OptanonConsent", value: "huge_banner_noise", domain: ".riotgames.com", path: "/" },
    { name: "_ga_XYZ123", value: "ga_noise", domain: ".riotgames.com", path: "/" },
  ];

  const info = extractRiotCookies(raw);
  assert.equal(info.ready, true);
  assert.equal(info.status, "ready");
  assert.equal(info.hasAsid, true);
  assert.equal(info.hasSsid, true);
  assert.equal(info.clid, "ap");
  assert.equal(info.count, 4);
  assert.deepEqual(info.names, ["asid", "clid", "ssid", "tdid"]);
  assert.equal(
    info.cookieHeader,
    "asid=exact_auth_asid_12345; clid=ap; ssid=super_long_ssid_token_98765; tdid=tdid_val",
  );
  // 脱敏预览不暴露完整 ssid / asid
  assert.equal(info.maskedPreview.includes("super_long_ssid_token_98765"), false);
  assert.equal(info.maskedPreview.includes("exact_auth_asid_12345"), false);
  assert.equal(info.maskedPreview.includes("clid=ap"), true);

  // 端到端兼容性：输出字符串直接喂给 Worker 的 parseCookieInput 应完美还原
  const parsedByWorker = workerTesting.parseCookieInput(info.cookieHeader);
  assert.equal(parsedByWorker.asid, "exact_auth_asid_12345");
  assert.equal(parsedByWorker.ssid, "super_long_ssid_token_98765");
  assert.equal(parsedByWorker.clid, "ap");
  assert.equal(parsedByWorker.tdid, "tdid_val");
});

test("extractRiotCookies detects missing_asid, missing_ssid, and empty states", () => {
  const onlySsid = extractRiotCookies([
    { name: "ssid", value: "only_ssid_value", domain: "auth.riotgames.com", path: "/", hostOnly: true },
  ]);
  assert.equal(onlySsid.ready, false);
  assert.equal(onlySsid.status, "missing_asid");

  const onlyAsid = extractRiotCookies([
    { name: "asid", value: "only_asid_value", domain: "auth.riotgames.com", path: "/", hostOnly: true },
  ]);
  assert.equal(onlyAsid.ready, false);
  assert.equal(onlyAsid.status, "missing_ssid");

  const empty = extractRiotCookies([]);
  assert.equal(empty.ready, false);
  assert.equal(empty.status, "empty");
});

test("URL, masking, and expiry helpers behave cleanly", () => {
  assert.ok(RIOT_AUTHORIZE_URL.startsWith("https://auth.riotgames.com/authorize?"));
  assert.equal(normalizeStoreUrl("vl.example.com/"), "https://vl.example.com");
  assert.equal(normalizeStoreUrl("127.0.0.1:8765"), "http://127.0.0.1:8765");
  assert.equal(normalizeStoreUrl("https://vl.example.com/store/"), "https://vl.example.com/store");
  assert.equal(normalizeStoreUrl("javascript:alert(1)"), null);

  assert.equal(isTokenRedirectUrl("https://playvalorant.com/opt_in#access_token=abc&expires_in=3600"), true);
  assert.equal(isTokenRedirectUrl("https://playvalorant.com/opt_in"), false);
  assert.equal(maskCookieValue("clid", "ap"), "ap");
  assert.equal(maskCookieValue("ssid", "1234567890abcdef"), "123456…cdef");
  assert.match(formatExpiryDate(new Date(Date.now() + 5 * 86400 * 1000).toISOString()), /剩余约 5 天/);
});
