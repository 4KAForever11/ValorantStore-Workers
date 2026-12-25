import { useState } from "react";
import type { Region } from "../types";

interface LoginPageProps {
  regions: Region[];
  busy: boolean;
  error: string | null;
  onLogin: (username: string, password: string, region: string) => void;
  onCookieLogin: (cookie: string, region: string) => void;
  /** 从设置页点「添加账号」进入时提供返回按钮 */
  onCancel?: () => void;
  /** 退出公网网页登录 */
  onWebLogout?: () => void;
}

const RIOT_LOGIN_URL =
  "https://auth.riotgames.com/authorize?client_id=play-valorant-web-prod" +
  "&nonce=1&redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in" +
  "&response_type=token%20id_token&scope=account%20openid";

/** 连接 Riot 账号页：云端 Cloudflare Workers 版本（推荐 Cookie / 跳转链接登录）。 */
export default function LoginPage({
  regions,
  busy,
  error,
  onLogin,
  onCookieLogin,
  onCancel,
  onWebLogout,
}: LoginPageProps) {
  const [mode, setMode] = useState<"password" | "cookie">("cookie");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [cookie, setCookie] = useState("");
  const [region, setRegion] = useState("ap");

  const canSubmit =
    mode === "password" ? Boolean(username.trim() && password) : Boolean(cookie.trim());

  return (
    <div className="login">
      {/* ------------------------------ 左：定调 ------------------------------ */}
      <section className="login__intro">
        <span className="tagline">Cloudflare Workers · Store Viewer</span>

        <h1 className="login__display">
          <em>Valorant</em>
          <span>每日商店</span>
        </h1>

        <p className="login__lead">
          云端运行在你的 Cloudflare Workers 上，<strong>登录一次即可随时用手机/电脑打开</strong>。
          所有 Riot 凭证经 AES-256-GCM 加密保存在你自己的 Cloudflare KV 中；登录态失效时自动续期。
        </p>

        <ul className="login__facts">
          <li className="login__fact">
            <b>01</b>
            库存与价格直接取自 Riot 官方接口，与游戏内实时同步。
          </li>
          <li className="login__fact">
            <b>02</b>
            每日商店于北京时间 08:00 轮换，配合 Cron 触发器每日 09:00 云端自动刷新。
          </li>
          <li className="login__fact">
            <b>03</b>
            网站受账号密码门禁保护，凭证仅存于你自己的 KV 空间，可随时删除。
          </li>
        </ul>

        <div className="row-acts" style={{ marginTop: "var(--sp-3)" }}>
          {onCancel ? (
            <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
              返回商店
            </button>
          ) : null}
          {onWebLogout ? (
            <button type="button" className="btn btn--ghost" onClick={onWebLogout} disabled={busy}>
              退出网页登录
            </button>
          ) : null}
        </div>
      </section>

      {/* ------------------------------ 右：表单 ------------------------------ */}
      <form
        className="login__card"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy || !canSubmit) return;
          if (mode === "password") onLogin(username.trim(), password, region);
          else onCookieLogin(cookie.trim(), region);
        }}
      >
        <div className="login__cardhead">
          <span className="tagline">Connect Riot</span>
          <h2 className="login__cardtitle">连接 Riot 账号</h2>
        </div>

        <div className="seg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "cookie"}
            className={`seg__btn${mode === "cookie" ? " seg__btn--on" : ""}`}
            onClick={() => setMode("cookie")}
          >
            浏览器 Cookie（推荐）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "password"}
            className={`seg__btn${mode === "password" ? " seg__btn--on" : ""}`}
            onClick={() => setMode("password")}
          >
            账号密码
          </button>
        </div>

        {mode === "cookie" ? (
          <div className="field" style={{ gap: "var(--sp-4)" }}>
            <ol className="steps">
              <li>
                先{" "}
                <a href={RIOT_LOGIN_URL} target="_blank" rel="noreferrer">
                  打开 Riot 官方登录页
                </a>{" "}
                正常登录（人机验证、两步验证都由 Riot 自己处理）。
              </li>
              <li>
                登录后按 <code>F12</code> → <code>Network</code> → 点一条到{" "}
                <code>auth.riotgames.com</code> 的请求 → 右侧 <code>Request Headers</code> 里复制
                整行 <code>Cookie:</code> 的值（<strong>必须同时含 asid 和 ssid</strong>
                ，两者是绑定的一套会话，可自动续期 1~3 周）。
              </li>
              <li>
                粘贴到下面输入框。<strong>Riot 密码不会进入本系统</strong>。
              </li>
              <li>
                若想最省事，可直接复制<b>登录跳转后地址栏的整条链接</b>（含{" "}
                <code>#access_token=</code>）粘进来 —— 也能直接查看，只是会话约 1 小时后需重新粘贴。
              </li>
            </ol>

            <label className="field">
              <span className="field__label">
                Cookie / 跳转链接 <em>· 粘贴区</em>
              </span>
              <textarea
                className="input input--area"
                value={cookie}
                onChange={(event) => setCookie(event.target.value)}
                placeholder={"asid=…; clid=…; ssid=…\n或登录跳转后的地址栏链接（含 #access_token=）"}
                spellCheck={false}
              />
            </label>

            <span className="field__hint">
              Riot 新版登录页带人机验证（hCaptcha），云端直连账号密码容易被拒；使用 Cookie
              重认证通道最稳定也最安全。
            </span>
          </div>
        ) : null}

        {mode === "password" ? (
          <div className="field" style={{ gap: "var(--sp-4)" }}>
            <p className="note note--warn">
              <strong>提示：</strong>Riot 经常对云端 IP 的密码直连触发人机验证（返回{" "}
              <code>auth_failure</code> 或 <code>captcha_required</code>）。若确认密码无误仍失败，
              请切换回左侧「浏览器 Cookie（推荐）」方式。
            </p>

            <label className="field">
              <span className="field__label">Riot 账号</span>
              <input
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="用户名 / 邮箱"
                autoComplete="username"
                autoFocus
              />
              <span className="field__hint">
                填 Riot 用户名或注册邮箱，<strong>不是</strong>游戏内的 Riot ID（名称#标签）
              </span>
            </label>

            <label className="field">
              <span className="field__label">密码</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Riot 账号密码"
                autoComplete="current-password"
              />
            </label>
          </div>
        ) : null}

        <label className="field">
          <span className="field__label">区域 / Region</span>
          <select
            className="input"
            value={region}
            onChange={(event) => setRegion(event.target.value)}
          >
            {regions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn--accent btn--block" disabled={busy || !canSubmit}>
          {busy ? "登录中" : mode === "cookie" ? "用 Cookie / 链接登录" : "登录并查看今日商店"}
        </button>

        <p className="fineprint">
          凭证经 AES-256-GCM 加密后保存于你自己的 Cloudflare KV（<code>STORE_KV</code>），
          与 Riot Games 官方无关。
        </p>
      </form>
    </div>
  );
}
