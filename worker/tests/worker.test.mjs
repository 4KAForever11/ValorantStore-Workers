import assert from "node:assert/strict";
import test from "node:test";
import builtWorker from "../../index.js";
import { __testing } from "../src/worker.js";

/** 内存模拟 Cloudflare KVNamespace（支持 text/json 读取、TTL 与删除） */
class MockKV {
  constructor() {
    this.map = new Map();
  }
  async get(key, type = "text") {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    if (type === "json") {
      try {
        return JSON.parse(entry.value);
      } catch {
        return null;
      }
    }
    return entry.value;
  }
  async put(key, value, options = {}) {
    const expiresAt = options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : null;
    this.map.set(key, { value: String(value), expiresAt });
  }
  async delete(key) {
    this.map.delete(key);
  }
}

function makeEnv(overrides = {}) {
  return {
    STORE_KV: new MockKV(),
    AUTH_USERNAME: "owner",
    AUTH_PASSWORD: "SuperSecretPassword!2026",
    AUTH_SECRET: "hmac-signing-secret-32-chars-minimum-ok",
    ENCRYPTION_KEY: "aes-encryption-key-32-chars-minimum-ok",
    ...overrides,
  };
}

function makeCtx() {
  const promises = [];
  return {
    promises,
    waitUntil(p) {
      promises.push(p);
    },
    async flush() {
      await Promise.all(promises);
    },
  };
}

async function loginCookie(env, username = env.AUTH_USERNAME, password = env.AUTH_PASSWORD) {
  const req = new Request("https://store.example.com/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.10" },
    body: JSON.stringify({ username, password, remember: true }),
  });
  const resp = await builtWorker.fetch(req, env, makeCtx());
  const setCookie = resp.headers.get("Set-Cookie") || "";
  const cookiePair = setCookie.split(";", 1)[0];
  return { resp, setCookie, cookiePair };
}

/* =========================================================================
   1. 纯函数工具测试
   ========================================================================= */
test("pure utils: parseTokenFragment, parseCookieInput, toCssColor, maskUsername", () => {
  const frag = __testing.parseTokenFragment(
    "https://playvalorant.com/opt_in#access_token=abc.def.ghi&expires_in=3600&token_type=Bearer",
  );
  assert.equal(frag.access_token, "abc.def.ghi");
  assert.equal(frag.expires_in, 3600);
  assert.equal(__testing.parseTokenFragment("https://playvalorant.com/opt_in"), null);

  assert.deepEqual(__testing.parseCookieInput("Cookie: asid=111; clid=ap; ssid=222"), {
    asid: "111",
    clid: "ap",
    ssid: "222",
  });
  assert.deepEqual(__testing.parseCookieInput("raw_ssid_only"), { ssid: "raw_ssid_only" });

  assert.equal(__testing.toCssColor("00958733"), "#009587");
  assert.equal(__testing.toCssColor("#ff4655"), "#ff4655");
  assert.equal(__testing.toCssColor("invalid"), null);

  assert.equal(__testing.maskUsername("player@example.com"), "p****************m");
  assert.equal(__testing.maskUsername("ab"), "a*");
});

