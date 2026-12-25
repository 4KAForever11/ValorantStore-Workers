import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiClientError, api } from "./api";
import Countdown from "./components/Countdown";
import MfaModal from "./components/MfaModal";
import Nav from "./components/Nav";
import AuthGatePage from "./pages/AuthGatePage";
import HistoryPage from "./pages/HistoryPage";
import LoginPage from "./pages/LoginPage";
import SettingsPage from "./pages/SettingsPage";
import StorePage from "./pages/StorePage";
import WishlistPage from "./pages/WishlistPage";
import type {
  Account,
  AutoRefreshStatus,
  Meta,
  Region,
  SkinOffer,
  StoreView,
  View,
  WebAuthSession,
  WishItem,
} from "./types";

type Phase = "loading" | "gate" | "login" | "app";

const TITLES: Record<View, { eyebrow: string; title: string }> = {
  store: { eyebrow: "Valorant / Daily Store", title: "每日商店" },
  history: { eyebrow: "Valorant / Rotation Log", title: "商店记录" },
  wishlist: { eyebrow: "Valorant / Wishlist", title: "心愿皮肤" },
  settings: { eyebrow: "Configuration", title: "设置" },
};

export default function App() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [view, setView] = useState<View>("store");

  const [authSession, setAuthSession] = useState<WebAuthSession | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [store, setStore] = useState<StoreView | null>(null);
  const [wishItems, setWishItems] = useState<WishItem[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mfaAccountId, setMfaAccountId] = useState<string | null>(null);
  const [addingAccount, setAddingAccount] = useState(false);
  /** 商店数据每更新一次就 +1，用来让记录页/心愿页跟着刷新 */
  const [dataVersion, setDataVersion] = useState(0);

  const wishUuids = useMemo(
    () => new Set(wishItems.map((item) => item.skin_uuid)),
    [wishItems],
  );

  const handleAuthError = useCallback((err: unknown): boolean => {
    if (
      err instanceof ApiClientError &&
      (err.status === 401 && err.code === "auth_required" ||
        err.code === "kv_not_bound" ||
        err.code === "auth_not_configured")
    ) {
      setAuthSession((prev) =>
        prev
          ? {
              ...prev,
              authenticated: false,
              kv_bound: err.code !== "kv_not_bound" ? prev.kv_bound : false,
              configured: err.code !== "auth_not_configured" ? prev.configured : false,
            }
          : null,
      );
      setPhase("gate");
      return true;
    }
    return false;
  }, []);

  /* ------------------------------------------------------------------ */
  const loadWishlist = useCallback(async () => {
    try {
      const data = await api.getWishlist();
      setWishItems(data.items);
      return data.items;
    } catch {
      return [];
    }
  }, []);

  const refreshAccounts = useCallback(async () => {
    const data = await api.listAccounts();
    setAccounts(data.accounts);
    setActiveId((prev) => {
      if (prev && data.accounts.some((a) => a.id === prev)) return prev;
      return data.active_account_id ?? data.accounts[0]?.id ?? null;
    });
    return data.accounts;
  }, []);

  const loadStore = useCallback(
    async (id?: string) => {
      setBusy(true);
      setError(null);
      try {
        const data = await api.getStore(id ?? undefined);
        setStore(data.store);
        setActiveId(data.account_id);
        setDataVersion((v) => v + 1);
      } catch (exc) {
        if (handleAuthError(exc)) return;
        const err = exc as ApiClientError;
        if (err.code === "needs_login" || err.code === "no_account") {
          setStore(null);
          setPhase("login");
        } else if (err.code === "mfa_required" && err.accountId) {
          setMfaAccountId(err.accountId);
        } else {
          setError(err.message);
        }
      } finally {
        setBusy(false);
      }
    },
    [handleAuthError],
  );

  // 初始化：先校验公网账号密码会话，通过后再拉元信息、账号与商店
  const bootstrap = useCallback(async () => {
    setError(null);
    setPhase("loading");
    try {
      const session = await api.getAuthSession();
      setAuthSession(session);
      if (!session.kv_bound || !session.configured || !session.authenticated) {
        setPhase("gate");
        return;
      }

      const metaData = await api.getMeta();
      setMeta(metaData);
      setRegions(metaData.regions);
      await loadWishlist();
      const list = await refreshAccounts();
      if (list.length > 0) {
        await loadStore();
        setPhase("app");
      } else {
        setPhase("login");
      }
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as Error).message);
      setPhase("gate");
    }
  }, [refreshAccounts, loadStore, loadWishlist, handleAuthError]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // 提示条自动消失，避免一直挂着
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /* ------------------------------ 公网登出 ------------------------------ */
  const handleWebLogout = async () => {
    try {
      await api.webLogout();
    } catch {
      /* 忽略网络错，前端照常回退到登录页 */
    }
    setStore(null);
    setAccounts([]);
    setAddingAccount(false);
    setAuthSession((prev) => (prev ? { ...prev, authenticated: false, username: null } : null));
    setPhase("gate");
  };

  const handleRevokeAll = async () => {
    try {
      await api.revokeAllSessions();
    } catch (exc) {
      if (!handleAuthError(exc)) {
        setError((exc as ApiClientError).message);
      }
      return;
    }
    setStore(null);
    setAccounts([]);
    setAddingAccount(false);
    setAuthSession((prev) => (prev ? { ...prev, authenticated: false, username: null } : null));
    setPhase("gate");
  };

  /* ------------------------------ Riot 账号动作 ------------------------------ */
  const handleLogin = async (username: string, password: string, region: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await api.login(username, password, region);
      setStore(data.store);
      setActiveId(data.account.id);
      await refreshAccounts();
      setDataVersion((v) => v + 1);
      setAddingAccount(false);
      setView("store");
      setPhase("app");
    } catch (exc) {
      if (handleAuthError(exc)) return;
      const err = exc as ApiClientError;
      if (err.code === "mfa_required" && err.accountId) {
        setMfaAccountId(err.accountId);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCookieLogin = async (cookie: string, region: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await api.loginWithCookie(cookie, region);
      setStore(data.store);
      setActiveId(data.account.id);
      await refreshAccounts();
      setDataVersion((v) => v + 1);
      setAddingAccount(false);
      setView("store");
      setPhase("app");
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  const handleMfa = async (code: string) => {
    if (!mfaAccountId) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api.submitMfa(mfaAccountId, code);
      setStore(data.store);
      setMfaAccountId(null);
      await refreshAccounts();
      setDataVersion((v) => v + 1);
      setAddingAccount(false);
      setView("store");
      setPhase("app");
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.refreshStore();
      const hits = res.results.flatMap((r) => r.wish_hits ?? []);
      if (hits.length > 0) {
        setNotice(`心愿命中 ${hits.length} 款：${hits.map((h) => h.name).join("、")}`);
      }
      const failures = res.results.filter((r) => !r.ok);
      if (failures.length > 0) {
        setError(failures.map((r) => r.error).filter(Boolean).join("；") || "部分账号刷新失败");
      }
      const current = res.results.find((r) => r.account_id === activeId && r.ok && r.store);
      if (current?.store) {
        setStore(current.store);
        setDataVersion((v) => v + 1);
      } else {
        await loadStore(activeId ?? undefined);
      }
      await loadWishlist();
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (id: string) => {
    setBusy(true);
    try {
      await api.activateAccount(id);
      setActiveId(id);
      await loadStore(id);
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRelogin = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await api.relogin(id);
      setStore(data.store);
      setDataVersion((v) => v + 1);
      setNotice("账号登录态已续期并刷新商店。");
      setPhase("app");
    } catch (exc) {
      if (handleAuthError(exc)) return;
      const err = exc as ApiClientError;
      if (err.code === "mfa_required" && err.accountId) setMfaAccountId(err.accountId);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await api.deleteAccount(id);
      const list = await refreshAccounts();
      if (list.length === 0) {
        setStore(null);
        setPhase("login");
      } else {
        await loadStore();
      }
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  /** 商店卡片上的「许愿 / 取消许愿」 */
  const handleToggleWish = async (offer: SkinOffer) => {
    const uuid = offer.skin_uuid;
    if (!uuid) {
      setError(`「${offer.name}」不在皮肤库里（可能是新上架或非皮肤物品），暂时无法许愿`);
      return;
    }
    setError(null);
    try {
      if (wishUuids.has(uuid)) {
        await api.removeWish(uuid);
        setNotice(`已把「${offer.name}」移出心愿`);
      } else {
        await api.addWish(uuid);
        setNotice(`已把「${offer.name}」加入心愿，出现在每日商店时会提醒你`);
      }
      await loadWishlist();
    } catch (exc) {
      if (handleAuthError(exc)) return;
      setError((exc as ApiClientError).message);
    }
  };

  /* ------------------------------ 渲染 ------------------------------ */
  const Atmosphere = () => (
    <>
      <div className="atmosphere" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="scanlines" aria-hidden="true" />
    </>
  );

  if (phase === "loading") {
    return (
      <>
        <Atmosphere />
        <div className="boot">
          <span className="boot__label">Loading store data</span>
          <div className="boot__bar" />
        </div>
      </>
    );
  }

  // 公网访问门禁：必须先用账号密码登录
  if (phase === "gate") {
    return (
      <>
        <Atmosphere />
        <AuthGatePage
          session={authSession}
          onSuccess={() => bootstrap()}
          onRetry={() => bootstrap()}
        />
      </>
    );
  }

  if (phase === "login" || addingAccount) {
    return (
      <>
        <Atmosphere />
        <LoginPage
          regions={regions}
          busy={busy}
          error={error}
          onLogin={handleLogin}
          onCookieLogin={handleCookieLogin}
          onCancel={addingAccount ? () => setAddingAccount(false) : undefined}
          onWebLogout={handleWebLogout}
        />
        {mfaAccountId && (
          <MfaModal
            busy={busy}
            error={error}
            onSubmit={handleMfa}
            onCancel={() => setMfaAccountId(null)}
          />
        )}
      </>
    );
  }

  const heading = TITLES[view];
  const autoRefresh: AutoRefreshStatus | null = meta?.auto_refresh ?? null;
  const autoHour = meta?.auto_refresh_hour_local ?? 9;

  return (
    <>
      <Atmosphere />
      <div className="shell">
        <header className="cmdbar rise">
          <div className="cmdbar__brand">
            <span className="mark" aria-hidden="true">
              V
            </span>
            <div className="cmdbar__titles">
              <span className="cmdbar__eyebrow">{heading.eyebrow}</span>
              <h1 className="cmdbar__title">{heading.title}</h1>
            </div>
          </div>

          <div className="cmdbar__right">
            {store ? (
              <div className="hud-clock">
                <span className="hud-clock__label">下个轮换</span>
                <Countdown targetIso={store.next_reset_at} className="hud-clock__value" />
              </div>
            ) : null}

            {store && (store.wallet.vp != null || store.wallet.rp != null) ? (
              <div className="wallet">
                {store.wallet.vp != null ? (
                  <div className="wallet__cell">
                    <span className="wallet__key">VP</span>
                    <span className="wallet__val">{store.wallet.vp.toLocaleString()}</span>
                  </div>
                ) : null}
                {store.wallet.rp != null ? (
                  <div className="wallet__cell wallet__cell--rp">
                    <span className="wallet__key">RP</span>
                    <span className="wallet__val">{store.wallet.rp.toLocaleString()}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <button
              className={`btn btn--accent${busy ? " btn--busy" : ""}`}
              onClick={handleRefresh}
              disabled={busy}
            >
              {busy ? "刷新中" : "刷新商店"}
            </button>

            <button
              className="btn btn--ghost"
              onClick={handleWebLogout}
              title="退出网页访问登录"
            >
              退出
            </button>
          </div>
        </header>

        <Nav current={view} onNavigate={setView} wishCount={wishItems.length} />

        {notice ? (
          <div className="banner banner--ok" role="status">
            <span className="banner__text">{notice}</span>
            <button className="btn btn--sm btn--ghost" onClick={() => setNotice(null)}>
              知道了
            </button>
          </div>
        ) : null}

        {view === "store" ? (
          <StorePage
            store={store}
            accounts={accounts}
            activeId={activeId}
            busy={busy}
            error={error}
            wishUuids={wishUuids}
            autoRefreshHour={autoHour}
            onRefresh={handleRefresh}
            onActivate={handleActivate}
            onRetry={() => loadStore(activeId ?? undefined)}
            onToggleWish={handleToggleWish}
          />
        ) : null}

        {view === "history" ? (
          <HistoryPage
            accounts={accounts}
            activeId={activeId}
            dataVersion={dataVersion}
            busy={busy}
          />
        ) : null}

        {view === "wishlist" ? (
          <WishlistPage
            dataVersion={dataVersion}
            onChanged={loadWishlist}
            onGoSettings={() => setView("settings")}
          />
        ) : null}

        {view === "settings" ? (
          <SettingsPage
            accounts={accounts}
            activeId={activeId}
            busy={busy}
            error={error}
            autoRefresh={autoRefresh}
            dataVersion={dataVersion}
            authUsername={authSession?.username ?? meta?.auth_username ?? null}
            onActivate={handleActivate}
            onRelogin={handleRelogin}
            onDelete={handleDelete}
            onAddAccount={() => {
              setError(null);
              setAddingAccount(true);
            }}
            onWebLogout={handleWebLogout}
            onRevokeAll={handleRevokeAll}
          />
        ) : null}
      </div>

      {mfaAccountId && (
        <MfaModal
          busy={busy}
          error={error}
          onSubmit={handleMfa}
          onCancel={() => setMfaAccountId(null)}
        />
      )}
    </>
  );
}
