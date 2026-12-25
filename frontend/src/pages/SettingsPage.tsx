import { useCallback, useEffect, useState } from "react";
import { ApiClientError, api } from "../api";
import type { Account, AppSettings, AutoRefreshStatus } from "../types";

interface SettingsPageProps {
  accounts: Account[];
  activeId: string | null;
  busy: boolean;
  error: string | null;
  autoRefresh: AutoRefreshStatus | null;
  dataVersion: number;
  authUsername: string | null;
  onActivate: (id: string) => void;
  onRelogin: (id: string) => void;
  onDelete: (id: string) => void;
  onAddAccount: () => void;
  onWebLogout: () => void;
  onRevokeAll: () => void;
}

/** 统一按北京时间展示，不受浏览器系统时区影响。 */
function formatBeijing(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-CN", { hour12: false, timeZone: "Asia/Shanghai" });
}

export default function SettingsPage({
  accounts,
  activeId,
  busy,
  error,
  autoRefresh,
  dataVersion,
  authUsername,
  onActivate,
  onRelogin,
  onDelete,
  onAddAccount,
  onWebLogout,
  onRevokeAll,
}: SettingsPageProps) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      setSettings(await api.getSettings());
    } catch (exc) {
      setNotice({ kind: "err", text: (exc as ApiClientError).message });
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings, dataVersion]);

  const serverchan = settings?.serverchan;
  const auto = settings?.auto_refresh ?? autoRefresh;
  const hasDedicatedKey = settings?.has_encryption_key ?? false;

  /* ------------------------------ Server 酱 ------------------------------ */
  const saveKey = async () => {
    const key = keyInput.trim();
    if (!key) {
      setNotice({ kind: "err", text: "请先粘贴 Server 酱的 SendKey" });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const data = await api.saveServerChan(key);
      setSettings((prev) => (prev ? { ...prev, serverchan: data.serverchan } : prev));
      setKeyInput("");
      setNotice({ kind: "ok", text: "已加密保存。建议点一下「发送测试消息」确认能收到。" });
    } catch (exc) {
      setNotice({ kind: "err", text: (exc as ApiClientError).message });
    } finally {
      setSaving(false);
    }
  };

  const testPush = async () => {
    setTesting(true);
    setNotice(null);
    try {
      await api.testServerChan();
      setNotice({ kind: "ok", text: "测试消息已发出，去 Server 酱 / 微信看一眼收到没。" });
    } catch (exc) {
      setNotice({ kind: "err", text: (exc as ApiClientError).message });
    } finally {
      setTesting(false);
    }
  };

  const clearKey = async () => {
    if (!window.confirm("确定清除保存的 Server 酱 SendKey？清除后不再推送提醒。")) return;
    setSaving(true);
    setNotice(null);
    try {
      const data = await api.clearServerChan();
      setSettings((prev) => (prev ? { ...prev, serverchan: data.serverchan } : prev));
      setNotice({ kind: "ok", text: "已清除。" });
    } catch (exc) {
      setNotice({ kind: "err", text: (exc as ApiClientError).message });
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeAllClick = async () => {
    if (!window.confirm("注销后，所有已登录设备（包括当前浏览器）都会立刻失效并需要重新输入账号密码。继续？")) {
      return;
    }
    setAuthBusy(true);
    try {
      await onRevokeAll();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <main className="view">
      {error ? (
        <div className="banner banner--error" role="alert">
          <span className="banner__text">{error}</span>
        </div>
      ) : null}

      {/* ---------------------------- 公网访问与安全 ---------------------------- */}
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">公网访问安全</h2>
          <span className="panel__count">Password Gate</span>
        </div>

        <ul className="notes">
          <li>
            本站已启用<strong>账号密码门禁</strong>：所有 API 接口均要求有效的 HMAC-SHA256
            签名 HttpOnly Cookie，未登录无法读取任何商店、历史或心愿数据。
          </li>
          <li>
            修改访问账号或密码请在 Cloudflare Workers 控制台 → 设置 → 变量和机密中更新{" "}
            <code>AUTH_USERNAME</code> / <code>AUTH_PASSWORD</code>。
          </li>
          <li>
            {hasDedicatedKey
              ? "已配置独立的 ENCRYPTION_KEY：修改网站登录密码不会影响已保存的 Riot 会话与 SendKey。"
              : "当前未单独配置 ENCRYPTION_KEY（默认由登录密码派生密钥）。建议在 Workers 机密中配置独立的 ENCRYPTION_KEY，避免日后改密码导致已存会话需重新登录。"}
          </li>
        </ul>

        <div className="kv-grid">
          <div className="kv">
            <span className="kv__key">当前登录账号</span>
            <span className="kv__val num">{settings?.auth_username ?? authUsername ?? "—"}</span>
          </div>
          <div className="kv">
            <span className="kv__key">存储后端</span>
            <span className="kv__val num">Cloudflare KV · AES-256-GCM</span>
          </div>
          <div className="kv">
            <span className="kv__key">独立加密密钥</span>
            <span className="kv__val num">{hasDedicatedKey ? "已配置" : "自动派生"}</span>
          </div>
        </div>

        <div className="row-acts">
          <button className="btn btn--ghost" onClick={onWebLogout} disabled={authBusy}>
            退出当前设备
          </button>
          <button className="btn btn--danger" onClick={handleRevokeAllClick} disabled={authBusy}>
            {authBusy ? "注销中" : "注销所有已登录设备"}
          </button>
        </div>
      </section>

      {/* ---------------------------- 自动刷新（Cron） ---------------------------- */}
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">云端定时刷新</h2>
          <span className="panel__count">Cron Trigger</span>
        </div>

        <ul className="notes">
          <li>
            在 Cloudflare Workers 控制台 → 设置 → 触发器 → <strong>Cron 触发器</strong> 中添加{" "}
            <code>0 1 * * *</code>，即可每天<strong>北京时间 {String(auto?.hour_local ?? 9).padStart(2, "0")}:00</strong>
            自动拉取每日商店、写入历史并检查心愿推送 —— <strong>电脑关机也照常运行</strong>。
          </li>
          <li>商店本身在北京时间 08:00（UTC 00:00）轮换，09:00 拉取是为避开刚刷新时的接口抖动。</li>
        </ul>

        <div className="kv-grid">
          <div className="kv">
            <span className="kv__key">上次自动刷新</span>
            <span className="kv__val num">{formatBeijing(auto?.last_at ?? null)}</span>
          </div>
          <div className="kv">
            <span className="kv__key">上次批次日期</span>
            <span className="kv__val num">{auto?.last_date ?? "—"}</span>
          </div>
          <div className="kv">
            <span className="kv__key">今天（北京时间）</span>
            <span className="kv__val num">{auto?.today ?? "—"}</span>
          </div>
        </div>

        {auto?.last_error ? (
          <p className="fineprint">上次自动刷新有问题：{auto.last_error}</p>
        ) : null}
      </section>

      {/* ---------------------------- Server 酱 ---------------------------- */}
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">Server 酱提醒</h2>
          <span className="panel__count">{serverchan?.configured ? "已配置" : "未配置"}</span>
        </div>

        <ul className="notes">
          <li>
            心愿皮肤出现在每日商店时，通过{" "}
            <a href="https://sct.ftqq.com/" target="_blank" rel="noreferrer">
              Server 酱
            </a>{" "}
            推送微信提醒。去官网扫码登录后复制 <code>SendKey</code>（形如 <code>SCT…</code>）
            粘到下面即可。
          </li>
          <li>SendKey 经 AES-256-GCM 加密后存在你自己的 Cloudflare KV，界面仅回显尾部 4 位。</li>
          <li>同一轮商店里同一款心愿皮肤只提醒一次，反复刷新不会重复打扰。</li>
        </ul>

        {serverchan?.configured ? (
          <div className="secret-row">
            <div className="secret-row__info">
              <span className="field__label">当前 SendKey</span>
              <code className="secret-row__value num">{serverchan.masked_key}</code>
            </div>
            <div className="secret-row__acts">
              <button className="btn btn--sm btn--accent" onClick={testPush} disabled={testing}>
                {testing ? "发送中" : "发送测试消息"}
              </button>
              <button className="btn btn--sm btn--danger" onClick={clearKey} disabled={saving}>
                清除
              </button>
            </div>
          </div>
        ) : null}

        <label className="field" style={{ marginTop: "var(--sp-4)" }}>
          <span className="field__label">
            Server 酱 SendKey {serverchan?.configured ? "· 重新填写可覆盖" : ""}
          </span>
          <input
            className="input num"
            type="password"
            value={keyInput}
            onChange={(event) => setKeyInput(event.target.value)}
            placeholder="SCT..."
            autoComplete="off"
            spellCheck={false}
          />
          <span className="field__hint">加密保存于 Cloudflare KV；界面只回显尾部 4 位。</span>
        </label>

        <div className="row-acts">
          <button
            className="btn btn--accent"
            onClick={saveKey}
            disabled={saving || !keyInput.trim()}
          >
            {saving ? "保存中" : "保存 SendKey"}
          </button>
          {serverchan?.configured ? (
            <button className="btn btn--ghost" onClick={testPush} disabled={testing}>
              {testing ? "发送中" : "测试推送"}
            </button>
          ) : null}
        </div>

        {notice ? (
          <p
            className={notice.kind === "ok" ? "notice notice--ok" : "notice notice--err"}
            role="status"
          >
            {notice.text}
          </p>
        ) : null}
      </section>

      {/* ---------------------------- Riot 账号管理 ---------------------------- */}
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">Riot 账号管理</h2>
          <div className="row-acts" style={{ marginTop: 0 }}>
            <span className="panel__count">{accounts.length} saved</span>
            <button className="btn btn--sm btn--accent" onClick={onAddAccount} disabled={busy}>
              添加账号
            </button>
          </div>
        </div>

        {accounts.length === 0 ? (
          <p className="muted">还没有保存任何 Riot 账号。</p>
        ) : (
          <ul className="account-list">
            {accounts.map((account) => {
              const isOn = account.id === activeId;
              return (
                <li key={account.id} className={`account-item${isOn ? " account-item--on" : ""}`}>
                  <div className="account-item__id">
                    <span className="account-item__name">{account.masked_username}</span>
                    <span className="account-item__sub">
                      Region {account.region.toUpperCase()} · Shard {account.shard}
                    </span>
                  </div>

                  <div className="account-item__acts">
                    {isOn ? (
                      <span className="badge-on">
                        <span className="chip__dot" />
                        当前使用
                      </span>
                    ) : (
                      <button
                        className="btn btn--sm"
                        onClick={() => onActivate(account.id)}
                        disabled={busy}
                      >
                        切换
                      </button>
                    )}

                    <button
                      className="btn btn--sm"
                      onClick={() => onRelogin(account.id)}
                      disabled={busy}
                      title="强制重新续期一次（通常无需手动点，登录态失效时会自动续期）"
                    >
                      重新续期
                    </button>

                    <button
                      className="btn btn--sm btn--danger"
                      onClick={() => {
                        if (
                          window.confirm(`确定删除账号 ${account.masked_username} 及其云端凭证？`)
                        ) {
                          onDelete(account.id);
                        }
                      }}
                      disabled={busy}
                    >
                      删除
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------------------------- 安全说明 ---------------------------- */}
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">安全说明</h2>
          <span className="panel__count">Cloudflare Workers</span>
        </div>

        <ul className="notes">
          <li>所有数据（账号凭证、Riot 登录态、历史记录、心愿、SendKey）均存在你自己的 Cloudflare KV。</li>
          <li>凭证、Riot 会话与 Server 酱 SendKey 均经过 Web Crypto AES-256-GCM 加密落库，日志不打印任何敏感内容。</li>
          <li>网页登录态通过 HTTPS + HttpOnly + SameSite=Lax + HMAC-SHA256 签名 Cookie 保护，内置防爆破限流。</li>
          <li>删除 Riot 账号会同步清除其在 KV 中的凭证与登录态。</li>
          <li>本工具仅个人自用，数据来自 Riot 官方接口，与 Riot Games 官方无关。</li>
        </ul>
      </section>
    </main>
  );
}