test("buildStoreView maps daily offers, night market, featured bundle, and wallet", () => {
  const VP = __testing.CONFIG.CURRENCY_VP;
  const RP = __testing.CONFIG.CURRENCY_RP;
  const storefront = {
    SkinsPanelLayout: {
      SingleItemOffers: ["lvl-1"],
      SingleItemStoreOffers: [{ OfferID: "off-1", Cost: { [VP]: 1775 }, Rewards: [{ ItemID: "lvl-1" }] }],
      SingleItemOffersRemainingDurationInSeconds: 3600,
    },
    BonusStore: {
      BonusStoreRemainingDurationInSeconds: 86400,
      BonusStoreOffers: [
        {
          Offer: { Cost: { [VP]: 1775 }, Rewards: [{ ItemID: "lvl-1" }] },
          DiscountCosts: { [VP]: 1065 },
          DiscountPercent: 40,
        },
      ],
    },
    FeaturedBundle: {
      BundleRemainingDurationInSeconds: 172800,
      Bundle: {
        TotalBaseCost: { [VP]: 7100 },
        TotalDiscountedCost: { [VP]: 5100 },
        Items: [{ Item: { ItemID: "lvl-1" }, BasePrice: 1775, DiscountedPrice: 0 }],
      },
    },
  };
  const offers = { Offers: storefront.SkinsPanelLayout.SingleItemStoreOffers };
  const wallet = { Balances: { [VP]: 2500, [RP]: 120 } };
  const skinMeta = {
    "lvl-1": {
      parent_uuid: "skin-1",
      name: "掠夺印象 狂徒",
      icon: "https://media.valorant-api.com/test.png",
      tier_name: "尊享",
      tier_color: "d1548d33",
    },
  };

  const view = __testing.buildStoreView(storefront, offers, wallet, skinMeta, "掠夺印象 2.0");
  assert.equal(view.daily_offers.length, 1);
  assert.equal(view.daily_offers[0].skin_uuid, "skin-1");
  assert.equal(view.daily_offers[0].price_vp, 1775);
  assert.equal(view.daily_offers[0].tier_color, "#d1548d");
  assert.equal(view.night_market.offers[0].final_vp, 1065);
  assert.equal(view.night_market.offers[0].discount_percent, 40);
  assert.equal(view.featured_bundle.name, "掠夺印象 2.0");
  assert.equal(view.featured_bundle.final_vp, 5100);
  assert.equal(view.featured_bundle.discount_percent, 28);
  assert.equal(view.featured_bundle.items[0].price_vp, 1775);
  assert.deepEqual(view.wallet, { vp: 2500, rp: 120 });
});

/* =========================================================================
   2. 公网账号密码门禁、Cookie 签名、防爆破限流、全设备注销
   ========================================================================= */
test("public auth gate: fail-closed when KV or credentials missing", async () => {
  const resNoKv = await builtWorker.fetch(new Request("https://store.example.com/api/accounts"), {}, makeCtx());
  assert.equal(resNoKv.status, 503);
  assert.equal((await resNoKv.json()).error.code, "kv_not_bound");

  const envNoAuth = makeEnv({ AUTH_USERNAME: "", AUTH_PASSWORD: "" });
  const sessRes = await builtWorker.fetch(
    new Request("https://store.example.com/api/auth/session"),
    envNoAuth,
    makeCtx(),
  );
  const sess = await sessRes.json();
  assert.equal(sess.kv_bound, true);
  assert.equal(sess.configured, false);
  assert.equal(sess.authenticated, false);

  const blockedRes = await builtWorker.fetch(
    new Request("https://store.example.com/api/accounts"),
    envNoAuth,
    makeCtx(),
  );
  assert.equal(blockedRes.status, 503);
  assert.equal((await blockedRes.json()).error.code, "auth_not_configured");
});

test("public auth gate: login, cookie security flags, protected routes, tampered cookie, revoke-all", async () => {
  const env = makeEnv();

  // 未登录拒绝访问受保护 API
  for (const path of ["/api/meta", "/api/accounts", "/api/store", "/api/history", "/api/wishlist", "/api/settings"]) {
    const r = await builtWorker.fetch(new Request(`https://store.example.com${path}`), env, makeCtx());
    assert.equal(r.status, 401, `expected 401 for ${path}`);
    assert.equal((await r.json()).error.code, "auth_required");
  }

  // 错误密码返回 401
  const bad = await loginCookie(env, "owner", "wrong-pass");
  assert.equal(bad.resp.status, 401);
  assert.equal((await bad.resp.json()).error.code, "invalid_credentials");

  // 正确账号密码返回 200 并设置安全 HttpOnly Cookie
  const ok = await loginCookie(env);
  assert.equal(ok.resp.status, 200);
  assert.match(ok.setCookie, /vds_session=/);
  assert.match(ok.setCookie, /HttpOnly/);
  assert.match(ok.setCookie, /Secure/);
  assert.match(ok.setCookie, /SameSite=Lax/);

  // 携带有效 Cookie 访问 /api/meta 和 /api/settings
  const metaRes = await builtWorker.fetch(
    new Request("https://store.example.com/api/meta", { headers: { Cookie: ok.cookiePair } }),
    env,
    makeCtx(),
  );
  assert.equal(metaRes.status, 200);
  const meta = await metaRes.json();
  assert.equal(meta.auth_username, "owner");
  assert.equal(meta.vault_backend, "cloudflare-kv-aes256gcm");

  // 篡改 Cookie 签名应被拒绝
  const tampered = ok.cookiePair.slice(0, -3) + "AAA";
  const tamperRes = await builtWorker.fetch(
    new Request("https://store.example.com/api/meta", { headers: { Cookie: tampered } }),
    env,
    makeCtx(),
  );
  assert.equal(tamperRes.status, 401);

  // 一键注销所有设备后，原有效 Cookie 立即失效
  const revokeRes = await builtWorker.fetch(
    new Request("https://store.example.com/api/auth/revoke-all", {
      method: "POST",
      headers: { Cookie: ok.cookiePair },
    }),
    env,
    makeCtx(),
  );
  assert.equal(revokeRes.status, 200);

  const afterRevoke = await builtWorker.fetch(
    new Request("https://store.example.com/api/meta", { headers: { Cookie: ok.cookiePair } }),
    env,
    makeCtx(),
  );
  assert.equal(afterRevoke.status, 401);
});

