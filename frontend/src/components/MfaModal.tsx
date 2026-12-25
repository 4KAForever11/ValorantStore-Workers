import { useState } from "react";

interface MfaModalProps {
  busy: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onCancel: () => void;
}

/** 两步验证码输入：仅在 Riot 要求 MFA 时出现。 */
export default function MfaModal({ busy, error, onSubmit, onCancel }: MfaModalProps) {
  const [code, setCode] = useState("");

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="两步验证">
      <div className="modal">
        <div className="modal__head">
          <span className="mark mark--sm" aria-hidden="true">
            V
          </span>
          <div>
            <span className="tagline">Two-factor</span>
            <h2 className="modal__title">两步验证</h2>
          </div>
        </div>

        <p className="muted cn">
          该账号开启了两步验证，请输入 Riot 发送的验证码以完成登录。
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (code.trim()) onSubmit(code.trim());
          }}
          style={{ display: "flex", flexDirection: "column", gap: "var(--sp-4)" }}
        >
          <label className="field">
            <span className="field__label">Verification code</span>
            <input
              className="input num"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              autoFocus
              style={{ letterSpacing: "0.4em", fontSize: "var(--fs-md)" }}
            />
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
              取消
            </button>
            <button type="submit" className="btn btn--accent" disabled={busy || !code.trim()}>
              {busy ? "验证中" : "确认"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
