import { useState } from "react";
import { ApiClientError, api } from "../api";
import type { WebAuthSession } from "../types";

interface AuthGatePageProps {
  session: WebAuthSession | null;
  onSuccess: () => void;
  onRetry: () => void;
}

/**
 * 公网访问账号密码门禁页。
 * 暴露到 Cloudflare Workers 公网后，任何访问必须先通过账号密码校验。
 */
export default function AuthGatePage({ session, onSuccess, onRetry }: AuthGatePageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kvMissing = session ? !session.kv_bound : false;
  const authMissing = session ? !session.configured : false;
  const setupIncomplete = kvMissing || authMissing;

  const submit = async () => {
    if (!username.trim() || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.webLogin(username.trim(), password, remember);
      onSuccess();
    } catch (exc) {
      setError((exc as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="share-gate">
      <div className="share-gate__inner">
        <span className="tagline">Cloudflare Workers · Access Gate</span>

        <h1 className="login__display share-gate__title">
          <em>Valorant</em>
          <span>安全访问验证</span>
        </h1>

        {setupIncomplete ? (
          <div className="share-gate__form">
            <p className="login__lead">
              Worker 已运行，但尚未完成<strong>公网安全配置</strong>。请先到 Cloudflare Workers
              控制台补充以下设置，然后点下方按钮重新检测：
            </p>

            <ul className="setup-list">
              <li className={kvMissing ? "setup-item setup-item--todo" : "setup-item setup-item--ok"}>
                <b>{kvMissing ? "缺失" : "就绪"}</b>
                <span>
                  绑定 KV Namespace，变量名填 <code>STORE_KV</code>
                </span>
              </li>
              <li className={authMissing ? "setup-item setup-item--todo" : "setup-item setup-item--ok"}>
                <b>{authMissing ? "缺失" : "就绪"}</b>
                <span>
                  在「变量和机密」添加 <code>AUTH_USERNAME</code> 与 <code>AUTH_PASSWORD</code>
                </span>
              </li>
            </ul>

            <p className="field__hint">
              推荐同时设置 <code>AUTH_SECRET</code> 与 <code>ENCRYPTION_KEY</code>（Secret），
              用于签名登录 Cookie 与加密 KV 中的 Riot 凭证。
            </p>

            <button className="btn btn--accent btn--block" onClick={onRetry}>
              重新检测配置
            </button>
          </div>
        ) : (
          <>
            <p className="login__lead">
              本站已部署至公网，请输入你在 Cloudflare Workers 环境变量中配置的
              <strong>访问账号与密码</strong>以查看每日商店。
            </p>

            <form
              className="share-gate__form"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <label className="field">
                <span className="field__label">访问账号 / Username</span>
                <input
                  className="input"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="输入预设账号"
                  autoComplete="username"
                  spellCheck={false}
                  autoFocus
                />
              </label>

              <label className="field">
                <span className="field__label">访问密码 / Password</span>
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="输入预设密码"
                  autoComplete="current-password"
                />
              </label>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span>记住本设备登录状态（30 天内免重复输入）</span>
              </label>

              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                className="btn btn--accent btn--block"
                disabled={busy || !username.trim() || !password}
              >
                {busy ? "验证中" : "登录并进入商店"}
              </button>
            </form>
          </>
        )}

        <p className="fineprint">
          登录态使用 HMAC-SHA256 签名的 HttpOnly + Secure Cookie 保存，内置防暴力破解限流
          （15 分钟内连续输错 10 次将临时锁定）。所有 Riot 凭证均经 AES-256-GCM 加密后存于你的
          Cloudflare KV。
        </p>
      </div>
    </div>
  );
}