test("public auth gate: brute-force rate limit triggers 429 after 10 failures", async () => {
  const env = makeEnv();
  for (let i = 0; i < 10; i++) {
    const r = await loginCookie(env, "owner", `bad-${i}`);
    assert.equal(r.resp.status, 401);
  }
  const eleventh = await loginCookie(env, "owner", env.AUTH_PASSWORD);
  assert.equal(eleventh.resp.status, 429);
  assert.equal((await eleventh.resp.json()).error.code, "rate_limited");
});

/* =========================================================================
   3. KV AES-256-GCM 加密保险库、历史、心愿与 Server 酱
   ========================================================================= */
test("KvVault encrypts credentials, sessions, and SendKey with AES-256-GCM", async () => {
  const env = makeEnv();
  const vault = new __testing.KvVault(env.STORE_KV, env);
  const acc = await vault.createAccount("my_riot_user", "my_super_secret_pw", "ap");
  await vault.setSetting("serverchan_key", "SCT1234567890ABCDEF");

  // 确认 KV 原始值绝不含明文
  const rawCred = await env.STORE_KV.get(`vault:secret:${acc.id}:credentials`);
  assert.ok(rawCred);
  assert.equal(rawCred.includes("my_super_secret_pw"), false);
  assert.equal(rawCred.includes("my_riot_user"), false);

  const rawKey = await env.STORE_KV.get("vault:secret:__app__:serverchan_key");
  assert.equal(rawKey.includes("SCT1234567890ABCDEF"), false);

  // 解密还原一致
  const creds = await vault.getCredentials(acc.id);
  assert.deepEqual(creds, { username: "my_riot_user", password: "my_super_secret_pw" });
  assert.equal(await vault.getSetting("serverchan_key"), "SCT1234567890ABCDEF");

  // 更换加密密钥后应安全返回 null 而不崩溃
  const otherVault = new __testing.KvVault(env.STORE_KV, makeEnv({ ENCRYPTION_KEY: "different-key" }));
  assert.equal(await otherVault.getCredentials(acc.id), null);
});

test("StoreHistory deduplicates same UTC rotation day and Wishlist matches skins", async () => {
  const kv = new MockKV();
  const history = new __testing.StoreHistory(kv);
  const wishlist = new __testing.Wishlist(kv);

  const offer = {
    item_id: "lvl-1",
    skin_uuid: "skin-1",
    name: "混沌序幕 狂徒",
    icon: "https://example.com/a.png",
    tier_name: "限定",
    tier_color: "#f5955b",
    price_vp: 2175,
  };

  const day1Morning = new Date("2026-12-25T01:00:00Z");
  const day1Evening = new Date("2026-12-25T14:00:00Z");
  const day2Morning = new Date("2026-12-26T01:00:00Z");

  assert.equal(await history.record("acc1", [offer], day1Morning), true);
  assert.equal(await history.record("acc1", [offer], day1Evening), false); // 同一轮换日不重复计数
  assert.equal(await history.record("acc1", [offer], day2Morning), true);

  const stats = await history.stats("acc1");
  assert.equal(stats.rotation_count, 2);
  assert.equal(stats.skins[0].count, 2);
  assert.deepEqual(stats.skins[0].dates, ["2026-12-26", "2026-12-25"]);

  await wishlist.add("skin-1", "混沌序幕 狂徒");
  const hits = await wishlist.match([offer]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].skin_uuid, "skin-1");
});

/* =========================================================================
   4. 单文件 index.js 静态前端资源与 Cron scheduled() 测试
   ========================================================================= */
test("built index.js serves embedded HTML, JS, CSS, woff2 fonts, SPA fallback, and runs scheduled()", async () => {
  const env = makeEnv();

  const home = await builtWorker.fetch(new Request("https://store.example.com/"), env, makeCtx());
  assert.equal(home.status, 200);
  assert.match(home.headers.get("Content-Type") || "", /text\/html/);
  assert.equal(home.headers.get("X-Frame-Options"), "DENY");
  const html = await home.text();
  assert.match(html, /Valorant 每日商店/);

  // 解析 index.html 引用的 JS/CSS 资源并验证均可正常返回 200
  const assetMatches = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(assetMatches.length >= 2, "index.html should reference JS and CSS assets");
  for (const assetPath of assetMatches) {
    const r = await builtWorker.fetch(new Request(`https://store.example.com${assetPath}`), env, makeCtx());
    assert.equal(r.status, 200, `asset ${assetPath} should return 200`);
    assert.match(r.headers.get("Cache-Control") || "", /immutable/);
    const text = await r.text();
    // 若是 CSS，顺带校验里面引用的 woff2 字体二进制解码正确（wOF2 魔数）
    if (assetPath.endsWith(".css")) {
      const fontMatch = text.match(/\/assets\/[^")]+\.woff2/);
      assert.ok(fontMatch, "CSS should reference self-hosted woff2 font");
      const fontRes = await builtWorker.fetch(
        new Request(`https://store.example.com${fontMatch[0]}`),
        env,
        makeCtx(),
      );
      assert.equal(fontRes.status, 200);
      assert.equal(fontRes.headers.get("Content-Type"), "font/woff2");
      const bytes = new Uint8Array(await fontRes.arrayBuffer());
      assert.equal(String.fromCharCode(...bytes.slice(0, 4)), "wOF2");
    }
  }

  // SPA fallback
  const fallback = await builtWorker.fetch(new Request("https://store.example.com/settings"), env, makeCtx());
  assert.equal(fallback.status, 200);
  assert.match(fallback.headers.get("Content-Type") || "", /text\/html/);

  // scheduled() Cron 入口在无账号时正常更新状态
  const ctx = makeCtx();
  await builtWorker.scheduled({ scheduledTime: Date.parse("2026-12-25T01:00:00Z") }, env, ctx);
  await ctx.flush();
  const autoState = await env.STORE_KV.get("auto_refresh:state", "json");
  assert.equal(autoState.last_auto_date, "2026-12-25");
  assert.equal(autoState.last_error, null);
});


/* =========================================================================
   5. 回归测试：严格模拟 Cloudflare KV 每键 1 次/秒限流（防止 429 复发）
   ========================================================================= */
class StrictRateLimitedKV extends MockKV {
  constructor() {
    super();
    this.lastWriteMs = new Map();
    this.writeCounts = new Map();
  }
  async put(key, value, options = {}) {
    const now = Date.now();
    const prev = this.lastWriteMs.get(key) || 0;
    if (now - prev < 1000) {
      throw new Error("KV PUT failed: 429 Too Many Requests");
    }
    this.lastWriteMs.set(key, now);
    this.writeCounts.set(key, (this.writeCounts.get(key) || 0) + 1);
    return super.put(key, value, options);
  }
}

test("regression: login-cookie on cold KV with multiple skins never triggers KV 429 and deduplicates catalog fetch", async () => {
  const strictKv = new StrictRateLimitedKV();
  const env = makeEnv({ STORE_KV: strictKv });
  const { cookiePair } = await loginCookie(env);

  const VP = __testing.CONFIG.CURRENCY_VP;
  const RP = __testing.CONFIG.CURRENCY_RP;
  const origFetch = globalThis.fetch;
  let skinsFetchCount = 0;

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith("https://auth.riotgames.com/authorize")) {
      return new Response(null, {
        status: 303,
        headers: {
          location: "https://playvalorant.com/opt_in#access_token=tok_abc&expires_in=3600&token_type=Bearer",
          "set-cookie": "ssid=refreshed_ssid; Path=/; HttpOnly",
        },
      });
    }
    if (u.startsWith("https://entitlements.auth.riotgames.com/api/token/v1")) {
      return Response.json({ entitlements_token: "ent_xyz" });
    }
    if (u.startsWith("https://auth.riotgames.com/userinfo")) {
      return Response.json({ sub: "puuid-123" });
    }
    if (u.includes("/name-service/v2/players")) {
      return Response.json([{ GameName: "Jett", TagLine: "CN1" }]);
    }
    if (u.includes("/store/v3/storefront/")) {
      return Response.json({
        SkinsPanelLayout: {
          SingleItemOffers: ["lvl-1", "lvl-2", "lvl-3", "lvl-4"],
          SingleItemStoreOffers: [
            { OfferID: "o1", Cost: { [VP]: 1775 }, Rewards: [{ ItemID: "lvl-1" }] },
            { OfferID: "o2", Cost: { [VP]: 2175 }, Rewards: [{ ItemID: "lvl-2" }] },
            { OfferID: "o3", Cost: { [VP]: 1775 }, Rewards: [{ ItemID: "lvl-3" }] },
            { OfferID: "o4", Cost: { [VP]: 875 }, Rewards: [{ ItemID: "lvl-4" }] },
          ],
          SingleItemOffersRemainingDurationInSeconds: 3600,
        },
        FeaturedBundle: {
          BundleRemainingDurationInSeconds: 86400,
          Bundle: {
            ID: "bundle-1",
            TotalBaseCost: { [VP]: 7100 },
            TotalDiscountedCost: { [VP]: 5100 },
            Items: [
              { Item: { ItemID: "lvl-1" }, BasePrice: 1775, DiscountedPrice: 0 },
              { Item: { ItemID: "lvl-2" }, BasePrice: 2175, DiscountedPrice: 0 },
            ],
          },
        },
      });
    }
    if (u.includes("/store/v1/wallet/")) {
      return Response.json({ Balances: { [VP]: 3200, [RP]: 80 } });
    }
    if (u.includes("/v1/version")) {
      return Response.json({ data: { riotClientVersion: "release-13.08-shipping-14-5627607" } });
    }
    if (u.includes("/v1/contenttiers")) {
      return Response.json({
        data: [{ uuid: "tier-1", displayName: "尊享", highlightColor: "d1548d33" }],
      });
    }
    if (u.includes("/v1/weapons/skins")) {
      skinsFetchCount += 1;
      return Response.json({
        data: [1, 2, 3, 4].map((i) => ({
          uuid: `skin-${i}`,
          displayName: `测试皮肤 ${i}`,
          displayIcon: `https://example.com/${i}.png`,
          contentTierUuid: "tier-1",
          levels: [{ uuid: `lvl-${i}`, displayIcon: `https://example.com/lvl-${i}.png` }],
        })),
      });
    }
    if (u.includes("/v1/bundles")) {
      return Response.json({ data: [{ uuid: "bundle-1", displayName: "测试捆绑包" }] });
    }
    return origFetch(url, init);
  };

  try {
    const resp = await builtWorker.fetch(
      new Request("https://store.example.com/api/accounts/login-cookie", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookiePair },
        body: JSON.stringify({ cookie: "asid=aaa; clid=ap; ssid=bbb", region: "ap" }),
      }),
      env,
      makeCtx(),
    );
    assert.equal(resp.status, 200);
    const data = await resp.json();
    assert.equal(data.account.masked_username, "J******1");
    assert.equal(data.store.daily_offers.length, 4);
    assert.equal(data.store.featured_bundle.name, "测试捆绑包");

    // 关键断言：全量皮肤表只拉取 1 次，每个 KV 键在同一次请求里最多只写 1 次
    assert.equal(skinsFetchCount, 1);
    assert.equal(strictKv.writeCounts.get("catalog:v3"), 1);
    assert.equal(strictKv.writeCounts.get("vault:accounts"), 1);
    assert.equal(strictKv.writeCounts.get("store:history"), 1);

    // 紧接着立刻刷新页面调用 GET /api/store，不应再产生任何重复 KV 写入（0 次写入，绝不 429）
    const writesBefore = new Map(strictKv.writeCounts);
    const storeResp = await builtWorker.fetch(
      new Request("https://store.example.com/api/store", {
        headers: { Cookie: cookiePair },
      }),
      env,
      makeCtx(),
    );
    assert.equal(storeResp.status, 200);
    assert.deepEqual(strictKv.writeCounts, writesBefore);
  } finally {
    globalThis.fetch = origFetch;
  }
});
