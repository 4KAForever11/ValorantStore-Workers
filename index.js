/**
 * ============================================================================
 * Valorant Daily Store — Cloudflare Workers 单文件版本 (index.js)
 * ============================================================================
 *
 * 【快速部署指南（直接复制到 Cloudflare Workers 控制台）】
 * 1. 创建 Worker，将本文件完整代码粘贴进 Worker 编辑器并保存部署。
 * 2. 在 Worker 设置 -> 绑定（Bindings）中添加 1 个 KV Namespace：
 *      变量名（Variable name）: STORE_KV
 * 3. 在 Worker 设置 -> 变量和机密（Variables and Secrets）中添加：
 *      - AUTH_USERNAME   （必填，建议纯文本或机密）公网网页登录账号
 *      - AUTH_PASSWORD   （必填，建议设为机密 Secret）公网网页登录密码
 *      - AUTH_SECRET     （可选，建议设为机密 Secret）Cookie 签名密钥（至少 32 位随机串）
 *      - ENCRYPTION_KEY  （可选，建议设为机密 Secret）KV 敏感数据加密密钥（修改登录密码不影响已存 Riot 会话）
 * 4. 【可选】开启每日自动刷新与心愿微信推送：
 *      在 Worker 设置 -> 触发器（Triggers）-> Cron 触发器 添加：
 *      0 1 * * *   （每天 UTC 01:00 = 北京时间 09:00 自动拉取商店并推送命中的心愿皮肤）
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 内嵌前端静态资源（由 scripts/build.mjs 自动注入）
// ---------------------------------------------------------------------------
const EMBEDDED_ASSETS = {"/assets/chakra-petch-600-DVQm9bgb.woff2":{"contentType":"font/woff2","encoding":"base64","immutable":true,"body":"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"},"/assets/chakra-petch-700-CnDBPjkL.woff2":{"contentType":"font/woff2","encoding":"base64","immutable":true,"body":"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"},"/assets/index-BY6esq-f.css":{"contentType":"text/css; charset=utf-8","encoding":"utf8","immutable":true,"body":"@font-face{font-family:Chakra Petch;font-style:normal;font-weight:600;font-display:swap;src:url(/assets/chakra-petch-600-DVQm9bgb.woff2) format(\"woff2\");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:Chakra Petch;font-style:normal;font-weight:700;font-display:swap;src:url(/assets/chakra-petch-700-CnDBPjkL.woff2) format(\"woff2\");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:JetBrains Mono;font-style:normal;font-weight:400;font-display:swap;src:url(/assets/jetbrains-mono-400-V6pRDFza.woff2) format(\"woff2\");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:JetBrains Mono;font-style:normal;font-weight:700;font-display:swap;src:url(/assets/jetbrains-mono-700-BYuf6tUa.woff2) format(\"woff2\");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}:root{color-scheme:dark;--c-bg: #0a0f14;--c-bg-deep: #070a0e;--c-surface: #121a22;--c-surface-2: #18232e;--c-surface-3: #20303d;--c-text: #ece8e1;--c-text-2: #a7b4c2;--c-text-3: #8794a3;--c-line: rgba(236, 232, 225, .09);--c-line-strong: rgba(236, 232, 225, .18);--c-accent: #ff4655;--c-accent-2: #ff6b76;--c-accent-dim: rgba(255, 70, 85, .13);--c-accent-line: rgba(255, 70, 85, .42);--c-ok: #8fd9c0;--c-danger: #ff7078;--c-tier: var(--c-tier-fallback);--c-tier-fallback: #7d8b9b;--font-display: \"Chakra Petch\", \"Microsoft YaHei\", \"PingFang SC\", \"Noto Sans SC\", sans-serif;--font-mono: \"JetBrains Mono\", ui-monospace, \"Cascadia Mono\", Consolas, monospace;--font-cn: \"Microsoft YaHei\", \"PingFang SC\", \"Noto Sans SC\", \"Hiragino Sans GB\", sans-serif;--fs-2xs: 10px;--fs-xs: 11px;--fs-sm: 12.5px;--fs-base: 14px;--fs-md: 16px;--fs-lg: 20px;--fs-xl: 26px;--fs-2xl: 34px;--fs-3xl: 46px;--fs-4xl: 68px;--fs-5xl: 92px;--sp-1: 4px;--sp-2: 8px;--sp-3: 12px;--sp-4: 16px;--sp-5: 24px;--sp-6: 32px;--sp-7: 48px;--sp-8: 72px;--sp-9: 104px;--ch-sm: 7px;--ch: 14px;--ch-lg: 22px;--chamfer-card: polygon( 0 0, calc(100% - var(--ch)) 0, 100% var(--ch), 100% 100%, var(--ch) 100%, 0 calc(100% - var(--ch)) );--chamfer-btn: polygon( 0 0, 100% 0, 100% calc(100% - var(--ch-sm)), calc(100% - var(--ch-sm)) 100%, 0 100% );--chamfer-field: polygon( 0 0, calc(100% - var(--ch-sm)) 0, 100% var(--ch-sm), 100% 100%, var(--ch-sm) 100%, 0 calc(100% - var(--ch-sm)) );--shadow-1: 0 1px 3px rgba(0, 0, 0, .5);--shadow-2: 0 10px 30px rgba(0, 0, 0, .45);--shadow-3: 0 28px 72px rgba(0, 0, 0, .62);--glow-accent: 0 0 0 1px var(--c-accent-line), 0 0 26px rgba(255, 70, 85, .26);--ease-out: cubic-bezier(.16, 1, .3, 1);--ease-in-out: cubic-bezier(.65, 0, .35, 1);--dur-fast: .15s;--dur-base: .32s;--dur-slow: .64s;--z-bg: 0;--z-content: 1;--z-sticky: 20;--z-modal: 60;--shell-max: 1240px;--gutter: var(--sp-5)}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}html,body{margin:0;padding:0;min-height:100%}body{background:var(--c-bg-deep);color:var(--c-text);font-family:var(--font-display);font-size:var(--fs-base);line-height:1.6;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:hidden}#root{min-height:100vh;isolation:isolate}h1,h2,h3,h4,p,ul,ol,figure{margin:0}ul,ol{padding:0;list-style:none}img{display:block;max-width:100%}button,input,textarea,select{font:inherit;color:inherit}a{color:var(--c-accent);text-decoration:none;border-bottom:1px solid transparent;transition:border-color var(--dur-fast) ease-out}a:hover{border-bottom-color:currentColor}s{text-decoration-thickness:1px}.num{font-family:var(--font-mono);font-variant-numeric:tabular-nums;font-feature-settings:\"tnum\" 1}.cn{font-family:var(--font-cn)}:focus{outline:none}:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:var(--c-bg-deep)}::-webkit-scrollbar-thumb{background:var(--c-surface-3);border:2px solid var(--c-bg-deep)}::-webkit-scrollbar-thumb:hover{background:#2c4053}::selection{background:var(--c-accent);color:#fff}.atmosphere{position:fixed;top:0;right:0;bottom:0;left:0;z-index:var(--z-bg);pointer-events:none}.atmosphere:before{content:\"\";position:absolute;top:0;right:0;bottom:0;left:0;background:radial-gradient(58rem 34rem at 8% -12%,rgba(255,70,85,.17),transparent 62%),radial-gradient(48rem 32rem at 102% -4%,rgba(74,124,178,.16),transparent 58%),radial-gradient(70rem 40rem at 50% 118%,rgba(255,70,85,.07),transparent 60%),linear-gradient(180deg,var(--c-bg) 0%,var(--c-bg-deep) 100%)}.atmosphere:after{content:\"\";position:absolute;top:0;right:0;bottom:0;left:0;opacity:.9;background-image:linear-gradient(to right,rgba(236,232,225,.042) 1px,transparent 1px),linear-gradient(to bottom,rgba(236,232,225,.042) 1px,transparent 1px),linear-gradient(to right,rgba(236,232,225,.075) 1px,transparent 1px),linear-gradient(to bottom,rgba(236,232,225,.075) 1px,transparent 1px);background-size:24px 24px,24px 24px,120px 120px,120px 120px;-webkit-mask-image:radial-gradient(140% 120% at 50% 0%,#000 34%,transparent 92%);mask-image:radial-gradient(140% 120% at 50% 0%,#000 34%,transparent 92%)}.grain{position:fixed;top:0;right:0;bottom:0;left:0;z-index:var(--z-bg);pointer-events:none;opacity:.05;mix-blend-mode:overlay;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")}.scanlines{position:fixed;top:0;right:0;bottom:0;left:0;z-index:var(--z-bg);pointer-events:none;opacity:.16;background-image:repeating-linear-gradient(180deg,rgba(0,0,0,.34) 0px,rgba(0,0,0,.34) 1px,transparent 1px,transparent 3px)}.shell{position:relative;z-index:var(--z-content);min-height:100vh;max-width:var(--shell-max);margin:0 auto;padding:0 var(--gutter) var(--sp-8)}.tagline{display:inline-flex;align-items:center;gap:var(--sp-2);font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--c-text-3)}.tagline:before{content:\"\";width:14px;height:2px;background:var(--c-accent);flex:none}@keyframes rise{0%{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}@keyframes fade{0%{opacity:0}to{opacity:1}}@keyframes sweep{0%{transform:translate(-100%)}to{transform:translate(100%)}}@keyframes marquee{0%{transform:translateZ(0)}to{transform:translate3d(-50%,0,0)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{0%,to{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.82)}}.rise{animation:rise var(--dur-slow) var(--ease-out) both}@media (prefers-reduced-motion: reduce){*,*:before,*:after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}}.btn{--btn-bg: var(--c-surface-2);--btn-fg: var(--c-text);--btn-line: var(--c-line-strong);position:relative;display:inline-flex;align-items:center;justify-content:center;gap:var(--sp-2);min-height:40px;padding:10px 20px;border:0;border-radius:0;background:var(--btn-bg);color:var(--btn-fg);font-family:var(--font-display);font-size:var(--fs-sm);font-weight:600;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;white-space:nowrap;clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--btn-line);transition:background var(--dur-fast) ease-out,color var(--dur-fast) ease-out,box-shadow var(--dur-fast) ease-out,transform var(--dur-fast) ease-out}.btn:hover:not(:disabled){--btn-bg: var(--c-surface-3)}.btn:active:not(:disabled){transform:translateY(1px)}.btn:disabled{opacity:.45;cursor:not-allowed}.btn--accent{--btn-bg: var(--c-accent);--btn-fg: #fff;--btn-line: transparent;font-weight:700}.btn--accent:hover:not(:disabled){--btn-bg: var(--c-accent-2);box-shadow:var(--glow-accent)}.btn--ghost{--btn-bg: transparent;--btn-fg: var(--c-text-2)}.btn--ghost:hover:not(:disabled){--btn-bg: rgba(236, 232, 225, .06);--btn-fg: var(--c-text)}.btn--danger{--btn-fg: var(--c-danger);--btn-line: rgba(255, 112, 120, .42)}.btn--danger:hover:not(:disabled){--btn-bg: rgba(255, 112, 120, .12)}.btn--sm{min-height:32px;padding:5px 12px;font-size:var(--fs-xs);letter-spacing:.06em}.btn--block{width:100%;min-height:48px}.btn--busy:after{content:\"\";position:absolute;left:0;bottom:0;width:100%;height:2px;background:#ffffff8c;animation:sweep 1.1s var(--ease-in-out) infinite}.field{display:flex;flex-direction:column;gap:var(--sp-2)}.field__label{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--c-text-3)}.field__label em{font-style:normal;color:var(--c-accent)}.field__hint{font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.7;color:var(--c-text-3)}.field__hint strong{color:var(--c-text-2);font-weight:700}.input{width:100%;min-height:44px;padding:10px 14px;border:0;border-radius:0;background:var(--c-bg-deep);color:var(--c-text);font-family:var(--font-display);font-size:var(--fs-base);clip-path:var(--chamfer-field);box-shadow:inset 0 0 0 1px var(--c-line-strong);transition:box-shadow var(--dur-fast) ease-out,background var(--dur-fast) ease-out}.input::placeholder{color:#5d6b7a}.input:hover{box-shadow:inset 0 0 0 1px #ece8e142}.input:focus{background:#0b1116;box-shadow:inset 0 0 0 1px var(--c-accent)}.input--area{min-height:96px;padding:12px 14px;resize:vertical;font-family:var(--font-mono);font-size:var(--fs-sm);line-height:1.65}select.input{-webkit-appearance:none;-moz-appearance:none;appearance:none;cursor:pointer;padding-right:40px;background-image:linear-gradient(45deg,transparent 50%,var(--c-text-3) 50%),linear-gradient(135deg,var(--c-text-3) 50%,transparent 50%);background-position:calc(100% - 20px) 50%,calc(100% - 14px) 50%;background-size:6px 6px,6px 6px;background-repeat:no-repeat}.seg{display:grid;grid-template-columns:1fr 1fr;gap:2px;padding:3px;background:var(--c-bg-deep);clip-path:var(--chamfer-field);box-shadow:inset 0 0 0 1px var(--c-line)}.seg__btn{min-height:38px;padding:8px 10px;border:0;border-radius:0;background:transparent;color:var(--c-text-3);font-family:var(--font-display);font-size:var(--fs-sm);font-weight:600;letter-spacing:.04em;cursor:pointer;transition:color var(--dur-fast) ease-out,background var(--dur-fast) ease-out}.seg__btn:hover{color:var(--c-text-2)}.seg__btn--on{background:var(--c-accent);color:#fff;font-weight:700}.cmdbar{position:sticky;top:0;z-index:var(--z-sticky);display:flex;align-items:center;justify-content:space-between;gap:var(--sp-5);flex-wrap:wrap;margin:0 calc(var(--gutter) * -1);padding:var(--sp-4) var(--gutter);background:#0a0f14d1;-webkit-backdrop-filter:blur(16px) saturate(140%);backdrop-filter:blur(16px) saturate(140%);border-bottom:1px solid var(--c-line)}.cmdbar__brand{display:flex;align-items:center;gap:var(--sp-3);min-width:0}.mark{position:relative;display:grid;place-items:center;width:42px;height:42px;flex:none;background:var(--c-accent);color:#fff;font-family:var(--font-display);font-size:var(--fs-lg);font-weight:700;line-height:1;clip-path:var(--chamfer-btn);box-shadow:0 0 22px #ff46554d}.mark--sm{width:32px;height:32px;font-size:var(--fs-md)}.cmdbar__titles{display:flex;flex-direction:column;gap:1px;min-width:0}.cmdbar__eyebrow{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:var(--c-accent)}.cmdbar__title{font-family:var(--font-display);font-size:var(--fs-lg);font-weight:700;line-height:1.15;letter-spacing:.02em}.cmdbar__right{display:flex;align-items:center;gap:var(--sp-3);flex-wrap:wrap}.hud-clock{display:flex;flex-direction:column;gap:1px;padding:5px 14px 6px;background:var(--c-surface);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line)}.hud-clock__label{font-family:var(--font-mono);font-size:9px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--c-text-3)}.hud-clock__value{font-family:var(--font-mono);font-size:var(--fs-md);font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--c-text)}.wallet{display:flex;align-items:stretch;background:var(--c-surface);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line)}.wallet__cell{display:flex;flex-direction:column;gap:1px;padding:5px 14px 6px;min-width:88px}.wallet__cell+.wallet__cell{box-shadow:inset 1px 0 0 var(--c-line)}.wallet__key{font-family:var(--font-mono);font-size:9px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--c-text-3)}.wallet__val{font-family:var(--font-mono);font-size:var(--fs-md);font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--c-text)}.wallet__cell--rp .wallet__val{color:var(--c-ok)}.ticker{position:relative;margin:var(--sp-5) calc(var(--gutter) * -1) 0;overflow:hidden;border-top:1px solid var(--c-accent-line);border-bottom:1px solid var(--c-line);background:linear-gradient(90deg,rgba(255,70,85,.1),transparent 40%),var(--c-bg-deep);transform:rotate(-.55deg);transform-origin:center;padding:9px 0}.ticker__track{display:flex;width:max-content;animation:marquee 42s linear infinite}.ticker__seq{display:flex;align-items:center;flex:none}.ticker__item{display:inline-flex;align-items:center;gap:var(--sp-2);padding:0 var(--sp-5);font-family:var(--font-mono);font-size:var(--fs-xs);font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--c-text-2);white-space:nowrap}.ticker__item:after{content:\"◆\";margin-left:var(--sp-5);font-size:7px;color:var(--c-accent)}.ticker__item b{color:var(--c-text);font-weight:700}.account-row{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap;padding:var(--sp-5) 0 0}.account-row__label{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--c-text-3);margin-right:var(--sp-2)}.chip{display:inline-flex;align-items:center;gap:var(--sp-2);min-height:34px;padding:5px 14px;border:0;border-radius:0;background:var(--c-surface);color:var(--c-text-3);font-family:var(--font-mono);font-size:var(--fs-sm);letter-spacing:.04em;cursor:pointer;clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line);transition:all var(--dur-fast) ease-out}.chip:hover:not(:disabled){color:var(--c-text);box-shadow:inset 0 0 0 1px var(--c-line-strong)}.chip--on{color:#fff;background:var(--c-accent-dim);box-shadow:inset 0 0 0 1px var(--c-accent-line)}.chip__dot{width:5px;height:5px;flex:none;background:var(--c-accent);border-radius:50%;animation:pulse 2.4s ease-in-out infinite}.chip:disabled{opacity:.5;cursor:not-allowed}.banner{display:flex;align-items:center;justify-content:flex-start;gap:var(--sp-4);margin-top:var(--sp-5);padding:var(--sp-3) var(--sp-4);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.7;background:var(--c-surface);clip-path:var(--chamfer-card)}.banner--error{background:#ff465517;color:#ffd4d7;box-shadow:inset 0 0 0 1px var(--c-accent-line)}.banner--error:before{content:\"!\";display:grid;place-items:center;width:22px;height:22px;flex:none;background:var(--c-accent);color:#fff;font-family:var(--font-display);font-size:var(--fs-sm);font-weight:700;clip-path:var(--chamfer-btn)}.banner__text{flex:1;min-width:0}.block{margin-top:var(--sp-8)}.block__head{display:grid;grid-template-columns:auto 1fr auto;align-items:end;gap:var(--sp-4);padding-bottom:var(--sp-3);border-bottom:1px solid var(--c-line)}.block__idx{font-family:var(--font-mono);font-size:var(--fs-4xl);font-weight:700;line-height:.78;letter-spacing:-.05em;color:transparent;-webkit-text-stroke:1.5px rgba(236,232,225,.18);-webkit-user-select:none;user-select:none}.block__title{font-family:var(--font-display);font-size:var(--fs-2xl);font-weight:700;line-height:1;letter-spacing:-.01em}.block__meta{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--c-text-3);text-align:right;padding-bottom:2px}.skin-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--sp-4);margin-top:var(--sp-5)}.skin-card{position:relative;display:flex;flex-direction:column;background:var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line);transition:transform var(--dur-base) var(--ease-out),background var(--dur-base) ease-out;animation:rise var(--dur-slow) var(--ease-out) both}.skin-grid>.skin-card:nth-child(1){animation-delay:.14s}.skin-grid>.skin-card:nth-child(2){animation-delay:.21s}.skin-grid>.skin-card:nth-child(3){animation-delay:.28s}.skin-grid>.skin-card:nth-child(4){animation-delay:.35s}.skin-grid>.skin-card:nth-child(n+5){animation-delay:.42s}.skin-card__tier{position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--tier, var(--c-tier-fallback));z-index:2}.skin-card:after{content:\"\";position:absolute;top:0;right:0;bottom:0;left:0;z-index:1;pointer-events:none;background:linear-gradient(104deg,transparent 34%,color-mix(in srgb,var(--tier, #ffffff) 26%,transparent) 50%,transparent 64%);opacity:0;transform:translate(-60%);transition:opacity var(--dur-base) ease-out,transform var(--dur-slow) var(--ease-out)}.skin-card:hover{transform:translateY(-4px);background:var(--c-surface-2);box-shadow:inset 0 0 0 1px var(--c-line-strong)}.skin-card:hover:after{opacity:.5;transform:translate(0)}.skin-card__media{position:relative;aspect-ratio:4 / 3;display:grid;place-items:center;padding:5%;overflow:hidden;background:radial-gradient(62% 58% at 50% 114%,color-mix(in srgb,var(--tier, #4a7cb2) 40%,transparent),transparent 72%),linear-gradient(155deg,#17232e,#0a0f14)}.skin-card__media img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 8px 18px rgba(0,0,0,.55));transition:transform var(--dur-slow) var(--ease-out)}.skin-card:hover .skin-card__media img{transform:scale(1.06)}.skin-card__nopix{font-family:var(--font-mono);font-size:var(--fs-xs);letter-spacing:.2em;text-transform:uppercase;color:var(--c-text-3)}.skin-card__off{position:absolute;top:0;right:0;padding:5px 11px;background:var(--c-accent);color:#fff;font-family:var(--font-mono);font-size:var(--fs-sm);font-weight:700;letter-spacing:.04em;clip-path:polygon(10px 0,100% 0,100% 100%,0 100%);z-index:3}.skin-card__body{position:relative;z-index:2;display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-4) var(--sp-4) var(--sp-4) calc(var(--sp-4) + 3px);flex:1}.skin-card__name{font-family:var(--font-display);font-size:var(--fs-base);font-weight:600;line-height:1.35;letter-spacing:.01em;color:var(--c-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.7em}.skin-card__meta{display:flex;align-items:center;gap:var(--sp-2);font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.skin-card__meta i{width:7px;height:7px;flex:none;background:var(--tier, var(--c-tier-fallback));border-radius:50%}.skin-card__price{display:flex;align-items:baseline;gap:var(--sp-2);margin-top:auto;padding-top:var(--sp-3);border-top:1px solid var(--c-line)}.skin-card__price b{font-family:var(--font-mono);font-size:var(--fs-xl);font-weight:700;line-height:1;font-variant-numeric:tabular-nums;color:var(--c-text)}.skin-card__unit{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.18em;color:var(--c-text-3)}.price-was{font-family:var(--font-mono);font-size:var(--fs-sm);color:var(--c-text-3)}.skin-card__price .price-now{color:var(--c-accent)}.bundle{display:grid;grid-template-columns:minmax(240px,320px) 1fr;gap:var(--sp-6);margin-top:var(--sp-5);padding:var(--sp-6);background:linear-gradient(150deg,rgba(255,70,85,.09),transparent 46%),var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line);animation:rise var(--dur-slow) var(--ease-out) both;animation-delay:.14s}.bundle__info{display:flex;flex-direction:column;gap:var(--sp-3);align-self:center}.bundle__name{font-family:var(--font-display);font-size:var(--fs-2xl);font-weight:700;line-height:1.06;letter-spacing:-.01em}.bundle__price{display:flex;align-items:baseline;gap:var(--sp-3);flex-wrap:wrap;padding-top:var(--sp-3);border-top:1px solid var(--c-line)}.bundle__price b{font-family:var(--font-mono);font-size:var(--fs-3xl);font-weight:700;line-height:1;font-variant-numeric:tabular-nums;color:var(--c-accent)}.bundle__off{padding:3px 10px;background:var(--c-accent);color:#fff;font-family:var(--font-mono);font-size:var(--fs-sm);font-weight:700;clip-path:var(--chamfer-btn)}.bundle__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:var(--sp-3)}.bundle__cell{position:relative;display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-3);background:#070a0e8c;clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line);transition:background var(--dur-fast) ease-out}.bundle__cell:hover{background:#070a0ee6}.bundle__cell img{width:100%;aspect-ratio:16 / 10;object-fit:contain}.bundle__noart{display:grid;place-items:center;width:100%;aspect-ratio:16 / 10;font-family:var(--font-mono);font-size:9px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--c-text-3);background:repeating-linear-gradient(45deg,rgba(236,232,225,.045) 0 5px,transparent 5px 10px)}.bundle__cell p{font-family:var(--font-display);font-size:var(--fs-xs);font-weight:600;line-height:1.4;color:var(--c-text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.bundle__cell i{position:absolute;left:0;top:0;bottom:0;width:2px;background:var(--tier, var(--c-tier-fallback))}.foot{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-4);flex-wrap:wrap;margin-top:var(--sp-8);padding-top:var(--sp-4);border-top:1px solid var(--c-line);font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.foot b{color:var(--c-text-2);font-weight:700}.empty{display:flex;flex-direction:column;align-items:center;gap:var(--sp-3);padding:var(--sp-9) var(--sp-4);text-align:center;font-family:var(--font-cn);color:var(--c-text-3)}.empty__mark{font-family:var(--font-mono);font-size:var(--fs-3xl);font-weight:700;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:1.5px rgba(236,232,225,.16)}.boot{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--sp-4);min-height:100vh;position:relative;z-index:var(--z-content)}.boot__bar{position:relative;width:min(280px,62vw);height:2px;background:var(--c-surface-3);overflow:hidden}.boot__bar:after{content:\"\";position:absolute;top:0;right:0;bottom:0;left:0;background:var(--c-accent);animation:sweep 1.4s var(--ease-in-out) infinite}.boot__label{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:var(--c-text-3)}.spinner{width:18px;height:18px;border:2px solid var(--c-line-strong);border-top-color:var(--c-accent);border-radius:50%;animation:spin .75s linear infinite}.login{position:relative;z-index:var(--z-content);display:grid;grid-template-columns:1.05fr minmax(380px,460px);align-items:center;gap:var(--sp-9);min-height:100vh;max-width:var(--shell-max);margin:0 auto;padding:var(--sp-7) var(--gutter)}.login__intro{display:flex;flex-direction:column;gap:var(--sp-5);animation:rise var(--dur-slow) var(--ease-out) both}.login__display{font-family:var(--font-display);font-size:clamp(46px,7.2vw,var(--fs-5xl));font-weight:700;line-height:.92;letter-spacing:-.035em;text-transform:uppercase}.login__display span{display:block;color:transparent;-webkit-text-stroke:1.5px rgba(236,232,225,.3)}.login__display em{font-style:normal;color:var(--c-accent)}.login__lead{max-width:46ch;font-family:var(--font-cn);font-size:var(--fs-base);line-height:1.85;color:var(--c-text-3)}.login__lead strong{color:var(--c-text-2)}.login__facts{display:flex;flex-direction:column;gap:var(--sp-3);padding-top:var(--sp-4);border-top:1px solid var(--c-line)}.login__fact{display:flex;align-items:baseline;gap:var(--sp-3);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.7;color:var(--c-text-3)}.login__fact b{flex:none;min-width:26px;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.1em;color:var(--c-accent)}.login__card{display:flex;flex-direction:column;gap:var(--sp-4);padding:var(--sp-6);background:var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line),var(--shadow-3);animation:rise var(--dur-slow) var(--ease-out) both;animation-delay:90ms}.login__cardhead{display:flex;flex-direction:column;gap:var(--sp-2);padding-bottom:var(--sp-4);border-bottom:1px solid var(--c-line)}.login__cardtitle{font-family:var(--font-display);font-size:var(--fs-lg);font-weight:700;letter-spacing:.01em}.note{padding:var(--sp-3) var(--sp-4);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.8;color:var(--c-text-2);background:var(--c-bg-deep);clip-path:var(--chamfer-btn)}.note strong{color:var(--c-text);font-weight:700}.note--warn{box-shadow:inset 0 0 0 1px var(--c-accent-line)}.note--quiet{color:var(--c-text-3);box-shadow:inset 0 0 0 1px var(--c-line)}.steps{counter-reset:step;display:flex;flex-direction:column;gap:var(--sp-3)}.steps li{position:relative;counter-increment:step;padding-left:var(--sp-6);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.8;color:var(--c-text-3)}.steps li:before{content:counter(step,decimal-leading-zero);position:absolute;left:0;top:1px;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;color:var(--c-accent)}.steps code{padding:1px 5px;font-family:var(--font-mono);font-size:.92em;color:var(--c-text-2);background:var(--c-bg-deep);box-shadow:inset 0 0 0 1px var(--c-line)}.rule{display:flex;align-items:center;gap:var(--sp-3);font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--c-text-3)}.rule:before,.rule:after{content:\"\";height:1px;flex:1;background:var(--c-line)}.form-error{display:flex;gap:var(--sp-2);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.7;color:var(--c-danger)}.fineprint{padding-top:var(--sp-4);border-top:1px dashed var(--c-line);font-family:var(--font-cn);font-size:var(--fs-xs);line-height:1.8;color:var(--c-text-3)}.panel{padding:var(--sp-6);background:var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line);animation:rise var(--dur-slow) var(--ease-out) both}.panel+.panel{margin-top:var(--sp-5)}.panel__head{display:flex;align-items:baseline;gap:var(--sp-3);padding-bottom:var(--sp-3);margin-bottom:var(--sp-4);border-bottom:1px solid var(--c-line)}.panel__title{font-family:var(--font-display);font-size:var(--fs-md);font-weight:700;letter-spacing:.02em}.panel__count{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.18em;color:var(--c-text-3)}.account-list{display:flex;flex-direction:column;gap:var(--sp-3)}.account-item{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-4);flex-wrap:wrap;padding:var(--sp-4);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line)}.account-item--on{box-shadow:inset 0 0 0 1px var(--c-accent-line);background:linear-gradient(90deg,var(--c-accent-dim),transparent 55%),var(--c-bg-deep)}.account-item__id{display:flex;flex-direction:column;gap:3px;min-width:0}.account-item__name{font-family:var(--font-mono);font-size:var(--fs-base);font-weight:700;color:var(--c-text)}.account-item__sub{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.account-item__acts{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap}.badge-on{display:inline-flex;align-items:center;gap:var(--sp-1);padding:4px 10px;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--c-accent);background:var(--c-accent-dim);clip-path:var(--chamfer-btn)}.notes{display:flex;flex-direction:column;gap:var(--sp-3);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.85;color:var(--c-text-3)}.notes li{position:relative;padding-left:var(--sp-5)}.notes li:before{content:\"\";position:absolute;left:0;top:.62em;width:8px;height:2px;background:var(--c-accent)}.muted{font-family:var(--font-cn);color:var(--c-text-3)}.modal-backdrop{position:fixed;top:0;right:0;bottom:0;left:0;z-index:var(--z-modal);display:grid;place-items:center;padding:var(--sp-5);background:#05080bc7;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:fade var(--dur-base) ease-out both}.modal{display:flex;flex-direction:column;gap:var(--sp-3);width:100%;max-width:400px;padding:var(--sp-6);background:var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line),var(--shadow-3);animation:rise var(--dur-base) var(--ease-out) both}.modal__head{display:flex;align-items:center;gap:var(--sp-3);padding-bottom:var(--sp-3);border-bottom:1px solid var(--c-line)}.modal__title{font-family:var(--font-display);font-size:var(--fs-md);font-weight:700;letter-spacing:.02em}.modal__actions{display:flex;justify-content:flex-end;gap:var(--sp-3);margin-top:var(--sp-2)}@media (max-width: 1100px){.skin-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.login{grid-template-columns:1fr;gap:var(--sp-7);padding-top:var(--sp-8);align-content:center}.login__lead{max-width:none}}@media (max-width: 860px){.bundle{grid-template-columns:1fr}.skin-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.block__idx{font-size:var(--fs-3xl)}.block__meta{display:none}}@media (max-width: 680px){.cmdbar{gap:var(--sp-3)}.cmdbar__right{width:100%;gap:var(--sp-2)}.hud-clock,.wallet{flex:1 1 42%}.wallet__cell{flex:1;min-width:0;padding:4px 10px 5px}.cmdbar__right>.btn--accent{flex:1 1 auto}}@media (max-width: 560px){:root{--gutter: var(--sp-4)}.skin-grid{gap:var(--sp-3)}.skin-card__name{font-size:var(--fs-sm)}.skin-card__price b{font-size:var(--fs-lg)}.block__title{font-size:var(--fs-xl)}.block__head{grid-template-columns:auto 1fr}.hud-clock{padding:4px 10px 5px}.bundle{padding:var(--sp-4);gap:var(--sp-5)}.bundle__grid{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.foot{flex-direction:column;align-items:flex-start;gap:var(--sp-2)}}.nav{display:flex;gap:var(--sp-1);margin-top:var(--sp-4);border-bottom:1px solid var(--c-line);overflow-x:auto;scrollbar-width:none;animation:fade var(--dur-base) var(--ease-out) both}.nav::-webkit-scrollbar{display:none}.nav__tab{position:relative;display:flex;align-items:center;gap:var(--sp-2);min-height:44px;padding:10px 16px;border:0;background:transparent;color:var(--c-text-3);cursor:pointer;white-space:nowrap;transition:color var(--dur-fast) ease-out,background var(--dur-fast) ease-out}.nav__tab:after{content:\"\";position:absolute;left:12px;right:12px;bottom:-1px;height:2px;background:var(--c-accent);transform:scaleX(0);transform-origin:left;transition:transform var(--dur-base) var(--ease-out)}.nav__tab:hover{color:var(--c-text);background:#ece8e10a}.nav__tab--on{color:var(--c-text)}.nav__tab--on:after{transform:scaleX(1)}.nav__label{font-family:var(--font-display);font-size:var(--fs-base);font-weight:600;letter-spacing:.04em}.nav__sub{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3);transition:color var(--dur-fast) ease-out}.nav__tab--on .nav__sub{color:var(--c-accent)}.nav__badge{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;background:var(--c-accent);color:#fff;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;clip-path:polygon(0 0,100% 0,100% calc(100% - 5px),calc(100% - 5px) 100%,0 100%)}.view>.block:first-child{margin-top:var(--sp-6)}.stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 1.35fr;gap:var(--sp-3);margin-top:var(--sp-5)}.stat{display:flex;flex-direction:column;gap:var(--sp-1);padding:var(--sp-4);background:var(--c-surface);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line);animation:rise var(--dur-slow) var(--ease-out) both}.stat:nth-child(1){animation-delay:60ms}.stat:nth-child(2){animation-delay:.12s}.stat:nth-child(3){animation-delay:.18s}.stat:nth-child(4){animation-delay:.24s}.stat__key{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.stat__val{font-family:var(--font-mono);font-size:var(--fs-3xl);font-weight:700;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--c-text)}.stat__hint{font-family:var(--font-cn);font-size:var(--fs-xs);color:var(--c-text-3)}.stat__range{font-family:var(--font-mono);font-size:var(--fs-sm);font-weight:700;line-height:1.5;color:var(--c-text);padding:var(--sp-2) 0}.toolbar{display:flex;align-items:center;gap:var(--sp-3);margin-top:var(--sp-5);flex-wrap:wrap}.search{position:relative;display:flex;align-items:center;flex:1 1 240px}.search__icon{position:absolute;left:14px;font-size:var(--fs-md);color:var(--c-text-3);pointer-events:none}.search .input{padding-left:40px}.rec-list,.wish-list,.pick-list{list-style:none;margin:var(--sp-4) 0 0;padding:0}.rec-list,.wish-list{display:flex;flex-direction:column;gap:2px}.rec,.wish{position:relative;display:grid;align-items:center;gap:var(--sp-4);padding:var(--sp-3) var(--sp-4) var(--sp-3) calc(var(--sp-4) + 4px);background:var(--c-surface);box-shadow:inset 0 0 0 1px var(--c-line);transition:background var(--dur-fast) ease-out}.rec,.wish{grid-template-columns:76px minmax(0,1fr) auto auto}.rec:hover,.wish:hover,.pick:hover{background:var(--c-surface-2)}.rec__bar,.wish__bar,.pick__bar{position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--tier, var(--c-tier-fallback))}.rec__thumb,.wish__thumb,.pick__thumb{display:grid;place-items:center;background:linear-gradient(155deg,#17232e,#0a0f14)}.rec__thumb,.wish__thumb{width:76px;height:48px}.pick__thumb{width:54px;height:38px}.rec__thumb img,.wish__thumb img,.pick__thumb img{width:100%;height:100%;object-fit:contain}.rec__main,.wish__main,.pick__main{display:flex;flex-direction:column;gap:3px;min-width:0}.rec__name,.wish__name,.pick__name{font-family:var(--font-display);font-size:var(--fs-base);font-weight:600;color:var(--c-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rec__meta,.wish__meta,.pick__meta{display:inline-flex;align-items:center;gap:6px;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--c-text-3)}.rec__meta i,.wish__meta i,.pick__meta i{width:6px;height:6px;flex:none;background:var(--tier, var(--c-tier-fallback));border-radius:50%}.rec__dates{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px;max-width:320px}.rec__date{padding:2px 6px;font-family:var(--font-mono);font-size:10px;font-weight:700;color:var(--c-text-2);background:var(--c-bg-deep);box-shadow:inset 0 0 0 1px var(--c-line)}.rec__date--more{color:var(--c-accent)}.rec__count{display:flex;flex-direction:column;align-items:flex-end;gap:var(--sp-1);min-width:78px}.rec__count b{font-family:var(--font-mono);font-size:var(--fs-xl);font-weight:700;line-height:1;font-variant-numeric:tabular-nums;color:var(--c-text)}.rec__count span{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;color:var(--c-text-3)}.rec__meter{display:block;width:78px;height:2px;background:var(--c-surface-3)}.rec__meter:after{content:\"\";display:block;height:100%;width:var(--fill, 0%);background:var(--c-accent);transition:width var(--dur-slow) var(--ease-out)}.pick-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:var(--sp-2)}.pick{position:relative;display:grid;grid-template-columns:54px minmax(0,1fr) auto;align-items:center;gap:var(--sp-3);padding:var(--sp-2) var(--sp-3) var(--sp-2) calc(var(--sp-3) + 4px);background:var(--c-surface);box-shadow:inset 0 0 0 1px var(--c-line);transition:background var(--dur-fast) ease-out}.wish__seen{display:flex;flex-direction:column;align-items:flex-end;gap:3px}.wish__seen-label,.wish__seen-none{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.wish__seen-date{font-family:var(--font-mono);font-size:var(--fs-sm);font-weight:700;color:var(--c-ok)}.wish-btn{display:inline-flex;align-items:center;align-self:center;gap:5px;margin-left:auto;min-height:28px;padding:4px 10px;border:0;border-radius:0;background:transparent;color:var(--c-text-3);font-family:var(--font-display);font-size:var(--fs-2xs);font-weight:600;letter-spacing:.1em;cursor:pointer;clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line-strong);transition:color var(--dur-fast) ease-out,background var(--dur-fast) ease-out,box-shadow var(--dur-fast) ease-out}.wish-btn:hover{color:var(--c-text);background:#ece8e112}.wish-btn--on{color:var(--c-accent);background:var(--c-accent-dim);box-shadow:inset 0 0 0 1px var(--c-accent-line)}.skin-card--wished{box-shadow:inset 0 0 0 1px var(--c-accent-line)}.kv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:var(--sp-3);margin-top:var(--sp-4)}.kv{display:flex;flex-direction:column;gap:3px;padding:var(--sp-3) var(--sp-4);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line)}.kv__key{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--c-text-3)}.kv__val{font-family:var(--font-mono);font-size:var(--fs-sm);font-weight:700;color:var(--c-text)}.secret-row{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-4);flex-wrap:wrap;padding:var(--sp-3) var(--sp-4);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-accent-line)}.secret-row__info{display:flex;flex-direction:column;gap:3px}.secret-row__value{font-family:var(--font-mono);font-size:var(--fs-base);font-weight:700;letter-spacing:.06em;color:var(--c-text)}.secret-row__acts{display:flex;gap:var(--sp-2);flex-wrap:wrap}.row-acts{display:flex;gap:var(--sp-3);flex-wrap:wrap;margin-top:var(--sp-4)}.notice{margin-top:var(--sp-3);padding:var(--sp-3) var(--sp-4);font-family:var(--font-cn);font-size:var(--fs-sm);line-height:1.75;clip-path:var(--chamfer-btn)}.notice--ok{color:#cdeee2;background:#8fd9c01a;box-shadow:inset 0 0 0 1px #8fd9c057}.notice--err{color:#ffd4d7;background:#ff465517;box-shadow:inset 0 0 0 1px var(--c-accent-line)}.notes code{padding:1px 5px;font-family:var(--font-mono);font-size:.92em;color:var(--c-text-2);background:var(--c-bg-deep);box-shadow:inset 0 0 0 1px var(--c-line)}.banner--ok{background:#8fd9c017;color:#cdeee2;box-shadow:inset 0 0 0 1px #8fd9c057}.banner--ok:before{content:\"✓\";display:grid;place-items:center;width:22px;height:22px;flex:none;background:var(--c-ok);color:#06251c;font-family:var(--font-display);font-size:var(--fs-sm);font-weight:700;clip-path:var(--chamfer-btn)}.banner--warn{background:#ffb04617;color:#ffe0b8;box-shadow:inset 0 0 0 1px #ffb04657}.banner--warn:before{content:\"!\";display:grid;place-items:center;width:22px;height:22px;flex:none;background:#ffb046;color:#3a2600;font-family:var(--font-display);font-size:var(--fs-sm);font-weight:700;clip-path:var(--chamfer-btn)}.pending{display:flex;flex-direction:column;align-items:center;gap:var(--sp-3);padding:var(--sp-8) 0}.pending__label{font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:var(--c-text-3)}.pending__bar{position:relative;width:min(240px,60vw);height:2px;background:var(--c-surface-3);overflow:hidden}.pending__bar:after{content:\"\";position:absolute;top:0;right:0;bottom:0;left:0;background:var(--c-accent);animation:sweep 1.4s var(--ease-in-out) infinite}@media (max-width: 1100px){.stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width: 860px){.rec{grid-template-columns:62px minmax(0,1fr) auto}.rec__thumb{width:62px;height:40px}.rec__dates{grid-column:2 / -1;justify-content:flex-start;max-width:none;margin-top:2px}.wish{grid-template-columns:62px minmax(0,1fr) auto}.wish__thumb{width:62px;height:40px}.wish__seen{grid-column:2 / -1;align-items:flex-start}.nav__sub{display:none}}@media (max-width: 560px){.stat-grid{grid-template-columns:1fr}.rec__count,.rec__meter{min-width:56px;width:56px}.rec__count b{font-size:var(--fs-lg)}.nav__tab{padding:10px 12px}.nav__label{font-size:var(--fs-sm)}.toolbar{align-items:stretch}}.share-gate{position:relative;z-index:var(--z-content);display:grid;place-items:center;min-height:100vh;padding:var(--sp-7) var(--gutter)}.share-gate__inner{display:flex;flex-direction:column;gap:var(--sp-5);width:100%;max-width:470px;animation:rise var(--dur-slow) var(--ease-out) both}.share-gate__title{display:flex;flex-direction:column;gap:.05em;font-size:clamp(38px,6.2vw,var(--fs-4xl));line-height:1.05}.share-gate__form{display:flex;flex-direction:column;gap:var(--sp-4);padding:var(--sp-5);background:var(--c-surface);clip-path:var(--chamfer-card);box-shadow:inset 0 0 0 1px var(--c-line),var(--shadow-3)}.share-row{display:flex;align-items:center;gap:var(--sp-4);flex-wrap:wrap;margin-top:var(--sp-4)}.seg--narrow{grid-template-columns:repeat(2,minmax(78px,auto));width:fit-content}.share-block{display:flex;flex-direction:column;gap:var(--sp-2);margin-top:var(--sp-4)}.share-addrs{display:flex;flex-direction:column;gap:var(--sp-2)}.share-addr{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);padding:var(--sp-2) var(--sp-3);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-accent-line)}.share-addr--alt{box-shadow:inset 0 0 0 1px var(--c-line)}.share-addr__tag{flex:none;padding:1px 7px;background:var(--c-accent);color:#fff;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.14em;clip-path:var(--chamfer-btn)}.share-more{margin-top:var(--sp-2)}.share-more summary{cursor:pointer;font-family:var(--font-mono);font-size:var(--fs-2xs);font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--c-text-3);padding:var(--sp-1) 0}.share-more summary:hover{color:var(--c-text-2)}.share-more .share-addrs{margin-top:var(--sp-2)}.share-addr__text{font-family:var(--font-mono);font-size:var(--fs-md);font-weight:700;letter-spacing:.02em;color:var(--c-text);word-break:break-all}.share-token{display:flex;align-items:center;gap:var(--sp-3);flex-wrap:wrap;padding:var(--sp-2) var(--sp-3);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);box-shadow:inset 0 0 0 1px var(--c-line)}.share-token__value{margin-right:auto;font-family:var(--font-mono);font-size:var(--fs-lg);font-weight:700;letter-spacing:.22em;color:var(--c-accent)}@media (max-width: 560px){.share-addr__text{font-size:var(--fs-base)}.share-token__value{font-size:var(--fs-md);letter-spacing:.16em}}.check-row{display:inline-flex;align-items:center;gap:var(--sp-2);cursor:pointer;font-family:var(--font-cn);font-size:var(--fs-sm);color:var(--c-text-2);-webkit-user-select:none;user-select:none}.check-row input[type=checkbox]{width:16px;height:16px;accent-color:var(--c-accent);cursor:pointer}.setup-list{display:flex;flex-direction:column;gap:var(--sp-2)}.setup-item{display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3);background:var(--c-bg-deep);clip-path:var(--chamfer-btn);font-family:var(--font-cn);font-size:var(--fs-sm);color:var(--c-text-2)}.setup-item--todo{box-shadow:inset 0 0 0 1px var(--c-accent-line)}.setup-item--ok{box-shadow:inset 0 0 0 1px #8fd9c059}.setup-item b{flex:none;padding:2px 8px;font-family:var(--font-mono);font-size:var(--fs-2xs);letter-spacing:.12em;clip-path:var(--chamfer-btn)}.setup-item--todo b{background:var(--c-accent);color:#fff}.setup-item--ok b{background:#8fd9c029;color:var(--c-ok)}.setup-item code{padding:1px 5px;background:var(--c-surface-2);color:var(--c-text);font-family:var(--font-mono);font-size:var(--fs-xs)}\n"},"/assets/index-o2JBYdek.js":{"contentType":"application/javascript; charset=utf-8","encoding":"utf8","immutable":true,"body":"var wc=Object.defineProperty;var Sc=(e,n,t)=>n in e?wc(e,n,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[n]=t;var hr=(e,n,t)=>Sc(e,typeof n!=\"symbol\"?n+\"\":n,t);(function(){const n=document.createElement(\"link\").relList;if(n&&n.supports&&n.supports(\"modulepreload\"))return;for(const l of document.querySelectorAll('link[rel=\"modulepreload\"]'))r(l);new MutationObserver(l=>{for(const s of l)if(s.type===\"childList\")for(const o of s.addedNodes)o.tagName===\"LINK\"&&o.rel===\"modulepreload\"&&r(o)}).observe(document,{childList:!0,subtree:!0});function t(l){const s={};return l.integrity&&(s.integrity=l.integrity),l.referrerPolicy&&(s.referrerPolicy=l.referrerPolicy),l.crossOrigin===\"use-credentials\"?s.credentials=\"include\":l.crossOrigin===\"anonymous\"?s.credentials=\"omit\":s.credentials=\"same-origin\",s}function r(l){if(l.ep)return;l.ep=!0;const s=t(l);fetch(l.href,s)}})();function Nc(e){return e&&e.__esModule&&Object.prototype.hasOwnProperty.call(e,\"default\")?e.default:e}var sa={exports:{}},hl={},ia={exports:{}},I={};/**\n * @license React\n * react.production.min.js\n *\n * Copyright (c) Facebook, Inc. and its affiliates.\n *\n * This source code is licensed under the MIT license found in the\n * LICENSE file in the root directory of this source tree.\n */var ar=Symbol.for(\"react.element\"),jc=Symbol.for(\"react.portal\"),Cc=Symbol.for(\"react.fragment\"),Ec=Symbol.for(\"react.strict_mode\"),Pc=Symbol.for(\"react.profiler\"),Tc=Symbol.for(\"react.provider\"),zc=Symbol.for(\"react.context\"),Lc=Symbol.for(\"react.forward_ref\"),Rc=Symbol.for(\"react.suspense\"),Mc=Symbol.for(\"react.memo\"),Oc=Symbol.for(\"react.lazy\"),Yi=Symbol.iterator;function Ic(e){return e===null||typeof e!=\"object\"?null:(e=Yi&&e[Yi]||e[\"@@iterator\"],typeof e==\"function\"?e:null)}var oa={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},aa=Object.assign,ua={};function kt(e,n,t){this.props=e,this.context=n,this.refs=ua,this.updater=t||oa}kt.prototype.isReactComponent={};kt.prototype.setState=function(e,n){if(typeof e!=\"object\"&&typeof e!=\"function\"&&e!=null)throw Error(\"setState(...): takes an object of state variables to update or a function which returns an object of state variables.\");this.updater.enqueueSetState(this,e,n,\"setState\")};kt.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,\"forceUpdate\")};function ca(){}ca.prototype=kt.prototype;function qs(e,n,t){this.props=e,this.context=n,this.refs=ua,this.updater=t||oa}var bs=qs.prototype=new ca;bs.constructor=qs;aa(bs,kt.prototype);bs.isPureReactComponent=!0;var Gi=Array.isArray,da=Object.prototype.hasOwnProperty,ei={current:null},fa={key:!0,ref:!0,__self:!0,__source:!0};function pa(e,n,t){var r,l={},s=null,o=null;if(n!=null)for(r in n.ref!==void 0&&(o=n.ref),n.key!==void 0&&(s=\"\"+n.key),n)da.call(n,r)&&!fa.hasOwnProperty(r)&&(l[r]=n[r]);var a=arguments.length-2;if(a===1)l.children=t;else if(1<a){for(var c=Array(a),p=0;p<a;p++)c[p]=arguments[p+2];l.children=c}if(e&&e.defaultProps)for(r in a=e.defaultProps,a)l[r]===void 0&&(l[r]=a[r]);return{$$typeof:ar,type:e,key:s,ref:o,props:l,_owner:ei.current}}function Dc(e,n){return{$$typeof:ar,type:e.type,key:n,ref:e.ref,props:e.props,_owner:e._owner}}function ni(e){return typeof e==\"object\"&&e!==null&&e.$$typeof===ar}function Fc(e){var n={\"=\":\"=0\",\":\":\"=2\"};return\"$\"+e.replace(/[=:]/g,function(t){return n[t]})}var Xi=/\\/+/g;function zl(e,n){return typeof e==\"object\"&&e!==null&&e.key!=null?Fc(\"\"+e.key):n.toString(36)}function Rr(e,n,t,r,l){var s=typeof e;(s===\"undefined\"||s===\"boolean\")&&(e=null);var o=!1;if(e===null)o=!0;else switch(s){case\"string\":case\"number\":o=!0;break;case\"object\":switch(e.$$typeof){case ar:case jc:o=!0}}if(o)return o=e,l=l(o),e=r===\"\"?\".\"+zl(o,0):r,Gi(l)?(t=\"\",e!=null&&(t=e.replace(Xi,\"$&/\")+\"/\"),Rr(l,n,t,\"\",function(p){return p})):l!=null&&(ni(l)&&(l=Dc(l,t+(!l.key||o&&o.key===l.key?\"\":(\"\"+l.key).replace(Xi,\"$&/\")+\"/\")+e)),n.push(l)),1;if(o=0,r=r===\"\"?\".\":r+\":\",Gi(e))for(var a=0;a<e.length;a++){s=e[a];var c=r+zl(s,a);o+=Rr(s,n,t,c,l)}else if(c=Ic(e),typeof c==\"function\")for(e=c.call(e),a=0;!(s=e.next()).done;)s=s.value,c=r+zl(s,a++),o+=Rr(s,n,t,c,l);else if(s===\"object\")throw n=String(e),Error(\"Objects are not valid as a React child (found: \"+(n===\"[object Object]\"?\"object with keys {\"+Object.keys(e).join(\", \")+\"}\":n)+\"). If you meant to render a collection of children, use an array instead.\");return o}function mr(e,n,t){if(e==null)return e;var r=[],l=0;return Rr(e,r,\"\",\"\",function(s){return n.call(t,s,l++)}),r}function Ac(e){if(e._status===-1){var n=e._result;n=n(),n.then(function(t){(e._status===0||e._status===-1)&&(e._status=1,e._result=t)},function(t){(e._status===0||e._status===-1)&&(e._status=2,e._result=t)}),e._status===-1&&(e._status=0,e._result=n)}if(e._status===1)return e._result.default;throw e._result}var ge={current:null},Mr={transition:null},Uc={ReactCurrentDispatcher:ge,ReactCurrentBatchConfig:Mr,ReactCurrentOwner:ei};function ha(){throw Error(\"act(...) is not supported in production builds of React.\")}I.Children={map:mr,forEach:function(e,n,t){mr(e,function(){n.apply(this,arguments)},t)},count:function(e){var n=0;return mr(e,function(){n++}),n},toArray:function(e){return mr(e,function(n){return n})||[]},only:function(e){if(!ni(e))throw Error(\"React.Children.only expected to receive a single React element child.\");return e}};I.Component=kt;I.Fragment=Cc;I.Profiler=Pc;I.PureComponent=qs;I.StrictMode=Ec;I.Suspense=Rc;I.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=Uc;I.act=ha;I.cloneElement=function(e,n,t){if(e==null)throw Error(\"React.cloneElement(...): The argument must be a React element, but you passed \"+e+\".\");var r=aa({},e.props),l=e.key,s=e.ref,o=e._owner;if(n!=null){if(n.ref!==void 0&&(s=n.ref,o=ei.current),n.key!==void 0&&(l=\"\"+n.key),e.type&&e.type.defaultProps)var a=e.type.defaultProps;for(c in n)da.call(n,c)&&!fa.hasOwnProperty(c)&&(r[c]=n[c]===void 0&&a!==void 0?a[c]:n[c])}var c=arguments.length-2;if(c===1)r.children=t;else if(1<c){a=Array(c);for(var p=0;p<c;p++)a[p]=arguments[p+2];r.children=a}return{$$typeof:ar,type:e.type,key:l,ref:s,props:r,_owner:o}};I.createContext=function(e){return e={$$typeof:zc,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null,_defaultValue:null,_globalName:null},e.Provider={$$typeof:Tc,_context:e},e.Consumer=e};I.createElement=pa;I.createFactory=function(e){var n=pa.bind(null,e);return n.type=e,n};I.createRef=function(){return{current:null}};I.forwardRef=function(e){return{$$typeof:Lc,render:e}};I.isValidElement=ni;I.lazy=function(e){return{$$typeof:Oc,_payload:{_status:-1,_result:e},_init:Ac}};I.memo=function(e,n){return{$$typeof:Mc,type:e,compare:n===void 0?null:n}};I.startTransition=function(e){var n=Mr.transition;Mr.transition={};try{e()}finally{Mr.transition=n}};I.unstable_act=ha;I.useCallback=function(e,n){return ge.current.useCallback(e,n)};I.useContext=function(e){return ge.current.useContext(e)};I.useDebugValue=function(){};I.useDeferredValue=function(e){return ge.current.useDeferredValue(e)};I.useEffect=function(e,n){return ge.current.useEffect(e,n)};I.useId=function(){return ge.current.useId()};I.useImperativeHandle=function(e,n,t){return ge.current.useImperativeHandle(e,n,t)};I.useInsertionEffect=function(e,n){return ge.current.useInsertionEffect(e,n)};I.useLayoutEffect=function(e,n){return ge.current.useLayoutEffect(e,n)};I.useMemo=function(e,n){return ge.current.useMemo(e,n)};I.useReducer=function(e,n,t){return ge.current.useReducer(e,n,t)};I.useRef=function(e){return ge.current.useRef(e)};I.useState=function(e){return ge.current.useState(e)};I.useSyncExternalStore=function(e,n,t){return ge.current.useSyncExternalStore(e,n,t)};I.useTransition=function(){return ge.current.useTransition()};I.version=\"18.3.1\";ia.exports=I;var E=ia.exports;const $c=Nc(E);/**\n * @license React\n * react-jsx-runtime.production.min.js\n *\n * Copyright (c) Facebook, Inc. and its affiliates.\n *\n * This source code is licensed under the MIT license found in the\n * LICENSE file in the root directory of this source tree.\n */var Vc=E,Wc=Symbol.for(\"react.element\"),Hc=Symbol.for(\"react.fragment\"),Bc=Object.prototype.hasOwnProperty,Qc=Vc.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,Kc={key:!0,ref:!0,__self:!0,__source:!0};function ma(e,n,t){var r,l={},s=null,o=null;t!==void 0&&(s=\"\"+t),n.key!==void 0&&(s=\"\"+n.key),n.ref!==void 0&&(o=n.ref);for(r in n)Bc.call(n,r)&&!Kc.hasOwnProperty(r)&&(l[r]=n[r]);if(e&&e.defaultProps)for(r in n=e.defaultProps,n)l[r]===void 0&&(l[r]=n[r]);return{$$typeof:Wc,type:e,key:s,ref:o,props:l,_owner:Qc.current}}hl.Fragment=Hc;hl.jsx=ma;hl.jsxs=ma;sa.exports=hl;var i=sa.exports,ls={},va={exports:{}},ze={},ga={exports:{}},ya={};/**\n * @license React\n * scheduler.production.min.js\n *\n * Copyright (c) Facebook, Inc. and its affiliates.\n *\n * This source code is licensed under the MIT license found in the\n * LICENSE file in the root directory of this source tree.\n */(function(e){function n(N,L){var O=N.length;N.push(L);e:for(;0<O;){var G=O-1>>>1,ee=N[G];if(0<l(ee,L))N[G]=L,N[O]=ee,O=G;else break e}}function t(N){return N.length===0?null:N[0]}function r(N){if(N.length===0)return null;var L=N[0],O=N.pop();if(O!==L){N[0]=O;e:for(var G=0,ee=N.length,Kn=ee>>>1;G<Kn;){var Ye=2*(G+1)-1,Yn=N[Ye],Ge=Ye+1,Gn=N[Ge];if(0>l(Yn,O))Ge<ee&&0>l(Gn,Yn)?(N[G]=Gn,N[Ge]=O,G=Ge):(N[G]=Yn,N[Ye]=O,G=Ye);else if(Ge<ee&&0>l(Gn,O))N[G]=Gn,N[Ge]=O,G=Ge;else break e}}return L}function l(N,L){var O=N.sortIndex-L.sortIndex;return O!==0?O:N.id-L.id}if(typeof performance==\"object\"&&typeof performance.now==\"function\"){var s=performance;e.unstable_now=function(){return s.now()}}else{var o=Date,a=o.now();e.unstable_now=function(){return o.now()-a}}var c=[],p=[],v=1,m=null,h=3,y=!1,x=!1,k=!1,M=typeof setTimeout==\"function\"?setTimeout:null,d=typeof clearTimeout==\"function\"?clearTimeout:null,u=typeof setImmediate<\"u\"?setImmediate:null;typeof navigator<\"u\"&&navigator.scheduling!==void 0&&navigator.scheduling.isInputPending!==void 0&&navigator.scheduling.isInputPending.bind(navigator.scheduling);function f(N){for(var L=t(p);L!==null;){if(L.callback===null)r(p);else if(L.startTime<=N)r(p),L.sortIndex=L.expirationTime,n(c,L);else break;L=t(p)}}function _(N){if(k=!1,f(N),!x)if(t(c)!==null)x=!0,Ue(w);else{var L=t(p);L!==null&&A(_,L.startTime-N)}}function w(N,L){x=!1,k&&(k=!1,d(j),j=-1),y=!0;var O=h;try{for(f(L),m=t(c);m!==null&&(!(m.expirationTime>L)||N&&!D());){var G=m.callback;if(typeof G==\"function\"){m.callback=null,h=m.priorityLevel;var ee=G(m.expirationTime<=L);L=e.unstable_now(),typeof ee==\"function\"?m.callback=ee:m===t(c)&&r(c),f(L)}else r(c);m=t(c)}if(m!==null)var Kn=!0;else{var Ye=t(p);Ye!==null&&A(_,Ye.startTime-L),Kn=!1}return Kn}finally{m=null,h=O,y=!1}}var C=!1,g=null,j=-1,$=5,z=-1;function D(){return!(e.unstable_now()-z<$)}function Re(){if(g!==null){var N=e.unstable_now();z=N;var L=!0;try{L=g(!0,N)}finally{L?_e():(C=!1,g=null)}}else C=!1}var _e;if(typeof u==\"function\")_e=function(){u(Re)};else if(typeof MessageChannel<\"u\"){var dn=new MessageChannel,oe=dn.port2;dn.port1.onmessage=Re,_e=function(){oe.postMessage(null)}}else _e=function(){M(Re,0)};function Ue(N){g=N,C||(C=!0,_e())}function A(N,L){j=M(function(){N(e.unstable_now())},L)}e.unstable_IdlePriority=5,e.unstable_ImmediatePriority=1,e.unstable_LowPriority=4,e.unstable_NormalPriority=3,e.unstable_Profiling=null,e.unstable_UserBlockingPriority=2,e.unstable_cancelCallback=function(N){N.callback=null},e.unstable_continueExecution=function(){x||y||(x=!0,Ue(w))},e.unstable_forceFrameRate=function(N){0>N||125<N?console.error(\"forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported\"):$=0<N?Math.floor(1e3/N):5},e.unstable_getCurrentPriorityLevel=function(){return h},e.unstable_getFirstCallbackNode=function(){return t(c)},e.unstable_next=function(N){switch(h){case 1:case 2:case 3:var L=3;break;default:L=h}var O=h;h=L;try{return N()}finally{h=O}},e.unstable_pauseExecution=function(){},e.unstable_requestPaint=function(){},e.unstable_runWithPriority=function(N,L){switch(N){case 1:case 2:case 3:case 4:case 5:break;default:N=3}var O=h;h=N;try{return L()}finally{h=O}},e.unstable_scheduleCallback=function(N,L,O){var G=e.unstable_now();switch(typeof O==\"object\"&&O!==null?(O=O.delay,O=typeof O==\"number\"&&0<O?G+O:G):O=G,N){case 1:var ee=-1;break;case 2:ee=250;break;case 5:ee=1073741823;break;case 4:ee=1e4;break;default:ee=5e3}return ee=O+ee,N={id:v++,callback:L,priorityLevel:N,startTime:O,expirationTime:ee,sortIndex:-1},O>G?(N.sortIndex=O,n(p,N),t(c)===null&&N===t(p)&&(k?(d(j),j=-1):k=!0,A(_,O-G))):(N.sortIndex=ee,n(c,N),x||y||(x=!0,Ue(w))),N},e.unstable_shouldYield=D,e.unstable_wrapCallback=function(N){var L=h;return function(){var O=h;h=L;try{return N.apply(this,arguments)}finally{h=O}}}})(ya);ga.exports=ya;var Yc=ga.exports;/**\n * @license React\n * react-dom.production.min.js\n *\n * Copyright (c) Facebook, Inc. and its affiliates.\n *\n * This source code is licensed under the MIT license found in the\n * LICENSE file in the root directory of this source tree.\n */var Gc=E,Te=Yc;function S(e){for(var n=\"https://reactjs.org/docs/error-decoder.html?invariant=\"+e,t=1;t<arguments.length;t++)n+=\"&args[]=\"+encodeURIComponent(arguments[t]);return\"Minified React error #\"+e+\"; visit \"+n+\" for the full message or use the non-minified dev environment for full errors and additional helpful warnings.\"}var _a=new Set,Qt={};function Bn(e,n){ht(e,n),ht(e+\"Capture\",n)}function ht(e,n){for(Qt[e]=n,e=0;e<n.length;e++)_a.add(n[e])}var sn=!(typeof window>\"u\"||typeof window.document>\"u\"||typeof window.document.createElement>\"u\"),ss=Object.prototype.hasOwnProperty,Xc=/^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$/,Zi={},Ji={};function Zc(e){return ss.call(Ji,e)?!0:ss.call(Zi,e)?!1:Xc.test(e)?Ji[e]=!0:(Zi[e]=!0,!1)}function Jc(e,n,t,r){if(t!==null&&t.type===0)return!1;switch(typeof n){case\"function\":case\"symbol\":return!0;case\"boolean\":return r?!1:t!==null?!t.acceptsBooleans:(e=e.toLowerCase().slice(0,5),e!==\"data-\"&&e!==\"aria-\");default:return!1}}function qc(e,n,t,r){if(n===null||typeof n>\"u\"||Jc(e,n,t,r))return!0;if(r)return!1;if(t!==null)switch(t.type){case 3:return!n;case 4:return n===!1;case 5:return isNaN(n);case 6:return isNaN(n)||1>n}return!1}function ye(e,n,t,r,l,s,o){this.acceptsBooleans=n===2||n===3||n===4,this.attributeName=r,this.attributeNamespace=l,this.mustUseProperty=t,this.propertyName=e,this.type=n,this.sanitizeURL=s,this.removeEmptyString=o}var ce={};\"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style\".split(\" \").forEach(function(e){ce[e]=new ye(e,0,!1,e,null,!1,!1)});[[\"acceptCharset\",\"accept-charset\"],[\"className\",\"class\"],[\"htmlFor\",\"for\"],[\"httpEquiv\",\"http-equiv\"]].forEach(function(e){var n=e[0];ce[n]=new ye(n,1,!1,e[1],null,!1,!1)});[\"contentEditable\",\"draggable\",\"spellCheck\",\"value\"].forEach(function(e){ce[e]=new ye(e,2,!1,e.toLowerCase(),null,!1,!1)});[\"autoReverse\",\"externalResourcesRequired\",\"focusable\",\"preserveAlpha\"].forEach(function(e){ce[e]=new ye(e,2,!1,e,null,!1,!1)});\"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope\".split(\" \").forEach(function(e){ce[e]=new ye(e,3,!1,e.toLowerCase(),null,!1,!1)});[\"checked\",\"multiple\",\"muted\",\"selected\"].forEach(function(e){ce[e]=new ye(e,3,!0,e,null,!1,!1)});[\"capture\",\"download\"].forEach(function(e){ce[e]=new ye(e,4,!1,e,null,!1,!1)});[\"cols\",\"rows\",\"size\",\"span\"].forEach(function(e){ce[e]=new ye(e,6,!1,e,null,!1,!1)});[\"rowSpan\",\"start\"].forEach(function(e){ce[e]=new ye(e,5,!1,e.toLowerCase(),null,!1,!1)});var ti=/[\\-:]([a-z])/g;function ri(e){return e[1].toUpperCase()}\"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height\".split(\" \").forEach(function(e){var n=e.replace(ti,ri);ce[n]=new ye(n,1,!1,e,null,!1,!1)});\"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type\".split(\" \").forEach(function(e){var n=e.replace(ti,ri);ce[n]=new ye(n,1,!1,e,\"http://www.w3.org/1999/xlink\",!1,!1)});[\"xml:base\",\"xml:lang\",\"xml:space\"].forEach(function(e){var n=e.replace(ti,ri);ce[n]=new ye(n,1,!1,e,\"http://www.w3.org/XML/1998/namespace\",!1,!1)});[\"tabIndex\",\"crossOrigin\"].forEach(function(e){ce[e]=new ye(e,1,!1,e.toLowerCase(),null,!1,!1)});ce.xlinkHref=new ye(\"xlinkHref\",1,!1,\"xlink:href\",\"http://www.w3.org/1999/xlink\",!0,!1);[\"src\",\"href\",\"action\",\"formAction\"].forEach(function(e){ce[e]=new ye(e,1,!1,e.toLowerCase(),null,!0,!0)});function li(e,n,t,r){var l=ce.hasOwnProperty(n)?ce[n]:null;(l!==null?l.type!==0:r||!(2<n.length)||n[0]!==\"o\"&&n[0]!==\"O\"||n[1]!==\"n\"&&n[1]!==\"N\")&&(qc(n,t,l,r)&&(t=null),r||l===null?Zc(n)&&(t===null?e.removeAttribute(n):e.setAttribute(n,\"\"+t)):l.mustUseProperty?e[l.propertyName]=t===null?l.type===3?!1:\"\":t:(n=l.attributeName,r=l.attributeNamespace,t===null?e.removeAttribute(n):(l=l.type,t=l===3||l===4&&t===!0?\"\":\"\"+t,r?e.setAttributeNS(r,n,t):e.setAttribute(n,t))))}var cn=Gc.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,vr=Symbol.for(\"react.element\"),Zn=Symbol.for(\"react.portal\"),Jn=Symbol.for(\"react.fragment\"),si=Symbol.for(\"react.strict_mode\"),is=Symbol.for(\"react.profiler\"),xa=Symbol.for(\"react.provider\"),ka=Symbol.for(\"react.context\"),ii=Symbol.for(\"react.forward_ref\"),os=Symbol.for(\"react.suspense\"),as=Symbol.for(\"react.suspense_list\"),oi=Symbol.for(\"react.memo\"),pn=Symbol.for(\"react.lazy\"),wa=Symbol.for(\"react.offscreen\"),qi=Symbol.iterator;function Nt(e){return e===null||typeof e!=\"object\"?null:(e=qi&&e[qi]||e[\"@@iterator\"],typeof e==\"function\"?e:null)}var J=Object.assign,Ll;function Rt(e){if(Ll===void 0)try{throw Error()}catch(t){var n=t.stack.trim().match(/\\n( *(at )?)/);Ll=n&&n[1]||\"\"}return`\n`+Ll+e}var Rl=!1;function Ml(e,n){if(!e||Rl)return\"\";Rl=!0;var t=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{if(n)if(n=function(){throw Error()},Object.defineProperty(n.prototype,\"props\",{set:function(){throw Error()}}),typeof Reflect==\"object\"&&Reflect.construct){try{Reflect.construct(n,[])}catch(p){var r=p}Reflect.construct(e,[],n)}else{try{n.call()}catch(p){r=p}e.call(n.prototype)}else{try{throw Error()}catch(p){r=p}e()}}catch(p){if(p&&r&&typeof p.stack==\"string\"){for(var l=p.stack.split(`\n`),s=r.stack.split(`\n`),o=l.length-1,a=s.length-1;1<=o&&0<=a&&l[o]!==s[a];)a--;for(;1<=o&&0<=a;o--,a--)if(l[o]!==s[a]){if(o!==1||a!==1)do if(o--,a--,0>a||l[o]!==s[a]){var c=`\n`+l[o].replace(\" at new \",\" at \");return e.displayName&&c.includes(\"<anonymous>\")&&(c=c.replace(\"<anonymous>\",e.displayName)),c}while(1<=o&&0<=a);break}}}finally{Rl=!1,Error.prepareStackTrace=t}return(e=e?e.displayName||e.name:\"\")?Rt(e):\"\"}function bc(e){switch(e.tag){case 5:return Rt(e.type);case 16:return Rt(\"Lazy\");case 13:return Rt(\"Suspense\");case 19:return Rt(\"SuspenseList\");case 0:case 2:case 15:return e=Ml(e.type,!1),e;case 11:return e=Ml(e.type.render,!1),e;case 1:return e=Ml(e.type,!0),e;default:return\"\"}}function us(e){if(e==null)return null;if(typeof e==\"function\")return e.displayName||e.name||null;if(typeof e==\"string\")return e;switch(e){case Jn:return\"Fragment\";case Zn:return\"Portal\";case is:return\"Profiler\";case si:return\"StrictMode\";case os:return\"Suspense\";case as:return\"SuspenseList\"}if(typeof e==\"object\")switch(e.$$typeof){case ka:return(e.displayName||\"Context\")+\".Consumer\";case xa:return(e._context.displayName||\"Context\")+\".Provider\";case ii:var n=e.render;return e=e.displayName,e||(e=n.displayName||n.name||\"\",e=e!==\"\"?\"ForwardRef(\"+e+\")\":\"ForwardRef\"),e;case oi:return n=e.displayName||null,n!==null?n:us(e.type)||\"Memo\";case pn:n=e._payload,e=e._init;try{return us(e(n))}catch{}}return null}function ed(e){var n=e.type;switch(e.tag){case 24:return\"Cache\";case 9:return(n.displayName||\"Context\")+\".Consumer\";case 10:return(n._context.displayName||\"Context\")+\".Provider\";case 18:return\"DehydratedFragment\";case 11:return e=n.render,e=e.displayName||e.name||\"\",n.displayName||(e!==\"\"?\"ForwardRef(\"+e+\")\":\"ForwardRef\");case 7:return\"Fragment\";case 5:return n;case 4:return\"Portal\";case 3:return\"Root\";case 6:return\"Text\";case 16:return us(n);case 8:return n===si?\"StrictMode\":\"Mode\";case 22:return\"Offscreen\";case 12:return\"Profiler\";case 21:return\"Scope\";case 13:return\"Suspense\";case 19:return\"SuspenseList\";case 25:return\"TracingMarker\";case 1:case 0:case 17:case 2:case 14:case 15:if(typeof n==\"function\")return n.displayName||n.name||null;if(typeof n==\"string\")return n}return null}function En(e){switch(typeof e){case\"boolean\":case\"number\":case\"string\":case\"undefined\":return e;case\"object\":return e;default:return\"\"}}function Sa(e){var n=e.type;return(e=e.nodeName)&&e.toLowerCase()===\"input\"&&(n===\"checkbox\"||n===\"radio\")}function nd(e){var n=Sa(e)?\"checked\":\"value\",t=Object.getOwnPropertyDescriptor(e.constructor.prototype,n),r=\"\"+e[n];if(!e.hasOwnProperty(n)&&typeof t<\"u\"&&typeof t.get==\"function\"&&typeof t.set==\"function\"){var l=t.get,s=t.set;return Object.defineProperty(e,n,{configurable:!0,get:function(){return l.call(this)},set:function(o){r=\"\"+o,s.call(this,o)}}),Object.defineProperty(e,n,{enumerable:t.enumerable}),{getValue:function(){return r},setValue:function(o){r=\"\"+o},stopTracking:function(){e._valueTracker=null,delete e[n]}}}}function gr(e){e._valueTracker||(e._valueTracker=nd(e))}function Na(e){if(!e)return!1;var n=e._valueTracker;if(!n)return!0;var t=n.getValue(),r=\"\";return e&&(r=Sa(e)?e.checked?\"true\":\"false\":e.value),e=r,e!==t?(n.setValue(e),!0):!1}function Br(e){if(e=e||(typeof document<\"u\"?document:void 0),typeof e>\"u\")return null;try{return e.activeElement||e.body}catch{return e.body}}function cs(e,n){var t=n.checked;return J({},n,{defaultChecked:void 0,defaultValue:void 0,value:void 0,checked:t??e._wrapperState.initialChecked})}function bi(e,n){var t=n.defaultValue==null?\"\":n.defaultValue,r=n.checked!=null?n.checked:n.defaultChecked;t=En(n.value!=null?n.value:t),e._wrapperState={initialChecked:r,initialValue:t,controlled:n.type===\"checkbox\"||n.type===\"radio\"?n.checked!=null:n.value!=null}}function ja(e,n){n=n.checked,n!=null&&li(e,\"checked\",n,!1)}function ds(e,n){ja(e,n);var t=En(n.value),r=n.type;if(t!=null)r===\"number\"?(t===0&&e.value===\"\"||e.value!=t)&&(e.value=\"\"+t):e.value!==\"\"+t&&(e.value=\"\"+t);else if(r===\"submit\"||r===\"reset\"){e.removeAttribute(\"value\");return}n.hasOwnProperty(\"value\")?fs(e,n.type,t):n.hasOwnProperty(\"defaultValue\")&&fs(e,n.type,En(n.defaultValue)),n.checked==null&&n.defaultChecked!=null&&(e.defaultChecked=!!n.defaultChecked)}function eo(e,n,t){if(n.hasOwnProperty(\"value\")||n.hasOwnProperty(\"defaultValue\")){var r=n.type;if(!(r!==\"submit\"&&r!==\"reset\"||n.value!==void 0&&n.value!==null))return;n=\"\"+e._wrapperState.initialValue,t||n===e.value||(e.value=n),e.defaultValue=n}t=e.name,t!==\"\"&&(e.name=\"\"),e.defaultChecked=!!e._wrapperState.initialChecked,t!==\"\"&&(e.name=t)}function fs(e,n,t){(n!==\"number\"||Br(e.ownerDocument)!==e)&&(t==null?e.defaultValue=\"\"+e._wrapperState.initialValue:e.defaultValue!==\"\"+t&&(e.defaultValue=\"\"+t))}var Mt=Array.isArray;function at(e,n,t,r){if(e=e.options,n){n={};for(var l=0;l<t.length;l++)n[\"$\"+t[l]]=!0;for(t=0;t<e.length;t++)l=n.hasOwnProperty(\"$\"+e[t].value),e[t].selected!==l&&(e[t].selected=l),l&&r&&(e[t].defaultSelected=!0)}else{for(t=\"\"+En(t),n=null,l=0;l<e.length;l++){if(e[l].value===t){e[l].selected=!0,r&&(e[l].defaultSelected=!0);return}n!==null||e[l].disabled||(n=e[l])}n!==null&&(n.selected=!0)}}function ps(e,n){if(n.dangerouslySetInnerHTML!=null)throw Error(S(91));return J({},n,{value:void 0,defaultValue:void 0,children:\"\"+e._wrapperState.initialValue})}function no(e,n){var t=n.value;if(t==null){if(t=n.children,n=n.defaultValue,t!=null){if(n!=null)throw Error(S(92));if(Mt(t)){if(1<t.length)throw Error(S(93));t=t[0]}n=t}n==null&&(n=\"\"),t=n}e._wrapperState={initialValue:En(t)}}function Ca(e,n){var t=En(n.value),r=En(n.defaultValue);t!=null&&(t=\"\"+t,t!==e.value&&(e.value=t),n.defaultValue==null&&e.defaultValue!==t&&(e.defaultValue=t)),r!=null&&(e.defaultValue=\"\"+r)}function to(e){var n=e.textContent;n===e._wrapperState.initialValue&&n!==\"\"&&n!==null&&(e.value=n)}function Ea(e){switch(e){case\"svg\":return\"http://www.w3.org/2000/svg\";case\"math\":return\"http://www.w3.org/1998/Math/MathML\";default:return\"http://www.w3.org/1999/xhtml\"}}function hs(e,n){return e==null||e===\"http://www.w3.org/1999/xhtml\"?Ea(n):e===\"http://www.w3.org/2000/svg\"&&n===\"foreignObject\"?\"http://www.w3.org/1999/xhtml\":e}var yr,Pa=function(e){return typeof MSApp<\"u\"&&MSApp.execUnsafeLocalFunction?function(n,t,r,l){MSApp.execUnsafeLocalFunction(function(){return e(n,t,r,l)})}:e}(function(e,n){if(e.namespaceURI!==\"http://www.w3.org/2000/svg\"||\"innerHTML\"in e)e.innerHTML=n;else{for(yr=yr||document.createElement(\"div\"),yr.innerHTML=\"<svg>\"+n.valueOf().toString()+\"</svg>\",n=yr.firstChild;e.firstChild;)e.removeChild(e.firstChild);for(;n.firstChild;)e.appendChild(n.firstChild)}});function Kt(e,n){if(n){var t=e.firstChild;if(t&&t===e.lastChild&&t.nodeType===3){t.nodeValue=n;return}}e.textContent=n}var Dt={animationIterationCount:!0,aspectRatio:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridArea:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},td=[\"Webkit\",\"ms\",\"Moz\",\"O\"];Object.keys(Dt).forEach(function(e){td.forEach(function(n){n=n+e.charAt(0).toUpperCase()+e.substring(1),Dt[n]=Dt[e]})});function Ta(e,n,t){return n==null||typeof n==\"boolean\"||n===\"\"?\"\":t||typeof n!=\"number\"||n===0||Dt.hasOwnProperty(e)&&Dt[e]?(\"\"+n).trim():n+\"px\"}function za(e,n){e=e.style;for(var t in n)if(n.hasOwnProperty(t)){var r=t.indexOf(\"--\")===0,l=Ta(t,n[t],r);t===\"float\"&&(t=\"cssFloat\"),r?e.setProperty(t,l):e[t]=l}}var rd=J({menuitem:!0},{area:!0,base:!0,br:!0,col:!0,embed:!0,hr:!0,img:!0,input:!0,keygen:!0,link:!0,meta:!0,param:!0,source:!0,track:!0,wbr:!0});function ms(e,n){if(n){if(rd[e]&&(n.children!=null||n.dangerouslySetInnerHTML!=null))throw Error(S(137,e));if(n.dangerouslySetInnerHTML!=null){if(n.children!=null)throw Error(S(60));if(typeof n.dangerouslySetInnerHTML!=\"object\"||!(\"__html\"in n.dangerouslySetInnerHTML))throw Error(S(61))}if(n.style!=null&&typeof n.style!=\"object\")throw Error(S(62))}}function vs(e,n){if(e.indexOf(\"-\")===-1)return typeof n.is==\"string\";switch(e){case\"annotation-xml\":case\"color-profile\":case\"font-face\":case\"font-face-src\":case\"font-face-uri\":case\"font-face-format\":case\"font-face-name\":case\"missing-glyph\":return!1;default:return!0}}var gs=null;function ai(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var ys=null,ut=null,ct=null;function ro(e){if(e=dr(e)){if(typeof ys!=\"function\")throw Error(S(280));var n=e.stateNode;n&&(n=_l(n),ys(e.stateNode,e.type,n))}}function La(e){ut?ct?ct.push(e):ct=[e]:ut=e}function Ra(){if(ut){var e=ut,n=ct;if(ct=ut=null,ro(e),n)for(e=0;e<n.length;e++)ro(n[e])}}function Ma(e,n){return e(n)}function Oa(){}var Ol=!1;function Ia(e,n,t){if(Ol)return e(n,t);Ol=!0;try{return Ma(e,n,t)}finally{Ol=!1,(ut!==null||ct!==null)&&(Oa(),Ra())}}function Yt(e,n){var t=e.stateNode;if(t===null)return null;var r=_l(t);if(r===null)return null;t=r[n];e:switch(n){case\"onClick\":case\"onClickCapture\":case\"onDoubleClick\":case\"onDoubleClickCapture\":case\"onMouseDown\":case\"onMouseDownCapture\":case\"onMouseMove\":case\"onMouseMoveCapture\":case\"onMouseUp\":case\"onMouseUpCapture\":case\"onMouseEnter\":(r=!r.disabled)||(e=e.type,r=!(e===\"button\"||e===\"input\"||e===\"select\"||e===\"textarea\")),e=!r;break e;default:e=!1}if(e)return null;if(t&&typeof t!=\"function\")throw Error(S(231,n,typeof t));return t}var _s=!1;if(sn)try{var jt={};Object.defineProperty(jt,\"passive\",{get:function(){_s=!0}}),window.addEventListener(\"test\",jt,jt),window.removeEventListener(\"test\",jt,jt)}catch{_s=!1}function ld(e,n,t,r,l,s,o,a,c){var p=Array.prototype.slice.call(arguments,3);try{n.apply(t,p)}catch(v){this.onError(v)}}var Ft=!1,Qr=null,Kr=!1,xs=null,sd={onError:function(e){Ft=!0,Qr=e}};function id(e,n,t,r,l,s,o,a,c){Ft=!1,Qr=null,ld.apply(sd,arguments)}function od(e,n,t,r,l,s,o,a,c){if(id.apply(this,arguments),Ft){if(Ft){var p=Qr;Ft=!1,Qr=null}else throw Error(S(198));Kr||(Kr=!0,xs=p)}}function Qn(e){var n=e,t=e;if(e.alternate)for(;n.return;)n=n.return;else{e=n;do n=e,n.flags&4098&&(t=n.return),e=n.return;while(e)}return n.tag===3?t:null}function Da(e){if(e.tag===13){var n=e.memoizedState;if(n===null&&(e=e.alternate,e!==null&&(n=e.memoizedState)),n!==null)return n.dehydrated}return null}function lo(e){if(Qn(e)!==e)throw Error(S(188))}function ad(e){var n=e.alternate;if(!n){if(n=Qn(e),n===null)throw Error(S(188));return n!==e?null:e}for(var t=e,r=n;;){var l=t.return;if(l===null)break;var s=l.alternate;if(s===null){if(r=l.return,r!==null){t=r;continue}break}if(l.child===s.child){for(s=l.child;s;){if(s===t)return lo(l),e;if(s===r)return lo(l),n;s=s.sibling}throw Error(S(188))}if(t.return!==r.return)t=l,r=s;else{for(var o=!1,a=l.child;a;){if(a===t){o=!0,t=l,r=s;break}if(a===r){o=!0,r=l,t=s;break}a=a.sibling}if(!o){for(a=s.child;a;){if(a===t){o=!0,t=s,r=l;break}if(a===r){o=!0,r=s,t=l;break}a=a.sibling}if(!o)throw Error(S(189))}}if(t.alternate!==r)throw Error(S(190))}if(t.tag!==3)throw Error(S(188));return t.stateNode.current===t?e:n}function Fa(e){return e=ad(e),e!==null?Aa(e):null}function Aa(e){if(e.tag===5||e.tag===6)return e;for(e=e.child;e!==null;){var n=Aa(e);if(n!==null)return n;e=e.sibling}return null}var Ua=Te.unstable_scheduleCallback,so=Te.unstable_cancelCallback,ud=Te.unstable_shouldYield,cd=Te.unstable_requestPaint,b=Te.unstable_now,dd=Te.unstable_getCurrentPriorityLevel,ui=Te.unstable_ImmediatePriority,$a=Te.unstable_UserBlockingPriority,Yr=Te.unstable_NormalPriority,fd=Te.unstable_LowPriority,Va=Te.unstable_IdlePriority,ml=null,qe=null;function pd(e){if(qe&&typeof qe.onCommitFiberRoot==\"function\")try{qe.onCommitFiberRoot(ml,e,void 0,(e.current.flags&128)===128)}catch{}}var Be=Math.clz32?Math.clz32:vd,hd=Math.log,md=Math.LN2;function vd(e){return e>>>=0,e===0?32:31-(hd(e)/md|0)|0}var _r=64,xr=4194304;function Ot(e){switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return e&4194240;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return e&130023424;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 1073741824;default:return e}}function Gr(e,n){var t=e.pendingLanes;if(t===0)return 0;var r=0,l=e.suspendedLanes,s=e.pingedLanes,o=t&268435455;if(o!==0){var a=o&~l;a!==0?r=Ot(a):(s&=o,s!==0&&(r=Ot(s)))}else o=t&~l,o!==0?r=Ot(o):s!==0&&(r=Ot(s));if(r===0)return 0;if(n!==0&&n!==r&&!(n&l)&&(l=r&-r,s=n&-n,l>=s||l===16&&(s&4194240)!==0))return n;if(r&4&&(r|=t&16),n=e.entangledLanes,n!==0)for(e=e.entanglements,n&=r;0<n;)t=31-Be(n),l=1<<t,r|=e[t],n&=~l;return r}function gd(e,n){switch(e){case 1:case 2:case 4:return n+250;case 8:case 16:case 32:case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return n+5e3;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return-1;case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function yd(e,n){for(var t=e.suspendedLanes,r=e.pingedLanes,l=e.expirationTimes,s=e.pendingLanes;0<s;){var o=31-Be(s),a=1<<o,c=l[o];c===-1?(!(a&t)||a&r)&&(l[o]=gd(a,n)):c<=n&&(e.expiredLanes|=a),s&=~a}}function ks(e){return e=e.pendingLanes&-1073741825,e!==0?e:e&1073741824?1073741824:0}function Wa(){var e=_r;return _r<<=1,!(_r&4194240)&&(_r=64),e}function Il(e){for(var n=[],t=0;31>t;t++)n.push(e);return n}function ur(e,n,t){e.pendingLanes|=n,n!==536870912&&(e.suspendedLanes=0,e.pingedLanes=0),e=e.eventTimes,n=31-Be(n),e[n]=t}function _d(e,n){var t=e.pendingLanes&~n;e.pendingLanes=n,e.suspendedLanes=0,e.pingedLanes=0,e.expiredLanes&=n,e.mutableReadLanes&=n,e.entangledLanes&=n,n=e.entanglements;var r=e.eventTimes;for(e=e.expirationTimes;0<t;){var l=31-Be(t),s=1<<l;n[l]=0,r[l]=-1,e[l]=-1,t&=~s}}function ci(e,n){var t=e.entangledLanes|=n;for(e=e.entanglements;t;){var r=31-Be(t),l=1<<r;l&n|e[r]&n&&(e[r]|=n),t&=~l}}var V=0;function Ha(e){return e&=-e,1<e?4<e?e&268435455?16:536870912:4:1}var Ba,di,Qa,Ka,Ya,ws=!1,kr=[],_n=null,xn=null,kn=null,Gt=new Map,Xt=new Map,mn=[],xd=\"mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit\".split(\" \");function io(e,n){switch(e){case\"focusin\":case\"focusout\":_n=null;break;case\"dragenter\":case\"dragleave\":xn=null;break;case\"mouseover\":case\"mouseout\":kn=null;break;case\"pointerover\":case\"pointerout\":Gt.delete(n.pointerId);break;case\"gotpointercapture\":case\"lostpointercapture\":Xt.delete(n.pointerId)}}function Ct(e,n,t,r,l,s){return e===null||e.nativeEvent!==s?(e={blockedOn:n,domEventName:t,eventSystemFlags:r,nativeEvent:s,targetContainers:[l]},n!==null&&(n=dr(n),n!==null&&di(n)),e):(e.eventSystemFlags|=r,n=e.targetContainers,l!==null&&n.indexOf(l)===-1&&n.push(l),e)}function kd(e,n,t,r,l){switch(n){case\"focusin\":return _n=Ct(_n,e,n,t,r,l),!0;case\"dragenter\":return xn=Ct(xn,e,n,t,r,l),!0;case\"mouseover\":return kn=Ct(kn,e,n,t,r,l),!0;case\"pointerover\":var s=l.pointerId;return Gt.set(s,Ct(Gt.get(s)||null,e,n,t,r,l)),!0;case\"gotpointercapture\":return s=l.pointerId,Xt.set(s,Ct(Xt.get(s)||null,e,n,t,r,l)),!0}return!1}function Ga(e){var n=On(e.target);if(n!==null){var t=Qn(n);if(t!==null){if(n=t.tag,n===13){if(n=Da(t),n!==null){e.blockedOn=n,Ya(e.priority,function(){Qa(t)});return}}else if(n===3&&t.stateNode.current.memoizedState.isDehydrated){e.blockedOn=t.tag===3?t.stateNode.containerInfo:null;return}}}e.blockedOn=null}function Or(e){if(e.blockedOn!==null)return!1;for(var n=e.targetContainers;0<n.length;){var t=Ss(e.domEventName,e.eventSystemFlags,n[0],e.nativeEvent);if(t===null){t=e.nativeEvent;var r=new t.constructor(t.type,t);gs=r,t.target.dispatchEvent(r),gs=null}else return n=dr(t),n!==null&&di(n),e.blockedOn=t,!1;n.shift()}return!0}function oo(e,n,t){Or(e)&&t.delete(n)}function wd(){ws=!1,_n!==null&&Or(_n)&&(_n=null),xn!==null&&Or(xn)&&(xn=null),kn!==null&&Or(kn)&&(kn=null),Gt.forEach(oo),Xt.forEach(oo)}function Et(e,n){e.blockedOn===n&&(e.blockedOn=null,ws||(ws=!0,Te.unstable_scheduleCallback(Te.unstable_NormalPriority,wd)))}function Zt(e){function n(l){return Et(l,e)}if(0<kr.length){Et(kr[0],e);for(var t=1;t<kr.length;t++){var r=kr[t];r.blockedOn===e&&(r.blockedOn=null)}}for(_n!==null&&Et(_n,e),xn!==null&&Et(xn,e),kn!==null&&Et(kn,e),Gt.forEach(n),Xt.forEach(n),t=0;t<mn.length;t++)r=mn[t],r.blockedOn===e&&(r.blockedOn=null);for(;0<mn.length&&(t=mn[0],t.blockedOn===null);)Ga(t),t.blockedOn===null&&mn.shift()}var dt=cn.ReactCurrentBatchConfig,Xr=!0;function Sd(e,n,t,r){var l=V,s=dt.transition;dt.transition=null;try{V=1,fi(e,n,t,r)}finally{V=l,dt.transition=s}}function Nd(e,n,t,r){var l=V,s=dt.transition;dt.transition=null;try{V=4,fi(e,n,t,r)}finally{V=l,dt.transition=s}}function fi(e,n,t,r){if(Xr){var l=Ss(e,n,t,r);if(l===null)Ql(e,n,r,Zr,t),io(e,r);else if(kd(l,e,n,t,r))r.stopPropagation();else if(io(e,r),n&4&&-1<xd.indexOf(e)){for(;l!==null;){var s=dr(l);if(s!==null&&Ba(s),s=Ss(e,n,t,r),s===null&&Ql(e,n,r,Zr,t),s===l)break;l=s}l!==null&&r.stopPropagation()}else Ql(e,n,r,null,t)}}var Zr=null;function Ss(e,n,t,r){if(Zr=null,e=ai(r),e=On(e),e!==null)if(n=Qn(e),n===null)e=null;else if(t=n.tag,t===13){if(e=Da(n),e!==null)return e;e=null}else if(t===3){if(n.stateNode.current.memoizedState.isDehydrated)return n.tag===3?n.stateNode.containerInfo:null;e=null}else n!==e&&(e=null);return Zr=e,null}function Xa(e){switch(e){case\"cancel\":case\"click\":case\"close\":case\"contextmenu\":case\"copy\":case\"cut\":case\"auxclick\":case\"dblclick\":case\"dragend\":case\"dragstart\":case\"drop\":case\"focusin\":case\"focusout\":case\"input\":case\"invalid\":case\"keydown\":case\"keypress\":case\"keyup\":case\"mousedown\":case\"mouseup\":case\"paste\":case\"pause\":case\"play\":case\"pointercancel\":case\"pointerdown\":case\"pointerup\":case\"ratechange\":case\"reset\":case\"resize\":case\"seeked\":case\"submit\":case\"touchcancel\":case\"touchend\":case\"touchstart\":case\"volumechange\":case\"change\":case\"selectionchange\":case\"textInput\":case\"compositionstart\":case\"compositionend\":case\"compositionupdate\":case\"beforeblur\":case\"afterblur\":case\"beforeinput\":case\"blur\":case\"fullscreenchange\":case\"focus\":case\"hashchange\":case\"popstate\":case\"select\":case\"selectstart\":return 1;case\"drag\":case\"dragenter\":case\"dragexit\":case\"dragleave\":case\"dragover\":case\"mousemove\":case\"mouseout\":case\"mouseover\":case\"pointermove\":case\"pointerout\":case\"pointerover\":case\"scroll\":case\"toggle\":case\"touchmove\":case\"wheel\":case\"mouseenter\":case\"mouseleave\":case\"pointerenter\":case\"pointerleave\":return 4;case\"message\":switch(dd()){case ui:return 1;case $a:return 4;case Yr:case fd:return 16;case Va:return 536870912;default:return 16}default:return 16}}var gn=null,pi=null,Ir=null;function Za(){if(Ir)return Ir;var e,n=pi,t=n.length,r,l=\"value\"in gn?gn.value:gn.textContent,s=l.length;for(e=0;e<t&&n[e]===l[e];e++);var o=t-e;for(r=1;r<=o&&n[t-r]===l[s-r];r++);return Ir=l.slice(e,1<r?1-r:void 0)}function Dr(e){var n=e.keyCode;return\"charCode\"in e?(e=e.charCode,e===0&&n===13&&(e=13)):e=n,e===10&&(e=13),32<=e||e===13?e:0}function wr(){return!0}function ao(){return!1}function Le(e){function n(t,r,l,s,o){this._reactName=t,this._targetInst=l,this.type=r,this.nativeEvent=s,this.target=o,this.currentTarget=null;for(var a in e)e.hasOwnProperty(a)&&(t=e[a],this[a]=t?t(s):s[a]);return this.isDefaultPrevented=(s.defaultPrevented!=null?s.defaultPrevented:s.returnValue===!1)?wr:ao,this.isPropagationStopped=ao,this}return J(n.prototype,{preventDefault:function(){this.defaultPrevented=!0;var t=this.nativeEvent;t&&(t.preventDefault?t.preventDefault():typeof t.returnValue!=\"unknown\"&&(t.returnValue=!1),this.isDefaultPrevented=wr)},stopPropagation:function(){var t=this.nativeEvent;t&&(t.stopPropagation?t.stopPropagation():typeof t.cancelBubble!=\"unknown\"&&(t.cancelBubble=!0),this.isPropagationStopped=wr)},persist:function(){},isPersistent:wr}),n}var wt={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},hi=Le(wt),cr=J({},wt,{view:0,detail:0}),jd=Le(cr),Dl,Fl,Pt,vl=J({},cr,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:mi,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return\"movementX\"in e?e.movementX:(e!==Pt&&(Pt&&e.type===\"mousemove\"?(Dl=e.screenX-Pt.screenX,Fl=e.screenY-Pt.screenY):Fl=Dl=0,Pt=e),Dl)},movementY:function(e){return\"movementY\"in e?e.movementY:Fl}}),uo=Le(vl),Cd=J({},vl,{dataTransfer:0}),Ed=Le(Cd),Pd=J({},cr,{relatedTarget:0}),Al=Le(Pd),Td=J({},wt,{animationName:0,elapsedTime:0,pseudoElement:0}),zd=Le(Td),Ld=J({},wt,{clipboardData:function(e){return\"clipboardData\"in e?e.clipboardData:window.clipboardData}}),Rd=Le(Ld),Md=J({},wt,{data:0}),co=Le(Md),Od={Esc:\"Escape\",Spacebar:\" \",Left:\"ArrowLeft\",Up:\"ArrowUp\",Right:\"ArrowRight\",Down:\"ArrowDown\",Del:\"Delete\",Win:\"OS\",Menu:\"ContextMenu\",Apps:\"ContextMenu\",Scroll:\"ScrollLock\",MozPrintableKey:\"Unidentified\"},Id={8:\"Backspace\",9:\"Tab\",12:\"Clear\",13:\"Enter\",16:\"Shift\",17:\"Control\",18:\"Alt\",19:\"Pause\",20:\"CapsLock\",27:\"Escape\",32:\" \",33:\"PageUp\",34:\"PageDown\",35:\"End\",36:\"Home\",37:\"ArrowLeft\",38:\"ArrowUp\",39:\"ArrowRight\",40:\"ArrowDown\",45:\"Insert\",46:\"Delete\",112:\"F1\",113:\"F2\",114:\"F3\",115:\"F4\",116:\"F5\",117:\"F6\",118:\"F7\",119:\"F8\",120:\"F9\",121:\"F10\",122:\"F11\",123:\"F12\",144:\"NumLock\",145:\"ScrollLock\",224:\"Meta\"},Dd={Alt:\"altKey\",Control:\"ctrlKey\",Meta:\"metaKey\",Shift:\"shiftKey\"};function Fd(e){var n=this.nativeEvent;return n.getModifierState?n.getModifierState(e):(e=Dd[e])?!!n[e]:!1}function mi(){return Fd}var Ad=J({},cr,{key:function(e){if(e.key){var n=Od[e.key]||e.key;if(n!==\"Unidentified\")return n}return e.type===\"keypress\"?(e=Dr(e),e===13?\"Enter\":String.fromCharCode(e)):e.type===\"keydown\"||e.type===\"keyup\"?Id[e.keyCode]||\"Unidentified\":\"\"},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:mi,charCode:function(e){return e.type===\"keypress\"?Dr(e):0},keyCode:function(e){return e.type===\"keydown\"||e.type===\"keyup\"?e.keyCode:0},which:function(e){return e.type===\"keypress\"?Dr(e):e.type===\"keydown\"||e.type===\"keyup\"?e.keyCode:0}}),Ud=Le(Ad),$d=J({},vl,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),fo=Le($d),Vd=J({},cr,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:mi}),Wd=Le(Vd),Hd=J({},wt,{propertyName:0,elapsedTime:0,pseudoElement:0}),Bd=Le(Hd),Qd=J({},vl,{deltaX:function(e){return\"deltaX\"in e?e.deltaX:\"wheelDeltaX\"in e?-e.wheelDeltaX:0},deltaY:function(e){return\"deltaY\"in e?e.deltaY:\"wheelDeltaY\"in e?-e.wheelDeltaY:\"wheelDelta\"in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),Kd=Le(Qd),Yd=[9,13,27,32],vi=sn&&\"CompositionEvent\"in window,At=null;sn&&\"documentMode\"in document&&(At=document.documentMode);var Gd=sn&&\"TextEvent\"in window&&!At,Ja=sn&&(!vi||At&&8<At&&11>=At),po=\" \",ho=!1;function qa(e,n){switch(e){case\"keyup\":return Yd.indexOf(n.keyCode)!==-1;case\"keydown\":return n.keyCode!==229;case\"keypress\":case\"mousedown\":case\"focusout\":return!0;default:return!1}}function ba(e){return e=e.detail,typeof e==\"object\"&&\"data\"in e?e.data:null}var qn=!1;function Xd(e,n){switch(e){case\"compositionend\":return ba(n);case\"keypress\":return n.which!==32?null:(ho=!0,po);case\"textInput\":return e=n.data,e===po&&ho?null:e;default:return null}}function Zd(e,n){if(qn)return e===\"compositionend\"||!vi&&qa(e,n)?(e=Za(),Ir=pi=gn=null,qn=!1,e):null;switch(e){case\"paste\":return null;case\"keypress\":if(!(n.ctrlKey||n.altKey||n.metaKey)||n.ctrlKey&&n.altKey){if(n.char&&1<n.char.length)return n.char;if(n.which)return String.fromCharCode(n.which)}return null;case\"compositionend\":return Ja&&n.locale!==\"ko\"?null:n.data;default:return null}}var Jd={color:!0,date:!0,datetime:!0,\"datetime-local\":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function mo(e){var n=e&&e.nodeName&&e.nodeName.toLowerCase();return n===\"input\"?!!Jd[e.type]:n===\"textarea\"}function eu(e,n,t,r){La(r),n=Jr(n,\"onChange\"),0<n.length&&(t=new hi(\"onChange\",\"change\",null,t,r),e.push({event:t,listeners:n}))}var Ut=null,Jt=null;function qd(e){du(e,0)}function gl(e){var n=nt(e);if(Na(n))return e}function bd(e,n){if(e===\"change\")return n}var nu=!1;if(sn){var Ul;if(sn){var $l=\"oninput\"in document;if(!$l){var vo=document.createElement(\"div\");vo.setAttribute(\"oninput\",\"return;\"),$l=typeof vo.oninput==\"function\"}Ul=$l}else Ul=!1;nu=Ul&&(!document.documentMode||9<document.documentMode)}function go(){Ut&&(Ut.detachEvent(\"onpropertychange\",tu),Jt=Ut=null)}function tu(e){if(e.propertyName===\"value\"&&gl(Jt)){var n=[];eu(n,Jt,e,ai(e)),Ia(qd,n)}}function ef(e,n,t){e===\"focusin\"?(go(),Ut=n,Jt=t,Ut.attachEvent(\"onpropertychange\",tu)):e===\"focusout\"&&go()}function nf(e){if(e===\"selectionchange\"||e===\"keyup\"||e===\"keydown\")return gl(Jt)}function tf(e,n){if(e===\"click\")return gl(n)}function rf(e,n){if(e===\"input\"||e===\"change\")return gl(n)}function lf(e,n){return e===n&&(e!==0||1/e===1/n)||e!==e&&n!==n}var Ke=typeof Object.is==\"function\"?Object.is:lf;function qt(e,n){if(Ke(e,n))return!0;if(typeof e!=\"object\"||e===null||typeof n!=\"object\"||n===null)return!1;var t=Object.keys(e),r=Object.keys(n);if(t.length!==r.length)return!1;for(r=0;r<t.length;r++){var l=t[r];if(!ss.call(n,l)||!Ke(e[l],n[l]))return!1}return!0}function yo(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function _o(e,n){var t=yo(e);e=0;for(var r;t;){if(t.nodeType===3){if(r=e+t.textContent.length,e<=n&&r>=n)return{node:t,offset:n-e};e=r}e:{for(;t;){if(t.nextSibling){t=t.nextSibling;break e}t=t.parentNode}t=void 0}t=yo(t)}}function ru(e,n){return e&&n?e===n?!0:e&&e.nodeType===3?!1:n&&n.nodeType===3?ru(e,n.parentNode):\"contains\"in e?e.contains(n):e.compareDocumentPosition?!!(e.compareDocumentPosition(n)&16):!1:!1}function lu(){for(var e=window,n=Br();n instanceof e.HTMLIFrameElement;){try{var t=typeof n.contentWindow.location.href==\"string\"}catch{t=!1}if(t)e=n.contentWindow;else break;n=Br(e.document)}return n}function gi(e){var n=e&&e.nodeName&&e.nodeName.toLowerCase();return n&&(n===\"input\"&&(e.type===\"text\"||e.type===\"search\"||e.type===\"tel\"||e.type===\"url\"||e.type===\"password\")||n===\"textarea\"||e.contentEditable===\"true\")}function sf(e){var n=lu(),t=e.focusedElem,r=e.selectionRange;if(n!==t&&t&&t.ownerDocument&&ru(t.ownerDocument.documentElement,t)){if(r!==null&&gi(t)){if(n=r.start,e=r.end,e===void 0&&(e=n),\"selectionStart\"in t)t.selectionStart=n,t.selectionEnd=Math.min(e,t.value.length);else if(e=(n=t.ownerDocument||document)&&n.defaultView||window,e.getSelection){e=e.getSelection();var l=t.textContent.length,s=Math.min(r.start,l);r=r.end===void 0?s:Math.min(r.end,l),!e.extend&&s>r&&(l=r,r=s,s=l),l=_o(t,s);var o=_o(t,r);l&&o&&(e.rangeCount!==1||e.anchorNode!==l.node||e.anchorOffset!==l.offset||e.focusNode!==o.node||e.focusOffset!==o.offset)&&(n=n.createRange(),n.setStart(l.node,l.offset),e.removeAllRanges(),s>r?(e.addRange(n),e.extend(o.node,o.offset)):(n.setEnd(o.node,o.offset),e.addRange(n)))}}for(n=[],e=t;e=e.parentNode;)e.nodeType===1&&n.push({element:e,left:e.scrollLeft,top:e.scrollTop});for(typeof t.focus==\"function\"&&t.focus(),t=0;t<n.length;t++)e=n[t],e.element.scrollLeft=e.left,e.element.scrollTop=e.top}}var of=sn&&\"documentMode\"in document&&11>=document.documentMode,bn=null,Ns=null,$t=null,js=!1;function xo(e,n,t){var r=t.window===t?t.document:t.nodeType===9?t:t.ownerDocument;js||bn==null||bn!==Br(r)||(r=bn,\"selectionStart\"in r&&gi(r)?r={start:r.selectionStart,end:r.selectionEnd}:(r=(r.ownerDocument&&r.ownerDocument.defaultView||window).getSelection(),r={anchorNode:r.anchorNode,anchorOffset:r.anchorOffset,focusNode:r.focusNode,focusOffset:r.focusOffset}),$t&&qt($t,r)||($t=r,r=Jr(Ns,\"onSelect\"),0<r.length&&(n=new hi(\"onSelect\",\"select\",null,n,t),e.push({event:n,listeners:r}),n.target=bn)))}function Sr(e,n){var t={};return t[e.toLowerCase()]=n.toLowerCase(),t[\"Webkit\"+e]=\"webkit\"+n,t[\"Moz\"+e]=\"moz\"+n,t}var et={animationend:Sr(\"Animation\",\"AnimationEnd\"),animationiteration:Sr(\"Animation\",\"AnimationIteration\"),animationstart:Sr(\"Animation\",\"AnimationStart\"),transitionend:Sr(\"Transition\",\"TransitionEnd\")},Vl={},su={};sn&&(su=document.createElement(\"div\").style,\"AnimationEvent\"in window||(delete et.animationend.animation,delete et.animationiteration.animation,delete et.animationstart.animation),\"TransitionEvent\"in window||delete et.transitionend.transition);function yl(e){if(Vl[e])return Vl[e];if(!et[e])return e;var n=et[e],t;for(t in n)if(n.hasOwnProperty(t)&&t in su)return Vl[e]=n[t];return e}var iu=yl(\"animationend\"),ou=yl(\"animationiteration\"),au=yl(\"animationstart\"),uu=yl(\"transitionend\"),cu=new Map,ko=\"abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel\".split(\" \");function Tn(e,n){cu.set(e,n),Bn(n,[e])}for(var Wl=0;Wl<ko.length;Wl++){var Hl=ko[Wl],af=Hl.toLowerCase(),uf=Hl[0].toUpperCase()+Hl.slice(1);Tn(af,\"on\"+uf)}Tn(iu,\"onAnimationEnd\");Tn(ou,\"onAnimationIteration\");Tn(au,\"onAnimationStart\");Tn(\"dblclick\",\"onDoubleClick\");Tn(\"focusin\",\"onFocus\");Tn(\"focusout\",\"onBlur\");Tn(uu,\"onTransitionEnd\");ht(\"onMouseEnter\",[\"mouseout\",\"mouseover\"]);ht(\"onMouseLeave\",[\"mouseout\",\"mouseover\"]);ht(\"onPointerEnter\",[\"pointerout\",\"pointerover\"]);ht(\"onPointerLeave\",[\"pointerout\",\"pointerover\"]);Bn(\"onChange\",\"change click focusin focusout input keydown keyup selectionchange\".split(\" \"));Bn(\"onSelect\",\"focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange\".split(\" \"));Bn(\"onBeforeInput\",[\"compositionend\",\"keypress\",\"textInput\",\"paste\"]);Bn(\"onCompositionEnd\",\"compositionend focusout keydown keypress keyup mousedown\".split(\" \"));Bn(\"onCompositionStart\",\"compositionstart focusout keydown keypress keyup mousedown\".split(\" \"));Bn(\"onCompositionUpdate\",\"compositionupdate focusout keydown keypress keyup mousedown\".split(\" \"));var It=\"abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting\".split(\" \"),cf=new Set(\"cancel close invalid load scroll toggle\".split(\" \").concat(It));function wo(e,n,t){var r=e.type||\"unknown-event\";e.currentTarget=t,od(r,n,void 0,e),e.currentTarget=null}function du(e,n){n=(n&4)!==0;for(var t=0;t<e.length;t++){var r=e[t],l=r.event;r=r.listeners;e:{var s=void 0;if(n)for(var o=r.length-1;0<=o;o--){var a=r[o],c=a.instance,p=a.currentTarget;if(a=a.listener,c!==s&&l.isPropagationStopped())break e;wo(l,a,p),s=c}else for(o=0;o<r.length;o++){if(a=r[o],c=a.instance,p=a.currentTarget,a=a.listener,c!==s&&l.isPropagationStopped())break e;wo(l,a,p),s=c}}}if(Kr)throw e=xs,Kr=!1,xs=null,e}function B(e,n){var t=n[zs];t===void 0&&(t=n[zs]=new Set);var r=e+\"__bubble\";t.has(r)||(fu(n,e,2,!1),t.add(r))}function Bl(e,n,t){var r=0;n&&(r|=4),fu(t,e,r,n)}var Nr=\"_reactListening\"+Math.random().toString(36).slice(2);function bt(e){if(!e[Nr]){e[Nr]=!0,_a.forEach(function(t){t!==\"selectionchange\"&&(cf.has(t)||Bl(t,!1,e),Bl(t,!0,e))});var n=e.nodeType===9?e:e.ownerDocument;n===null||n[Nr]||(n[Nr]=!0,Bl(\"selectionchange\",!1,n))}}function fu(e,n,t,r){switch(Xa(n)){case 1:var l=Sd;break;case 4:l=Nd;break;default:l=fi}t=l.bind(null,n,t,e),l=void 0,!_s||n!==\"touchstart\"&&n!==\"touchmove\"&&n!==\"wheel\"||(l=!0),r?l!==void 0?e.addEventListener(n,t,{capture:!0,passive:l}):e.addEventListener(n,t,!0):l!==void 0?e.addEventListener(n,t,{passive:l}):e.addEventListener(n,t,!1)}function Ql(e,n,t,r,l){var s=r;if(!(n&1)&&!(n&2)&&r!==null)e:for(;;){if(r===null)return;var o=r.tag;if(o===3||o===4){var a=r.stateNode.containerInfo;if(a===l||a.nodeType===8&&a.parentNode===l)break;if(o===4)for(o=r.return;o!==null;){var c=o.tag;if((c===3||c===4)&&(c=o.stateNode.containerInfo,c===l||c.nodeType===8&&c.parentNode===l))return;o=o.return}for(;a!==null;){if(o=On(a),o===null)return;if(c=o.tag,c===5||c===6){r=s=o;continue e}a=a.parentNode}}r=r.return}Ia(function(){var p=s,v=ai(t),m=[];e:{var h=cu.get(e);if(h!==void 0){var y=hi,x=e;switch(e){case\"keypress\":if(Dr(t)===0)break e;case\"keydown\":case\"keyup\":y=Ud;break;case\"focusin\":x=\"focus\",y=Al;break;case\"focusout\":x=\"blur\",y=Al;break;case\"beforeblur\":case\"afterblur\":y=Al;break;case\"click\":if(t.button===2)break e;case\"auxclick\":case\"dblclick\":case\"mousedown\":case\"mousemove\":case\"mouseup\":case\"mouseout\":case\"mouseover\":case\"contextmenu\":y=uo;break;case\"drag\":case\"dragend\":case\"dragenter\":case\"dragexit\":case\"dragleave\":case\"dragover\":case\"dragstart\":case\"drop\":y=Ed;break;case\"touchcancel\":case\"touchend\":case\"touchmove\":case\"touchstart\":y=Wd;break;case iu:case ou:case au:y=zd;break;case uu:y=Bd;break;case\"scroll\":y=jd;break;case\"wheel\":y=Kd;break;case\"copy\":case\"cut\":case\"paste\":y=Rd;break;case\"gotpointercapture\":case\"lostpointercapture\":case\"pointercancel\":case\"pointerdown\":case\"pointermove\":case\"pointerout\":case\"pointerover\":case\"pointerup\":y=fo}var k=(n&4)!==0,M=!k&&e===\"scroll\",d=k?h!==null?h+\"Capture\":null:h;k=[];for(var u=p,f;u!==null;){f=u;var _=f.stateNode;if(f.tag===5&&_!==null&&(f=_,d!==null&&(_=Yt(u,d),_!=null&&k.push(er(u,_,f)))),M)break;u=u.return}0<k.length&&(h=new y(h,x,null,t,v),m.push({event:h,listeners:k}))}}if(!(n&7)){e:{if(h=e===\"mouseover\"||e===\"pointerover\",y=e===\"mouseout\"||e===\"pointerout\",h&&t!==gs&&(x=t.relatedTarget||t.fromElement)&&(On(x)||x[on]))break e;if((y||h)&&(h=v.window===v?v:(h=v.ownerDocument)?h.defaultView||h.parentWindow:window,y?(x=t.relatedTarget||t.toElement,y=p,x=x?On(x):null,x!==null&&(M=Qn(x),x!==M||x.tag!==5&&x.tag!==6)&&(x=null)):(y=null,x=p),y!==x)){if(k=uo,_=\"onMouseLeave\",d=\"onMouseEnter\",u=\"mouse\",(e===\"pointerout\"||e===\"pointerover\")&&(k=fo,_=\"onPointerLeave\",d=\"onPointerEnter\",u=\"pointer\"),M=y==null?h:nt(y),f=x==null?h:nt(x),h=new k(_,u+\"leave\",y,t,v),h.target=M,h.relatedTarget=f,_=null,On(v)===p&&(k=new k(d,u+\"enter\",x,t,v),k.target=f,k.relatedTarget=M,_=k),M=_,y&&x)n:{for(k=y,d=x,u=0,f=k;f;f=Xn(f))u++;for(f=0,_=d;_;_=Xn(_))f++;for(;0<u-f;)k=Xn(k),u--;for(;0<f-u;)d=Xn(d),f--;for(;u--;){if(k===d||d!==null&&k===d.alternate)break n;k=Xn(k),d=Xn(d)}k=null}else k=null;y!==null&&So(m,h,y,k,!1),x!==null&&M!==null&&So(m,M,x,k,!0)}}e:{if(h=p?nt(p):window,y=h.nodeName&&h.nodeName.toLowerCase(),y===\"select\"||y===\"input\"&&h.type===\"file\")var w=bd;else if(mo(h))if(nu)w=rf;else{w=nf;var C=ef}else(y=h.nodeName)&&y.toLowerCase()===\"input\"&&(h.type===\"checkbox\"||h.type===\"radio\")&&(w=tf);if(w&&(w=w(e,p))){eu(m,w,t,v);break e}C&&C(e,h,p),e===\"focusout\"&&(C=h._wrapperState)&&C.controlled&&h.type===\"number\"&&fs(h,\"number\",h.value)}switch(C=p?nt(p):window,e){case\"focusin\":(mo(C)||C.contentEditable===\"true\")&&(bn=C,Ns=p,$t=null);break;case\"focusout\":$t=Ns=bn=null;break;case\"mousedown\":js=!0;break;case\"contextmenu\":case\"mouseup\":case\"dragend\":js=!1,xo(m,t,v);break;case\"selectionchange\":if(of)break;case\"keydown\":case\"keyup\":xo(m,t,v)}var g;if(vi)e:{switch(e){case\"compositionstart\":var j=\"onCompositionStart\";break e;case\"compositionend\":j=\"onCompositionEnd\";break e;case\"compositionupdate\":j=\"onCompositionUpdate\";break e}j=void 0}else qn?qa(e,t)&&(j=\"onCompositionEnd\"):e===\"keydown\"&&t.keyCode===229&&(j=\"onCompositionStart\");j&&(Ja&&t.locale!==\"ko\"&&(qn||j!==\"onCompositionStart\"?j===\"onCompositionEnd\"&&qn&&(g=Za()):(gn=v,pi=\"value\"in gn?gn.value:gn.textContent,qn=!0)),C=Jr(p,j),0<C.length&&(j=new co(j,e,null,t,v),m.push({event:j,listeners:C}),g?j.data=g:(g=ba(t),g!==null&&(j.data=g)))),(g=Gd?Xd(e,t):Zd(e,t))&&(p=Jr(p,\"onBeforeInput\"),0<p.length&&(v=new co(\"onBeforeInput\",\"beforeinput\",null,t,v),m.push({event:v,listeners:p}),v.data=g))}du(m,n)})}function er(e,n,t){return{instance:e,listener:n,currentTarget:t}}function Jr(e,n){for(var t=n+\"Capture\",r=[];e!==null;){var l=e,s=l.stateNode;l.tag===5&&s!==null&&(l=s,s=Yt(e,t),s!=null&&r.unshift(er(e,s,l)),s=Yt(e,n),s!=null&&r.push(er(e,s,l))),e=e.return}return r}function Xn(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5);return e||null}function So(e,n,t,r,l){for(var s=n._reactName,o=[];t!==null&&t!==r;){var a=t,c=a.alternate,p=a.stateNode;if(c!==null&&c===r)break;a.tag===5&&p!==null&&(a=p,l?(c=Yt(t,s),c!=null&&o.unshift(er(t,c,a))):l||(c=Yt(t,s),c!=null&&o.push(er(t,c,a)))),t=t.return}o.length!==0&&e.push({event:n,listeners:o})}var df=/\\r\\n?/g,ff=/\\u0000|\\uFFFD/g;function No(e){return(typeof e==\"string\"?e:\"\"+e).replace(df,`\n`).replace(ff,\"\")}function jr(e,n,t){if(n=No(n),No(e)!==n&&t)throw Error(S(425))}function qr(){}var Cs=null,Es=null;function Ps(e,n){return e===\"textarea\"||e===\"noscript\"||typeof n.children==\"string\"||typeof n.children==\"number\"||typeof n.dangerouslySetInnerHTML==\"object\"&&n.dangerouslySetInnerHTML!==null&&n.dangerouslySetInnerHTML.__html!=null}var Ts=typeof setTimeout==\"function\"?setTimeout:void 0,pf=typeof clearTimeout==\"function\"?clearTimeout:void 0,jo=typeof Promise==\"function\"?Promise:void 0,hf=typeof queueMicrotask==\"function\"?queueMicrotask:typeof jo<\"u\"?function(e){return jo.resolve(null).then(e).catch(mf)}:Ts;function mf(e){setTimeout(function(){throw e})}function Kl(e,n){var t=n,r=0;do{var l=t.nextSibling;if(e.removeChild(t),l&&l.nodeType===8)if(t=l.data,t===\"/$\"){if(r===0){e.removeChild(l),Zt(n);return}r--}else t!==\"$\"&&t!==\"$?\"&&t!==\"$!\"||r++;t=l}while(t);Zt(n)}function wn(e){for(;e!=null;e=e.nextSibling){var n=e.nodeType;if(n===1||n===3)break;if(n===8){if(n=e.data,n===\"$\"||n===\"$!\"||n===\"$?\")break;if(n===\"/$\")return null}}return e}function Co(e){e=e.previousSibling;for(var n=0;e;){if(e.nodeType===8){var t=e.data;if(t===\"$\"||t===\"$!\"||t===\"$?\"){if(n===0)return e;n--}else t===\"/$\"&&n++}e=e.previousSibling}return null}var St=Math.random().toString(36).slice(2),Je=\"__reactFiber$\"+St,nr=\"__reactProps$\"+St,on=\"__reactContainer$\"+St,zs=\"__reactEvents$\"+St,vf=\"__reactListeners$\"+St,gf=\"__reactHandles$\"+St;function On(e){var n=e[Je];if(n)return n;for(var t=e.parentNode;t;){if(n=t[on]||t[Je]){if(t=n.alternate,n.child!==null||t!==null&&t.child!==null)for(e=Co(e);e!==null;){if(t=e[Je])return t;e=Co(e)}return n}e=t,t=e.parentNode}return null}function dr(e){return e=e[Je]||e[on],!e||e.tag!==5&&e.tag!==6&&e.tag!==13&&e.tag!==3?null:e}function nt(e){if(e.tag===5||e.tag===6)return e.stateNode;throw Error(S(33))}function _l(e){return e[nr]||null}var Ls=[],tt=-1;function zn(e){return{current:e}}function Q(e){0>tt||(e.current=Ls[tt],Ls[tt]=null,tt--)}function H(e,n){tt++,Ls[tt]=e.current,e.current=n}var Pn={},he=zn(Pn),Se=zn(!1),Un=Pn;function mt(e,n){var t=e.type.contextTypes;if(!t)return Pn;var r=e.stateNode;if(r&&r.__reactInternalMemoizedUnmaskedChildContext===n)return r.__reactInternalMemoizedMaskedChildContext;var l={},s;for(s in t)l[s]=n[s];return r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=n,e.__reactInternalMemoizedMaskedChildContext=l),l}function Ne(e){return e=e.childContextTypes,e!=null}function br(){Q(Se),Q(he)}function Eo(e,n,t){if(he.current!==Pn)throw Error(S(168));H(he,n),H(Se,t)}function pu(e,n,t){var r=e.stateNode;if(n=n.childContextTypes,typeof r.getChildContext!=\"function\")return t;r=r.getChildContext();for(var l in r)if(!(l in n))throw Error(S(108,ed(e)||\"Unknown\",l));return J({},t,r)}function el(e){return e=(e=e.stateNode)&&e.__reactInternalMemoizedMergedChildContext||Pn,Un=he.current,H(he,e),H(Se,Se.current),!0}function Po(e,n,t){var r=e.stateNode;if(!r)throw Error(S(169));t?(e=pu(e,n,Un),r.__reactInternalMemoizedMergedChildContext=e,Q(Se),Q(he),H(he,e)):Q(Se),H(Se,t)}var nn=null,xl=!1,Yl=!1;function hu(e){nn===null?nn=[e]:nn.push(e)}function yf(e){xl=!0,hu(e)}function Ln(){if(!Yl&&nn!==null){Yl=!0;var e=0,n=V;try{var t=nn;for(V=1;e<t.length;e++){var r=t[e];do r=r(!0);while(r!==null)}nn=null,xl=!1}catch(l){throw nn!==null&&(nn=nn.slice(e+1)),Ua(ui,Ln),l}finally{V=n,Yl=!1}}return null}var rt=[],lt=0,nl=null,tl=0,Me=[],Oe=0,$n=null,tn=1,rn=\"\";function Rn(e,n){rt[lt++]=tl,rt[lt++]=nl,nl=e,tl=n}function mu(e,n,t){Me[Oe++]=tn,Me[Oe++]=rn,Me[Oe++]=$n,$n=e;var r=tn;e=rn;var l=32-Be(r)-1;r&=~(1<<l),t+=1;var s=32-Be(n)+l;if(30<s){var o=l-l%5;s=(r&(1<<o)-1).toString(32),r>>=o,l-=o,tn=1<<32-Be(n)+l|t<<l|r,rn=s+e}else tn=1<<s|t<<l|r,rn=e}function yi(e){e.return!==null&&(Rn(e,1),mu(e,1,0))}function _i(e){for(;e===nl;)nl=rt[--lt],rt[lt]=null,tl=rt[--lt],rt[lt]=null;for(;e===$n;)$n=Me[--Oe],Me[Oe]=null,rn=Me[--Oe],Me[Oe]=null,tn=Me[--Oe],Me[Oe]=null}var Pe=null,Ee=null,Y=!1,He=null;function vu(e,n){var t=Ie(5,null,null,0);t.elementType=\"DELETED\",t.stateNode=n,t.return=e,n=e.deletions,n===null?(e.deletions=[t],e.flags|=16):n.push(t)}function To(e,n){switch(e.tag){case 5:var t=e.type;return n=n.nodeType!==1||t.toLowerCase()!==n.nodeName.toLowerCase()?null:n,n!==null?(e.stateNode=n,Pe=e,Ee=wn(n.firstChild),!0):!1;case 6:return n=e.pendingProps===\"\"||n.nodeType!==3?null:n,n!==null?(e.stateNode=n,Pe=e,Ee=null,!0):!1;case 13:return n=n.nodeType!==8?null:n,n!==null?(t=$n!==null?{id:tn,overflow:rn}:null,e.memoizedState={dehydrated:n,treeContext:t,retryLane:1073741824},t=Ie(18,null,null,0),t.stateNode=n,t.return=e,e.child=t,Pe=e,Ee=null,!0):!1;default:return!1}}function Rs(e){return(e.mode&1)!==0&&(e.flags&128)===0}function Ms(e){if(Y){var n=Ee;if(n){var t=n;if(!To(e,n)){if(Rs(e))throw Error(S(418));n=wn(t.nextSibling);var r=Pe;n&&To(e,n)?vu(r,t):(e.flags=e.flags&-4097|2,Y=!1,Pe=e)}}else{if(Rs(e))throw Error(S(418));e.flags=e.flags&-4097|2,Y=!1,Pe=e}}}function zo(e){for(e=e.return;e!==null&&e.tag!==5&&e.tag!==3&&e.tag!==13;)e=e.return;Pe=e}function Cr(e){if(e!==Pe)return!1;if(!Y)return zo(e),Y=!0,!1;var n;if((n=e.tag!==3)&&!(n=e.tag!==5)&&(n=e.type,n=n!==\"head\"&&n!==\"body\"&&!Ps(e.type,e.memoizedProps)),n&&(n=Ee)){if(Rs(e))throw gu(),Error(S(418));for(;n;)vu(e,n),n=wn(n.nextSibling)}if(zo(e),e.tag===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(S(317));e:{for(e=e.nextSibling,n=0;e;){if(e.nodeType===8){var t=e.data;if(t===\"/$\"){if(n===0){Ee=wn(e.nextSibling);break e}n--}else t!==\"$\"&&t!==\"$!\"&&t!==\"$?\"||n++}e=e.nextSibling}Ee=null}}else Ee=Pe?wn(e.stateNode.nextSibling):null;return!0}function gu(){for(var e=Ee;e;)e=wn(e.nextSibling)}function vt(){Ee=Pe=null,Y=!1}function xi(e){He===null?He=[e]:He.push(e)}var _f=cn.ReactCurrentBatchConfig;function Tt(e,n,t){if(e=t.ref,e!==null&&typeof e!=\"function\"&&typeof e!=\"object\"){if(t._owner){if(t=t._owner,t){if(t.tag!==1)throw Error(S(309));var r=t.stateNode}if(!r)throw Error(S(147,e));var l=r,s=\"\"+e;return n!==null&&n.ref!==null&&typeof n.ref==\"function\"&&n.ref._stringRef===s?n.ref:(n=function(o){var a=l.refs;o===null?delete a[s]:a[s]=o},n._stringRef=s,n)}if(typeof e!=\"string\")throw Error(S(284));if(!t._owner)throw Error(S(290,e))}return e}function Er(e,n){throw e=Object.prototype.toString.call(n),Error(S(31,e===\"[object Object]\"?\"object with keys {\"+Object.keys(n).join(\", \")+\"}\":e))}function Lo(e){var n=e._init;return n(e._payload)}function yu(e){function n(d,u){if(e){var f=d.deletions;f===null?(d.deletions=[u],d.flags|=16):f.push(u)}}function t(d,u){if(!e)return null;for(;u!==null;)n(d,u),u=u.sibling;return null}function r(d,u){for(d=new Map;u!==null;)u.key!==null?d.set(u.key,u):d.set(u.index,u),u=u.sibling;return d}function l(d,u){return d=Cn(d,u),d.index=0,d.sibling=null,d}function s(d,u,f){return d.index=f,e?(f=d.alternate,f!==null?(f=f.index,f<u?(d.flags|=2,u):f):(d.flags|=2,u)):(d.flags|=1048576,u)}function o(d){return e&&d.alternate===null&&(d.flags|=2),d}function a(d,u,f,_){return u===null||u.tag!==6?(u=es(f,d.mode,_),u.return=d,u):(u=l(u,f),u.return=d,u)}function c(d,u,f,_){var w=f.type;return w===Jn?v(d,u,f.props.children,_,f.key):u!==null&&(u.elementType===w||typeof w==\"object\"&&w!==null&&w.$$typeof===pn&&Lo(w)===u.type)?(_=l(u,f.props),_.ref=Tt(d,u,f),_.return=d,_):(_=Hr(f.type,f.key,f.props,null,d.mode,_),_.ref=Tt(d,u,f),_.return=d,_)}function p(d,u,f,_){return u===null||u.tag!==4||u.stateNode.containerInfo!==f.containerInfo||u.stateNode.implementation!==f.implementation?(u=ns(f,d.mode,_),u.return=d,u):(u=l(u,f.children||[]),u.return=d,u)}function v(d,u,f,_,w){return u===null||u.tag!==7?(u=An(f,d.mode,_,w),u.return=d,u):(u=l(u,f),u.return=d,u)}function m(d,u,f){if(typeof u==\"string\"&&u!==\"\"||typeof u==\"number\")return u=es(\"\"+u,d.mode,f),u.return=d,u;if(typeof u==\"object\"&&u!==null){switch(u.$$typeof){case vr:return f=Hr(u.type,u.key,u.props,null,d.mode,f),f.ref=Tt(d,null,u),f.return=d,f;case Zn:return u=ns(u,d.mode,f),u.return=d,u;case pn:var _=u._init;return m(d,_(u._payload),f)}if(Mt(u)||Nt(u))return u=An(u,d.mode,f,null),u.return=d,u;Er(d,u)}return null}function h(d,u,f,_){var w=u!==null?u.key:null;if(typeof f==\"string\"&&f!==\"\"||typeof f==\"number\")return w!==null?null:a(d,u,\"\"+f,_);if(typeof f==\"object\"&&f!==null){switch(f.$$typeof){case vr:return f.key===w?c(d,u,f,_):null;case Zn:return f.key===w?p(d,u,f,_):null;case pn:return w=f._init,h(d,u,w(f._payload),_)}if(Mt(f)||Nt(f))return w!==null?null:v(d,u,f,_,null);Er(d,f)}return null}function y(d,u,f,_,w){if(typeof _==\"string\"&&_!==\"\"||typeof _==\"number\")return d=d.get(f)||null,a(u,d,\"\"+_,w);if(typeof _==\"object\"&&_!==null){switch(_.$$typeof){case vr:return d=d.get(_.key===null?f:_.key)||null,c(u,d,_,w);case Zn:return d=d.get(_.key===null?f:_.key)||null,p(u,d,_,w);case pn:var C=_._init;return y(d,u,f,C(_._payload),w)}if(Mt(_)||Nt(_))return d=d.get(f)||null,v(u,d,_,w,null);Er(u,_)}return null}function x(d,u,f,_){for(var w=null,C=null,g=u,j=u=0,$=null;g!==null&&j<f.length;j++){g.index>j?($=g,g=null):$=g.sibling;var z=h(d,g,f[j],_);if(z===null){g===null&&(g=$);break}e&&g&&z.alternate===null&&n(d,g),u=s(z,u,j),C===null?w=z:C.sibling=z,C=z,g=$}if(j===f.length)return t(d,g),Y&&Rn(d,j),w;if(g===null){for(;j<f.length;j++)g=m(d,f[j],_),g!==null&&(u=s(g,u,j),C===null?w=g:C.sibling=g,C=g);return Y&&Rn(d,j),w}for(g=r(d,g);j<f.length;j++)$=y(g,d,j,f[j],_),$!==null&&(e&&$.alternate!==null&&g.delete($.key===null?j:$.key),u=s($,u,j),C===null?w=$:C.sibling=$,C=$);return e&&g.forEach(function(D){return n(d,D)}),Y&&Rn(d,j),w}function k(d,u,f,_){var w=Nt(f);if(typeof w!=\"function\")throw Error(S(150));if(f=w.call(f),f==null)throw Error(S(151));for(var C=w=null,g=u,j=u=0,$=null,z=f.next();g!==null&&!z.done;j++,z=f.next()){g.index>j?($=g,g=null):$=g.sibling;var D=h(d,g,z.value,_);if(D===null){g===null&&(g=$);break}e&&g&&D.alternate===null&&n(d,g),u=s(D,u,j),C===null?w=D:C.sibling=D,C=D,g=$}if(z.done)return t(d,g),Y&&Rn(d,j),w;if(g===null){for(;!z.done;j++,z=f.next())z=m(d,z.value,_),z!==null&&(u=s(z,u,j),C===null?w=z:C.sibling=z,C=z);return Y&&Rn(d,j),w}for(g=r(d,g);!z.done;j++,z=f.next())z=y(g,d,j,z.value,_),z!==null&&(e&&z.alternate!==null&&g.delete(z.key===null?j:z.key),u=s(z,u,j),C===null?w=z:C.sibling=z,C=z);return e&&g.forEach(function(Re){return n(d,Re)}),Y&&Rn(d,j),w}function M(d,u,f,_){if(typeof f==\"object\"&&f!==null&&f.type===Jn&&f.key===null&&(f=f.props.children),typeof f==\"object\"&&f!==null){switch(f.$$typeof){case vr:e:{for(var w=f.key,C=u;C!==null;){if(C.key===w){if(w=f.type,w===Jn){if(C.tag===7){t(d,C.sibling),u=l(C,f.props.children),u.return=d,d=u;break e}}else if(C.elementType===w||typeof w==\"object\"&&w!==null&&w.$$typeof===pn&&Lo(w)===C.type){t(d,C.sibling),u=l(C,f.props),u.ref=Tt(d,C,f),u.return=d,d=u;break e}t(d,C);break}else n(d,C);C=C.sibling}f.type===Jn?(u=An(f.props.children,d.mode,_,f.key),u.return=d,d=u):(_=Hr(f.type,f.key,f.props,null,d.mode,_),_.ref=Tt(d,u,f),_.return=d,d=_)}return o(d);case Zn:e:{for(C=f.key;u!==null;){if(u.key===C)if(u.tag===4&&u.stateNode.containerInfo===f.containerInfo&&u.stateNode.implementation===f.implementation){t(d,u.sibling),u=l(u,f.children||[]),u.return=d,d=u;break e}else{t(d,u);break}else n(d,u);u=u.sibling}u=ns(f,d.mode,_),u.return=d,d=u}return o(d);case pn:return C=f._init,M(d,u,C(f._payload),_)}if(Mt(f))return x(d,u,f,_);if(Nt(f))return k(d,u,f,_);Er(d,f)}return typeof f==\"string\"&&f!==\"\"||typeof f==\"number\"?(f=\"\"+f,u!==null&&u.tag===6?(t(d,u.sibling),u=l(u,f),u.return=d,d=u):(t(d,u),u=es(f,d.mode,_),u.return=d,d=u),o(d)):t(d,u)}return M}var gt=yu(!0),_u=yu(!1),rl=zn(null),ll=null,st=null,ki=null;function wi(){ki=st=ll=null}function Si(e){var n=rl.current;Q(rl),e._currentValue=n}function Os(e,n,t){for(;e!==null;){var r=e.alternate;if((e.childLanes&n)!==n?(e.childLanes|=n,r!==null&&(r.childLanes|=n)):r!==null&&(r.childLanes&n)!==n&&(r.childLanes|=n),e===t)break;e=e.return}}function ft(e,n){ll=e,ki=st=null,e=e.dependencies,e!==null&&e.firstContext!==null&&(e.lanes&n&&(we=!0),e.firstContext=null)}function Fe(e){var n=e._currentValue;if(ki!==e)if(e={context:e,memoizedValue:n,next:null},st===null){if(ll===null)throw Error(S(308));st=e,ll.dependencies={lanes:0,firstContext:e}}else st=st.next=e;return n}var In=null;function Ni(e){In===null?In=[e]:In.push(e)}function xu(e,n,t,r){var l=n.interleaved;return l===null?(t.next=t,Ni(n)):(t.next=l.next,l.next=t),n.interleaved=t,an(e,r)}function an(e,n){e.lanes|=n;var t=e.alternate;for(t!==null&&(t.lanes|=n),t=e,e=e.return;e!==null;)e.childLanes|=n,t=e.alternate,t!==null&&(t.childLanes|=n),t=e,e=e.return;return t.tag===3?t.stateNode:null}var hn=!1;function ji(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,interleaved:null,lanes:0},effects:null}}function ku(e,n){e=e.updateQueue,n.updateQueue===e&&(n.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,effects:e.effects})}function ln(e,n){return{eventTime:e,lane:n,tag:0,payload:null,callback:null,next:null}}function Sn(e,n,t){var r=e.updateQueue;if(r===null)return null;if(r=r.shared,U&2){var l=r.pending;return l===null?n.next=n:(n.next=l.next,l.next=n),r.pending=n,an(e,t)}return l=r.interleaved,l===null?(n.next=n,Ni(r)):(n.next=l.next,l.next=n),r.interleaved=n,an(e,t)}function Fr(e,n,t){if(n=n.updateQueue,n!==null&&(n=n.shared,(t&4194240)!==0)){var r=n.lanes;r&=e.pendingLanes,t|=r,n.lanes=t,ci(e,t)}}function Ro(e,n){var t=e.updateQueue,r=e.alternate;if(r!==null&&(r=r.updateQueue,t===r)){var l=null,s=null;if(t=t.firstBaseUpdate,t!==null){do{var o={eventTime:t.eventTime,lane:t.lane,tag:t.tag,payload:t.payload,callback:t.callback,next:null};s===null?l=s=o:s=s.next=o,t=t.next}while(t!==null);s===null?l=s=n:s=s.next=n}else l=s=n;t={baseState:r.baseState,firstBaseUpdate:l,lastBaseUpdate:s,shared:r.shared,effects:r.effects},e.updateQueue=t;return}e=t.lastBaseUpdate,e===null?t.firstBaseUpdate=n:e.next=n,t.lastBaseUpdate=n}function sl(e,n,t,r){var l=e.updateQueue;hn=!1;var s=l.firstBaseUpdate,o=l.lastBaseUpdate,a=l.shared.pending;if(a!==null){l.shared.pending=null;var c=a,p=c.next;c.next=null,o===null?s=p:o.next=p,o=c;var v=e.alternate;v!==null&&(v=v.updateQueue,a=v.lastBaseUpdate,a!==o&&(a===null?v.firstBaseUpdate=p:a.next=p,v.lastBaseUpdate=c))}if(s!==null){var m=l.baseState;o=0,v=p=c=null,a=s;do{var h=a.lane,y=a.eventTime;if((r&h)===h){v!==null&&(v=v.next={eventTime:y,lane:0,tag:a.tag,payload:a.payload,callback:a.callback,next:null});e:{var x=e,k=a;switch(h=n,y=t,k.tag){case 1:if(x=k.payload,typeof x==\"function\"){m=x.call(y,m,h);break e}m=x;break e;case 3:x.flags=x.flags&-65537|128;case 0:if(x=k.payload,h=typeof x==\"function\"?x.call(y,m,h):x,h==null)break e;m=J({},m,h);break e;case 2:hn=!0}}a.callback!==null&&a.lane!==0&&(e.flags|=64,h=l.effects,h===null?l.effects=[a]:h.push(a))}else y={eventTime:y,lane:h,tag:a.tag,payload:a.payload,callback:a.callback,next:null},v===null?(p=v=y,c=m):v=v.next=y,o|=h;if(a=a.next,a===null){if(a=l.shared.pending,a===null)break;h=a,a=h.next,h.next=null,l.lastBaseUpdate=h,l.shared.pending=null}}while(!0);if(v===null&&(c=m),l.baseState=c,l.firstBaseUpdate=p,l.lastBaseUpdate=v,n=l.shared.interleaved,n!==null){l=n;do o|=l.lane,l=l.next;while(l!==n)}else s===null&&(l.shared.lanes=0);Wn|=o,e.lanes=o,e.memoizedState=m}}function Mo(e,n,t){if(e=n.effects,n.effects=null,e!==null)for(n=0;n<e.length;n++){var r=e[n],l=r.callback;if(l!==null){if(r.callback=null,r=t,typeof l!=\"function\")throw Error(S(191,l));l.call(r)}}}var fr={},be=zn(fr),tr=zn(fr),rr=zn(fr);function Dn(e){if(e===fr)throw Error(S(174));return e}function Ci(e,n){switch(H(rr,n),H(tr,e),H(be,fr),e=n.nodeType,e){case 9:case 11:n=(n=n.documentElement)?n.namespaceURI:hs(null,\"\");break;default:e=e===8?n.parentNode:n,n=e.namespaceURI||null,e=e.tagName,n=hs(n,e)}Q(be),H(be,n)}function yt(){Q(be),Q(tr),Q(rr)}function wu(e){Dn(rr.current);var n=Dn(be.current),t=hs(n,e.type);n!==t&&(H(tr,e),H(be,t))}function Ei(e){tr.current===e&&(Q(be),Q(tr))}var X=zn(0);function il(e){for(var n=e;n!==null;){if(n.tag===13){var t=n.memoizedState;if(t!==null&&(t=t.dehydrated,t===null||t.data===\"$?\"||t.data===\"$!\"))return n}else if(n.tag===19&&n.memoizedProps.revealOrder!==void 0){if(n.flags&128)return n}else if(n.child!==null){n.child.return=n,n=n.child;continue}if(n===e)break;for(;n.sibling===null;){if(n.return===null||n.return===e)return null;n=n.return}n.sibling.return=n.return,n=n.sibling}return null}var Gl=[];function Pi(){for(var e=0;e<Gl.length;e++)Gl[e]._workInProgressVersionPrimary=null;Gl.length=0}var Ar=cn.ReactCurrentDispatcher,Xl=cn.ReactCurrentBatchConfig,Vn=0,Z=null,re=null,se=null,ol=!1,Vt=!1,lr=0,xf=0;function de(){throw Error(S(321))}function Ti(e,n){if(n===null)return!1;for(var t=0;t<n.length&&t<e.length;t++)if(!Ke(e[t],n[t]))return!1;return!0}function zi(e,n,t,r,l,s){if(Vn=s,Z=n,n.memoizedState=null,n.updateQueue=null,n.lanes=0,Ar.current=e===null||e.memoizedState===null?Nf:jf,e=t(r,l),Vt){s=0;do{if(Vt=!1,lr=0,25<=s)throw Error(S(301));s+=1,se=re=null,n.updateQueue=null,Ar.current=Cf,e=t(r,l)}while(Vt)}if(Ar.current=al,n=re!==null&&re.next!==null,Vn=0,se=re=Z=null,ol=!1,n)throw Error(S(300));return e}function Li(){var e=lr!==0;return lr=0,e}function Ze(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return se===null?Z.memoizedState=se=e:se=se.next=e,se}function Ae(){if(re===null){var e=Z.alternate;e=e!==null?e.memoizedState:null}else e=re.next;var n=se===null?Z.memoizedState:se.next;if(n!==null)se=n,re=e;else{if(e===null)throw Error(S(310));re=e,e={memoizedState:re.memoizedState,baseState:re.baseState,baseQueue:re.baseQueue,queue:re.queue,next:null},se===null?Z.memoizedState=se=e:se=se.next=e}return se}function sr(e,n){return typeof n==\"function\"?n(e):n}function Zl(e){var n=Ae(),t=n.queue;if(t===null)throw Error(S(311));t.lastRenderedReducer=e;var r=re,l=r.baseQueue,s=t.pending;if(s!==null){if(l!==null){var o=l.next;l.next=s.next,s.next=o}r.baseQueue=l=s,t.pending=null}if(l!==null){s=l.next,r=r.baseState;var a=o=null,c=null,p=s;do{var v=p.lane;if((Vn&v)===v)c!==null&&(c=c.next={lane:0,action:p.action,hasEagerState:p.hasEagerState,eagerState:p.eagerState,next:null}),r=p.hasEagerState?p.eagerState:e(r,p.action);else{var m={lane:v,action:p.action,hasEagerState:p.hasEagerState,eagerState:p.eagerState,next:null};c===null?(a=c=m,o=r):c=c.next=m,Z.lanes|=v,Wn|=v}p=p.next}while(p!==null&&p!==s);c===null?o=r:c.next=a,Ke(r,n.memoizedState)||(we=!0),n.memoizedState=r,n.baseState=o,n.baseQueue=c,t.lastRenderedState=r}if(e=t.interleaved,e!==null){l=e;do s=l.lane,Z.lanes|=s,Wn|=s,l=l.next;while(l!==e)}else l===null&&(t.lanes=0);return[n.memoizedState,t.dispatch]}function Jl(e){var n=Ae(),t=n.queue;if(t===null)throw Error(S(311));t.lastRenderedReducer=e;var r=t.dispatch,l=t.pending,s=n.memoizedState;if(l!==null){t.pending=null;var o=l=l.next;do s=e(s,o.action),o=o.next;while(o!==l);Ke(s,n.memoizedState)||(we=!0),n.memoizedState=s,n.baseQueue===null&&(n.baseState=s),t.lastRenderedState=s}return[s,r]}function Su(){}function Nu(e,n){var t=Z,r=Ae(),l=n(),s=!Ke(r.memoizedState,l);if(s&&(r.memoizedState=l,we=!0),r=r.queue,Ri(Eu.bind(null,t,r,e),[e]),r.getSnapshot!==n||s||se!==null&&se.memoizedState.tag&1){if(t.flags|=2048,ir(9,Cu.bind(null,t,r,l,n),void 0,null),ie===null)throw Error(S(349));Vn&30||ju(t,n,l)}return l}function ju(e,n,t){e.flags|=16384,e={getSnapshot:n,value:t},n=Z.updateQueue,n===null?(n={lastEffect:null,stores:null},Z.updateQueue=n,n.stores=[e]):(t=n.stores,t===null?n.stores=[e]:t.push(e))}function Cu(e,n,t,r){n.value=t,n.getSnapshot=r,Pu(n)&&Tu(e)}function Eu(e,n,t){return t(function(){Pu(n)&&Tu(e)})}function Pu(e){var n=e.getSnapshot;e=e.value;try{var t=n();return!Ke(e,t)}catch{return!0}}function Tu(e){var n=an(e,1);n!==null&&Qe(n,e,1,-1)}function Oo(e){var n=Ze();return typeof e==\"function\"&&(e=e()),n.memoizedState=n.baseState=e,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:sr,lastRenderedState:e},n.queue=e,e=e.dispatch=Sf.bind(null,Z,e),[n.memoizedState,e]}function ir(e,n,t,r){return e={tag:e,create:n,destroy:t,deps:r,next:null},n=Z.updateQueue,n===null?(n={lastEffect:null,stores:null},Z.updateQueue=n,n.lastEffect=e.next=e):(t=n.lastEffect,t===null?n.lastEffect=e.next=e:(r=t.next,t.next=e,e.next=r,n.lastEffect=e)),e}function zu(){return Ae().memoizedState}function Ur(e,n,t,r){var l=Ze();Z.flags|=e,l.memoizedState=ir(1|n,t,void 0,r===void 0?null:r)}function kl(e,n,t,r){var l=Ae();r=r===void 0?null:r;var s=void 0;if(re!==null){var o=re.memoizedState;if(s=o.destroy,r!==null&&Ti(r,o.deps)){l.memoizedState=ir(n,t,s,r);return}}Z.flags|=e,l.memoizedState=ir(1|n,t,s,r)}function Io(e,n){return Ur(8390656,8,e,n)}function Ri(e,n){return kl(2048,8,e,n)}function Lu(e,n){return kl(4,2,e,n)}function Ru(e,n){return kl(4,4,e,n)}function Mu(e,n){if(typeof n==\"function\")return e=e(),n(e),function(){n(null)};if(n!=null)return e=e(),n.current=e,function(){n.current=null}}function Ou(e,n,t){return t=t!=null?t.concat([e]):null,kl(4,4,Mu.bind(null,n,e),t)}function Mi(){}function Iu(e,n){var t=Ae();n=n===void 0?null:n;var r=t.memoizedState;return r!==null&&n!==null&&Ti(n,r[1])?r[0]:(t.memoizedState=[e,n],e)}function Du(e,n){var t=Ae();n=n===void 0?null:n;var r=t.memoizedState;return r!==null&&n!==null&&Ti(n,r[1])?r[0]:(e=e(),t.memoizedState=[e,n],e)}function Fu(e,n,t){return Vn&21?(Ke(t,n)||(t=Wa(),Z.lanes|=t,Wn|=t,e.baseState=!0),n):(e.baseState&&(e.baseState=!1,we=!0),e.memoizedState=t)}function kf(e,n){var t=V;V=t!==0&&4>t?t:4,e(!0);var r=Xl.transition;Xl.transition={};try{e(!1),n()}finally{V=t,Xl.transition=r}}function Au(){return Ae().memoizedState}function wf(e,n,t){var r=jn(e);if(t={lane:r,action:t,hasEagerState:!1,eagerState:null,next:null},Uu(e))$u(n,t);else if(t=xu(e,n,t,r),t!==null){var l=ve();Qe(t,e,r,l),Vu(t,n,r)}}function Sf(e,n,t){var r=jn(e),l={lane:r,action:t,hasEagerState:!1,eagerState:null,next:null};if(Uu(e))$u(n,l);else{var s=e.alternate;if(e.lanes===0&&(s===null||s.lanes===0)&&(s=n.lastRenderedReducer,s!==null))try{var o=n.lastRenderedState,a=s(o,t);if(l.hasEagerState=!0,l.eagerState=a,Ke(a,o)){var c=n.interleaved;c===null?(l.next=l,Ni(n)):(l.next=c.next,c.next=l),n.interleaved=l;return}}catch{}finally{}t=xu(e,n,l,r),t!==null&&(l=ve(),Qe(t,e,r,l),Vu(t,n,r))}}function Uu(e){var n=e.alternate;return e===Z||n!==null&&n===Z}function $u(e,n){Vt=ol=!0;var t=e.pending;t===null?n.next=n:(n.next=t.next,t.next=n),e.pending=n}function Vu(e,n,t){if(t&4194240){var r=n.lanes;r&=e.pendingLanes,t|=r,n.lanes=t,ci(e,t)}}var al={readContext:Fe,useCallback:de,useContext:de,useEffect:de,useImperativeHandle:de,useInsertionEffect:de,useLayoutEffect:de,useMemo:de,useReducer:de,useRef:de,useState:de,useDebugValue:de,useDeferredValue:de,useTransition:de,useMutableSource:de,useSyncExternalStore:de,useId:de,unstable_isNewReconciler:!1},Nf={readContext:Fe,useCallback:function(e,n){return Ze().memoizedState=[e,n===void 0?null:n],e},useContext:Fe,useEffect:Io,useImperativeHandle:function(e,n,t){return t=t!=null?t.concat([e]):null,Ur(4194308,4,Mu.bind(null,n,e),t)},useLayoutEffect:function(e,n){return Ur(4194308,4,e,n)},useInsertionEffect:function(e,n){return Ur(4,2,e,n)},useMemo:function(e,n){var t=Ze();return n=n===void 0?null:n,e=e(),t.memoizedState=[e,n],e},useReducer:function(e,n,t){var r=Ze();return n=t!==void 0?t(n):n,r.memoizedState=r.baseState=n,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:n},r.queue=e,e=e.dispatch=wf.bind(null,Z,e),[r.memoizedState,e]},useRef:function(e){var n=Ze();return e={current:e},n.memoizedState=e},useState:Oo,useDebugValue:Mi,useDeferredValue:function(e){return Ze().memoizedState=e},useTransition:function(){var e=Oo(!1),n=e[0];return e=kf.bind(null,e[1]),Ze().memoizedState=e,[n,e]},useMutableSource:function(){},useSyncExternalStore:function(e,n,t){var r=Z,l=Ze();if(Y){if(t===void 0)throw Error(S(407));t=t()}else{if(t=n(),ie===null)throw Error(S(349));Vn&30||ju(r,n,t)}l.memoizedState=t;var s={value:t,getSnapshot:n};return l.queue=s,Io(Eu.bind(null,r,s,e),[e]),r.flags|=2048,ir(9,Cu.bind(null,r,s,t,n),void 0,null),t},useId:function(){var e=Ze(),n=ie.identifierPrefix;if(Y){var t=rn,r=tn;t=(r&~(1<<32-Be(r)-1)).toString(32)+t,n=\":\"+n+\"R\"+t,t=lr++,0<t&&(n+=\"H\"+t.toString(32)),n+=\":\"}else t=xf++,n=\":\"+n+\"r\"+t.toString(32)+\":\";return e.memoizedState=n},unstable_isNewReconciler:!1},jf={readContext:Fe,useCallback:Iu,useContext:Fe,useEffect:Ri,useImperativeHandle:Ou,useInsertionEffect:Lu,useLayoutEffect:Ru,useMemo:Du,useReducer:Zl,useRef:zu,useState:function(){return Zl(sr)},useDebugValue:Mi,useDeferredValue:function(e){var n=Ae();return Fu(n,re.memoizedState,e)},useTransition:function(){var e=Zl(sr)[0],n=Ae().memoizedState;return[e,n]},useMutableSource:Su,useSyncExternalStore:Nu,useId:Au,unstable_isNewReconciler:!1},Cf={readContext:Fe,useCallback:Iu,useContext:Fe,useEffect:Ri,useImperativeHandle:Ou,useInsertionEffect:Lu,useLayoutEffect:Ru,useMemo:Du,useReducer:Jl,useRef:zu,useState:function(){return Jl(sr)},useDebugValue:Mi,useDeferredValue:function(e){var n=Ae();return re===null?n.memoizedState=e:Fu(n,re.memoizedState,e)},useTransition:function(){var e=Jl(sr)[0],n=Ae().memoizedState;return[e,n]},useMutableSource:Su,useSyncExternalStore:Nu,useId:Au,unstable_isNewReconciler:!1};function Ve(e,n){if(e&&e.defaultProps){n=J({},n),e=e.defaultProps;for(var t in e)n[t]===void 0&&(n[t]=e[t]);return n}return n}function Is(e,n,t,r){n=e.memoizedState,t=t(r,n),t=t==null?n:J({},n,t),e.memoizedState=t,e.lanes===0&&(e.updateQueue.baseState=t)}var wl={isMounted:function(e){return(e=e._reactInternals)?Qn(e)===e:!1},enqueueSetState:function(e,n,t){e=e._reactInternals;var r=ve(),l=jn(e),s=ln(r,l);s.payload=n,t!=null&&(s.callback=t),n=Sn(e,s,l),n!==null&&(Qe(n,e,l,r),Fr(n,e,l))},enqueueReplaceState:function(e,n,t){e=e._reactInternals;var r=ve(),l=jn(e),s=ln(r,l);s.tag=1,s.payload=n,t!=null&&(s.callback=t),n=Sn(e,s,l),n!==null&&(Qe(n,e,l,r),Fr(n,e,l))},enqueueForceUpdate:function(e,n){e=e._reactInternals;var t=ve(),r=jn(e),l=ln(t,r);l.tag=2,n!=null&&(l.callback=n),n=Sn(e,l,r),n!==null&&(Qe(n,e,r,t),Fr(n,e,r))}};function Do(e,n,t,r,l,s,o){return e=e.stateNode,typeof e.shouldComponentUpdate==\"function\"?e.shouldComponentUpdate(r,s,o):n.prototype&&n.prototype.isPureReactComponent?!qt(t,r)||!qt(l,s):!0}function Wu(e,n,t){var r=!1,l=Pn,s=n.contextType;return typeof s==\"object\"&&s!==null?s=Fe(s):(l=Ne(n)?Un:he.current,r=n.contextTypes,s=(r=r!=null)?mt(e,l):Pn),n=new n(t,s),e.memoizedState=n.state!==null&&n.state!==void 0?n.state:null,n.updater=wl,e.stateNode=n,n._reactInternals=e,r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=l,e.__reactInternalMemoizedMaskedChildContext=s),n}function Fo(e,n,t,r){e=n.state,typeof n.componentWillReceiveProps==\"function\"&&n.componentWillReceiveProps(t,r),typeof n.UNSAFE_componentWillReceiveProps==\"function\"&&n.UNSAFE_componentWillReceiveProps(t,r),n.state!==e&&wl.enqueueReplaceState(n,n.state,null)}function Ds(e,n,t,r){var l=e.stateNode;l.props=t,l.state=e.memoizedState,l.refs={},ji(e);var s=n.contextType;typeof s==\"object\"&&s!==null?l.context=Fe(s):(s=Ne(n)?Un:he.current,l.context=mt(e,s)),l.state=e.memoizedState,s=n.getDerivedStateFromProps,typeof s==\"function\"&&(Is(e,n,s,t),l.state=e.memoizedState),typeof n.getDerivedStateFromProps==\"function\"||typeof l.getSnapshotBeforeUpdate==\"function\"||typeof l.UNSAFE_componentWillMount!=\"function\"&&typeof l.componentWillMount!=\"function\"||(n=l.state,typeof l.componentWillMount==\"function\"&&l.componentWillMount(),typeof l.UNSAFE_componentWillMount==\"function\"&&l.UNSAFE_componentWillMount(),n!==l.state&&wl.enqueueReplaceState(l,l.state,null),sl(e,t,l,r),l.state=e.memoizedState),typeof l.componentDidMount==\"function\"&&(e.flags|=4194308)}function _t(e,n){try{var t=\"\",r=n;do t+=bc(r),r=r.return;while(r);var l=t}catch(s){l=`\nError generating stack: `+s.message+`\n`+s.stack}return{value:e,source:n,stack:l,digest:null}}function ql(e,n,t){return{value:e,source:null,stack:t??null,digest:n??null}}function Fs(e,n){try{console.error(n.value)}catch(t){setTimeout(function(){throw t})}}var Ef=typeof WeakMap==\"function\"?WeakMap:Map;function Hu(e,n,t){t=ln(-1,t),t.tag=3,t.payload={element:null};var r=n.value;return t.callback=function(){cl||(cl=!0,Ys=r),Fs(e,n)},t}function Bu(e,n,t){t=ln(-1,t),t.tag=3;var r=e.type.getDerivedStateFromError;if(typeof r==\"function\"){var l=n.value;t.payload=function(){return r(l)},t.callback=function(){Fs(e,n)}}var s=e.stateNode;return s!==null&&typeof s.componentDidCatch==\"function\"&&(t.callback=function(){Fs(e,n),typeof r!=\"function\"&&(Nn===null?Nn=new Set([this]):Nn.add(this));var o=n.stack;this.componentDidCatch(n.value,{componentStack:o!==null?o:\"\"})}),t}function Ao(e,n,t){var r=e.pingCache;if(r===null){r=e.pingCache=new Ef;var l=new Set;r.set(n,l)}else l=r.get(n),l===void 0&&(l=new Set,r.set(n,l));l.has(t)||(l.add(t),e=Vf.bind(null,e,n,t),n.then(e,e))}function Uo(e){do{var n;if((n=e.tag===13)&&(n=e.memoizedState,n=n!==null?n.dehydrated!==null:!0),n)return e;e=e.return}while(e!==null);return null}function $o(e,n,t,r,l){return e.mode&1?(e.flags|=65536,e.lanes=l,e):(e===n?e.flags|=65536:(e.flags|=128,t.flags|=131072,t.flags&=-52805,t.tag===1&&(t.alternate===null?t.tag=17:(n=ln(-1,1),n.tag=2,Sn(t,n,1))),t.lanes|=1),e)}var Pf=cn.ReactCurrentOwner,we=!1;function me(e,n,t,r){n.child=e===null?_u(n,null,t,r):gt(n,e.child,t,r)}function Vo(e,n,t,r,l){t=t.render;var s=n.ref;return ft(n,l),r=zi(e,n,t,r,s,l),t=Li(),e!==null&&!we?(n.updateQueue=e.updateQueue,n.flags&=-2053,e.lanes&=~l,un(e,n,l)):(Y&&t&&yi(n),n.flags|=1,me(e,n,r,l),n.child)}function Wo(e,n,t,r,l){if(e===null){var s=t.type;return typeof s==\"function\"&&!Vi(s)&&s.defaultProps===void 0&&t.compare===null&&t.defaultProps===void 0?(n.tag=15,n.type=s,Qu(e,n,s,r,l)):(e=Hr(t.type,null,r,n,n.mode,l),e.ref=n.ref,e.return=n,n.child=e)}if(s=e.child,!(e.lanes&l)){var o=s.memoizedProps;if(t=t.compare,t=t!==null?t:qt,t(o,r)&&e.ref===n.ref)return un(e,n,l)}return n.flags|=1,e=Cn(s,r),e.ref=n.ref,e.return=n,n.child=e}function Qu(e,n,t,r,l){if(e!==null){var s=e.memoizedProps;if(qt(s,r)&&e.ref===n.ref)if(we=!1,n.pendingProps=r=s,(e.lanes&l)!==0)e.flags&131072&&(we=!0);else return n.lanes=e.lanes,un(e,n,l)}return As(e,n,t,r,l)}function Ku(e,n,t){var r=n.pendingProps,l=r.children,s=e!==null?e.memoizedState:null;if(r.mode===\"hidden\")if(!(n.mode&1))n.memoizedState={baseLanes:0,cachePool:null,transitions:null},H(ot,Ce),Ce|=t;else{if(!(t&1073741824))return e=s!==null?s.baseLanes|t:t,n.lanes=n.childLanes=1073741824,n.memoizedState={baseLanes:e,cachePool:null,transitions:null},n.updateQueue=null,H(ot,Ce),Ce|=e,null;n.memoizedState={baseLanes:0,cachePool:null,transitions:null},r=s!==null?s.baseLanes:t,H(ot,Ce),Ce|=r}else s!==null?(r=s.baseLanes|t,n.memoizedState=null):r=t,H(ot,Ce),Ce|=r;return me(e,n,l,t),n.child}function Yu(e,n){var t=n.ref;(e===null&&t!==null||e!==null&&e.ref!==t)&&(n.flags|=512,n.flags|=2097152)}function As(e,n,t,r,l){var s=Ne(t)?Un:he.current;return s=mt(n,s),ft(n,l),t=zi(e,n,t,r,s,l),r=Li(),e!==null&&!we?(n.updateQueue=e.updateQueue,n.flags&=-2053,e.lanes&=~l,un(e,n,l)):(Y&&r&&yi(n),n.flags|=1,me(e,n,t,l),n.child)}function Ho(e,n,t,r,l){if(Ne(t)){var s=!0;el(n)}else s=!1;if(ft(n,l),n.stateNode===null)$r(e,n),Wu(n,t,r),Ds(n,t,r,l),r=!0;else if(e===null){var o=n.stateNode,a=n.memoizedProps;o.props=a;var c=o.context,p=t.contextType;typeof p==\"object\"&&p!==null?p=Fe(p):(p=Ne(t)?Un:he.current,p=mt(n,p));var v=t.getDerivedStateFromProps,m=typeof v==\"function\"||typeof o.getSnapshotBeforeUpdate==\"function\";m||typeof o.UNSAFE_componentWillReceiveProps!=\"function\"&&typeof o.componentWillReceiveProps!=\"function\"||(a!==r||c!==p)&&Fo(n,o,r,p),hn=!1;var h=n.memoizedState;o.state=h,sl(n,r,o,l),c=n.memoizedState,a!==r||h!==c||Se.current||hn?(typeof v==\"function\"&&(Is(n,t,v,r),c=n.memoizedState),(a=hn||Do(n,t,a,r,h,c,p))?(m||typeof o.UNSAFE_componentWillMount!=\"function\"&&typeof o.componentWillMount!=\"function\"||(typeof o.componentWillMount==\"function\"&&o.componentWillMount(),typeof o.UNSAFE_componentWillMount==\"function\"&&o.UNSAFE_componentWillMount()),typeof o.componentDidMount==\"function\"&&(n.flags|=4194308)):(typeof o.componentDidMount==\"function\"&&(n.flags|=4194308),n.memoizedProps=r,n.memoizedState=c),o.props=r,o.state=c,o.context=p,r=a):(typeof o.componentDidMount==\"function\"&&(n.flags|=4194308),r=!1)}else{o=n.stateNode,ku(e,n),a=n.memoizedProps,p=n.type===n.elementType?a:Ve(n.type,a),o.props=p,m=n.pendingProps,h=o.context,c=t.contextType,typeof c==\"object\"&&c!==null?c=Fe(c):(c=Ne(t)?Un:he.current,c=mt(n,c));var y=t.getDerivedStateFromProps;(v=typeof y==\"function\"||typeof o.getSnapshotBeforeUpdate==\"function\")||typeof o.UNSAFE_componentWillReceiveProps!=\"function\"&&typeof o.componentWillReceiveProps!=\"function\"||(a!==m||h!==c)&&Fo(n,o,r,c),hn=!1,h=n.memoizedState,o.state=h,sl(n,r,o,l);var x=n.memoizedState;a!==m||h!==x||Se.current||hn?(typeof y==\"function\"&&(Is(n,t,y,r),x=n.memoizedState),(p=hn||Do(n,t,p,r,h,x,c)||!1)?(v||typeof o.UNSAFE_componentWillUpdate!=\"function\"&&typeof o.componentWillUpdate!=\"function\"||(typeof o.componentWillUpdate==\"function\"&&o.componentWillUpdate(r,x,c),typeof o.UNSAFE_componentWillUpdate==\"function\"&&o.UNSAFE_componentWillUpdate(r,x,c)),typeof o.componentDidUpdate==\"function\"&&(n.flags|=4),typeof o.getSnapshotBeforeUpdate==\"function\"&&(n.flags|=1024)):(typeof o.componentDidUpdate!=\"function\"||a===e.memoizedProps&&h===e.memoizedState||(n.flags|=4),typeof o.getSnapshotBeforeUpdate!=\"function\"||a===e.memoizedProps&&h===e.memoizedState||(n.flags|=1024),n.memoizedProps=r,n.memoizedState=x),o.props=r,o.state=x,o.context=c,r=p):(typeof o.componentDidUpdate!=\"function\"||a===e.memoizedProps&&h===e.memoizedState||(n.flags|=4),typeof o.getSnapshotBeforeUpdate!=\"function\"||a===e.memoizedProps&&h===e.memoizedState||(n.flags|=1024),r=!1)}return Us(e,n,t,r,s,l)}function Us(e,n,t,r,l,s){Yu(e,n);var o=(n.flags&128)!==0;if(!r&&!o)return l&&Po(n,t,!1),un(e,n,s);r=n.stateNode,Pf.current=n;var a=o&&typeof t.getDerivedStateFromError!=\"function\"?null:r.render();return n.flags|=1,e!==null&&o?(n.child=gt(n,e.child,null,s),n.child=gt(n,null,a,s)):me(e,n,a,s),n.memoizedState=r.state,l&&Po(n,t,!0),n.child}function Gu(e){var n=e.stateNode;n.pendingContext?Eo(e,n.pendingContext,n.pendingContext!==n.context):n.context&&Eo(e,n.context,!1),Ci(e,n.containerInfo)}function Bo(e,n,t,r,l){return vt(),xi(l),n.flags|=256,me(e,n,t,r),n.child}var $s={dehydrated:null,treeContext:null,retryLane:0};function Vs(e){return{baseLanes:e,cachePool:null,transitions:null}}function Xu(e,n,t){var r=n.pendingProps,l=X.current,s=!1,o=(n.flags&128)!==0,a;if((a=o)||(a=e!==null&&e.memoizedState===null?!1:(l&2)!==0),a?(s=!0,n.flags&=-129):(e===null||e.memoizedState!==null)&&(l|=1),H(X,l&1),e===null)return Ms(n),e=n.memoizedState,e!==null&&(e=e.dehydrated,e!==null)?(n.mode&1?e.data===\"$!\"?n.lanes=8:n.lanes=1073741824:n.lanes=1,null):(o=r.children,e=r.fallback,s?(r=n.mode,s=n.child,o={mode:\"hidden\",children:o},!(r&1)&&s!==null?(s.childLanes=0,s.pendingProps=o):s=jl(o,r,0,null),e=An(e,r,t,null),s.return=n,e.return=n,s.sibling=e,n.child=s,n.child.memoizedState=Vs(t),n.memoizedState=$s,e):Oi(n,o));if(l=e.memoizedState,l!==null&&(a=l.dehydrated,a!==null))return Tf(e,n,o,r,a,l,t);if(s){s=r.fallback,o=n.mode,l=e.child,a=l.sibling;var c={mode:\"hidden\",children:r.children};return!(o&1)&&n.child!==l?(r=n.child,r.childLanes=0,r.pendingProps=c,n.deletions=null):(r=Cn(l,c),r.subtreeFlags=l.subtreeFlags&14680064),a!==null?s=Cn(a,s):(s=An(s,o,t,null),s.flags|=2),s.return=n,r.return=n,r.sibling=s,n.child=r,r=s,s=n.child,o=e.child.memoizedState,o=o===null?Vs(t):{baseLanes:o.baseLanes|t,cachePool:null,transitions:o.transitions},s.memoizedState=o,s.childLanes=e.childLanes&~t,n.memoizedState=$s,r}return s=e.child,e=s.sibling,r=Cn(s,{mode:\"visible\",children:r.children}),!(n.mode&1)&&(r.lanes=t),r.return=n,r.sibling=null,e!==null&&(t=n.deletions,t===null?(n.deletions=[e],n.flags|=16):t.push(e)),n.child=r,n.memoizedState=null,r}function Oi(e,n){return n=jl({mode:\"visible\",children:n},e.mode,0,null),n.return=e,e.child=n}function Pr(e,n,t,r){return r!==null&&xi(r),gt(n,e.child,null,t),e=Oi(n,n.pendingProps.children),e.flags|=2,n.memoizedState=null,e}function Tf(e,n,t,r,l,s,o){if(t)return n.flags&256?(n.flags&=-257,r=ql(Error(S(422))),Pr(e,n,o,r)):n.memoizedState!==null?(n.child=e.child,n.flags|=128,null):(s=r.fallback,l=n.mode,r=jl({mode:\"visible\",children:r.children},l,0,null),s=An(s,l,o,null),s.flags|=2,r.return=n,s.return=n,r.sibling=s,n.child=r,n.mode&1&&gt(n,e.child,null,o),n.child.memoizedState=Vs(o),n.memoizedState=$s,s);if(!(n.mode&1))return Pr(e,n,o,null);if(l.data===\"$!\"){if(r=l.nextSibling&&l.nextSibling.dataset,r)var a=r.dgst;return r=a,s=Error(S(419)),r=ql(s,r,void 0),Pr(e,n,o,r)}if(a=(o&e.childLanes)!==0,we||a){if(r=ie,r!==null){switch(o&-o){case 4:l=2;break;case 16:l=8;break;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:l=32;break;case 536870912:l=268435456;break;default:l=0}l=l&(r.suspendedLanes|o)?0:l,l!==0&&l!==s.retryLane&&(s.retryLane=l,an(e,l),Qe(r,e,l,-1))}return $i(),r=ql(Error(S(421))),Pr(e,n,o,r)}return l.data===\"$?\"?(n.flags|=128,n.child=e.child,n=Wf.bind(null,e),l._reactRetry=n,null):(e=s.treeContext,Ee=wn(l.nextSibling),Pe=n,Y=!0,He=null,e!==null&&(Me[Oe++]=tn,Me[Oe++]=rn,Me[Oe++]=$n,tn=e.id,rn=e.overflow,$n=n),n=Oi(n,r.children),n.flags|=4096,n)}function Qo(e,n,t){e.lanes|=n;var r=e.alternate;r!==null&&(r.lanes|=n),Os(e.return,n,t)}function bl(e,n,t,r,l){var s=e.memoizedState;s===null?e.memoizedState={isBackwards:n,rendering:null,renderingStartTime:0,last:r,tail:t,tailMode:l}:(s.isBackwards=n,s.rendering=null,s.renderingStartTime=0,s.last=r,s.tail=t,s.tailMode=l)}function Zu(e,n,t){var r=n.pendingProps,l=r.revealOrder,s=r.tail;if(me(e,n,r.children,t),r=X.current,r&2)r=r&1|2,n.flags|=128;else{if(e!==null&&e.flags&128)e:for(e=n.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&Qo(e,t,n);else if(e.tag===19)Qo(e,t,n);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===n)break e;for(;e.sibling===null;){if(e.return===null||e.return===n)break e;e=e.return}e.sibling.return=e.return,e=e.sibling}r&=1}if(H(X,r),!(n.mode&1))n.memoizedState=null;else switch(l){case\"forwards\":for(t=n.child,l=null;t!==null;)e=t.alternate,e!==null&&il(e)===null&&(l=t),t=t.sibling;t=l,t===null?(l=n.child,n.child=null):(l=t.sibling,t.sibling=null),bl(n,!1,l,t,s);break;case\"backwards\":for(t=null,l=n.child,n.child=null;l!==null;){if(e=l.alternate,e!==null&&il(e)===null){n.child=l;break}e=l.sibling,l.sibling=t,t=l,l=e}bl(n,!0,t,null,s);break;case\"together\":bl(n,!1,null,null,void 0);break;default:n.memoizedState=null}return n.child}function $r(e,n){!(n.mode&1)&&e!==null&&(e.alternate=null,n.alternate=null,n.flags|=2)}function un(e,n,t){if(e!==null&&(n.dependencies=e.dependencies),Wn|=n.lanes,!(t&n.childLanes))return null;if(e!==null&&n.child!==e.child)throw Error(S(153));if(n.child!==null){for(e=n.child,t=Cn(e,e.pendingProps),n.child=t,t.return=n;e.sibling!==null;)e=e.sibling,t=t.sibling=Cn(e,e.pendingProps),t.return=n;t.sibling=null}return n.child}function zf(e,n,t){switch(n.tag){case 3:Gu(n),vt();break;case 5:wu(n);break;case 1:Ne(n.type)&&el(n);break;case 4:Ci(n,n.stateNode.containerInfo);break;case 10:var r=n.type._context,l=n.memoizedProps.value;H(rl,r._currentValue),r._currentValue=l;break;case 13:if(r=n.memoizedState,r!==null)return r.dehydrated!==null?(H(X,X.current&1),n.flags|=128,null):t&n.child.childLanes?Xu(e,n,t):(H(X,X.current&1),e=un(e,n,t),e!==null?e.sibling:null);H(X,X.current&1);break;case 19:if(r=(t&n.childLanes)!==0,e.flags&128){if(r)return Zu(e,n,t);n.flags|=128}if(l=n.memoizedState,l!==null&&(l.rendering=null,l.tail=null,l.lastEffect=null),H(X,X.current),r)break;return null;case 22:case 23:return n.lanes=0,Ku(e,n,t)}return un(e,n,t)}var Ju,Ws,qu,bu;Ju=function(e,n){for(var t=n.child;t!==null;){if(t.tag===5||t.tag===6)e.appendChild(t.stateNode);else if(t.tag!==4&&t.child!==null){t.child.return=t,t=t.child;continue}if(t===n)break;for(;t.sibling===null;){if(t.return===null||t.return===n)return;t=t.return}t.sibling.return=t.return,t=t.sibling}};Ws=function(){};qu=function(e,n,t,r){var l=e.memoizedProps;if(l!==r){e=n.stateNode,Dn(be.current);var s=null;switch(t){case\"input\":l=cs(e,l),r=cs(e,r),s=[];break;case\"select\":l=J({},l,{value:void 0}),r=J({},r,{value:void 0}),s=[];break;case\"textarea\":l=ps(e,l),r=ps(e,r),s=[];break;default:typeof l.onClick!=\"function\"&&typeof r.onClick==\"function\"&&(e.onclick=qr)}ms(t,r);var o;t=null;for(p in l)if(!r.hasOwnProperty(p)&&l.hasOwnProperty(p)&&l[p]!=null)if(p===\"style\"){var a=l[p];for(o in a)a.hasOwnProperty(o)&&(t||(t={}),t[o]=\"\")}else p!==\"dangerouslySetInnerHTML\"&&p!==\"children\"&&p!==\"suppressContentEditableWarning\"&&p!==\"suppressHydrationWarning\"&&p!==\"autoFocus\"&&(Qt.hasOwnProperty(p)?s||(s=[]):(s=s||[]).push(p,null));for(p in r){var c=r[p];if(a=l!=null?l[p]:void 0,r.hasOwnProperty(p)&&c!==a&&(c!=null||a!=null))if(p===\"style\")if(a){for(o in a)!a.hasOwnProperty(o)||c&&c.hasOwnProperty(o)||(t||(t={}),t[o]=\"\");for(o in c)c.hasOwnProperty(o)&&a[o]!==c[o]&&(t||(t={}),t[o]=c[o])}else t||(s||(s=[]),s.push(p,t)),t=c;else p===\"dangerouslySetInnerHTML\"?(c=c?c.__html:void 0,a=a?a.__html:void 0,c!=null&&a!==c&&(s=s||[]).push(p,c)):p===\"children\"?typeof c!=\"string\"&&typeof c!=\"number\"||(s=s||[]).push(p,\"\"+c):p!==\"suppressContentEditableWarning\"&&p!==\"suppressHydrationWarning\"&&(Qt.hasOwnProperty(p)?(c!=null&&p===\"onScroll\"&&B(\"scroll\",e),s||a===c||(s=[])):(s=s||[]).push(p,c))}t&&(s=s||[]).push(\"style\",t);var p=s;(n.updateQueue=p)&&(n.flags|=4)}};bu=function(e,n,t,r){t!==r&&(n.flags|=4)};function zt(e,n){if(!Y)switch(e.tailMode){case\"hidden\":n=e.tail;for(var t=null;n!==null;)n.alternate!==null&&(t=n),n=n.sibling;t===null?e.tail=null:t.sibling=null;break;case\"collapsed\":t=e.tail;for(var r=null;t!==null;)t.alternate!==null&&(r=t),t=t.sibling;r===null?n||e.tail===null?e.tail=null:e.tail.sibling=null:r.sibling=null}}function fe(e){var n=e.alternate!==null&&e.alternate.child===e.child,t=0,r=0;if(n)for(var l=e.child;l!==null;)t|=l.lanes|l.childLanes,r|=l.subtreeFlags&14680064,r|=l.flags&14680064,l.return=e,l=l.sibling;else for(l=e.child;l!==null;)t|=l.lanes|l.childLanes,r|=l.subtreeFlags,r|=l.flags,l.return=e,l=l.sibling;return e.subtreeFlags|=r,e.childLanes=t,n}function Lf(e,n,t){var r=n.pendingProps;switch(_i(n),n.tag){case 2:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return fe(n),null;case 1:return Ne(n.type)&&br(),fe(n),null;case 3:return r=n.stateNode,yt(),Q(Se),Q(he),Pi(),r.pendingContext&&(r.context=r.pendingContext,r.pendingContext=null),(e===null||e.child===null)&&(Cr(n)?n.flags|=4:e===null||e.memoizedState.isDehydrated&&!(n.flags&256)||(n.flags|=1024,He!==null&&(Zs(He),He=null))),Ws(e,n),fe(n),null;case 5:Ei(n);var l=Dn(rr.current);if(t=n.type,e!==null&&n.stateNode!=null)qu(e,n,t,r,l),e.ref!==n.ref&&(n.flags|=512,n.flags|=2097152);else{if(!r){if(n.stateNode===null)throw Error(S(166));return fe(n),null}if(e=Dn(be.current),Cr(n)){r=n.stateNode,t=n.type;var s=n.memoizedProps;switch(r[Je]=n,r[nr]=s,e=(n.mode&1)!==0,t){case\"dialog\":B(\"cancel\",r),B(\"close\",r);break;case\"iframe\":case\"object\":case\"embed\":B(\"load\",r);break;case\"video\":case\"audio\":for(l=0;l<It.length;l++)B(It[l],r);break;case\"source\":B(\"error\",r);break;case\"img\":case\"image\":case\"link\":B(\"error\",r),B(\"load\",r);break;case\"details\":B(\"toggle\",r);break;case\"input\":bi(r,s),B(\"invalid\",r);break;case\"select\":r._wrapperState={wasMultiple:!!s.multiple},B(\"invalid\",r);break;case\"textarea\":no(r,s),B(\"invalid\",r)}ms(t,s),l=null;for(var o in s)if(s.hasOwnProperty(o)){var a=s[o];o===\"children\"?typeof a==\"string\"?r.textContent!==a&&(s.suppressHydrationWarning!==!0&&jr(r.textContent,a,e),l=[\"children\",a]):typeof a==\"number\"&&r.textContent!==\"\"+a&&(s.suppressHydrationWarning!==!0&&jr(r.textContent,a,e),l=[\"children\",\"\"+a]):Qt.hasOwnProperty(o)&&a!=null&&o===\"onScroll\"&&B(\"scroll\",r)}switch(t){case\"input\":gr(r),eo(r,s,!0);break;case\"textarea\":gr(r),to(r);break;case\"select\":case\"option\":break;default:typeof s.onClick==\"function\"&&(r.onclick=qr)}r=l,n.updateQueue=r,r!==null&&(n.flags|=4)}else{o=l.nodeType===9?l:l.ownerDocument,e===\"http://www.w3.org/1999/xhtml\"&&(e=Ea(t)),e===\"http://www.w3.org/1999/xhtml\"?t===\"script\"?(e=o.createElement(\"div\"),e.innerHTML=\"<script><\\/script>\",e=e.removeChild(e.firstChild)):typeof r.is==\"string\"?e=o.createElement(t,{is:r.is}):(e=o.createElement(t),t===\"select\"&&(o=e,r.multiple?o.multiple=!0:r.size&&(o.size=r.size))):e=o.createElementNS(e,t),e[Je]=n,e[nr]=r,Ju(e,n,!1,!1),n.stateNode=e;e:{switch(o=vs(t,r),t){case\"dialog\":B(\"cancel\",e),B(\"close\",e),l=r;break;case\"iframe\":case\"object\":case\"embed\":B(\"load\",e),l=r;break;case\"video\":case\"audio\":for(l=0;l<It.length;l++)B(It[l],e);l=r;break;case\"source\":B(\"error\",e),l=r;break;case\"img\":case\"image\":case\"link\":B(\"error\",e),B(\"load\",e),l=r;break;case\"details\":B(\"toggle\",e),l=r;break;case\"input\":bi(e,r),l=cs(e,r),B(\"invalid\",e);break;case\"option\":l=r;break;case\"select\":e._wrapperState={wasMultiple:!!r.multiple},l=J({},r,{value:void 0}),B(\"invalid\",e);break;case\"textarea\":no(e,r),l=ps(e,r),B(\"invalid\",e);break;default:l=r}ms(t,l),a=l;for(s in a)if(a.hasOwnProperty(s)){var c=a[s];s===\"style\"?za(e,c):s===\"dangerouslySetInnerHTML\"?(c=c?c.__html:void 0,c!=null&&Pa(e,c)):s===\"children\"?typeof c==\"string\"?(t!==\"textarea\"||c!==\"\")&&Kt(e,c):typeof c==\"number\"&&Kt(e,\"\"+c):s!==\"suppressContentEditableWarning\"&&s!==\"suppressHydrationWarning\"&&s!==\"autoFocus\"&&(Qt.hasOwnProperty(s)?c!=null&&s===\"onScroll\"&&B(\"scroll\",e):c!=null&&li(e,s,c,o))}switch(t){case\"input\":gr(e),eo(e,r,!1);break;case\"textarea\":gr(e),to(e);break;case\"option\":r.value!=null&&e.setAttribute(\"value\",\"\"+En(r.value));break;case\"select\":e.multiple=!!r.multiple,s=r.value,s!=null?at(e,!!r.multiple,s,!1):r.defaultValue!=null&&at(e,!!r.multiple,r.defaultValue,!0);break;default:typeof l.onClick==\"function\"&&(e.onclick=qr)}switch(t){case\"button\":case\"input\":case\"select\":case\"textarea\":r=!!r.autoFocus;break e;case\"img\":r=!0;break e;default:r=!1}}r&&(n.flags|=4)}n.ref!==null&&(n.flags|=512,n.flags|=2097152)}return fe(n),null;case 6:if(e&&n.stateNode!=null)bu(e,n,e.memoizedProps,r);else{if(typeof r!=\"string\"&&n.stateNode===null)throw Error(S(166));if(t=Dn(rr.current),Dn(be.current),Cr(n)){if(r=n.stateNode,t=n.memoizedProps,r[Je]=n,(s=r.nodeValue!==t)&&(e=Pe,e!==null))switch(e.tag){case 3:jr(r.nodeValue,t,(e.mode&1)!==0);break;case 5:e.memoizedProps.suppressHydrationWarning!==!0&&jr(r.nodeValue,t,(e.mode&1)!==0)}s&&(n.flags|=4)}else r=(t.nodeType===9?t:t.ownerDocument).createTextNode(r),r[Je]=n,n.stateNode=r}return fe(n),null;case 13:if(Q(X),r=n.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(Y&&Ee!==null&&n.mode&1&&!(n.flags&128))gu(),vt(),n.flags|=98560,s=!1;else if(s=Cr(n),r!==null&&r.dehydrated!==null){if(e===null){if(!s)throw Error(S(318));if(s=n.memoizedState,s=s!==null?s.dehydrated:null,!s)throw Error(S(317));s[Je]=n}else vt(),!(n.flags&128)&&(n.memoizedState=null),n.flags|=4;fe(n),s=!1}else He!==null&&(Zs(He),He=null),s=!0;if(!s)return n.flags&65536?n:null}return n.flags&128?(n.lanes=t,n):(r=r!==null,r!==(e!==null&&e.memoizedState!==null)&&r&&(n.child.flags|=8192,n.mode&1&&(e===null||X.current&1?le===0&&(le=3):$i())),n.updateQueue!==null&&(n.flags|=4),fe(n),null);case 4:return yt(),Ws(e,n),e===null&&bt(n.stateNode.containerInfo),fe(n),null;case 10:return Si(n.type._context),fe(n),null;case 17:return Ne(n.type)&&br(),fe(n),null;case 19:if(Q(X),s=n.memoizedState,s===null)return fe(n),null;if(r=(n.flags&128)!==0,o=s.rendering,o===null)if(r)zt(s,!1);else{if(le!==0||e!==null&&e.flags&128)for(e=n.child;e!==null;){if(o=il(e),o!==null){for(n.flags|=128,zt(s,!1),r=o.updateQueue,r!==null&&(n.updateQueue=r,n.flags|=4),n.subtreeFlags=0,r=t,t=n.child;t!==null;)s=t,e=r,s.flags&=14680066,o=s.alternate,o===null?(s.childLanes=0,s.lanes=e,s.child=null,s.subtreeFlags=0,s.memoizedProps=null,s.memoizedState=null,s.updateQueue=null,s.dependencies=null,s.stateNode=null):(s.childLanes=o.childLanes,s.lanes=o.lanes,s.child=o.child,s.subtreeFlags=0,s.deletions=null,s.memoizedProps=o.memoizedProps,s.memoizedState=o.memoizedState,s.updateQueue=o.updateQueue,s.type=o.type,e=o.dependencies,s.dependencies=e===null?null:{lanes:e.lanes,firstContext:e.firstContext}),t=t.sibling;return H(X,X.current&1|2),n.child}e=e.sibling}s.tail!==null&&b()>xt&&(n.flags|=128,r=!0,zt(s,!1),n.lanes=4194304)}else{if(!r)if(e=il(o),e!==null){if(n.flags|=128,r=!0,t=e.updateQueue,t!==null&&(n.updateQueue=t,n.flags|=4),zt(s,!0),s.tail===null&&s.tailMode===\"hidden\"&&!o.alternate&&!Y)return fe(n),null}else 2*b()-s.renderingStartTime>xt&&t!==1073741824&&(n.flags|=128,r=!0,zt(s,!1),n.lanes=4194304);s.isBackwards?(o.sibling=n.child,n.child=o):(t=s.last,t!==null?t.sibling=o:n.child=o,s.last=o)}return s.tail!==null?(n=s.tail,s.rendering=n,s.tail=n.sibling,s.renderingStartTime=b(),n.sibling=null,t=X.current,H(X,r?t&1|2:t&1),n):(fe(n),null);case 22:case 23:return Ui(),r=n.memoizedState!==null,e!==null&&e.memoizedState!==null!==r&&(n.flags|=8192),r&&n.mode&1?Ce&1073741824&&(fe(n),n.subtreeFlags&6&&(n.flags|=8192)):fe(n),null;case 24:return null;case 25:return null}throw Error(S(156,n.tag))}function Rf(e,n){switch(_i(n),n.tag){case 1:return Ne(n.type)&&br(),e=n.flags,e&65536?(n.flags=e&-65537|128,n):null;case 3:return yt(),Q(Se),Q(he),Pi(),e=n.flags,e&65536&&!(e&128)?(n.flags=e&-65537|128,n):null;case 5:return Ei(n),null;case 13:if(Q(X),e=n.memoizedState,e!==null&&e.dehydrated!==null){if(n.alternate===null)throw Error(S(340));vt()}return e=n.flags,e&65536?(n.flags=e&-65537|128,n):null;case 19:return Q(X),null;case 4:return yt(),null;case 10:return Si(n.type._context),null;case 22:case 23:return Ui(),null;case 24:return null;default:return null}}var Tr=!1,pe=!1,Mf=typeof WeakSet==\"function\"?WeakSet:Set,P=null;function it(e,n){var t=e.ref;if(t!==null)if(typeof t==\"function\")try{t(null)}catch(r){q(e,n,r)}else t.current=null}function Hs(e,n,t){try{t()}catch(r){q(e,n,r)}}var Ko=!1;function Of(e,n){if(Cs=Xr,e=lu(),gi(e)){if(\"selectionStart\"in e)var t={start:e.selectionStart,end:e.selectionEnd};else e:{t=(t=e.ownerDocument)&&t.defaultView||window;var r=t.getSelection&&t.getSelection();if(r&&r.rangeCount!==0){t=r.anchorNode;var l=r.anchorOffset,s=r.focusNode;r=r.focusOffset;try{t.nodeType,s.nodeType}catch{t=null;break e}var o=0,a=-1,c=-1,p=0,v=0,m=e,h=null;n:for(;;){for(var y;m!==t||l!==0&&m.nodeType!==3||(a=o+l),m!==s||r!==0&&m.nodeType!==3||(c=o+r),m.nodeType===3&&(o+=m.nodeValue.length),(y=m.firstChild)!==null;)h=m,m=y;for(;;){if(m===e)break n;if(h===t&&++p===l&&(a=o),h===s&&++v===r&&(c=o),(y=m.nextSibling)!==null)break;m=h,h=m.parentNode}m=y}t=a===-1||c===-1?null:{start:a,end:c}}else t=null}t=t||{start:0,end:0}}else t=null;for(Es={focusedElem:e,selectionRange:t},Xr=!1,P=n;P!==null;)if(n=P,e=n.child,(n.subtreeFlags&1028)!==0&&e!==null)e.return=n,P=e;else for(;P!==null;){n=P;try{var x=n.alternate;if(n.flags&1024)switch(n.tag){case 0:case 11:case 15:break;case 1:if(x!==null){var k=x.memoizedProps,M=x.memoizedState,d=n.stateNode,u=d.getSnapshotBeforeUpdate(n.elementType===n.type?k:Ve(n.type,k),M);d.__reactInternalSnapshotBeforeUpdate=u}break;case 3:var f=n.stateNode.containerInfo;f.nodeType===1?f.textContent=\"\":f.nodeType===9&&f.documentElement&&f.removeChild(f.documentElement);break;case 5:case 6:case 4:case 17:break;default:throw Error(S(163))}}catch(_){q(n,n.return,_)}if(e=n.sibling,e!==null){e.return=n.return,P=e;break}P=n.return}return x=Ko,Ko=!1,x}function Wt(e,n,t){var r=n.updateQueue;if(r=r!==null?r.lastEffect:null,r!==null){var l=r=r.next;do{if((l.tag&e)===e){var s=l.destroy;l.destroy=void 0,s!==void 0&&Hs(n,t,s)}l=l.next}while(l!==r)}}function Sl(e,n){if(n=n.updateQueue,n=n!==null?n.lastEffect:null,n!==null){var t=n=n.next;do{if((t.tag&e)===e){var r=t.create;t.destroy=r()}t=t.next}while(t!==n)}}function Bs(e){var n=e.ref;if(n!==null){var t=e.stateNode;switch(e.tag){case 5:e=t;break;default:e=t}typeof n==\"function\"?n(e):n.current=e}}function ec(e){var n=e.alternate;n!==null&&(e.alternate=null,ec(n)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(n=e.stateNode,n!==null&&(delete n[Je],delete n[nr],delete n[zs],delete n[vf],delete n[gf])),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}function nc(e){return e.tag===5||e.tag===3||e.tag===4}function Yo(e){e:for(;;){for(;e.sibling===null;){if(e.return===null||nc(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.flags&2||e.child===null||e.tag===4)continue e;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Qs(e,n,t){var r=e.tag;if(r===5||r===6)e=e.stateNode,n?t.nodeType===8?t.parentNode.insertBefore(e,n):t.insertBefore(e,n):(t.nodeType===8?(n=t.parentNode,n.insertBefore(e,t)):(n=t,n.appendChild(e)),t=t._reactRootContainer,t!=null||n.onclick!==null||(n.onclick=qr));else if(r!==4&&(e=e.child,e!==null))for(Qs(e,n,t),e=e.sibling;e!==null;)Qs(e,n,t),e=e.sibling}function Ks(e,n,t){var r=e.tag;if(r===5||r===6)e=e.stateNode,n?t.insertBefore(e,n):t.appendChild(e);else if(r!==4&&(e=e.child,e!==null))for(Ks(e,n,t),e=e.sibling;e!==null;)Ks(e,n,t),e=e.sibling}var ae=null,We=!1;function fn(e,n,t){for(t=t.child;t!==null;)tc(e,n,t),t=t.sibling}function tc(e,n,t){if(qe&&typeof qe.onCommitFiberUnmount==\"function\")try{qe.onCommitFiberUnmount(ml,t)}catch{}switch(t.tag){case 5:pe||it(t,n);case 6:var r=ae,l=We;ae=null,fn(e,n,t),ae=r,We=l,ae!==null&&(We?(e=ae,t=t.stateNode,e.nodeType===8?e.parentNode.removeChild(t):e.removeChild(t)):ae.removeChild(t.stateNode));break;case 18:ae!==null&&(We?(e=ae,t=t.stateNode,e.nodeType===8?Kl(e.parentNode,t):e.nodeType===1&&Kl(e,t),Zt(e)):Kl(ae,t.stateNode));break;case 4:r=ae,l=We,ae=t.stateNode.containerInfo,We=!0,fn(e,n,t),ae=r,We=l;break;case 0:case 11:case 14:case 15:if(!pe&&(r=t.updateQueue,r!==null&&(r=r.lastEffect,r!==null))){l=r=r.next;do{var s=l,o=s.destroy;s=s.tag,o!==void 0&&(s&2||s&4)&&Hs(t,n,o),l=l.next}while(l!==r)}fn(e,n,t);break;case 1:if(!pe&&(it(t,n),r=t.stateNode,typeof r.componentWillUnmount==\"function\"))try{r.props=t.memoizedProps,r.state=t.memoizedState,r.componentWillUnmount()}catch(a){q(t,n,a)}fn(e,n,t);break;case 21:fn(e,n,t);break;case 22:t.mode&1?(pe=(r=pe)||t.memoizedState!==null,fn(e,n,t),pe=r):fn(e,n,t);break;default:fn(e,n,t)}}function Go(e){var n=e.updateQueue;if(n!==null){e.updateQueue=null;var t=e.stateNode;t===null&&(t=e.stateNode=new Mf),n.forEach(function(r){var l=Hf.bind(null,e,r);t.has(r)||(t.add(r),r.then(l,l))})}}function $e(e,n){var t=n.deletions;if(t!==null)for(var r=0;r<t.length;r++){var l=t[r];try{var s=e,o=n,a=o;e:for(;a!==null;){switch(a.tag){case 5:ae=a.stateNode,We=!1;break e;case 3:ae=a.stateNode.containerInfo,We=!0;break e;case 4:ae=a.stateNode.containerInfo,We=!0;break e}a=a.return}if(ae===null)throw Error(S(160));tc(s,o,l),ae=null,We=!1;var c=l.alternate;c!==null&&(c.return=null),l.return=null}catch(p){q(l,n,p)}}if(n.subtreeFlags&12854)for(n=n.child;n!==null;)rc(n,e),n=n.sibling}function rc(e,n){var t=e.alternate,r=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:if($e(n,e),Xe(e),r&4){try{Wt(3,e,e.return),Sl(3,e)}catch(k){q(e,e.return,k)}try{Wt(5,e,e.return)}catch(k){q(e,e.return,k)}}break;case 1:$e(n,e),Xe(e),r&512&&t!==null&&it(t,t.return);break;case 5:if($e(n,e),Xe(e),r&512&&t!==null&&it(t,t.return),e.flags&32){var l=e.stateNode;try{Kt(l,\"\")}catch(k){q(e,e.return,k)}}if(r&4&&(l=e.stateNode,l!=null)){var s=e.memoizedProps,o=t!==null?t.memoizedProps:s,a=e.type,c=e.updateQueue;if(e.updateQueue=null,c!==null)try{a===\"input\"&&s.type===\"radio\"&&s.name!=null&&ja(l,s),vs(a,o);var p=vs(a,s);for(o=0;o<c.length;o+=2){var v=c[o],m=c[o+1];v===\"style\"?za(l,m):v===\"dangerouslySetInnerHTML\"?Pa(l,m):v===\"children\"?Kt(l,m):li(l,v,m,p)}switch(a){case\"input\":ds(l,s);break;case\"textarea\":Ca(l,s);break;case\"select\":var h=l._wrapperState.wasMultiple;l._wrapperState.wasMultiple=!!s.multiple;var y=s.value;y!=null?at(l,!!s.multiple,y,!1):h!==!!s.multiple&&(s.defaultValue!=null?at(l,!!s.multiple,s.defaultValue,!0):at(l,!!s.multiple,s.multiple?[]:\"\",!1))}l[nr]=s}catch(k){q(e,e.return,k)}}break;case 6:if($e(n,e),Xe(e),r&4){if(e.stateNode===null)throw Error(S(162));l=e.stateNode,s=e.memoizedProps;try{l.nodeValue=s}catch(k){q(e,e.return,k)}}break;case 3:if($e(n,e),Xe(e),r&4&&t!==null&&t.memoizedState.isDehydrated)try{Zt(n.containerInfo)}catch(k){q(e,e.return,k)}break;case 4:$e(n,e),Xe(e);break;case 13:$e(n,e),Xe(e),l=e.child,l.flags&8192&&(s=l.memoizedState!==null,l.stateNode.isHidden=s,!s||l.alternate!==null&&l.alternate.memoizedState!==null||(Fi=b())),r&4&&Go(e);break;case 22:if(v=t!==null&&t.memoizedState!==null,e.mode&1?(pe=(p=pe)||v,$e(n,e),pe=p):$e(n,e),Xe(e),r&8192){if(p=e.memoizedState!==null,(e.stateNode.isHidden=p)&&!v&&e.mode&1)for(P=e,v=e.child;v!==null;){for(m=P=v;P!==null;){switch(h=P,y=h.child,h.tag){case 0:case 11:case 14:case 15:Wt(4,h,h.return);break;case 1:it(h,h.return);var x=h.stateNode;if(typeof x.componentWillUnmount==\"function\"){r=h,t=h.return;try{n=r,x.props=n.memoizedProps,x.state=n.memoizedState,x.componentWillUnmount()}catch(k){q(r,t,k)}}break;case 5:it(h,h.return);break;case 22:if(h.memoizedState!==null){Zo(m);continue}}y!==null?(y.return=h,P=y):Zo(m)}v=v.sibling}e:for(v=null,m=e;;){if(m.tag===5){if(v===null){v=m;try{l=m.stateNode,p?(s=l.style,typeof s.setProperty==\"function\"?s.setProperty(\"display\",\"none\",\"important\"):s.display=\"none\"):(a=m.stateNode,c=m.memoizedProps.style,o=c!=null&&c.hasOwnProperty(\"display\")?c.display:null,a.style.display=Ta(\"display\",o))}catch(k){q(e,e.return,k)}}}else if(m.tag===6){if(v===null)try{m.stateNode.nodeValue=p?\"\":m.memoizedProps}catch(k){q(e,e.return,k)}}else if((m.tag!==22&&m.tag!==23||m.memoizedState===null||m===e)&&m.child!==null){m.child.return=m,m=m.child;continue}if(m===e)break e;for(;m.sibling===null;){if(m.return===null||m.return===e)break e;v===m&&(v=null),m=m.return}v===m&&(v=null),m.sibling.return=m.return,m=m.sibling}}break;case 19:$e(n,e),Xe(e),r&4&&Go(e);break;case 21:break;default:$e(n,e),Xe(e)}}function Xe(e){var n=e.flags;if(n&2){try{e:{for(var t=e.return;t!==null;){if(nc(t)){var r=t;break e}t=t.return}throw Error(S(160))}switch(r.tag){case 5:var l=r.stateNode;r.flags&32&&(Kt(l,\"\"),r.flags&=-33);var s=Yo(e);Ks(e,s,l);break;case 3:case 4:var o=r.stateNode.containerInfo,a=Yo(e);Qs(e,a,o);break;default:throw Error(S(161))}}catch(c){q(e,e.return,c)}e.flags&=-3}n&4096&&(e.flags&=-4097)}function If(e,n,t){P=e,lc(e)}function lc(e,n,t){for(var r=(e.mode&1)!==0;P!==null;){var l=P,s=l.child;if(l.tag===22&&r){var o=l.memoizedState!==null||Tr;if(!o){var a=l.alternate,c=a!==null&&a.memoizedState!==null||pe;a=Tr;var p=pe;if(Tr=o,(pe=c)&&!p)for(P=l;P!==null;)o=P,c=o.child,o.tag===22&&o.memoizedState!==null?Jo(l):c!==null?(c.return=o,P=c):Jo(l);for(;s!==null;)P=s,lc(s),s=s.sibling;P=l,Tr=a,pe=p}Xo(e)}else l.subtreeFlags&8772&&s!==null?(s.return=l,P=s):Xo(e)}}function Xo(e){for(;P!==null;){var n=P;if(n.flags&8772){var t=n.alternate;try{if(n.flags&8772)switch(n.tag){case 0:case 11:case 15:pe||Sl(5,n);break;case 1:var r=n.stateNode;if(n.flags&4&&!pe)if(t===null)r.componentDidMount();else{var l=n.elementType===n.type?t.memoizedProps:Ve(n.type,t.memoizedProps);r.componentDidUpdate(l,t.memoizedState,r.__reactInternalSnapshotBeforeUpdate)}var s=n.updateQueue;s!==null&&Mo(n,s,r);break;case 3:var o=n.updateQueue;if(o!==null){if(t=null,n.child!==null)switch(n.child.tag){case 5:t=n.child.stateNode;break;case 1:t=n.child.stateNode}Mo(n,o,t)}break;case 5:var a=n.stateNode;if(t===null&&n.flags&4){t=a;var c=n.memoizedProps;switch(n.type){case\"button\":case\"input\":case\"select\":case\"textarea\":c.autoFocus&&t.focus();break;case\"img\":c.src&&(t.src=c.src)}}break;case 6:break;case 4:break;case 12:break;case 13:if(n.memoizedState===null){var p=n.alternate;if(p!==null){var v=p.memoizedState;if(v!==null){var m=v.dehydrated;m!==null&&Zt(m)}}}break;case 19:case 17:case 21:case 22:case 23:case 25:break;default:throw Error(S(163))}pe||n.flags&512&&Bs(n)}catch(h){q(n,n.return,h)}}if(n===e){P=null;break}if(t=n.sibling,t!==null){t.return=n.return,P=t;break}P=n.return}}function Zo(e){for(;P!==null;){var n=P;if(n===e){P=null;break}var t=n.sibling;if(t!==null){t.return=n.return,P=t;break}P=n.return}}function Jo(e){for(;P!==null;){var n=P;try{switch(n.tag){case 0:case 11:case 15:var t=n.return;try{Sl(4,n)}catch(c){q(n,t,c)}break;case 1:var r=n.stateNode;if(typeof r.componentDidMount==\"function\"){var l=n.return;try{r.componentDidMount()}catch(c){q(n,l,c)}}var s=n.return;try{Bs(n)}catch(c){q(n,s,c)}break;case 5:var o=n.return;try{Bs(n)}catch(c){q(n,o,c)}}}catch(c){q(n,n.return,c)}if(n===e){P=null;break}var a=n.sibling;if(a!==null){a.return=n.return,P=a;break}P=n.return}}var Df=Math.ceil,ul=cn.ReactCurrentDispatcher,Ii=cn.ReactCurrentOwner,De=cn.ReactCurrentBatchConfig,U=0,ie=null,te=null,ue=0,Ce=0,ot=zn(0),le=0,or=null,Wn=0,Nl=0,Di=0,Ht=null,ke=null,Fi=0,xt=1/0,en=null,cl=!1,Ys=null,Nn=null,zr=!1,yn=null,dl=0,Bt=0,Gs=null,Vr=-1,Wr=0;function ve(){return U&6?b():Vr!==-1?Vr:Vr=b()}function jn(e){return e.mode&1?U&2&&ue!==0?ue&-ue:_f.transition!==null?(Wr===0&&(Wr=Wa()),Wr):(e=V,e!==0||(e=window.event,e=e===void 0?16:Xa(e.type)),e):1}function Qe(e,n,t,r){if(50<Bt)throw Bt=0,Gs=null,Error(S(185));ur(e,t,r),(!(U&2)||e!==ie)&&(e===ie&&(!(U&2)&&(Nl|=t),le===4&&vn(e,ue)),je(e,r),t===1&&U===0&&!(n.mode&1)&&(xt=b()+500,xl&&Ln()))}function je(e,n){var t=e.callbackNode;yd(e,n);var r=Gr(e,e===ie?ue:0);if(r===0)t!==null&&so(t),e.callbackNode=null,e.callbackPriority=0;else if(n=r&-r,e.callbackPriority!==n){if(t!=null&&so(t),n===1)e.tag===0?yf(qo.bind(null,e)):hu(qo.bind(null,e)),hf(function(){!(U&6)&&Ln()}),t=null;else{switch(Ha(r)){case 1:t=ui;break;case 4:t=$a;break;case 16:t=Yr;break;case 536870912:t=Va;break;default:t=Yr}t=fc(t,sc.bind(null,e))}e.callbackPriority=n,e.callbackNode=t}}function sc(e,n){if(Vr=-1,Wr=0,U&6)throw Error(S(327));var t=e.callbackNode;if(pt()&&e.callbackNode!==t)return null;var r=Gr(e,e===ie?ue:0);if(r===0)return null;if(r&30||r&e.expiredLanes||n)n=fl(e,r);else{n=r;var l=U;U|=2;var s=oc();(ie!==e||ue!==n)&&(en=null,xt=b()+500,Fn(e,n));do try{Uf();break}catch(a){ic(e,a)}while(!0);wi(),ul.current=s,U=l,te!==null?n=0:(ie=null,ue=0,n=le)}if(n!==0){if(n===2&&(l=ks(e),l!==0&&(r=l,n=Xs(e,l))),n===1)throw t=or,Fn(e,0),vn(e,r),je(e,b()),t;if(n===6)vn(e,r);else{if(l=e.current.alternate,!(r&30)&&!Ff(l)&&(n=fl(e,r),n===2&&(s=ks(e),s!==0&&(r=s,n=Xs(e,s))),n===1))throw t=or,Fn(e,0),vn(e,r),je(e,b()),t;switch(e.finishedWork=l,e.finishedLanes=r,n){case 0:case 1:throw Error(S(345));case 2:Mn(e,ke,en);break;case 3:if(vn(e,r),(r&130023424)===r&&(n=Fi+500-b(),10<n)){if(Gr(e,0)!==0)break;if(l=e.suspendedLanes,(l&r)!==r){ve(),e.pingedLanes|=e.suspendedLanes&l;break}e.timeoutHandle=Ts(Mn.bind(null,e,ke,en),n);break}Mn(e,ke,en);break;case 4:if(vn(e,r),(r&4194240)===r)break;for(n=e.eventTimes,l=-1;0<r;){var o=31-Be(r);s=1<<o,o=n[o],o>l&&(l=o),r&=~s}if(r=l,r=b()-r,r=(120>r?120:480>r?480:1080>r?1080:1920>r?1920:3e3>r?3e3:4320>r?4320:1960*Df(r/1960))-r,10<r){e.timeoutHandle=Ts(Mn.bind(null,e,ke,en),r);break}Mn(e,ke,en);break;case 5:Mn(e,ke,en);break;default:throw Error(S(329))}}}return je(e,b()),e.callbackNode===t?sc.bind(null,e):null}function Xs(e,n){var t=Ht;return e.current.memoizedState.isDehydrated&&(Fn(e,n).flags|=256),e=fl(e,n),e!==2&&(n=ke,ke=t,n!==null&&Zs(n)),e}function Zs(e){ke===null?ke=e:ke.push.apply(ke,e)}function Ff(e){for(var n=e;;){if(n.flags&16384){var t=n.updateQueue;if(t!==null&&(t=t.stores,t!==null))for(var r=0;r<t.length;r++){var l=t[r],s=l.getSnapshot;l=l.value;try{if(!Ke(s(),l))return!1}catch{return!1}}}if(t=n.child,n.subtreeFlags&16384&&t!==null)t.return=n,n=t;else{if(n===e)break;for(;n.sibling===null;){if(n.return===null||n.return===e)return!0;n=n.return}n.sibling.return=n.return,n=n.sibling}}return!0}function vn(e,n){for(n&=~Di,n&=~Nl,e.suspendedLanes|=n,e.pingedLanes&=~n,e=e.expirationTimes;0<n;){var t=31-Be(n),r=1<<t;e[t]=-1,n&=~r}}function qo(e){if(U&6)throw Error(S(327));pt();var n=Gr(e,0);if(!(n&1))return je(e,b()),null;var t=fl(e,n);if(e.tag!==0&&t===2){var r=ks(e);r!==0&&(n=r,t=Xs(e,r))}if(t===1)throw t=or,Fn(e,0),vn(e,n),je(e,b()),t;if(t===6)throw Error(S(345));return e.finishedWork=e.current.alternate,e.finishedLanes=n,Mn(e,ke,en),je(e,b()),null}function Ai(e,n){var t=U;U|=1;try{return e(n)}finally{U=t,U===0&&(xt=b()+500,xl&&Ln())}}function Hn(e){yn!==null&&yn.tag===0&&!(U&6)&&pt();var n=U;U|=1;var t=De.transition,r=V;try{if(De.transition=null,V=1,e)return e()}finally{V=r,De.transition=t,U=n,!(U&6)&&Ln()}}function Ui(){Ce=ot.current,Q(ot)}function Fn(e,n){e.finishedWork=null,e.finishedLanes=0;var t=e.timeoutHandle;if(t!==-1&&(e.timeoutHandle=-1,pf(t)),te!==null)for(t=te.return;t!==null;){var r=t;switch(_i(r),r.tag){case 1:r=r.type.childContextTypes,r!=null&&br();break;case 3:yt(),Q(Se),Q(he),Pi();break;case 5:Ei(r);break;case 4:yt();break;case 13:Q(X);break;case 19:Q(X);break;case 10:Si(r.type._context);break;case 22:case 23:Ui()}t=t.return}if(ie=e,te=e=Cn(e.current,null),ue=Ce=n,le=0,or=null,Di=Nl=Wn=0,ke=Ht=null,In!==null){for(n=0;n<In.length;n++)if(t=In[n],r=t.interleaved,r!==null){t.interleaved=null;var l=r.next,s=t.pending;if(s!==null){var o=s.next;s.next=l,r.next=o}t.pending=r}In=null}return e}function ic(e,n){do{var t=te;try{if(wi(),Ar.current=al,ol){for(var r=Z.memoizedState;r!==null;){var l=r.queue;l!==null&&(l.pending=null),r=r.next}ol=!1}if(Vn=0,se=re=Z=null,Vt=!1,lr=0,Ii.current=null,t===null||t.return===null){le=1,or=n,te=null;break}e:{var s=e,o=t.return,a=t,c=n;if(n=ue,a.flags|=32768,c!==null&&typeof c==\"object\"&&typeof c.then==\"function\"){var p=c,v=a,m=v.tag;if(!(v.mode&1)&&(m===0||m===11||m===15)){var h=v.alternate;h?(v.updateQueue=h.updateQueue,v.memoizedState=h.memoizedState,v.lanes=h.lanes):(v.updateQueue=null,v.memoizedState=null)}var y=Uo(o);if(y!==null){y.flags&=-257,$o(y,o,a,s,n),y.mode&1&&Ao(s,p,n),n=y,c=p;var x=n.updateQueue;if(x===null){var k=new Set;k.add(c),n.updateQueue=k}else x.add(c);break e}else{if(!(n&1)){Ao(s,p,n),$i();break e}c=Error(S(426))}}else if(Y&&a.mode&1){var M=Uo(o);if(M!==null){!(M.flags&65536)&&(M.flags|=256),$o(M,o,a,s,n),xi(_t(c,a));break e}}s=c=_t(c,a),le!==4&&(le=2),Ht===null?Ht=[s]:Ht.push(s),s=o;do{switch(s.tag){case 3:s.flags|=65536,n&=-n,s.lanes|=n;var d=Hu(s,c,n);Ro(s,d);break e;case 1:a=c;var u=s.type,f=s.stateNode;if(!(s.flags&128)&&(typeof u.getDerivedStateFromError==\"function\"||f!==null&&typeof f.componentDidCatch==\"function\"&&(Nn===null||!Nn.has(f)))){s.flags|=65536,n&=-n,s.lanes|=n;var _=Bu(s,a,n);Ro(s,_);break e}}s=s.return}while(s!==null)}uc(t)}catch(w){n=w,te===t&&t!==null&&(te=t=t.return);continue}break}while(!0)}function oc(){var e=ul.current;return ul.current=al,e===null?al:e}function $i(){(le===0||le===3||le===2)&&(le=4),ie===null||!(Wn&268435455)&&!(Nl&268435455)||vn(ie,ue)}function fl(e,n){var t=U;U|=2;var r=oc();(ie!==e||ue!==n)&&(en=null,Fn(e,n));do try{Af();break}catch(l){ic(e,l)}while(!0);if(wi(),U=t,ul.current=r,te!==null)throw Error(S(261));return ie=null,ue=0,le}function Af(){for(;te!==null;)ac(te)}function Uf(){for(;te!==null&&!ud();)ac(te)}function ac(e){var n=dc(e.alternate,e,Ce);e.memoizedProps=e.pendingProps,n===null?uc(e):te=n,Ii.current=null}function uc(e){var n=e;do{var t=n.alternate;if(e=n.return,n.flags&32768){if(t=Rf(t,n),t!==null){t.flags&=32767,te=t;return}if(e!==null)e.flags|=32768,e.subtreeFlags=0,e.deletions=null;else{le=6,te=null;return}}else if(t=Lf(t,n,Ce),t!==null){te=t;return}if(n=n.sibling,n!==null){te=n;return}te=n=e}while(n!==null);le===0&&(le=5)}function Mn(e,n,t){var r=V,l=De.transition;try{De.transition=null,V=1,$f(e,n,t,r)}finally{De.transition=l,V=r}return null}function $f(e,n,t,r){do pt();while(yn!==null);if(U&6)throw Error(S(327));t=e.finishedWork;var l=e.finishedLanes;if(t===null)return null;if(e.finishedWork=null,e.finishedLanes=0,t===e.current)throw Error(S(177));e.callbackNode=null,e.callbackPriority=0;var s=t.lanes|t.childLanes;if(_d(e,s),e===ie&&(te=ie=null,ue=0),!(t.subtreeFlags&2064)&&!(t.flags&2064)||zr||(zr=!0,fc(Yr,function(){return pt(),null})),s=(t.flags&15990)!==0,t.subtreeFlags&15990||s){s=De.transition,De.transition=null;var o=V;V=1;var a=U;U|=4,Ii.current=null,Of(e,t),rc(t,e),sf(Es),Xr=!!Cs,Es=Cs=null,e.current=t,If(t),cd(),U=a,V=o,De.transition=s}else e.current=t;if(zr&&(zr=!1,yn=e,dl=l),s=e.pendingLanes,s===0&&(Nn=null),pd(t.stateNode),je(e,b()),n!==null)for(r=e.onRecoverableError,t=0;t<n.length;t++)l=n[t],r(l.value,{componentStack:l.stack,digest:l.digest});if(cl)throw cl=!1,e=Ys,Ys=null,e;return dl&1&&e.tag!==0&&pt(),s=e.pendingLanes,s&1?e===Gs?Bt++:(Bt=0,Gs=e):Bt=0,Ln(),null}function pt(){if(yn!==null){var e=Ha(dl),n=De.transition,t=V;try{if(De.transition=null,V=16>e?16:e,yn===null)var r=!1;else{if(e=yn,yn=null,dl=0,U&6)throw Error(S(331));var l=U;for(U|=4,P=e.current;P!==null;){var s=P,o=s.child;if(P.flags&16){var a=s.deletions;if(a!==null){for(var c=0;c<a.length;c++){var p=a[c];for(P=p;P!==null;){var v=P;switch(v.tag){case 0:case 11:case 15:Wt(8,v,s)}var m=v.child;if(m!==null)m.return=v,P=m;else for(;P!==null;){v=P;var h=v.sibling,y=v.return;if(ec(v),v===p){P=null;break}if(h!==null){h.return=y,P=h;break}P=y}}}var x=s.alternate;if(x!==null){var k=x.child;if(k!==null){x.child=null;do{var M=k.sibling;k.sibling=null,k=M}while(k!==null)}}P=s}}if(s.subtreeFlags&2064&&o!==null)o.return=s,P=o;else e:for(;P!==null;){if(s=P,s.flags&2048)switch(s.tag){case 0:case 11:case 15:Wt(9,s,s.return)}var d=s.sibling;if(d!==null){d.return=s.return,P=d;break e}P=s.return}}var u=e.current;for(P=u;P!==null;){o=P;var f=o.child;if(o.subtreeFlags&2064&&f!==null)f.return=o,P=f;else e:for(o=u;P!==null;){if(a=P,a.flags&2048)try{switch(a.tag){case 0:case 11:case 15:Sl(9,a)}}catch(w){q(a,a.return,w)}if(a===o){P=null;break e}var _=a.sibling;if(_!==null){_.return=a.return,P=_;break e}P=a.return}}if(U=l,Ln(),qe&&typeof qe.onPostCommitFiberRoot==\"function\")try{qe.onPostCommitFiberRoot(ml,e)}catch{}r=!0}return r}finally{V=t,De.transition=n}}return!1}function bo(e,n,t){n=_t(t,n),n=Hu(e,n,1),e=Sn(e,n,1),n=ve(),e!==null&&(ur(e,1,n),je(e,n))}function q(e,n,t){if(e.tag===3)bo(e,e,t);else for(;n!==null;){if(n.tag===3){bo(n,e,t);break}else if(n.tag===1){var r=n.stateNode;if(typeof n.type.getDerivedStateFromError==\"function\"||typeof r.componentDidCatch==\"function\"&&(Nn===null||!Nn.has(r))){e=_t(t,e),e=Bu(n,e,1),n=Sn(n,e,1),e=ve(),n!==null&&(ur(n,1,e),je(n,e));break}}n=n.return}}function Vf(e,n,t){var r=e.pingCache;r!==null&&r.delete(n),n=ve(),e.pingedLanes|=e.suspendedLanes&t,ie===e&&(ue&t)===t&&(le===4||le===3&&(ue&130023424)===ue&&500>b()-Fi?Fn(e,0):Di|=t),je(e,n)}function cc(e,n){n===0&&(e.mode&1?(n=xr,xr<<=1,!(xr&130023424)&&(xr=4194304)):n=1);var t=ve();e=an(e,n),e!==null&&(ur(e,n,t),je(e,t))}function Wf(e){var n=e.memoizedState,t=0;n!==null&&(t=n.retryLane),cc(e,t)}function Hf(e,n){var t=0;switch(e.tag){case 13:var r=e.stateNode,l=e.memoizedState;l!==null&&(t=l.retryLane);break;case 19:r=e.stateNode;break;default:throw Error(S(314))}r!==null&&r.delete(n),cc(e,t)}var dc;dc=function(e,n,t){if(e!==null)if(e.memoizedProps!==n.pendingProps||Se.current)we=!0;else{if(!(e.lanes&t)&&!(n.flags&128))return we=!1,zf(e,n,t);we=!!(e.flags&131072)}else we=!1,Y&&n.flags&1048576&&mu(n,tl,n.index);switch(n.lanes=0,n.tag){case 2:var r=n.type;$r(e,n),e=n.pendingProps;var l=mt(n,he.current);ft(n,t),l=zi(null,n,r,e,l,t);var s=Li();return n.flags|=1,typeof l==\"object\"&&l!==null&&typeof l.render==\"function\"&&l.$$typeof===void 0?(n.tag=1,n.memoizedState=null,n.updateQueue=null,Ne(r)?(s=!0,el(n)):s=!1,n.memoizedState=l.state!==null&&l.state!==void 0?l.state:null,ji(n),l.updater=wl,n.stateNode=l,l._reactInternals=n,Ds(n,r,e,t),n=Us(null,n,r,!0,s,t)):(n.tag=0,Y&&s&&yi(n),me(null,n,l,t),n=n.child),n;case 16:r=n.elementType;e:{switch($r(e,n),e=n.pendingProps,l=r._init,r=l(r._payload),n.type=r,l=n.tag=Qf(r),e=Ve(r,e),l){case 0:n=As(null,n,r,e,t);break e;case 1:n=Ho(null,n,r,e,t);break e;case 11:n=Vo(null,n,r,e,t);break e;case 14:n=Wo(null,n,r,Ve(r.type,e),t);break e}throw Error(S(306,r,\"\"))}return n;case 0:return r=n.type,l=n.pendingProps,l=n.elementType===r?l:Ve(r,l),As(e,n,r,l,t);case 1:return r=n.type,l=n.pendingProps,l=n.elementType===r?l:Ve(r,l),Ho(e,n,r,l,t);case 3:e:{if(Gu(n),e===null)throw Error(S(387));r=n.pendingProps,s=n.memoizedState,l=s.element,ku(e,n),sl(n,r,null,t);var o=n.memoizedState;if(r=o.element,s.isDehydrated)if(s={element:r,isDehydrated:!1,cache:o.cache,pendingSuspenseBoundaries:o.pendingSuspenseBoundaries,transitions:o.transitions},n.updateQueue.baseState=s,n.memoizedState=s,n.flags&256){l=_t(Error(S(423)),n),n=Bo(e,n,r,t,l);break e}else if(r!==l){l=_t(Error(S(424)),n),n=Bo(e,n,r,t,l);break e}else for(Ee=wn(n.stateNode.containerInfo.firstChild),Pe=n,Y=!0,He=null,t=_u(n,null,r,t),n.child=t;t;)t.flags=t.flags&-3|4096,t=t.sibling;else{if(vt(),r===l){n=un(e,n,t);break e}me(e,n,r,t)}n=n.child}return n;case 5:return wu(n),e===null&&Ms(n),r=n.type,l=n.pendingProps,s=e!==null?e.memoizedProps:null,o=l.children,Ps(r,l)?o=null:s!==null&&Ps(r,s)&&(n.flags|=32),Yu(e,n),me(e,n,o,t),n.child;case 6:return e===null&&Ms(n),null;case 13:return Xu(e,n,t);case 4:return Ci(n,n.stateNode.containerInfo),r=n.pendingProps,e===null?n.child=gt(n,null,r,t):me(e,n,r,t),n.child;case 11:return r=n.type,l=n.pendingProps,l=n.elementType===r?l:Ve(r,l),Vo(e,n,r,l,t);case 7:return me(e,n,n.pendingProps,t),n.child;case 8:return me(e,n,n.pendingProps.children,t),n.child;case 12:return me(e,n,n.pendingProps.children,t),n.child;case 10:e:{if(r=n.type._context,l=n.pendingProps,s=n.memoizedProps,o=l.value,H(rl,r._currentValue),r._currentValue=o,s!==null)if(Ke(s.value,o)){if(s.children===l.children&&!Se.current){n=un(e,n,t);break e}}else for(s=n.child,s!==null&&(s.return=n);s!==null;){var a=s.dependencies;if(a!==null){o=s.child;for(var c=a.firstContext;c!==null;){if(c.context===r){if(s.tag===1){c=ln(-1,t&-t),c.tag=2;var p=s.updateQueue;if(p!==null){p=p.shared;var v=p.pending;v===null?c.next=c:(c.next=v.next,v.next=c),p.pending=c}}s.lanes|=t,c=s.alternate,c!==null&&(c.lanes|=t),Os(s.return,t,n),a.lanes|=t;break}c=c.next}}else if(s.tag===10)o=s.type===n.type?null:s.child;else if(s.tag===18){if(o=s.return,o===null)throw Error(S(341));o.lanes|=t,a=o.alternate,a!==null&&(a.lanes|=t),Os(o,t,n),o=s.sibling}else o=s.child;if(o!==null)o.return=s;else for(o=s;o!==null;){if(o===n){o=null;break}if(s=o.sibling,s!==null){s.return=o.return,o=s;break}o=o.return}s=o}me(e,n,l.children,t),n=n.child}return n;case 9:return l=n.type,r=n.pendingProps.children,ft(n,t),l=Fe(l),r=r(l),n.flags|=1,me(e,n,r,t),n.child;case 14:return r=n.type,l=Ve(r,n.pendingProps),l=Ve(r.type,l),Wo(e,n,r,l,t);case 15:return Qu(e,n,n.type,n.pendingProps,t);case 17:return r=n.type,l=n.pendingProps,l=n.elementType===r?l:Ve(r,l),$r(e,n),n.tag=1,Ne(r)?(e=!0,el(n)):e=!1,ft(n,t),Wu(n,r,l),Ds(n,r,l,t),Us(null,n,r,!0,e,t);case 19:return Zu(e,n,t);case 22:return Ku(e,n,t)}throw Error(S(156,n.tag))};function fc(e,n){return Ua(e,n)}function Bf(e,n,t,r){this.tag=e,this.key=t,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.ref=null,this.pendingProps=n,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=r,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Ie(e,n,t,r){return new Bf(e,n,t,r)}function Vi(e){return e=e.prototype,!(!e||!e.isReactComponent)}function Qf(e){if(typeof e==\"function\")return Vi(e)?1:0;if(e!=null){if(e=e.$$typeof,e===ii)return 11;if(e===oi)return 14}return 2}function Cn(e,n){var t=e.alternate;return t===null?(t=Ie(e.tag,n,e.key,e.mode),t.elementType=e.elementType,t.type=e.type,t.stateNode=e.stateNode,t.alternate=e,e.alternate=t):(t.pendingProps=n,t.type=e.type,t.flags=0,t.subtreeFlags=0,t.deletions=null),t.flags=e.flags&14680064,t.childLanes=e.childLanes,t.lanes=e.lanes,t.child=e.child,t.memoizedProps=e.memoizedProps,t.memoizedState=e.memoizedState,t.updateQueue=e.updateQueue,n=e.dependencies,t.dependencies=n===null?null:{lanes:n.lanes,firstContext:n.firstContext},t.sibling=e.sibling,t.index=e.index,t.ref=e.ref,t}function Hr(e,n,t,r,l,s){var o=2;if(r=e,typeof e==\"function\")Vi(e)&&(o=1);else if(typeof e==\"string\")o=5;else e:switch(e){case Jn:return An(t.children,l,s,n);case si:o=8,l|=8;break;case is:return e=Ie(12,t,n,l|2),e.elementType=is,e.lanes=s,e;case os:return e=Ie(13,t,n,l),e.elementType=os,e.lanes=s,e;case as:return e=Ie(19,t,n,l),e.elementType=as,e.lanes=s,e;case wa:return jl(t,l,s,n);default:if(typeof e==\"object\"&&e!==null)switch(e.$$typeof){case xa:o=10;break e;case ka:o=9;break e;case ii:o=11;break e;case oi:o=14;break e;case pn:o=16,r=null;break e}throw Error(S(130,e==null?e:typeof e,\"\"))}return n=Ie(o,t,n,l),n.elementType=e,n.type=r,n.lanes=s,n}function An(e,n,t,r){return e=Ie(7,e,r,n),e.lanes=t,e}function jl(e,n,t,r){return e=Ie(22,e,r,n),e.elementType=wa,e.lanes=t,e.stateNode={isHidden:!1},e}function es(e,n,t){return e=Ie(6,e,null,n),e.lanes=t,e}function ns(e,n,t){return n=Ie(4,e.children!==null?e.children:[],e.key,n),n.lanes=t,n.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},n}function Kf(e,n,t,r,l){this.tag=n,this.containerInfo=e,this.finishedWork=this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.pendingContext=this.context=null,this.callbackPriority=0,this.eventTimes=Il(0),this.expirationTimes=Il(-1),this.entangledLanes=this.finishedLanes=this.mutableReadLanes=this.expiredLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=Il(0),this.identifierPrefix=r,this.onRecoverableError=l,this.mutableSourceEagerHydrationData=null}function Wi(e,n,t,r,l,s,o,a,c){return e=new Kf(e,n,t,a,c),n===1?(n=1,s===!0&&(n|=8)):n=0,s=Ie(3,null,null,n),e.current=s,s.stateNode=e,s.memoizedState={element:r,isDehydrated:t,cache:null,transitions:null,pendingSuspenseBoundaries:null},ji(s),e}function Yf(e,n,t){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:Zn,key:r==null?null:\"\"+r,children:e,containerInfo:n,implementation:t}}function pc(e){if(!e)return Pn;e=e._reactInternals;e:{if(Qn(e)!==e||e.tag!==1)throw Error(S(170));var n=e;do{switch(n.tag){case 3:n=n.stateNode.context;break e;case 1:if(Ne(n.type)){n=n.stateNode.__reactInternalMemoizedMergedChildContext;break e}}n=n.return}while(n!==null);throw Error(S(171))}if(e.tag===1){var t=e.type;if(Ne(t))return pu(e,t,n)}return n}function hc(e,n,t,r,l,s,o,a,c){return e=Wi(t,r,!0,e,l,s,o,a,c),e.context=pc(null),t=e.current,r=ve(),l=jn(t),s=ln(r,l),s.callback=n??null,Sn(t,s,l),e.current.lanes=l,ur(e,l,r),je(e,r),e}function Cl(e,n,t,r){var l=n.current,s=ve(),o=jn(l);return t=pc(t),n.context===null?n.context=t:n.pendingContext=t,n=ln(s,o),n.payload={element:e},r=r===void 0?null:r,r!==null&&(n.callback=r),e=Sn(l,n,o),e!==null&&(Qe(e,l,o,s),Fr(e,l,o)),o}function pl(e){if(e=e.current,!e.child)return null;switch(e.child.tag){case 5:return e.child.stateNode;default:return e.child.stateNode}}function ea(e,n){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var t=e.retryLane;e.retryLane=t!==0&&t<n?t:n}}function Hi(e,n){ea(e,n),(e=e.alternate)&&ea(e,n)}function Gf(){return null}var mc=typeof reportError==\"function\"?reportError:function(e){console.error(e)};function Bi(e){this._internalRoot=e}El.prototype.render=Bi.prototype.render=function(e){var n=this._internalRoot;if(n===null)throw Error(S(409));Cl(e,n,null,null)};El.prototype.unmount=Bi.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var n=e.containerInfo;Hn(function(){Cl(null,e,null,null)}),n[on]=null}};function El(e){this._internalRoot=e}El.prototype.unstable_scheduleHydration=function(e){if(e){var n=Ka();e={blockedOn:null,target:e,priority:n};for(var t=0;t<mn.length&&n!==0&&n<mn[t].priority;t++);mn.splice(t,0,e),t===0&&Ga(e)}};function Qi(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function Pl(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11&&(e.nodeType!==8||e.nodeValue!==\" react-mount-point-unstable \"))}function na(){}function Xf(e,n,t,r,l){if(l){if(typeof r==\"function\"){var s=r;r=function(){var p=pl(o);s.call(p)}}var o=hc(n,r,e,0,null,!1,!1,\"\",na);return e._reactRootContainer=o,e[on]=o.current,bt(e.nodeType===8?e.parentNode:e),Hn(),o}for(;l=e.lastChild;)e.removeChild(l);if(typeof r==\"function\"){var a=r;r=function(){var p=pl(c);a.call(p)}}var c=Wi(e,0,!1,null,null,!1,!1,\"\",na);return e._reactRootContainer=c,e[on]=c.current,bt(e.nodeType===8?e.parentNode:e),Hn(function(){Cl(n,c,t,r)}),c}function Tl(e,n,t,r,l){var s=t._reactRootContainer;if(s){var o=s;if(typeof l==\"function\"){var a=l;l=function(){var c=pl(o);a.call(c)}}Cl(n,o,e,l)}else o=Xf(t,n,e,l,r);return pl(o)}Ba=function(e){switch(e.tag){case 3:var n=e.stateNode;if(n.current.memoizedState.isDehydrated){var t=Ot(n.pendingLanes);t!==0&&(ci(n,t|1),je(n,b()),!(U&6)&&(xt=b()+500,Ln()))}break;case 13:Hn(function(){var r=an(e,1);if(r!==null){var l=ve();Qe(r,e,1,l)}}),Hi(e,1)}};di=function(e){if(e.tag===13){var n=an(e,134217728);if(n!==null){var t=ve();Qe(n,e,134217728,t)}Hi(e,134217728)}};Qa=function(e){if(e.tag===13){var n=jn(e),t=an(e,n);if(t!==null){var r=ve();Qe(t,e,n,r)}Hi(e,n)}};Ka=function(){return V};Ya=function(e,n){var t=V;try{return V=e,n()}finally{V=t}};ys=function(e,n,t){switch(n){case\"input\":if(ds(e,t),n=t.name,t.type===\"radio\"&&n!=null){for(t=e;t.parentNode;)t=t.parentNode;for(t=t.querySelectorAll(\"input[name=\"+JSON.stringify(\"\"+n)+'][type=\"radio\"]'),n=0;n<t.length;n++){var r=t[n];if(r!==e&&r.form===e.form){var l=_l(r);if(!l)throw Error(S(90));Na(r),ds(r,l)}}}break;case\"textarea\":Ca(e,t);break;case\"select\":n=t.value,n!=null&&at(e,!!t.multiple,n,!1)}};Ma=Ai;Oa=Hn;var Zf={usingClientEntryPoint:!1,Events:[dr,nt,_l,La,Ra,Ai]},Lt={findFiberByHostInstance:On,bundleType:0,version:\"18.3.1\",rendererPackageName:\"react-dom\"},Jf={bundleType:Lt.bundleType,version:Lt.version,rendererPackageName:Lt.rendererPackageName,rendererConfig:Lt.rendererConfig,overrideHookState:null,overrideHookStateDeletePath:null,overrideHookStateRenamePath:null,overrideProps:null,overridePropsDeletePath:null,overridePropsRenamePath:null,setErrorHandler:null,setSuspenseHandler:null,scheduleUpdate:null,currentDispatcherRef:cn.ReactCurrentDispatcher,findHostInstanceByFiber:function(e){return e=Fa(e),e===null?null:e.stateNode},findFiberByHostInstance:Lt.findFiberByHostInstance||Gf,findHostInstancesForRefresh:null,scheduleRefresh:null,scheduleRoot:null,setRefreshHandler:null,getCurrentFiber:null,reconcilerVersion:\"18.3.1-next-f1338f8080-20240426\"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<\"u\"){var Lr=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Lr.isDisabled&&Lr.supportsFiber)try{ml=Lr.inject(Jf),qe=Lr}catch{}}ze.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=Zf;ze.createPortal=function(e,n){var t=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!Qi(n))throw Error(S(200));return Yf(e,n,null,t)};ze.createRoot=function(e,n){if(!Qi(e))throw Error(S(299));var t=!1,r=\"\",l=mc;return n!=null&&(n.unstable_strictMode===!0&&(t=!0),n.identifierPrefix!==void 0&&(r=n.identifierPrefix),n.onRecoverableError!==void 0&&(l=n.onRecoverableError)),n=Wi(e,1,!1,null,null,t,!1,r,l),e[on]=n.current,bt(e.nodeType===8?e.parentNode:e),new Bi(n)};ze.findDOMNode=function(e){if(e==null)return null;if(e.nodeType===1)return e;var n=e._reactInternals;if(n===void 0)throw typeof e.render==\"function\"?Error(S(188)):(e=Object.keys(e).join(\",\"),Error(S(268,e)));return e=Fa(n),e=e===null?null:e.stateNode,e};ze.flushSync=function(e){return Hn(e)};ze.hydrate=function(e,n,t){if(!Pl(n))throw Error(S(200));return Tl(null,e,n,!0,t)};ze.hydrateRoot=function(e,n,t){if(!Qi(e))throw Error(S(405));var r=t!=null&&t.hydratedSources||null,l=!1,s=\"\",o=mc;if(t!=null&&(t.unstable_strictMode===!0&&(l=!0),t.identifierPrefix!==void 0&&(s=t.identifierPrefix),t.onRecoverableError!==void 0&&(o=t.onRecoverableError)),n=hc(n,null,e,1,t??null,l,!1,s,o),e[on]=n.current,bt(e),r)for(e=0;e<r.length;e++)t=r[e],l=t._getVersion,l=l(t._source),n.mutableSourceEagerHydrationData==null?n.mutableSourceEagerHydrationData=[t,l]:n.mutableSourceEagerHydrationData.push(t,l);return new El(n)};ze.render=function(e,n,t){if(!Pl(n))throw Error(S(200));return Tl(null,e,n,!1,t)};ze.unmountComponentAtNode=function(e){if(!Pl(e))throw Error(S(40));return e._reactRootContainer?(Hn(function(){Tl(null,null,e,!1,function(){e._reactRootContainer=null,e[on]=null})}),!0):!1};ze.unstable_batchedUpdates=Ai;ze.unstable_renderSubtreeIntoContainer=function(e,n,t,r){if(!Pl(t))throw Error(S(200));if(e==null||e._reactInternals===void 0)throw Error(S(38));return Tl(e,n,t,!1,r)};ze.version=\"18.3.1-next-f1338f8080-20240426\";function vc(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>\"u\"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!=\"function\"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(vc)}catch(e){console.error(e)}}vc(),va.exports=ze;var qf=va.exports,ta=qf;ls.createRoot=ta.createRoot,ls.hydrateRoot=ta.hydrateRoot;const bf=\"/api\";class Js extends Error{constructor(t,r,l,s){super(t);hr(this,\"code\");hr(this,\"status\");hr(this,\"accountId\");this.name=\"ApiClientError\",this.code=r,this.status=l,this.accountId=s}}async function K(e,n){var s,o;let t;try{t=await fetch(bf+e,{credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},...n})}catch{throw new Js(\"无法连接服务端，请检查网络连接后重试\",\"network_error\",0)}const r=await t.text();let l={};if(r)try{l=JSON.parse(r)}catch{l={}}if(!t.ok){const a=l;throw new Js(((s=a.error)==null?void 0:s.message)||a.detail||`请求失败（HTTP ${t.status}）`,((o=a.error)==null?void 0:o.code)||\"http_error\",t.status,a.account_id)}return l}const ts=e=>e?`?account_id=${encodeURIComponent(e)}`:\"\",W={getAuthSession:()=>K(\"/auth/session\"),webLogin:(e,n,t=!0)=>K(\"/auth/login\",{method:\"POST\",body:JSON.stringify({username:e,password:n,remember:t})}),webLogout:()=>K(\"/auth/logout\",{method:\"POST\"}),revokeAllSessions:()=>K(\"/auth/revoke-all\",{method:\"POST\"}),getMeta:()=>K(\"/meta\"),listAccounts:()=>K(\"/accounts\"),login:(e,n,t)=>K(\"/accounts/login\",{method:\"POST\",body:JSON.stringify({username:e,password:n,region:t})}),loginWithCookie:(e,n)=>K(\"/accounts/login-cookie\",{method:\"POST\",body:JSON.stringify({cookie:e,region:n})}),submitMfa:(e,n)=>K(`/accounts/${e}/mfa`,{method:\"POST\",body:JSON.stringify({code:n})}),activateAccount:e=>K(`/accounts/${e}/activate`,{method:\"POST\"}),relogin:e=>K(`/accounts/${e}/relogin`,{method:\"POST\"}),deleteAccount:e=>K(`/accounts/${e}`,{method:\"DELETE\"}),getStore:e=>K(`/store${ts(e)}`),refreshStore:()=>K(\"/store/refresh\",{method:\"POST\"}),getHistory:e=>K(`/history${ts(e)}`),clearHistory:e=>K(`/history${ts(e)}`,{method:\"DELETE\"}),getWishlist:()=>K(\"/wishlist\"),addWish:e=>K(\"/wishlist\",{method:\"POST\",body:JSON.stringify({skin_uuid:e})}),removeWish:e=>K(`/wishlist/${encodeURIComponent(e)}`,{method:\"DELETE\"}),getSkins:()=>K(\"/skins\"),getSettings:()=>K(\"/settings\"),saveServerChan:e=>K(\"/settings/serverchan\",{method:\"PUT\",body:JSON.stringify({key:e})}),clearServerChan:()=>K(\"/settings/serverchan\",{method:\"DELETE\"}),testServerChan:()=>K(\"/settings/serverchan/test\",{method:\"POST\"})};function rs(e){const n=Date.parse(e);return Number.isNaN(n)?0:Math.max(0,Math.floor((n-Date.now())/1e3))}function ep(e){const n=Math.max(0,Math.floor(e));return{h:String(Math.floor(n/3600)).padStart(2,\"0\"),m:String(Math.floor(n%3600/60)).padStart(2,\"0\"),s:String(n%60).padStart(2,\"0\")}}function gc({targetIso:e,className:n}){const[t,r]=E.useState(()=>rs(e));E.useEffect(()=>{r(rs(e));const a=window.setInterval(()=>r(rs(e)),1e3);return()=>window.clearInterval(a)},[e]);const{h:l,m:s,s:o}=ep(t);return i.jsxs(\"span\",{className:n,title:\"每日商店于北京时间 08:00 刷新，届时点击刷新即可\",children:[l,\":\",s,\":\",o]})}function ra({busy:e,error:n,onSubmit:t,onCancel:r}){const[l,s]=E.useState(\"\");return i.jsx(\"div\",{className:\"modal-backdrop\",role:\"dialog\",\"aria-modal\":\"true\",\"aria-label\":\"两步验证\",children:i.jsxs(\"div\",{className:\"modal\",children:[i.jsxs(\"div\",{className:\"modal__head\",children:[i.jsx(\"span\",{className:\"mark mark--sm\",\"aria-hidden\":\"true\",children:\"V\"}),i.jsxs(\"div\",{children:[i.jsx(\"span\",{className:\"tagline\",children:\"Two-factor\"}),i.jsx(\"h2\",{className:\"modal__title\",children:\"两步验证\"})]})]}),i.jsx(\"p\",{className:\"muted cn\",children:\"该账号开启了两步验证，请输入 Riot 发送的验证码以完成登录。\"}),i.jsxs(\"form\",{onSubmit:o=>{o.preventDefault(),l.trim()&&t(l.trim())},style:{display:\"flex\",flexDirection:\"column\",gap:\"var(--sp-4)\"},children:[i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"Verification code\"}),i.jsx(\"input\",{className:\"input num\",value:l,onChange:o=>s(o.target.value),placeholder:\"000000\",inputMode:\"numeric\",autoComplete:\"one-time-code\",maxLength:8,autoFocus:!0,style:{letterSpacing:\"0.4em\",fontSize:\"var(--fs-md)\"}})]}),n?i.jsx(\"p\",{className:\"form-error\",children:n}):null,i.jsxs(\"div\",{className:\"modal__actions\",children:[i.jsx(\"button\",{type:\"button\",className:\"btn btn--ghost\",onClick:r,disabled:e,children:\"取消\"}),i.jsx(\"button\",{type:\"submit\",className:\"btn btn--accent\",disabled:e||!l.trim(),children:e?\"验证中\":\"确认\"})]})]})]})})}const np=[{id:\"store\",label:\"每日商店\",sub:\"Store\"},{id:\"history\",label:\"记录\",sub:\"History\"},{id:\"wishlist\",label:\"心愿\",sub:\"Wishlist\"},{id:\"settings\",label:\"设置\",sub:\"Config\"}];function tp({current:e,onNavigate:n,wishCount:t=0}){return i.jsx(\"nav\",{className:\"nav\",\"aria-label\":\"主导航\",children:np.map(r=>{const l=r.id===e;return i.jsxs(\"button\",{type:\"button\",className:`nav__tab${l?\" nav__tab--on\":\"\"}`,\"aria-current\":l?\"page\":void 0,onClick:()=>n(r.id),children:[i.jsx(\"span\",{className:\"nav__label\",children:r.label}),i.jsx(\"span\",{className:\"nav__sub\",\"aria-hidden\":\"true\",children:r.sub}),r.id===\"wishlist\"&&t>0?i.jsx(\"span\",{className:\"nav__badge num\",children:t}):null]},r.id)})})}function rp({session:e,onSuccess:n,onRetry:t}){const[r,l]=E.useState(\"\"),[s,o]=E.useState(\"\"),[a,c]=E.useState(!0),[p,v]=E.useState(!1),[m,h]=E.useState(null),y=e?!e.kv_bound:!1,x=e?!e.configured:!1,k=y||x,M=async()=>{if(!(!r.trim()||!s||p)){v(!0),h(null);try{await W.webLogin(r.trim(),s,a),n()}catch(d){h(d.message)}finally{v(!1)}}};return i.jsx(\"div\",{className:\"share-gate\",children:i.jsxs(\"div\",{className:\"share-gate__inner\",children:[i.jsx(\"span\",{className:\"tagline\",children:\"Cloudflare Workers · Access Gate\"}),i.jsxs(\"h1\",{className:\"login__display share-gate__title\",children:[i.jsx(\"em\",{children:\"Valorant\"}),i.jsx(\"span\",{children:\"安全访问验证\"})]}),k?i.jsxs(\"div\",{className:\"share-gate__form\",children:[i.jsxs(\"p\",{className:\"login__lead\",children:[\"Worker 已运行，但尚未完成\",i.jsx(\"strong\",{children:\"公网安全配置\"}),\"。请先到 Cloudflare Workers 控制台补充以下设置，然后点下方按钮重新检测：\"]}),i.jsxs(\"ul\",{className:\"setup-list\",children:[i.jsxs(\"li\",{className:y?\"setup-item setup-item--todo\":\"setup-item setup-item--ok\",children:[i.jsx(\"b\",{children:y?\"缺失\":\"就绪\"}),i.jsxs(\"span\",{children:[\"绑定 KV Namespace，变量名填 \",i.jsx(\"code\",{children:\"STORE_KV\"})]})]}),i.jsxs(\"li\",{className:x?\"setup-item setup-item--todo\":\"setup-item setup-item--ok\",children:[i.jsx(\"b\",{children:x?\"缺失\":\"就绪\"}),i.jsxs(\"span\",{children:[\"在「变量和机密」添加 \",i.jsx(\"code\",{children:\"AUTH_USERNAME\"}),\" 与 \",i.jsx(\"code\",{children:\"AUTH_PASSWORD\"})]})]})]}),i.jsxs(\"p\",{className:\"field__hint\",children:[\"推荐同时设置 \",i.jsx(\"code\",{children:\"AUTH_SECRET\"}),\" 与 \",i.jsx(\"code\",{children:\"ENCRYPTION_KEY\"}),\"（Secret）， 用于签名登录 Cookie 与加密 KV 中的 Riot 凭证。\"]}),i.jsx(\"button\",{className:\"btn btn--accent btn--block\",onClick:t,children:\"重新检测配置\"})]}):i.jsxs(i.Fragment,{children:[i.jsxs(\"p\",{className:\"login__lead\",children:[\"本站已部署至公网，请输入你在 Cloudflare Workers 环境变量中配置的\",i.jsx(\"strong\",{children:\"访问账号与密码\"}),\"以查看每日商店。\"]}),i.jsxs(\"form\",{className:\"share-gate__form\",onSubmit:d=>{d.preventDefault(),M()},children:[i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"访问账号 / Username\"}),i.jsx(\"input\",{className:\"input\",value:r,onChange:d=>l(d.target.value),placeholder:\"输入预设账号\",autoComplete:\"username\",spellCheck:!1,autoFocus:!0})]}),i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"访问密码 / Password\"}),i.jsx(\"input\",{className:\"input\",type:\"password\",value:s,onChange:d=>o(d.target.value),placeholder:\"输入预设密码\",autoComplete:\"current-password\"})]}),i.jsxs(\"label\",{className:\"check-row\",children:[i.jsx(\"input\",{type:\"checkbox\",checked:a,onChange:d=>c(d.target.checked)}),i.jsx(\"span\",{children:\"记住本设备登录状态（30 天内免重复输入）\"})]}),m?i.jsx(\"p\",{className:\"form-error\",role:\"alert\",children:m}):null,i.jsx(\"button\",{type:\"submit\",className:\"btn btn--accent btn--block\",disabled:p||!r.trim()||!s,children:p?\"验证中\":\"登录并进入商店\"})]})]}),i.jsx(\"p\",{className:\"fineprint\",children:\"登录态使用 HMAC-SHA256 签名的 HttpOnly + Secure Cookie 保存，内置防暴力破解限流 （15 分钟内连续输错 10 次将临时锁定）。所有 Riot 凭证均经 AES-256-GCM 加密后存于你的 Cloudflare KV。\"})]})})}function lp({accounts:e,activeId:n,dataVersion:t,busy:r}){var d;const[l,s]=E.useState(null),[o,a]=E.useState(!0),[c,p]=E.useState(null),[v,m]=E.useState(\"\"),h=e.find(u=>u.id===n)||null,y=E.useCallback(async()=>{a(!0),p(null);try{const u=await W.getHistory(n??void 0);s(u.stats)}catch(u){p(u.message)}finally{a(!1)}},[n]);E.useEffect(()=>{y()},[y,t]);const x=E.useMemo(()=>{const u=(l==null?void 0:l.skins)??[],f=v.trim().toLowerCase();return f?u.filter(_=>_.name.toLowerCase().includes(f)):u},[l,v]),k=async()=>{if(window.confirm(h?`确定清空「${h.masked_username}」的商店记录？此操作不可撤销。`:\"确定清空全部商店记录？此操作不可撤销。\"))try{await W.clearHistory(n??void 0),await y()}catch(u){p(u.message)}},M=((d=l==null?void 0:l.skins[0])==null?void 0:d.count)??0;return i.jsxs(\"main\",{className:\"view\",children:[i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"01\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"统计概览\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[h?`${h.masked_username} · `:\"全部账号 · \",(l==null?void 0:l.rotation_count)??0,\" rotations\"]})]}),i.jsxs(\"div\",{className:\"stat-grid\",children:[i.jsxs(\"div\",{className:\"stat\",children:[i.jsx(\"span\",{className:\"stat__key\",children:\"记录到的轮换\"}),i.jsx(\"span\",{className:\"stat__val num\",children:(l==null?void 0:l.rotation_count)??0}),i.jsx(\"span\",{className:\"stat__hint\",children:\"天\"})]}),i.jsxs(\"div\",{className:\"stat\",children:[i.jsx(\"span\",{className:\"stat__key\",children:\"刷到过的皮肤\"}),i.jsx(\"span\",{className:\"stat__val num\",children:(l==null?void 0:l.unique_skins)??0}),i.jsx(\"span\",{className:\"stat__hint\",children:\"款不重复\"})]}),i.jsxs(\"div\",{className:\"stat\",children:[i.jsx(\"span\",{className:\"stat__key\",children:\"累计出现次数\"}),i.jsx(\"span\",{className:\"stat__val num\",children:(l==null?void 0:l.total_appearances)??0}),i.jsx(\"span\",{className:\"stat__hint\",children:\"次\"})]}),i.jsxs(\"div\",{className:\"stat stat--wide\",children:[i.jsx(\"span\",{className:\"stat__key\",children:\"覆盖日期\"}),i.jsxs(\"span\",{className:\"stat__range num\",children:[(l==null?void 0:l.first_date)??\"—\",\" → \",(l==null?void 0:l.last_date)??\"—\"]}),i.jsx(\"span\",{className:\"stat__hint\",children:\"按商店轮换日（UTC）\"})]})]})]}),i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"02\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"出现次数排行\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[x.length,\" skins\"]})]}),i.jsxs(\"div\",{className:\"toolbar\",children:[i.jsxs(\"label\",{className:\"search\",children:[i.jsx(\"span\",{className:\"search__icon\",\"aria-hidden\":\"true\",children:\"⌕\"}),i.jsx(\"input\",{className:\"input\",value:v,onChange:u=>m(u.target.value),placeholder:\"按名称筛选皮肤…\",spellCheck:!1})]}),i.jsx(\"button\",{className:\"btn btn--danger btn--sm\",onClick:k,disabled:r||!l||l.rotation_count===0,children:\"清空记录\"})]}),c?i.jsxs(\"div\",{className:\"banner banner--error\",role:\"alert\",children:[i.jsx(\"span\",{className:\"banner__text\",children:c}),i.jsx(\"button\",{className:\"btn btn--sm\",onClick:y,children:\"重试\"})]}):null,o&&!l?i.jsxs(\"div\",{className:\"pending\",children:[i.jsx(\"span\",{className:\"pending__label\",children:\"Loading history\"}),i.jsx(\"div\",{className:\"pending__bar\"})]}):x.length===0?i.jsxs(\"div\",{className:\"empty\",children:[i.jsx(\"span\",{className:\"empty__mark\",\"aria-hidden\":\"true\",children:\"No Records\"}),i.jsx(\"p\",{children:l&&l.rotation_count>0?\"没有匹配的皮肤，换个关键词试试。\":\"还没有记录。每天刷新（或自动刷新）商店后，这里会攒下每轮刷到的皮肤。\"})]}):i.jsx(\"ul\",{className:\"rec-list\",children:x.map(u=>i.jsxs(\"li\",{className:\"rec\",style:u.tier_color?{\"--tier\":u.tier_color}:void 0,children:[i.jsx(\"span\",{className:\"rec__bar\",\"aria-hidden\":\"true\"}),i.jsx(\"div\",{className:\"rec__thumb\",children:u.icon?i.jsx(\"img\",{src:u.icon,alt:\"\",loading:\"lazy\"}):null}),i.jsxs(\"div\",{className:\"rec__main\",children:[i.jsx(\"span\",{className:\"rec__name\",title:u.name,children:u.name}),i.jsxs(\"span\",{className:\"rec__meta\",children:[u.tier_name?i.jsxs(i.Fragment,{children:[i.jsx(\"i\",{\"aria-hidden\":\"true\"}),u.tier_name]}):\"品质未知\",u.last_price_vp!=null?` · ${u.last_price_vp} VP`:\"\"]})]}),i.jsxs(\"div\",{className:\"rec__dates\",children:[u.dates.slice(0,8).map(f=>i.jsx(\"span\",{className:\"rec__date num\",children:f.slice(5)},f)),u.dates.length>8?i.jsxs(\"span\",{className:\"rec__date rec__date--more num\",children:[\"+\",u.dates.length-8]}):null]}),i.jsxs(\"div\",{className:\"rec__count\",children:[i.jsx(\"b\",{className:\"num\",children:u.count}),i.jsx(\"span\",{children:\"次\"}),M>0?i.jsx(\"i\",{className:\"rec__meter\",style:{\"--fill\":`${u.count/M*100}%`},\"aria-hidden\":\"true\"}):null]})]},u.key))})]}),i.jsx(\"p\",{className:\"fineprint\",children:\"记录口径：商店在 00:00 UTC 轮换（即北京时间 08:00），所以「轮换日」就是 UTC 日期； 同一天内反复刷新只算一次，不会把次数刷上去。\"})]})}const sp=\"https://auth.riotgames.com/authorize?client_id=play-valorant-web-prod&nonce=1&redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in&response_type=token%20id_token&scope=account%20openid\";function ip({regions:e,busy:n,error:t,onLogin:r,onCookieLogin:l,onCancel:s,onWebLogout:o}){const[a,c]=E.useState(\"cookie\"),[p,v]=E.useState(\"\"),[m,h]=E.useState(\"\"),[y,x]=E.useState(\"\"),[k,M]=E.useState(\"ap\"),d=a===\"password\"?!!(p.trim()&&m):!!y.trim();return i.jsxs(\"div\",{className:\"login\",children:[i.jsxs(\"section\",{className:\"login__intro\",children:[i.jsx(\"span\",{className:\"tagline\",children:\"Cloudflare Workers · Store Viewer\"}),i.jsxs(\"h1\",{className:\"login__display\",children:[i.jsx(\"em\",{children:\"Valorant\"}),i.jsx(\"span\",{children:\"每日商店\"})]}),i.jsxs(\"p\",{className:\"login__lead\",children:[\"云端运行在你的 Cloudflare Workers 上，\",i.jsx(\"strong\",{children:\"登录一次即可随时用手机/电脑打开\"}),\"。 所有 Riot 凭证经 AES-256-GCM 加密保存在你自己的 Cloudflare KV 中；登录态失效时自动续期。\"]}),i.jsxs(\"ul\",{className:\"login__facts\",children:[i.jsxs(\"li\",{className:\"login__fact\",children:[i.jsx(\"b\",{children:\"01\"}),\"库存与价格直接取自 Riot 官方接口，与游戏内实时同步。\"]}),i.jsxs(\"li\",{className:\"login__fact\",children:[i.jsx(\"b\",{children:\"02\"}),\"每日商店于北京时间 08:00 轮换，配合 Cron 触发器每日 09:00 云端自动刷新。\"]}),i.jsxs(\"li\",{className:\"login__fact\",children:[i.jsx(\"b\",{children:\"03\"}),\"网站受账号密码门禁保护，凭证仅存于你自己的 KV 空间，可随时删除。\"]})]}),i.jsxs(\"div\",{className:\"row-acts\",style:{marginTop:\"var(--sp-3)\"},children:[s?i.jsx(\"button\",{type:\"button\",className:\"btn btn--ghost\",onClick:s,disabled:n,children:\"返回商店\"}):null,o?i.jsx(\"button\",{type:\"button\",className:\"btn btn--ghost\",onClick:o,disabled:n,children:\"退出网页登录\"}):null]})]}),i.jsxs(\"form\",{className:\"login__card\",onSubmit:u=>{u.preventDefault(),!(n||!d)&&(a===\"password\"?r(p.trim(),m,k):l(y.trim(),k))},children:[i.jsxs(\"div\",{className:\"login__cardhead\",children:[i.jsx(\"span\",{className:\"tagline\",children:\"Connect Riot\"}),i.jsx(\"h2\",{className:\"login__cardtitle\",children:\"连接 Riot 账号\"})]}),i.jsxs(\"div\",{className:\"seg\",role:\"tablist\",children:[i.jsx(\"button\",{type:\"button\",role:\"tab\",\"aria-selected\":a===\"cookie\",className:`seg__btn${a===\"cookie\"?\" seg__btn--on\":\"\"}`,onClick:()=>c(\"cookie\"),children:\"浏览器 Cookie（推荐）\"}),i.jsx(\"button\",{type:\"button\",role:\"tab\",\"aria-selected\":a===\"password\",className:`seg__btn${a===\"password\"?\" seg__btn--on\":\"\"}`,onClick:()=>c(\"password\"),children:\"账号密码\"})]}),a===\"cookie\"?i.jsxs(\"div\",{className:\"field\",style:{gap:\"var(--sp-4)\"},children:[i.jsxs(\"ol\",{className:\"steps\",children:[i.jsxs(\"li\",{children:[\"先\",\" \",i.jsx(\"a\",{href:sp,target:\"_blank\",rel:\"noreferrer\",children:\"打开 Riot 官方登录页\"}),\" \",\"正常登录（人机验证、两步验证都由 Riot 自己处理）。\"]}),i.jsxs(\"li\",{children:[\"登录后按 \",i.jsx(\"code\",{children:\"F12\"}),\" → \",i.jsx(\"code\",{children:\"Network\"}),\" → 点一条到\",\" \",i.jsx(\"code\",{children:\"auth.riotgames.com\"}),\" 的请求 → 右侧 \",i.jsx(\"code\",{children:\"Request Headers\"}),\" 里复制 整行 \",i.jsx(\"code\",{children:\"Cookie:\"}),\" 的值（\",i.jsx(\"strong\",{children:\"必须同时含 asid 和 ssid\"}),\"，两者是绑定的一套会话，可自动续期 1~3 周）。\"]}),i.jsxs(\"li\",{children:[\"粘贴到下面输入框。\",i.jsx(\"strong\",{children:\"Riot 密码不会进入本系统\"}),\"。\"]}),i.jsxs(\"li\",{children:[\"若想最省事，可直接复制\",i.jsx(\"b\",{children:\"登录跳转后地址栏的整条链接\"}),\"（含\",\" \",i.jsx(\"code\",{children:\"#access_token=\"}),\"）粘进来 —— 也能直接查看，只是会话约 1 小时后需重新粘贴。\"]})]}),i.jsxs(\"label\",{className:\"field\",children:[i.jsxs(\"span\",{className:\"field__label\",children:[\"Cookie / 跳转链接 \",i.jsx(\"em\",{children:\"· 粘贴区\"})]}),i.jsx(\"textarea\",{className:\"input input--area\",value:y,onChange:u=>x(u.target.value),placeholder:`asid=…; clid=…; ssid=…\n或登录跳转后的地址栏链接（含 #access_token=）`,spellCheck:!1})]}),i.jsx(\"span\",{className:\"field__hint\",children:\"Riot 新版登录页带人机验证（hCaptcha），云端直连账号密码容易被拒；使用 Cookie 重认证通道最稳定也最安全。\"})]}):null,a===\"password\"?i.jsxs(\"div\",{className:\"field\",style:{gap:\"var(--sp-4)\"},children:[i.jsxs(\"p\",{className:\"note note--warn\",children:[i.jsx(\"strong\",{children:\"提示：\"}),\"Riot 经常对云端 IP 的密码直连触发人机验证（返回\",\" \",i.jsx(\"code\",{children:\"auth_failure\"}),\" 或 \",i.jsx(\"code\",{children:\"captcha_required\"}),\"）。若确认密码无误仍失败， 请切换回左侧「浏览器 Cookie（推荐）」方式。\"]}),i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"Riot 账号\"}),i.jsx(\"input\",{className:\"input\",value:p,onChange:u=>v(u.target.value),placeholder:\"用户名 / 邮箱\",autoComplete:\"username\",autoFocus:!0}),i.jsxs(\"span\",{className:\"field__hint\",children:[\"填 Riot 用户名或注册邮箱，\",i.jsx(\"strong\",{children:\"不是\"}),\"游戏内的 Riot ID（名称#标签）\"]})]}),i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"密码\"}),i.jsx(\"input\",{className:\"input\",type:\"password\",value:m,onChange:u=>h(u.target.value),placeholder:\"Riot 账号密码\",autoComplete:\"current-password\"})]})]}):null,i.jsxs(\"label\",{className:\"field\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"区域 / Region\"}),i.jsx(\"select\",{className:\"input\",value:k,onChange:u=>M(u.target.value),children:e.map(u=>i.jsx(\"option\",{value:u.id,children:u.label},u.id))})]}),t?i.jsx(\"p\",{className:\"form-error\",role:\"alert\",children:t}):null,i.jsx(\"button\",{type:\"submit\",className:\"btn btn--accent btn--block\",disabled:n||!d,children:n?\"登录中\":a===\"cookie\"?\"用 Cookie / 链接登录\":\"登录并查看今日商店\"}),i.jsxs(\"p\",{className:\"fineprint\",children:[\"凭证经 AES-256-GCM 加密后保存于你自己的 Cloudflare KV（\",i.jsx(\"code\",{children:\"STORE_KV\"}),\"）， 与 Riot Games 官方无关。\"]})]})]})}function op(e){if(!e)return\"—\";const n=new Date(e);return Number.isNaN(n.getTime())?\"—\":n.toLocaleString(\"zh-CN\",{hour12:!1,timeZone:\"Asia/Shanghai\"})}function ap({accounts:e,activeId:n,busy:t,error:r,autoRefresh:l,dataVersion:s,authUsername:o,onActivate:a,onRelogin:c,onDelete:p,onAddAccount:v,onWebLogout:m,onRevokeAll:h}){const[y,x]=E.useState(null),[k,M]=E.useState(\"\"),[d,u]=E.useState(!1),[f,_]=E.useState(!1),[w,C]=E.useState(null),[g,j]=E.useState(!1),$=E.useCallback(async()=>{try{x(await W.getSettings())}catch(A){C({kind:\"err\",text:A.message})}},[]);E.useEffect(()=>{$()},[$,s]);const z=y==null?void 0:y.serverchan,D=(y==null?void 0:y.auto_refresh)??l,Re=(y==null?void 0:y.has_encryption_key)??!1,_e=async()=>{const A=k.trim();if(!A){C({kind:\"err\",text:\"请先粘贴 Server 酱的 SendKey\"});return}u(!0),C(null);try{const N=await W.saveServerChan(A);x(L=>L&&{...L,serverchan:N.serverchan}),M(\"\"),C({kind:\"ok\",text:\"已加密保存。建议点一下「发送测试消息」确认能收到。\"})}catch(N){C({kind:\"err\",text:N.message})}finally{u(!1)}},dn=async()=>{_(!0),C(null);try{await W.testServerChan(),C({kind:\"ok\",text:\"测试消息已发出，去 Server 酱 / 微信看一眼收到没。\"})}catch(A){C({kind:\"err\",text:A.message})}finally{_(!1)}},oe=async()=>{if(window.confirm(\"确定清除保存的 Server 酱 SendKey？清除后不再推送提醒。\")){u(!0),C(null);try{const A=await W.clearServerChan();x(N=>N&&{...N,serverchan:A.serverchan}),C({kind:\"ok\",text:\"已清除。\"})}catch(A){C({kind:\"err\",text:A.message})}finally{u(!1)}}},Ue=async()=>{if(window.confirm(\"注销后，所有已登录设备（包括当前浏览器）都会立刻失效并需要重新输入账号密码。继续？\")){j(!0);try{await h()}finally{j(!1)}}};return i.jsxs(\"main\",{className:\"view\",children:[r?i.jsx(\"div\",{className:\"banner banner--error\",role:\"alert\",children:i.jsx(\"span\",{className:\"banner__text\",children:r})}):null,i.jsxs(\"section\",{className:\"panel\",children:[i.jsxs(\"div\",{className:\"panel__head\",children:[i.jsx(\"h2\",{className:\"panel__title\",children:\"公网访问安全\"}),i.jsx(\"span\",{className:\"panel__count\",children:\"Password Gate\"})]}),i.jsxs(\"ul\",{className:\"notes\",children:[i.jsxs(\"li\",{children:[\"本站已启用\",i.jsx(\"strong\",{children:\"账号密码门禁\"}),\"：所有 API 接口均要求有效的 HMAC-SHA256 签名 HttpOnly Cookie，未登录无法读取任何商店、历史或心愿数据。\"]}),i.jsxs(\"li\",{children:[\"修改访问账号或密码请在 Cloudflare Workers 控制台 → 设置 → 变量和机密中更新\",\" \",i.jsx(\"code\",{children:\"AUTH_USERNAME\"}),\" / \",i.jsx(\"code\",{children:\"AUTH_PASSWORD\"}),\"。\"]}),i.jsx(\"li\",{children:Re?\"已配置独立的 ENCRYPTION_KEY：修改网站登录密码不会影响已保存的 Riot 会话与 SendKey。\":\"当前未单独配置 ENCRYPTION_KEY（默认由登录密码派生密钥）。建议在 Workers 机密中配置独立的 ENCRYPTION_KEY，避免日后改密码导致已存会话需重新登录。\"})]}),i.jsxs(\"div\",{className:\"kv-grid\",children:[i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"当前登录账号\"}),i.jsx(\"span\",{className:\"kv__val num\",children:(y==null?void 0:y.auth_username)??o??\"—\"})]}),i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"存储后端\"}),i.jsx(\"span\",{className:\"kv__val num\",children:\"Cloudflare KV · AES-256-GCM\"})]}),i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"独立加密密钥\"}),i.jsx(\"span\",{className:\"kv__val num\",children:Re?\"已配置\":\"自动派生\"})]})]}),i.jsxs(\"div\",{className:\"row-acts\",children:[i.jsx(\"button\",{className:\"btn btn--ghost\",onClick:m,disabled:g,children:\"退出当前设备\"}),i.jsx(\"button\",{className:\"btn btn--danger\",onClick:Ue,disabled:g,children:g?\"注销中\":\"注销所有已登录设备\"})]})]}),i.jsxs(\"section\",{className:\"panel\",children:[i.jsxs(\"div\",{className:\"panel__head\",children:[i.jsx(\"h2\",{className:\"panel__title\",children:\"云端定时刷新\"}),i.jsx(\"span\",{className:\"panel__count\",children:\"Cron Trigger\"})]}),i.jsxs(\"ul\",{className:\"notes\",children:[i.jsxs(\"li\",{children:[\"在 Cloudflare Workers 控制台 → 设置 → 触发器 → \",i.jsx(\"strong\",{children:\"Cron 触发器\"}),\" 中添加\",\" \",i.jsx(\"code\",{children:\"0 1 * * *\"}),\"，即可每天\",i.jsxs(\"strong\",{children:[\"北京时间 \",String((D==null?void 0:D.hour_local)??9).padStart(2,\"0\"),\":00\"]}),\"自动拉取每日商店、写入历史并检查心愿推送 —— \",i.jsx(\"strong\",{children:\"电脑关机也照常运行\"}),\"。\"]}),i.jsx(\"li\",{children:\"商店本身在北京时间 08:00（UTC 00:00）轮换，09:00 拉取是为避开刚刷新时的接口抖动。\"})]}),i.jsxs(\"div\",{className:\"kv-grid\",children:[i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"上次自动刷新\"}),i.jsx(\"span\",{className:\"kv__val num\",children:op((D==null?void 0:D.last_at)??null)})]}),i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"上次批次日期\"}),i.jsx(\"span\",{className:\"kv__val num\",children:(D==null?void 0:D.last_date)??\"—\"})]}),i.jsxs(\"div\",{className:\"kv\",children:[i.jsx(\"span\",{className:\"kv__key\",children:\"今天（北京时间）\"}),i.jsx(\"span\",{className:\"kv__val num\",children:(D==null?void 0:D.today)??\"—\"})]})]}),D!=null&&D.last_error?i.jsxs(\"p\",{className:\"fineprint\",children:[\"上次自动刷新有问题：\",D.last_error]}):null]}),i.jsxs(\"section\",{className:\"panel\",children:[i.jsxs(\"div\",{className:\"panel__head\",children:[i.jsx(\"h2\",{className:\"panel__title\",children:\"Server 酱提醒\"}),i.jsx(\"span\",{className:\"panel__count\",children:z!=null&&z.configured?\"已配置\":\"未配置\"})]}),i.jsxs(\"ul\",{className:\"notes\",children:[i.jsxs(\"li\",{children:[\"心愿皮肤出现在每日商店时，通过\",\" \",i.jsx(\"a\",{href:\"https://sct.ftqq.com/\",target:\"_blank\",rel:\"noreferrer\",children:\"Server 酱\"}),\" \",\"推送微信提醒。去官网扫码登录后复制 \",i.jsx(\"code\",{children:\"SendKey\"}),\"（形如 \",i.jsx(\"code\",{children:\"SCT…\"}),\"） 粘到下面即可。\"]}),i.jsx(\"li\",{children:\"SendKey 经 AES-256-GCM 加密后存在你自己的 Cloudflare KV，界面仅回显尾部 4 位。\"}),i.jsx(\"li\",{children:\"同一轮商店里同一款心愿皮肤只提醒一次，反复刷新不会重复打扰。\"})]}),z!=null&&z.configured?i.jsxs(\"div\",{className:\"secret-row\",children:[i.jsxs(\"div\",{className:\"secret-row__info\",children:[i.jsx(\"span\",{className:\"field__label\",children:\"当前 SendKey\"}),i.jsx(\"code\",{className:\"secret-row__value num\",children:z.masked_key})]}),i.jsxs(\"div\",{className:\"secret-row__acts\",children:[i.jsx(\"button\",{className:\"btn btn--sm btn--accent\",onClick:dn,disabled:f,children:f?\"发送中\":\"发送测试消息\"}),i.jsx(\"button\",{className:\"btn btn--sm btn--danger\",onClick:oe,disabled:d,children:\"清除\"})]})]}):null,i.jsxs(\"label\",{className:\"field\",style:{marginTop:\"var(--sp-4)\"},children:[i.jsxs(\"span\",{className:\"field__label\",children:[\"Server 酱 SendKey \",z!=null&&z.configured?\"· 重新填写可覆盖\":\"\"]}),i.jsx(\"input\",{className:\"input num\",type:\"password\",value:k,onChange:A=>M(A.target.value),placeholder:\"SCT...\",autoComplete:\"off\",spellCheck:!1}),i.jsx(\"span\",{className:\"field__hint\",children:\"加密保存于 Cloudflare KV；界面只回显尾部 4 位。\"})]}),i.jsxs(\"div\",{className:\"row-acts\",children:[i.jsx(\"button\",{className:\"btn btn--accent\",onClick:_e,disabled:d||!k.trim(),children:d?\"保存中\":\"保存 SendKey\"}),z!=null&&z.configured?i.jsx(\"button\",{className:\"btn btn--ghost\",onClick:dn,disabled:f,children:f?\"发送中\":\"测试推送\"}):null]}),w?i.jsx(\"p\",{className:w.kind===\"ok\"?\"notice notice--ok\":\"notice notice--err\",role:\"status\",children:w.text}):null]}),i.jsxs(\"section\",{className:\"panel\",children:[i.jsxs(\"div\",{className:\"panel__head\",children:[i.jsx(\"h2\",{className:\"panel__title\",children:\"Riot 账号管理\"}),i.jsxs(\"div\",{className:\"row-acts\",style:{marginTop:0},children:[i.jsxs(\"span\",{className:\"panel__count\",children:[e.length,\" saved\"]}),i.jsx(\"button\",{className:\"btn btn--sm btn--accent\",onClick:v,disabled:t,children:\"添加账号\"})]})]}),e.length===0?i.jsx(\"p\",{className:\"muted\",children:\"还没有保存任何 Riot 账号。\"}):i.jsx(\"ul\",{className:\"account-list\",children:e.map(A=>{const N=A.id===n;return i.jsxs(\"li\",{className:`account-item${N?\" account-item--on\":\"\"}`,children:[i.jsxs(\"div\",{className:\"account-item__id\",children:[i.jsx(\"span\",{className:\"account-item__name\",children:A.masked_username}),i.jsxs(\"span\",{className:\"account-item__sub\",children:[\"Region \",A.region.toUpperCase(),\" · Shard \",A.shard]})]}),i.jsxs(\"div\",{className:\"account-item__acts\",children:[N?i.jsxs(\"span\",{className:\"badge-on\",children:[i.jsx(\"span\",{className:\"chip__dot\"}),\"当前使用\"]}):i.jsx(\"button\",{className:\"btn btn--sm\",onClick:()=>a(A.id),disabled:t,children:\"切换\"}),i.jsx(\"button\",{className:\"btn btn--sm\",onClick:()=>c(A.id),disabled:t,title:\"强制重新续期一次（通常无需手动点，登录态失效时会自动续期）\",children:\"重新续期\"}),i.jsx(\"button\",{className:\"btn btn--sm btn--danger\",onClick:()=>{window.confirm(`确定删除账号 ${A.masked_username} 及其云端凭证？`)&&p(A.id)},disabled:t,children:\"删除\"})]})]},A.id)})})]}),i.jsxs(\"section\",{className:\"panel\",children:[i.jsxs(\"div\",{className:\"panel__head\",children:[i.jsx(\"h2\",{className:\"panel__title\",children:\"安全说明\"}),i.jsx(\"span\",{className:\"panel__count\",children:\"Cloudflare Workers\"})]}),i.jsxs(\"ul\",{className:\"notes\",children:[i.jsx(\"li\",{children:\"所有数据（账号凭证、Riot 登录态、历史记录、心愿、SendKey）均存在你自己的 Cloudflare KV。\"}),i.jsx(\"li\",{children:\"凭证、Riot 会话与 Server 酱 SendKey 均经过 Web Crypto AES-256-GCM 加密落库，日志不打印任何敏感内容。\"}),i.jsx(\"li\",{children:\"网页登录态通过 HTTPS + HttpOnly + SameSite=Lax + HMAC-SHA256 签名 Cookie 保护，内置防爆破限流。\"}),i.jsx(\"li\",{children:\"删除 Riot 账号会同步清除其在 KV 中的凭证与登录态。\"}),i.jsx(\"li\",{children:\"本工具仅个人自用，数据来自 Riot 官方接口，与 Riot Games 官方无关。\"})]})]})]})}function up({filled:e}){return i.jsx(\"svg\",{viewBox:\"0 0 24 24\",width:\"13\",height:\"13\",\"aria-hidden\":\"true\",fill:e?\"currentColor\":\"none\",stroke:\"currentColor\",strokeWidth:\"2\",strokeLinejoin:\"round\",children:i.jsx(\"path\",{d:\"M12 2.6l2.95 6.02 6.55.92-4.75 4.6 1.13 6.56L12 17.6l-5.88 3.1 1.13-6.56-4.75-4.6 6.55-.92z\"})})}function la({offer:e,variant:n=\"daily\",discountPercent:t,originalVp:r,finalVp:l,wished:s=!1,onToggleWish:o}){const a=n===\"night\",c=(a?l??e.price_vp:e.price_vp)??null,p=a&&typeof r==\"number\"&&typeof c==\"number\"&&r>c,v=e.tier_color?{\"--tier\":e.tier_color}:void 0;return i.jsxs(\"article\",{className:`skin-card${s?\" skin-card--wished\":\"\"}`,style:v,children:[i.jsx(\"span\",{className:\"skin-card__tier\",\"aria-hidden\":\"true\"}),i.jsxs(\"div\",{className:\"skin-card__media\",children:[e.icon?i.jsx(\"img\",{src:e.icon,alt:e.name,loading:\"lazy\"}):i.jsx(\"span\",{className:\"skin-card__nopix\",children:\"No Art\"}),a&&t?i.jsxs(\"span\",{className:\"skin-card__off\",children:[\"-\",t,\"%\"]}):null]}),i.jsxs(\"div\",{className:\"skin-card__body\",children:[i.jsx(\"h3\",{className:\"skin-card__name\",title:e.name,children:e.name}),i.jsx(\"span\",{className:\"skin-card__meta\",children:e.tier_name?i.jsxs(i.Fragment,{children:[i.jsx(\"i\",{\"aria-hidden\":\"true\"}),e.tier_name]}):i.jsx(\"span\",{\"aria-hidden\":\"true\",children:\"—\"})}),i.jsxs(\"div\",{className:\"skin-card__price\",children:[p?i.jsx(\"s\",{className:\"price-was num\",children:r}):null,i.jsx(\"b\",{className:p?\"price-now\":void 0,children:c??\"—\"}),i.jsx(\"span\",{className:\"skin-card__unit\",children:\"VP\"}),!a&&o?i.jsxs(\"button\",{type:\"button\",className:`wish-btn${s?\" wish-btn--on\":\"\"}`,\"aria-pressed\":s,title:s?\"从心愿里移除\":\"加入心愿，出现在每日商店时提醒我\",onClick:()=>o(e),children:[i.jsx(up,{filled:s}),s?\"已许愿\":\"许愿\"]}):null]})]})]})}function cp({store:e,accounts:n,activeId:t,busy:r,error:l,wishUuids:s,autoRefreshHour:o,onRefresh:a,onActivate:c,onRetry:p,onToggleWish:v}){var d;const m=n.find(u=>u.id===t)||null,h=(e==null?void 0:e.featured_bundle)??null,y=((d=e==null?void 0:e.night_market)==null?void 0:d.offers)??[],x=y.length>0,k=x?\"03\":\"02\",M=[\"Valorant Daily Store\",\"北京时间 08:00 轮换\",`每日 ${String(o).padStart(2,\"0\")}:00 自动刷新`,m?`账号 ${m.masked_username} · ${m.region.toUpperCase()}`:\"云端凭证已就绪\",(e==null?void 0:e.wallet.vp)!=null?`VP ${e.wallet.vp.toLocaleString()}`:\"VP —\",(e==null?void 0:e.wallet.rp)!=null?`RP ${e.wallet.rp.toLocaleString()}`:\"RP —\",s.size>0?`心愿 ${s.size} 款待命中`:\"还没有心愿皮肤\",\"数据源自 Riot 官方接口\"];return i.jsxs(i.Fragment,{children:[i.jsx(\"div\",{className:\"ticker\",\"aria-hidden\":\"true\",children:i.jsx(\"div\",{className:\"ticker__track\",children:[0,1].map(u=>i.jsx(\"div\",{className:\"ticker__seq\",children:M.map((f,_)=>i.jsx(\"span\",{className:\"ticker__item\",children:f},_))},u))})}),n.length>1?i.jsxs(\"nav\",{className:\"account-row\",children:[i.jsx(\"span\",{className:\"account-row__label\",children:\"账号\"}),n.map(u=>i.jsxs(\"button\",{className:`chip${u.id===t?\" chip--on\":\"\"}`,onClick:()=>c(u.id),disabled:r,children:[u.id===t?i.jsx(\"span\",{className:\"chip__dot\"}):null,u.masked_username,\" · \",u.region.toUpperCase()]},u.id))]}):null,l?i.jsxs(\"div\",{className:\"banner banner--error\",role:\"alert\",children:[i.jsx(\"span\",{className:\"banner__text\",children:l}),i.jsx(\"button\",{className:\"btn btn--sm\",onClick:p,disabled:r,children:\"重试\"})]}):null,e?i.jsxs(\"main\",{className:\"view\",children:[i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"01\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"每日商店\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[e.daily_offers.length,\" items · reset 08:00 CST\"]})]}),i.jsx(\"div\",{className:\"skin-grid\",children:e.daily_offers.map(u=>{const f=!!u.skin_uuid&&s.has(u.skin_uuid);return i.jsx(la,{offer:u,wished:f,onToggleWish:v},u.item_id)})})]}),x?i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"02\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"夜市\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[y.length,\" items · limited discount\"]})]}),i.jsx(\"div\",{className:\"skin-grid\",children:y.map(u=>i.jsx(la,{offer:u,variant:\"night\",discountPercent:u.discount_percent,originalVp:u.original_vp,finalVp:u.final_vp},u.item_id))})]}):null,h?i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:k}),i.jsx(\"h2\",{className:\"block__title\",children:\"精选捆绑包\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[h.items.length,\" items\",h.remaining_seconds!=null?\" · limited time\":\"\"]})]}),i.jsxs(\"div\",{className:\"bundle\",children:[i.jsxs(\"div\",{className:\"bundle__info\",children:[i.jsx(\"span\",{className:\"tagline\",children:\"Featured Bundle\"}),i.jsx(\"h3\",{className:\"bundle__name\",children:h.name}),typeof h.final_vp==\"number\"?i.jsxs(\"div\",{className:\"bundle__price\",children:[typeof h.original_vp==\"number\"&&h.original_vp>h.final_vp?i.jsx(\"s\",{className:\"price-was num\",children:h.original_vp}):null,i.jsx(\"b\",{children:h.final_vp}),i.jsx(\"span\",{className:\"skin-card__unit\",children:\"VP\"}),h.discount_percent?i.jsxs(\"span\",{className:\"bundle__off\",children:[\"-\",h.discount_percent,\"%\"]}):null]}):null]}),i.jsx(\"div\",{className:\"bundle__grid\",children:h.items.map(u=>i.jsxs(\"div\",{className:\"bundle__cell\",style:u.tier_color?{\"--tier\":u.tier_color}:void 0,children:[i.jsx(\"i\",{\"aria-hidden\":\"true\"}),u.icon?i.jsx(\"img\",{src:u.icon,alt:u.name,loading:\"lazy\"}):i.jsx(\"span\",{className:\"bundle__noart\",children:\"No Art\"}),i.jsx(\"p\",{children:u.name})]},u.item_id))})]})]}):null]}):i.jsxs(\"div\",{className:\"empty\",children:[i.jsx(\"span\",{className:\"empty__mark\",\"aria-hidden\":\"true\",children:\"No Data\"}),i.jsx(\"p\",{children:\"暂无商店数据，点击右上角「刷新商店」获取今天的库存。\"})]}),e?i.jsxs(\"footer\",{className:\"foot\",children:[i.jsxs(\"span\",{children:[\"数据拉取\",\" \",i.jsx(\"b\",{children:new Date(e.generated_at).toLocaleString(\"zh-CN\",{hour12:!1})})]}),m?i.jsxs(\"span\",{children:[\"当前账号 \",i.jsx(\"b\",{children:m.masked_username}),\" · \",m.region.toUpperCase()]}):null,i.jsxs(\"span\",{children:[\"距下次轮换 \",i.jsx(gc,{targetIso:e.next_reset_at,className:\"num\"})]})]}):null]})}const dp=24;function fp({dataVersion:e,onChanged:n,onGoSettings:t}){const[r,l]=E.useState([]),[s,o]=E.useState(null),[a,c]=E.useState(null),[p,v]=E.useState(\"\"),[m,h]=E.useState(null),[y,x]=E.useState(null),[k,M]=E.useState(null),d=E.useCallback(async()=>{try{const g=await W.getWishlist();l(g.items),n()}catch(g){h(g.message)}},[n]);E.useEffect(()=>{d()},[d,e]),E.useEffect(()=>{let g=!0;return W.getSkins().then(j=>{g&&o(j.items)}).catch(j=>{g&&c(j.message)}),()=>{g=!1}},[]),E.useEffect(()=>{W.getSettings().then(g=>M(g.serverchan.configured)).catch(()=>M(null))},[e]);const u=E.useMemo(()=>new Set(r.map(g=>g.skin_uuid)),[r]),f=E.useMemo(()=>{const g=p.trim().toLowerCase();return!g||!s?[]:s.filter(j=>j.name.toLowerCase().includes(g)).slice(0,dp)},[s,p]),_=E.useMemo(()=>{const g=p.trim().toLowerCase();return!g||!s?0:s.filter(j=>j.name.toLowerCase().includes(g)).length},[s,p]),w=async g=>{x(g),h(null);try{await W.addWish(g),await d()}catch(j){h(j.message)}finally{x(null)}},C=async g=>{x(g),h(null);try{await W.removeWish(g),await d()}catch(j){h(j.message)}finally{x(null)}};return i.jsxs(\"main\",{className:\"view\",children:[k===!1?i.jsxs(\"div\",{className:\"banner banner--warn\",role:\"status\",children:[i.jsx(\"span\",{className:\"banner__text\",children:\"还没有配置 Server 酱：心愿皮肤出现时不会推送提醒。\"}),i.jsx(\"button\",{className:\"btn btn--sm btn--accent\",onClick:t,children:\"去配置\"})]}):null,i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"01\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"添加心愿\"}),i.jsx(\"span\",{className:\"block__meta\",children:s?`${s.length} skins in catalog`:\"loading catalog\"})]}),i.jsx(\"div\",{className:\"toolbar\",children:i.jsxs(\"label\",{className:\"search\",children:[i.jsx(\"span\",{className:\"search__icon\",\"aria-hidden\":\"true\",children:\"⌕\"}),i.jsx(\"input\",{className:\"input\",value:p,onChange:g=>v(g.target.value),placeholder:\"输入皮肤名搜索，例如：定海神珍 / 魄月玄兔\",spellCheck:!1})]})}),a?i.jsxs(\"p\",{className:\"fineprint\",children:[\"皮肤库加载失败：\",a,\"（稍后重新进入本页会再试）\"]}):null,p.trim()?f.length>0?i.jsxs(i.Fragment,{children:[i.jsx(\"ul\",{className:\"pick-list\",children:f.map(g=>{const j=u.has(g.skin_uuid);return i.jsxs(\"li\",{className:\"pick\",style:g.tier_color?{\"--tier\":g.tier_color}:void 0,children:[i.jsx(\"span\",{className:\"pick__bar\",\"aria-hidden\":\"true\"}),i.jsx(\"div\",{className:\"pick__thumb\",children:g.icon?i.jsx(\"img\",{src:g.icon,alt:\"\",loading:\"lazy\"}):null}),i.jsxs(\"div\",{className:\"pick__main\",children:[i.jsx(\"span\",{className:\"pick__name\",children:g.name}),i.jsx(\"span\",{className:\"pick__meta\",children:g.tier_name?i.jsxs(i.Fragment,{children:[i.jsx(\"i\",{\"aria-hidden\":\"true\"}),g.tier_name]}):\"品质未知\"})]}),i.jsx(\"button\",{className:`btn btn--sm${j?\" btn--ghost\":\" btn--accent\"}`,disabled:j||y===g.skin_uuid,onClick:()=>w(g.skin_uuid),children:j?\"已许愿\":\"许愿\"})]},g.skin_uuid)})}),_>f.length?i.jsxs(\"p\",{className:\"fineprint\",children:[\"共 \",_,\" 个匹配，只显示前 \",f.length,\" 个 —— 再输入几个字缩小范围。\"]}):null]}):i.jsxs(\"div\",{className:\"empty\",children:[i.jsx(\"span\",{className:\"empty__mark\",\"aria-hidden\":\"true\",children:\"No Match\"}),i.jsxs(\"p\",{children:[\"没有找到叫「\",p.trim(),\"」的皮肤，换个关键词试试。\"]})]}):i.jsx(\"p\",{className:\"fineprint\",children:\"从全量皮肤库里挑你想等的款。设为心愿后，它出现在每日商店时会在自动刷新后推送提醒。\"})]}),i.jsxs(\"section\",{className:\"block\",children:[i.jsxs(\"div\",{className:\"block__head\",children:[i.jsx(\"span\",{className:\"block__idx\",\"aria-hidden\":\"true\",children:\"02\"}),i.jsx(\"h2\",{className:\"block__title\",children:\"我的心愿\"}),i.jsxs(\"span\",{className:\"block__meta\",children:[r.length,\" skins\"]})]}),m?i.jsxs(\"div\",{className:\"banner banner--error\",role:\"alert\",children:[i.jsx(\"span\",{className:\"banner__text\",children:m}),i.jsx(\"button\",{className:\"btn btn--sm\",onClick:d,children:\"重试\"})]}):null,r.length===0?i.jsxs(\"div\",{className:\"empty\",children:[i.jsx(\"span\",{className:\"empty__mark\",\"aria-hidden\":\"true\",children:\"Empty\"}),i.jsx(\"p\",{children:\"还没有心愿皮肤。在上面搜索并许愿，或者直接在商店页点卡片上的「许愿」。\"})]}):i.jsx(\"ul\",{className:\"wish-list\",children:r.map(g=>i.jsxs(\"li\",{className:\"wish\",style:g.tier_color?{\"--tier\":g.tier_color}:void 0,children:[i.jsx(\"span\",{className:\"wish__bar\",\"aria-hidden\":\"true\"}),i.jsx(\"div\",{className:\"wish__thumb\",children:g.icon?i.jsx(\"img\",{src:g.icon,alt:\"\",loading:\"lazy\"}):null}),i.jsxs(\"div\",{className:\"wish__main\",children:[i.jsx(\"span\",{className:\"wish__name\",children:g.name}),i.jsx(\"span\",{className:\"wish__meta\",children:g.tier_name?i.jsxs(i.Fragment,{children:[i.jsx(\"i\",{\"aria-hidden\":\"true\"}),g.tier_name]}):\"品质未知\"})]}),i.jsx(\"div\",{className:\"wish__seen\",children:g.last_seen?i.jsxs(i.Fragment,{children:[i.jsx(\"span\",{className:\"wish__seen-label\",children:\"最近出现\"}),i.jsx(\"span\",{className:\"wish__seen-date num\",children:g.last_seen})]}):i.jsx(\"span\",{className:\"wish__seen-none\",children:\"还没刷到过\"})}),i.jsx(\"button\",{className:\"btn btn--sm btn--danger\",disabled:y===g.skin_uuid,onClick:()=>C(g.skin_uuid),children:\"移除\"})]},g.skin_uuid))})]}),i.jsx(\"p\",{className:\"fineprint\",children:\"提醒规则：每日商店刷出心愿皮肤后，同一天只推一次，不会因为反复刷新而重复打扰。 推送由 Server 酱发出，SendKey 经 AES-256-GCM 加密保存在你自己的 Cloudflare KV 中。\"})]})}const pp={store:{eyebrow:\"Valorant / Daily Store\",title:\"每日商店\"},history:{eyebrow:\"Valorant / Rotation Log\",title:\"商店记录\"},wishlist:{eyebrow:\"Valorant / Wishlist\",title:\"心愿皮肤\"},settings:{eyebrow:\"Configuration\",title:\"设置\"}};function hp(){const[e,n]=E.useState(\"loading\"),[t,r]=E.useState(\"store\"),[l,s]=E.useState(null),[o,a]=E.useState([]),[c,p]=E.useState(null),[v,m]=E.useState([]),[h,y]=E.useState(null),[x,k]=E.useState(null),[M,d]=E.useState([]),[u,f]=E.useState(!1),[_,w]=E.useState(null),[C,g]=E.useState(null),[j,$]=E.useState(null),[z,D]=E.useState(!1),[Re,_e]=E.useState(0),dn=E.useMemo(()=>new Set(M.map(T=>T.skin_uuid)),[M]),oe=E.useCallback(T=>T instanceof Js&&(T.status===401&&T.code===\"auth_required\"||T.code===\"kv_not_bound\"||T.code===\"auth_not_configured\")?(s(R=>R?{...R,authenticated:!1,kv_bound:T.code!==\"kv_not_bound\"?R.kv_bound:!1,configured:T.code!==\"auth_not_configured\"?R.configured:!1}:null),n(\"gate\"),!0):!1,[]),Ue=E.useCallback(async()=>{try{const T=await W.getWishlist();return d(T.items),T.items}catch{return[]}},[]),A=E.useCallback(async()=>{const T=await W.listAccounts();return m(T.accounts),y(R=>{var F;return R&&T.accounts.some(xe=>xe.id===R)?R:T.active_account_id??((F=T.accounts[0])==null?void 0:F.id)??null}),T.accounts},[]),N=E.useCallback(async T=>{f(!0),w(null);try{const R=await W.getStore(T??void 0);k(R.store),y(R.account_id),_e(F=>F+1)}catch(R){if(oe(R))return;const F=R;F.code===\"needs_login\"||F.code===\"no_account\"?(k(null),n(\"login\")):F.code===\"mfa_required\"&&F.accountId?$(F.accountId):w(F.message)}finally{f(!1)}},[oe]),L=E.useCallback(async()=>{w(null),n(\"loading\");try{const T=await W.getAuthSession();if(s(T),!T.kv_bound||!T.configured||!T.authenticated){n(\"gate\");return}const R=await W.getMeta();p(R),a(R.regions),await Ue(),(await A()).length>0?(await N(),n(\"app\")):n(\"login\")}catch(T){if(oe(T))return;w(T.message),n(\"gate\")}},[A,N,Ue,oe]);E.useEffect(()=>{L()},[L]),E.useEffect(()=>{if(!C)return;const T=window.setTimeout(()=>g(null),12e3);return()=>window.clearTimeout(T)},[C]);const O=async()=>{try{await W.webLogout()}catch{}k(null),m([]),D(!1),s(T=>T?{...T,authenticated:!1,username:null}:null),n(\"gate\")},G=async()=>{try{await W.revokeAllSessions()}catch(T){oe(T)||w(T.message);return}k(null),m([]),D(!1),s(T=>T?{...T,authenticated:!1,username:null}:null),n(\"gate\")},ee=async(T,R,F)=>{f(!0),w(null);try{const xe=await W.login(T,R,F);k(xe.store),y(xe.account.id),await A(),_e(ne=>ne+1),D(!1),r(\"store\"),n(\"app\")}catch(xe){if(oe(xe))return;const ne=xe;ne.code===\"mfa_required\"&&ne.accountId?$(ne.accountId):w(ne.message)}finally{f(!1)}},Kn=async(T,R)=>{f(!0),w(null);try{const F=await W.loginWithCookie(T,R);k(F.store),y(F.account.id),await A(),_e(xe=>xe+1),D(!1),r(\"store\"),n(\"app\")}catch(F){if(oe(F))return;w(F.message)}finally{f(!1)}},Ye=async T=>{if(j){f(!0),w(null);try{const R=await W.submitMfa(j,T);k(R.store),$(null),await A(),_e(F=>F+1),D(!1),r(\"store\"),n(\"app\")}catch(R){if(oe(R))return;w(R.message)}finally{f(!1)}}},Yn=async()=>{f(!0),w(null);try{const T=await W.refreshStore(),R=T.results.flatMap(ne=>ne.wish_hits??[]);R.length>0&&g(`心愿命中 ${R.length} 款：${R.map(ne=>ne.name).join(\"、\")}`);const F=T.results.filter(ne=>!ne.ok);F.length>0&&w(F.map(ne=>ne.error).filter(Boolean).join(\"；\")||\"部分账号刷新失败\");const xe=T.results.find(ne=>ne.account_id===h&&ne.ok&&ne.store);xe!=null&&xe.store?(k(xe.store),_e(ne=>ne+1)):await N(h??void 0),await Ue()}catch(T){if(oe(T))return;w(T.message)}finally{f(!1)}},Ge=async T=>{f(!0);try{await W.activateAccount(T),y(T),await N(T)}catch(R){if(oe(R))return;w(R.message)}finally{f(!1)}},Gn=async T=>{f(!0),w(null);try{const R=await W.relogin(T);k(R.store),_e(F=>F+1),g(\"账号登录态已续期并刷新商店。\"),n(\"app\")}catch(R){if(oe(R))return;const F=R;F.code===\"mfa_required\"&&F.accountId?$(F.accountId):w(F.message)}finally{f(!1)}},yc=async T=>{f(!0);try{await W.deleteAccount(T),(await A()).length===0?(k(null),n(\"login\")):await N()}catch(R){if(oe(R))return;w(R.message)}finally{f(!1)}},_c=async T=>{const R=T.skin_uuid;if(!R){w(`「${T.name}」不在皮肤库里（可能是新上架或非皮肤物品），暂时无法许愿`);return}w(null);try{dn.has(R)?(await W.removeWish(R),g(`已把「${T.name}」移出心愿`)):(await W.addWish(R),g(`已把「${T.name}」加入心愿，出现在每日商店时会提醒你`)),await Ue()}catch(F){if(oe(F))return;w(F.message)}},pr=()=>i.jsxs(i.Fragment,{children:[i.jsx(\"div\",{className:\"atmosphere\",\"aria-hidden\":\"true\"}),i.jsx(\"div\",{className:\"grain\",\"aria-hidden\":\"true\"}),i.jsx(\"div\",{className:\"scanlines\",\"aria-hidden\":\"true\"})]});if(e===\"loading\")return i.jsxs(i.Fragment,{children:[i.jsx(pr,{}),i.jsxs(\"div\",{className:\"boot\",children:[i.jsx(\"span\",{className:\"boot__label\",children:\"Loading store data\"}),i.jsx(\"div\",{className:\"boot__bar\"})]})]});if(e===\"gate\")return i.jsxs(i.Fragment,{children:[i.jsx(pr,{}),i.jsx(rp,{session:l,onSuccess:()=>L(),onRetry:()=>L()})]});if(e===\"login\"||z)return i.jsxs(i.Fragment,{children:[i.jsx(pr,{}),i.jsx(ip,{regions:o,busy:u,error:_,onLogin:ee,onCookieLogin:Kn,onCancel:z?()=>D(!1):void 0,onWebLogout:O}),j&&i.jsx(ra,{busy:u,error:_,onSubmit:Ye,onCancel:()=>$(null)})]});const Ki=pp[t],xc=(c==null?void 0:c.auto_refresh)??null,kc=(c==null?void 0:c.auto_refresh_hour_local)??9;return i.jsxs(i.Fragment,{children:[i.jsx(pr,{}),i.jsxs(\"div\",{className:\"shell\",children:[i.jsxs(\"header\",{className:\"cmdbar rise\",children:[i.jsxs(\"div\",{className:\"cmdbar__brand\",children:[i.jsx(\"span\",{className:\"mark\",\"aria-hidden\":\"true\",children:\"V\"}),i.jsxs(\"div\",{className:\"cmdbar__titles\",children:[i.jsx(\"span\",{className:\"cmdbar__eyebrow\",children:Ki.eyebrow}),i.jsx(\"h1\",{className:\"cmdbar__title\",children:Ki.title})]})]}),i.jsxs(\"div\",{className:\"cmdbar__right\",children:[x?i.jsxs(\"div\",{className:\"hud-clock\",children:[i.jsx(\"span\",{className:\"hud-clock__label\",children:\"下个轮换\"}),i.jsx(gc,{targetIso:x.next_reset_at,className:\"hud-clock__value\"})]}):null,x&&(x.wallet.vp!=null||x.wallet.rp!=null)?i.jsxs(\"div\",{className:\"wallet\",children:[x.wallet.vp!=null?i.jsxs(\"div\",{className:\"wallet__cell\",children:[i.jsx(\"span\",{className:\"wallet__key\",children:\"VP\"}),i.jsx(\"span\",{className:\"wallet__val\",children:x.wallet.vp.toLocaleString()})]}):null,x.wallet.rp!=null?i.jsxs(\"div\",{className:\"wallet__cell wallet__cell--rp\",children:[i.jsx(\"span\",{className:\"wallet__key\",children:\"RP\"}),i.jsx(\"span\",{className:\"wallet__val\",children:x.wallet.rp.toLocaleString()})]}):null]}):null,i.jsx(\"button\",{className:`btn btn--accent${u?\" btn--busy\":\"\"}`,onClick:Yn,disabled:u,children:u?\"刷新中\":\"刷新商店\"}),i.jsx(\"button\",{className:\"btn btn--ghost\",onClick:O,title:\"退出网页访问登录\",children:\"退出\"})]})]}),i.jsx(tp,{current:t,onNavigate:r,wishCount:M.length}),C?i.jsxs(\"div\",{className:\"banner banner--ok\",role:\"status\",children:[i.jsx(\"span\",{className:\"banner__text\",children:C}),i.jsx(\"button\",{className:\"btn btn--sm btn--ghost\",onClick:()=>g(null),children:\"知道了\"})]}):null,t===\"store\"?i.jsx(cp,{store:x,accounts:v,activeId:h,busy:u,error:_,wishUuids:dn,autoRefreshHour:kc,onRefresh:Yn,onActivate:Ge,onRetry:()=>N(h??void 0),onToggleWish:_c}):null,t===\"history\"?i.jsx(lp,{accounts:v,activeId:h,dataVersion:Re,busy:u}):null,t===\"wishlist\"?i.jsx(fp,{dataVersion:Re,onChanged:Ue,onGoSettings:()=>r(\"settings\")}):null,t===\"settings\"?i.jsx(ap,{accounts:v,activeId:h,busy:u,error:_,autoRefresh:xc,dataVersion:Re,authUsername:(l==null?void 0:l.username)??(c==null?void 0:c.auth_username)??null,onActivate:Ge,onRelogin:Gn,onDelete:yc,onAddAccount:()=>{w(null),D(!0)},onWebLogout:O,onRevokeAll:G}):null]}),j&&i.jsx(ra,{busy:u,error:_,onSubmit:Ye,onCancel:()=>$(null)})]})}ls.createRoot(document.getElementById(\"root\")).render(i.jsx($c.StrictMode,{children:i.jsx(hp,{})}));\n"},"/assets/jetbrains-mono-400-V6pRDFza.woff2":{"contentType":"font/woff2","encoding":"base64","immutable":true,"body":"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"},"/assets/jetbrains-mono-700-BYuf6tUa.woff2":{"contentType":"font/woff2","encoding":"base64","immutable":true,"body":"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"},"/index.html":{"contentType":"text/html; charset=utf-8","encoding":"utf8","immutable":false,"body":"<!doctype html>\n<html lang=\"zh-CN\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n    <meta name=\"color-scheme\" content=\"dark\" />\n    <meta name=\"theme-color\" content=\"#0a0f14\" />\n    <title>Valorant 每日商店</title>\n    <style>\n      /* 首帧防白闪：JS 加载前就把底色铺上 */\n      html,\n      body {\n        background: #070a0e;\n      }\n    </style>\n    <script type=\"module\" crossorigin src=\"/assets/index-o2JBYdek.js\"></script>\n    <link rel=\"stylesheet\" crossorigin href=\"/assets/index-BY6esq-f.css\">\n  </head>\n  <body>\n    <div id=\"root\"></div>\n  </body>\n</html>\n"}};

// ---------------------------------------------------------------------------
// 常量配置
// ---------------------------------------------------------------------------
const CONFIG = Object.freeze({
  AUTH_BASE: "https://auth.riotgames.com",
  ENTITLEMENTS_BASE: "https://entitlements.auth.riotgames.com",
  PD_BASE_TEMPLATE: "https://pd.{shard}.a.pvp.net",
  VALORANT_API: "https://valorant-api.com/v1",

  AUTH_BASIC: "Basic cmlvdC1jbGllbnQ6",
  AUTH_BODY: {
    client_id: "play-valorant-web-prod",
    nonce: "1",
    redirect_uri: "https://playvalorant.com/opt_in",
    response_type: "token id_token",
    scope: "openid account",
  },
  AUTHORIZE_PARAMS: {
    client_id: "play-valorant-web-prod",
    nonce: "1",
    redirect_uri: "https://playvalorant.com/opt_in",
    response_type: "token id_token",
    scope: "account openid",
  },
  CLIENT_PLATFORM:
    "ew0KICJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KICJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0K" +
    "ICJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCiAicGxh" +
    "dGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9",
  FALLBACK_CLIENT_VERSION: "release-09.10-shipping-12-2915000",
  USER_AGENT: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) valorant-daily-store/2.0",

  REGION_TO_SHARD: {
    na: "na",
    latam: "na",
    br: "na",
    eu: "eu",
    ap: "ap",
    kr: "kr",
  },
  SHARD_CANDIDATES: ["ap", "na", "eu", "kr", "br", "latam"],
  REGIONS: [
    { id: "ap", label: "亚太（Asia Pacific，国内默认）" },
    { id: "na", label: "北美（North America）" },
    { id: "eu", label: "欧洲（Europe）" },
    { id: "kr", label: "韩国（Korea）" },
    { id: "latam", label: "拉美（Latin America）" },
    { id: "br", label: "巴西（Brazil）" },
  ],

  CURRENCY_VP: "85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741",
  CURRENCY_RP: "e59aa87c-4cbf-517a-5983-6e81511be9b7",

  RESET_HOUR_UTC: 0,
  AUTO_REFRESH_HOUR_LOCAL: 9,

  HISTORY_MAX_DAYS: 365,
  NOTIFY_STATE_KEEP_DAYS: 30,
  CATALOG_CACHE_TTL: 7 * 24 * 3600,
  RELOGIN_BACKOFF_MS: [1000, 2000, 4000],

  SERVERCHAN_API: "https://sctapi.ftqq.com/{key}.send",
  SERVERCHAN_TIMEOUT_MS: 15000,
  HTTP_TIMEOUT_MS: 20000,

  SESSION_COOKIE: "vds_session",
  SESSION_MAX_AGE: 30 * 24 * 3600,
  LOGIN_RATE_LIMIT_MAX: 10,
  LOGIN_RATE_LIMIT_WINDOW_SEC: 15 * 60,
  MFA_TTL_SEC: 10 * 60,
});

const SECURITY_HEADERS = Object.freeze({
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
});

const PLACEHOLDER_NAMES = new Set(["", "浏览器登录（免密码）", "Cookie 登录（免密码）"]);

const RIOT_ERROR_HINTS = Object.freeze({
  auth_failure: "账号与密码不匹配",
  rate_limited: "尝试过于频繁，被 Riot 限流，请过几分钟再试",
  captcha_required: "Riot 要求完成人机验证，请改用浏览器 Cookie 或跳转链接登录",
  invalid_session_id: "登录会话未正确初始化（没取到 Riot 的 cookie）",
  account_not_found: "Riot 没有找到这个账号",
  invalid_credentials: "账号与密码不匹配",
  weak_password: "密码不符合 Riot 的复杂度要求，请在官网修改后再试",
});

const USERNAME_HINT =
  "（登录要填 Riot 用户名或注册邮箱，不是游戏内的 Riot ID「名称#标签」；" +
  "不确定就去 account.riotgames.com 登录看 Settings 第一行）";

// ---------------------------------------------------------------------------
// 日志与通用工具
// ---------------------------------------------------------------------------
function logInfo(message, extra = {}) {
  console.log(JSON.stringify({ level: "info", message, ...extra }));
}

function logWarn(message, extra = {}) {
  console.warn(JSON.stringify({ level: "warn", message, ...extra }));
}

function logError(message, extra = {}) {
  console.error(JSON.stringify({ level: "error", message, ...extra }));
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 ? "=".repeat(4 - (normalized.length % 4)) : "";
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToBytes(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Bytes(input) {
  const data = typeof input === "string" ? textEncoder.encode(input) : input;
  const buf = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(buf);
}

function timingSafeEqualBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function timingSafeEqualStrings(a, b) {
  const [ha, hb] = await Promise.all([sha256Bytes(String(a ?? "")), sha256Bytes(String(b ?? ""))]);
  return timingSafeEqualBytes(ha, hb);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isKvRateLimitError(err) {
  const msg = String(err?.message || err || "");
  return msg.includes("429") || msg.toLowerCase().includes("too many requests");
}

/**
 * 带 429 自动退避重试的 KV 写入封装。
 * Cloudflare KV 限制同一个 key 每秒最多写入 1 次；遇到 429 时等待 >1s 重试，
 * 非关键缓存类写入可通过 bestEffort=true 降级跳过，绝不拖垮主流程。
 */
async function safeKvPut(kv, key, value, options = undefined, { bestEffort = false } = {}) {
  const retryDelays = [1100, 1500];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      if (options !== undefined) {
        await kv.put(key, value, options);
      } else {
        await kv.put(key, value);
      }
      return true;
    } catch (err) {
      if (isKvRateLimitError(err) && attempt < retryDelays.length) {
        logWarn("kv put rate-limited, retrying", { key, attempt: attempt + 1 });
        await sleep(retryDelays[attempt]);
        continue;
      }
      if (bestEffort) {
        logWarn("kv put best-effort skipped", { key, error: err?.message || String(err) });
        return false;
      }
      throw err;
    }
  }
  return false;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function apiErrorResponse(status, code, message, extra = {}) {
  return jsonResponse({ error: { code, message }, ...extra }, status);
}

function parseRequestCookies(request) {
  const header = request.headers.get("Cookie") || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function buildSetCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || "/"}`);
  if (options.httpOnly !== false) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure) parts.push("Secure");
  if (typeof options.maxAge === "number") {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }
  return parts.join("; ");
}

function getSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function mergeSetCookies(cookieJar, headers) {
  const next = { ...cookieJar };
  for (const line of getSetCookieHeaders(headers)) {
    const firstPart = line.split(";", 1)[0];
    const eq = firstPart.indexOf("=");
    if (eq <= 0) continue;
    const name = firstPart.slice(0, eq).trim();
    const val = firstPart.slice(eq + 1).trim();
    if (name) {
      next[name] = val;
    }
  }
  return next;
}

function serializeCookies(cookieJar) {
  return Object.entries(cookieJar || {})
    .filter(([k, v]) => k && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function fetchWithTimeout(url, options = {}, timeoutMs = CONFIG.HTTP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// 纯函数工具（与原 backend/app/utils.py 保持一致）
// ---------------------------------------------------------------------------
function parseTokenFragment(uri) {
  if (!uri) return null;
  let raw = String(uri);
  if (!raw.includes("#") && raw.includes("access_token=")) {
    raw = "#" + raw;
  }
  const hashIdx = raw.indexOf("#");
  if (hashIdx < 0) return null;
  const fragment = raw.slice(hashIdx + 1);
  const params = new URLSearchParams(fragment);
  const accessToken = params.get("access_token");
  if (!accessToken) return null;
  const expiresRaw = Number.parseInt(params.get("expires_in") || "3600", 10);
  return {
    access_token: accessToken,
    id_token: params.get("id_token") || "",
    token_type: params.get("token_type") || "Bearer",
    expires_in: Number.isFinite(expiresRaw) && expiresRaw > 0 ? expiresRaw : 3600,
  };
}

function normalizeRegion(region) {
  const r = String(region || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(CONFIG.REGION_TO_SHARD, r) ? r : "ap";
}

function regionToShard(region) {
  const r = String(region || "").trim().toLowerCase();
  return CONFIG.REGION_TO_SHARD[r] || "ap";
}

function maskUsername(username) {
  const s = String(username || "");
  if (!s) return "";
  if (s.length <= 2) return s[0] + "*";
  return s[0] + "*".repeat(s.length - 2) + s[s.length - 1];
}

function extractVp(cost) {
  if (!cost || typeof cost !== "object") return null;
  const val = cost[CONFIG.CURRENCY_VP];
  if (val === undefined || val === null) return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

function extractItemIds(rewards) {
  const out = [];
  if (!Array.isArray(rewards)) return out;
  for (const reward of rewards) {
    if (reward && reward.ItemID) {
      out.push(reward.ItemID);
    }
  }
  return out;
}

function nextResetUtc(now = new Date()) {
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), CONFIG.RESET_HOUR_UTC, 0, 0, 0),
  );
  if (reset.getTime() <= now.getTime()) {
    reset.setUTCDate(reset.getUTCDate() + 1);
  }
  return reset;
}

function rotationDate(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayLocalBeijing(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const m = String(bj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bj.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatBeijingTimestamp(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const mo = String(bj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bj.getUTCDate()).padStart(2, "0");
  const h = String(bj.getUTCHours()).padStart(2, "0");
  const mi = String(bj.getUTCMinutes()).padStart(2, "0");
  const s = String(bj.getUTCSeconds()).padStart(2, "0");
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

function parseCookieInput(raw) {
  if (!raw) return {};
  let text = String(raw).replace(/\r/g, " ").replace(/\n/g, " ").trim();
  if (text.toLowerCase().startsWith("cookie:")) {
    text = text.slice("cookie:".length).trim();
  }
  text = text.replace(/^["']+|["']+$/g, "").trim();
  if (!text) return {};
  if (!text.includes("=")) {
    return { ssid: text };
  }
  const out = {};
  for (const part of text.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const name = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (name) out[name] = value;
  }
  return out;
}

function humanizeError(payload) {
  if (payload && typeof payload === "object") {
    for (const key of ["error", "errorCode", "message", "error_description"]) {
      if (payload[key]) return String(payload[key]);
    }
  }
  if (typeof payload === "string") return payload.slice(0, 200);
  return "未知错误";
}

function toCssColor(value) {
  if (!value) return null;
  let text = String(value).trim().replace(/^#/, "");
  if (text.length === 8) text = text.slice(0, 6);
  if (text.length !== 6) return null;
  if (!/^[0-9a-fA-F]{6}$/.test(text)) return null;
  return `#${text}`;
}

function maskSendKey(key) {
  if (!key) return null;
  const s = String(key);
  const tail = s.length > 4 ? s.slice(-4) : s;
  return `${"*".repeat(Math.max(0, s.length - 4))}${tail}`;
}

function looksLikeSendKey(value) {
  const text = String(value || "").trim();
  return text.length >= 8 && !/\s/.test(text);
}

// ---------------------------------------------------------------------------
// 异常类型
// ---------------------------------------------------------------------------
class AuthError extends Error {
  constructor(message, code = "auth_error", detail = null) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.detail = detail;
  }
}

class CredentialsInvalid extends AuthError {
  constructor(message, detail = null) {
    super(message, "credentials_invalid", detail);
  }
}

class MFARequired extends AuthError {
  constructor(message, pendingCookies = null) {
    super(message, "mfa_required", null);
    this.pendingCookies = pendingCookies;
  }
}

class SessionExpired extends AuthError {
  constructor(message, detail = null) {
    super(message, "session_expired", detail);
  }
}

class SessionInvalid extends AuthError {
  constructor(message, detail = null) {
    super(message, "session_invalid", detail);
  }
}

class NeedsLogin extends AuthError {
  constructor(message) {
    super(message, "needs_login", null);
  }
}

class RateLimited extends AuthError {
  constructor(message, detail = null) {
    super(message, "rate_limited", detail);
  }
}

class NetworkError extends AuthError {
  constructor(message, detail = null) {
    super(message, "network_error", detail);
  }
}

class StoreUnavailable extends AuthError {
  constructor(message, detail = null) {
    super(message, "store_unavailable", detail);
  }
}

function authErrorToResponse(exc, extra = {}) {
  const statusMap = {
    needs_login: 401,
    credentials_invalid: 400,
    mfa_required: 428,
    rate_limited: 429,
    network_error: 502,
    store_unavailable: 502,
  };
  const status = statusMap[exc.code] || 400;
  return apiErrorResponse(status, exc.code || "auth_error", exc.message, extra);
}

// ---------------------------------------------------------------------------
// 公网网页访问鉴权（账号密码 + HMAC-SHA256 HttpOnly Cookie + 防爆破限流）
// ---------------------------------------------------------------------------
class WebAuthService {
  constructor(env) {
    this.env = env || {};
    this.kv = this.env.STORE_KV || null;
  }

  hasKv() {
    return Boolean(this.kv);
  }

  isConfigured() {
    return Boolean(String(this.env.AUTH_USERNAME || "").trim() && String(this.env.AUTH_PASSWORD || ""));
  }

  hasDedicatedEncryptionKey() {
    return Boolean(String(this.env.ENCRYPTION_KEY || "").trim());
  }

  async _signingKey() {
    const base = String(this.env.AUTH_SECRET || "") || String(this.env.AUTH_PASSWORD || "");
    const raw = await sha256Bytes(`vds-cookie-signing-v1:${base}`);
    return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  }

  async getSessionVersion() {
    if (!this.kv) return "1";
    const v = await this.kv.get("auth:session_version");
    return v || "1";
  }

  async bumpSessionVersion() {
    if (!this.kv) return "1";
    const cur = Number.parseInt((await this.getSessionVersion()) || "1", 10);
    const next = String((Number.isFinite(cur) ? cur : 1) + 1);
    await safeKvPut(this.kv, "auth:session_version", next);
    return next;
  }

  async _rateLimitKey(request) {
    const ip =
      request.headers.get("CF-Connecting-IP") ||
      (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
      "unknown";
    const digest = bytesToHex(await sha256Bytes(`vds-rl:${ip}`)).slice(0, 32);
    return `ratelimit:login:${digest}`;
  }

  async checkLoginRateLimit(request) {
    if (!this.kv) return { blocked: false, count: 0 };
    const key = await this._rateLimitKey(request);
    const raw = await this.kv.get(key);
    const count = raw ? Number.parseInt(raw, 10) : 0;
    return { blocked: count >= CONFIG.LOGIN_RATE_LIMIT_MAX, count, key };
  }

  async recordLoginFailure(request) {
    if (!this.kv) return;
    const key = await this._rateLimitKey(request);
    const raw = await this.kv.get(key);
    const next = (raw ? Number.parseInt(raw, 10) : 0) + 1;
    await safeKvPut(
      this.kv,
      key,
      String(next),
      { expirationTtl: CONFIG.LOGIN_RATE_LIMIT_WINDOW_SEC },
      { bestEffort: true },
    );
  }

  async clearLoginFailures(request, existingCount = 1) {
    if (!this.kv || !existingCount) return;
    const key = await this._rateLimitKey(request);
    try {
      await this.kv.delete(key);
    } catch (err) {
      logWarn("clear login failure counter failed", { error: err?.message || String(err) });
    }
  }

  async verifyCredentials(username, password) {
    if (!this.isConfigured()) return false;
    const expectedUser = String(this.env.AUTH_USERNAME || "").trim();
    const expectedPass = String(this.env.AUTH_PASSWORD || "");
    const [userOk, passOk] = await Promise.all([
      timingSafeEqualStrings(String(username || "").trim(), expectedUser),
      timingSafeEqualStrings(String(password || ""), expectedPass),
    ]);
    return userOk && passOk;
  }

  async issueSessionCookie(request, remember = true) {
    const nowSec = Math.floor(Date.now() / 1000);
    const maxAge = remember ? CONFIG.SESSION_MAX_AGE : 12 * 3600;
    const version = await this.getSessionVersion();
    const payload = {
      u: String(this.env.AUTH_USERNAME || "").trim(),
      iat: nowSec,
      exp: nowSec + maxAge,
      v: version,
    };
    const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
    const key = await this._signingKey();
    const sigBuf = await crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64));
    const token = `${payloadB64}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
    const isHttps = new URL(request.url).protocol === "https:";
    return buildSetCookie(CONFIG.SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttps,
      path: "/",
      maxAge: remember ? CONFIG.SESSION_MAX_AGE : undefined,
    });
  }

  clearSessionCookie(request) {
    const isHttps = new URL(request.url).protocol === "https:";
    return buildSetCookie(CONFIG.SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttps,
      path: "/",
      maxAge: 0,
    });
  }

  async verifyRequest(request) {
    if (!this.isConfigured() || !this.hasKv()) {
      return { authenticated: false, username: null };
    }
    const cookies = parseRequestCookies(request);
    const token = cookies[CONFIG.SESSION_COOKIE];
    if (!token || !token.includes(".")) {
      return { authenticated: false, username: null };
    }
    const dot = token.indexOf(".");
    const payloadB64 = token.slice(0, dot);
    const sigB64 = token.slice(dot + 1);
    if (!payloadB64 || !sigB64) return { authenticated: false, username: null };

    try {
      const key = await this._signingKey();
      const expectedSig = new Uint8Array(
        await crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64)),
      );
      const actualSig = base64UrlToBytes(sigB64);
      if (!timingSafeEqualBytes(actualSig, expectedSig)) {
        return { authenticated: false, username: null };
      }

      const payload = JSON.parse(textDecoder.decode(base64UrlToBytes(payloadB64)));
      const nowSec = Math.floor(Date.now() / 1000);
      if (!payload || typeof payload.exp !== "number" || payload.exp <= nowSec) {
        return { authenticated: false, username: null };
      }

      const expectedUser = String(this.env.AUTH_USERNAME || "").trim();
      const userMatches = await timingSafeEqualStrings(payload.u || "", expectedUser);
      if (!userMatches) return { authenticated: false, username: null };

      const currentVersion = await this.getSessionVersion();
      if (String(payload.v || "") !== currentVersion) {
        return { authenticated: false, username: null };
      }

      return { authenticated: true, username: expectedUser };
    } catch {
      return { authenticated: false, username: null };
    }
  }
}

// ---------------------------------------------------------------------------
// KV 加密保险库（AES-256-GCM 加密敏感凭证、登录态与 Server 酱 SendKey）
// ---------------------------------------------------------------------------
class KvVault {
  constructor(kv, env) {
    this.kv = kv;
    this.env = env || {};
    this._aesKeyPromise = null;
    // 仅限单次请求生命周期的内存镜像：避免 KV 最终一致性导致“刚写完立刻读不到”及重复写入
    this._accountsMem = undefined;
    this._activeMem = undefined;
    this._secretsMem = new Map();
  }

  _getAesKey() {
    if (!this._aesKeyPromise) {
      const secret =
        String(this.env.ENCRYPTION_KEY || "").trim() ||
        String(this.env.AUTH_SECRET || "").trim() ||
        String(this.env.AUTH_PASSWORD || "").trim();
      this._aesKeyPromise = sha256Bytes(`vds-vault-aes256gcm-v1:${secret}`).then((raw) =>
        crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]),
      );
    }
    return this._aesKeyPromise;
  }

  async _encrypt(obj) {
    const key = await this._getAesKey();
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const plaintext = textEncoder.encode(JSON.stringify(obj));
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
    return JSON.stringify({
      v: 1,
      iv: bytesToBase64Url(iv),
      data: bytesToBase64Url(new Uint8Array(cipherBuf)),
    });
  }

  async _decrypt(raw) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.v !== 1 || !parsed.iv || !parsed.data) return null;
      const key = await this._getAesKey();
      const iv = base64UrlToBytes(parsed.iv);
      const data = base64UrlToBytes(parsed.data);
      const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
      return JSON.parse(textDecoder.decode(new Uint8Array(plainBuf)));
    } catch {
      logWarn("vault decrypt failed (key changed or corrupted)");
      return null;
    }
  }

  async listAccounts() {
    if (this._accountsMem !== undefined) {
      return this._accountsMem.map((a) => ({ ...a }));
    }
    const raw = await this.kv.get("vault:accounts", "json");
    const list = Array.isArray(raw) ? raw : [];
    this._accountsMem = list.map((a) => ({ ...a }));
    return list;
  }

  async _saveAccounts(accounts) {
    this._accountsMem = accounts.map((a) => ({ ...a }));
    await safeKvPut(this.kv, "vault:accounts", JSON.stringify(accounts));
  }

  async getAccount(accountId) {
    const accounts = await this.listAccounts();
    return accounts.find((a) => a.id === accountId) || null;
  }

  async getActiveAccountId() {
    if (this._activeMem !== undefined) return this._activeMem;
    const val = (await this.kv.get("vault:active_account")) || null;
    this._activeMem = val;
    return val;
  }

  async setActiveAccountId(accountId) {
    const normalized = accountId || null;
    const current = await this.getActiveAccountId();
    if (current === normalized) return;
    this._activeMem = normalized;
    if (!normalized) {
      await this.kv.delete("vault:active_account");
    } else {
      await safeKvPut(this.kv, "vault:active_account", normalized);
    }
  }

  async createAccount(username, password, region, { shard = null, session = null } = {}) {
    const normRegion = normalizeRegion(region);
    const record = {
      id: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
      username,
      region: normRegion,
      shard: shard || regionToShard(normRegion),
      created_at: new Date().toISOString(),
    };
    const accounts = await this.listAccounts();
    accounts.push(record);
    await this._saveAccounts(accounts);
    const writes = [this._setSecret(record.id, "credentials", { username, password })];
    if (session) {
      writes.push(this._setSecret(record.id, "session", session));
    }
    await Promise.all(writes);
    return record;
  }

  async updateUsername(accountId, username) {
    const accounts = await this.listAccounts();
    const target = accounts.find((a) => a.id === accountId);
    if (!target || target.username === username) return;
    target.username = username;
    await this._saveAccounts(accounts);
  }

  async updateShard(accountId, shard) {
    const accounts = await this.listAccounts();
    const target = accounts.find((a) => a.id === accountId);
    if (!target || target.shard === shard) return;
    target.shard = shard;
    await this._saveAccounts(accounts);
  }

  async deleteAccount(accountId) {
    const accounts = await this.listAccounts();
    const remaining = accounts.filter((a) => a.id !== accountId);
    if (remaining.length === accounts.length) return false;
    await this._saveAccounts(remaining);
    this._secretsMem.delete(`${accountId}:credentials`);
    this._secretsMem.delete(`${accountId}:session`);
    await Promise.all([
      this.kv.delete(`vault:secret:${accountId}:credentials`),
      this.kv.delete(`vault:secret:${accountId}:session`),
      this.kv.delete(`vault:mfa:${accountId}`),
    ]);
    const active = await this.getActiveAccountId();
    if (active === accountId) {
      await this.setActiveAccountId(remaining[0]?.id || null);
    }
    return true;
  }

  async _setSecret(scope, key, value, options = undefined) {
    this._secretsMem.set(`${scope}:${key}`, value);
    const encrypted = await this._encrypt(value);
    await safeKvPut(this.kv, `vault:secret:${scope}:${key}`, encrypted, options);
  }

  async _getSecret(scope, key) {
    const cacheKey = `${scope}:${key}`;
    if (this._secretsMem.has(cacheKey)) {
      return this._secretsMem.get(cacheKey);
    }
    const raw = await this.kv.get(`vault:secret:${scope}:${key}`);
    const val = await this._decrypt(raw);
    this._secretsMem.set(cacheKey, val);
    return val;
  }

  async _deleteSecret(scope, key) {
    this._secretsMem.delete(`${scope}:${key}`);
    await this.kv.delete(`vault:secret:${scope}:${key}`);
  }

  async getCredentials(accountId) {
    return this._getSecret(accountId, "credentials");
  }

  async saveSession(accountId, session) {
    await this._setSecret(accountId, "session", session);
  }

  async loadSession(accountId) {
    return this._getSecret(accountId, "session");
  }

  async savePendingMfa(accountId, cookies) {
    const encrypted = await this._encrypt({ cookies });
    await safeKvPut(this.kv, `vault:mfa:${accountId}`, encrypted, { expirationTtl: CONFIG.MFA_TTL_SEC });
  }

  async loadPendingMfa(accountId) {
    const raw = await this.kv.get(`vault:mfa:${accountId}`);
    const data = await this._decrypt(raw);
    return data?.cookies || null;
  }

  async clearPendingMfa(accountId) {
    await this.kv.delete(`vault:mfa:${accountId}`);
  }

  async getSetting(key) {
    const data = await this._getSecret("__app__", key);
    return data ? data.value : null;
  }

  async setSetting(key, value) {
    await this._setSecret("__app__", key, { value });
  }

  async deleteSetting(key) {
    await this._deleteSecret("__app__", key);
  }
}

function toPublicMaskedAccount(account) {
  return {
    id: account.id,
    masked_username: maskUsername(account.username || ""),
    region: account.region,
    shard: account.shard,
    created_at: account.created_at,
  };
}

// ---------------------------------------------------------------------------
// Riot 登录链路（基于 Web Fetch，手动维护 Cookie Jar）
// ---------------------------------------------------------------------------
function classifyAuthFailure(status, body) {
  const errorCode =
    body && typeof body === "object" ? String(body.error || "").trim().toLowerCase() : "";
  const bodyStr = typeof body === "string" ? body.toLowerCase() : JSON.stringify(body || {}).toLowerCase();

  if (errorCode === "rate_limited" || bodyStr.includes("rate_limited")) {
    return new RateLimited(RIOT_ERROR_HINTS.rate_limited, errorCode);
  }
  if (errorCode === "captcha_required") {
    return new RateLimited(RIOT_ERROR_HINTS.captcha_required, errorCode);
  }
  if (
    errorCode === "multifactor" ||
    errorCode === "mfa_required" ||
    (body && typeof body === "object" && String(body.type) === "multifactor")
  ) {
    return new MFARequired("该账号开启了两步验证，需要验证码");
  }

  const hint = RIOT_ERROR_HINTS[errorCode];
  if (errorCode === "auth_failure" || hint === RIOT_ERROR_HINTS.auth_failure) {
    return new CredentialsInvalid(`Riot 返回 auth_failure：账号与密码不匹配。${USERNAME_HINT}`, errorCode);
  }
  if (status === 401) {
    return new SessionExpired("登录态已失效", errorCode);
  }
  if (bodyStr.includes("multifactor") || bodyStr.includes("2fa") || bodyStr.includes("mfa")) {
    return new MFARequired("该账号开启了两步验证，需要验证码");
  }
  if (hint) {
    return new CredentialsInvalid(`Riot 返回 ${errorCode}：${hint}`, errorCode);
  }
  return new CredentialsInvalid(`账号或密码错误，请检查后重试。${USERNAME_HINT}`, errorCode);
}

function extractFragmentUri(payload) {
  if (typeof payload === "string") return payload.includes("#") ? payload : null;
  if (payload && typeof payload === "object") {
    if (typeof payload.uri === "string" && payload.uri.includes("#")) return payload.uri;
    const response = payload.response;
    if (response && typeof response === "object") {
      const params = response.parameters;
      if (params && typeof params === "object") {
        for (const k of ["uri", "fragment", "redirect"]) {
          if (typeof params[k] === "string" && params[k].includes("access_token")) return params[k];
        }
      }
      for (const k of ["uri", "fragment"]) {
        if (typeof response[k] === "string" && response[k].includes("access_token")) return response[k];
      }
    }
    if (typeof payload.data === "string" && payload.data.includes("access_token")) return payload.data;
  }
  return null;
}

class RiotAuth {
  constructor(initialCookies = {}) {
    this.cookies = { ...(initialCookies || {}) };
    this._fragment = null;
  }

  async _authorizationRequest(body, method = "PUT") {
    const headers = {
      Authorization: CONFIG.AUTH_BASIC,
      "Content-Type": "application/json",
      "User-Agent": CONFIG.USER_AGENT,
    };
    const cookieHeader = serializeCookies(this.cookies);
    if (cookieHeader) headers.Cookie = cookieHeader;

    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/api/v1/authorization`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new NetworkError(`无法连接 Riot 登录服务：${err?.name || "FetchError"}`);
    }

    this.cookies = mergeSetCookies(this.cookies, resp.headers);

    let payload = {};
    try {
      payload = await resp.json();
    } catch {
      payload = {};
    }

    const respType = payload && typeof payload === "object" ? payload.type : null;
    logInfo("riot authorization request", { method, status: resp.status, type: respType });

    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, payload);
    }
    if (method === "POST") {
      return payload;
    }
    if (respType === "multifactor") {
      throw new MFARequired("该账号开启了两步验证，需要验证码", { ...this.cookies });
    }
    if (respType === "error" || (payload && payload.error)) {
      throw classifyAuthFailure(resp.status, payload);
    }
    if (respType === "response") {
      return payload;
    }
    throw classifyAuthFailure(resp.status, payload);
  }

  async _fetchEntitlements(accessToken) {
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.ENTITLEMENTS_BASE}/api/token/v1`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "User-Agent": CONFIG.USER_AGENT,
        },
        body: "{}",
      });
    } catch (err) {
      throw new NetworkError(`无法连接 entitlements 服务：${err?.name || "FetchError"}`);
    }
    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }
    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, data);
    }
    if (!data.entitlements_token) {
      throw new AuthError("entitlements 响应缺少 token");
    }
    return data.entitlements_token;
  }

  async _fetchPuuid(accessToken) {
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/userinfo`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": CONFIG.USER_AGENT,
        },
      });
    } catch (err) {
      throw new NetworkError(`无法获取用户信息：${err?.name || "FetchError"}`);
    }
    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }
    if (resp.status >= 400) {
      throw classifyAuthFailure(resp.status, data);
    }
    if (!data.sub) {
      throw new AuthError("userinfo 响应缺少 puuid");
    }
    return data.sub;
  }

  async _finish(region, shard) {
    const uri = extractFragmentUri(this._fragment);
    const fragment = parseTokenFragment(uri || "");
    if (!fragment) {
      throw new AuthError("授权响应中未找到 access_token");
    }
    const [entitlements, puuid] = await Promise.all([
      this._fetchEntitlements(fragment.access_token),
      this._fetchPuuid(fragment.access_token),
    ]);
    const expiresAt = new Date(Date.now() + Math.max(60, fragment.expires_in - 120) * 1000).toISOString();
    return {
      cookies: { ...this.cookies },
      access_token: fragment.access_token,
      entitlements_token: entitlements,
      puuid,
      region,
      shard,
      expires_at: expiresAt,
    };
  }

  async fullLogin(username, password, region, shard) {
    await this._authorizationRequest(CONFIG.AUTH_BODY, "POST");
    const flatBody = { type: "auth", username, password, remember: true };
    let payload;
    try {
      payload = await this._authorizationRequest(flatBody, "PUT");
    } catch (firstErr) {
      if (firstErr instanceof MFARequired) {
        firstErr.pendingCookies = { ...this.cookies };
        throw firstErr;
      }
      if (!(firstErr instanceof AuthError) || firstErr.code !== "credentials_invalid") {
        throw firstErr;
      }
      logInfo("flat login rejected, retrying with riot_identity payload");
      try {
        payload = await this._authorizationRequest(
          {
            type: "auth",
            language: "en_US",
            remember: true,
            riot_identity: { captcha: "", username, password },
          },
          "PUT",
        );
      } catch (secondErr) {
        if (secondErr instanceof MFARequired) {
          secondErr.pendingCookies = { ...this.cookies };
          throw secondErr;
        }
        throw firstErr;
      }
    }
    this._fragment = payload;
    return this._finish(region, shard);
  }

  async submitMfa(code, region, shard) {
    let payload;
    try {
      payload = await this._authorizationRequest(
        { type: "multifactor", code, rememberDevice: true },
        "PUT",
      );
    } catch (err) {
      if (err instanceof CredentialsInvalid || err instanceof MFARequired) {
        throw new CredentialsInvalid("验证码错误或已过期，请重新输入");
      }
      throw err;
    }
    this._fragment = payload;
    return this._finish(region, shard);
  }

  async _probeSessionError() {
    try {
      await this._authorizationRequest({}, "PUT");
    } catch (err) {
      if (err instanceof AuthError) return String(err.detail || err.code);
      return "unknown";
    }
    return "no_error";
  }

  async loginWithCookies(cookies, region, shard) {
    const parsed = { ...(cookies || {}) };
    if (!parsed.ssid) {
      throw new SessionExpired("缺少 ssid：请确认复制的是 auth.riotgames.com 下的 ssid cookie");
    }
    this.cookies = parsed;

    if (!parsed.asid) {
      try {
        await this._authorizationRequest(CONFIG.AUTH_BODY, "POST");
      } catch (err) {
        logWarn("cookie login init request failed", { error: err?.message });
      }
    }

    const qs = new URLSearchParams(CONFIG.AUTHORIZE_PARAMS).toString();
    let resp;
    try {
      resp = await fetchWithTimeout(`${CONFIG.AUTH_BASE}/authorize?${qs}`, {
        method: "GET",
        redirect: "manual",
        headers: {
          Cookie: serializeCookies(this.cookies),
          "User-Agent": CONFIG.USER_AGENT,
        },
      });
    } catch (err) {
      throw new NetworkError(`无法连接 Riot 登录服务：${err?.name || "FetchError"}`);
    }

    this.cookies = mergeSetCookies(this.cookies, resp.headers);
    const location = resp.headers.get("location") || "";
    logInfo("cookie reauth response", { status: resp.status, redirect: location.split("#", 1)[0] });

    if (!location.includes("access_token=")) {
      const code = await this._probeSessionError();
      throw new SessionExpired(
        `这个 cookie 没能通过 Riot 校验（Riot 返回 ${code}）。` +
          "请把 auth.riotgames.com 下的 Cookie 整段复制过来（必须同时含 asid 和 ssid，" +
          "asid 与 ssid 是绑定的一套会话，只给 ssid 会被判无效），并确认浏览器里已登录成功。",
      );
    }

    this._fragment = location;
    return this._finish(region, shard);
  }

  async loginWithTokenUrl(tokenUrl, region, shard) {
    const fragment = parseTokenFragment(tokenUrl || "");
    if (!fragment) {
      throw new AuthError("没解析到 access_token：请确认复制的是跳转后地址栏里的完整链接");
    }
    const [entitlements, puuid] = await Promise.all([
      this._fetchEntitlements(fragment.access_token),
      this._fetchPuuid(fragment.access_token),
    ]);
    const expiresAt = new Date(Date.now() + Math.max(60, fragment.expires_in - 120) * 1000).toISOString();
    return {
      cookies: {},
      access_token: fragment.access_token,
      entitlements_token: entitlements,
      puuid,
      region,
      shard,
      expires_at: expiresAt,
    };
  }

  async reauth(cookies, region, shard) {
    try {
      return await this.loginWithCookies(cookies, region, shard);
    } catch (err) {
      if (err instanceof SessionExpired) throw err;
      if (err instanceof AuthError) {
        throw new SessionExpired(`重认证失败：${humanizeError(err.detail || err.message)}`);
      }
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// 皮肤元数据目录（KV 紧凑缓存，降低 Workers CPU 耗时）
// ---------------------------------------------------------------------------
const CATALOG_SCHEMA = 3;
const EMPTY_SKIN = Object.freeze({
  name: "未知皮肤",
  icon: null,
  tier_uuid: null,
  tier_name: null,
  tier_color: null,
  kind: "unknown",
  parent_uuid: null,
});
const NON_SKIN = Object.freeze({
  name: "其他物品",
  icon: null,
  tier_uuid: null,
  tier_name: null,
  tier_color: null,
  kind: "unknown",
  parent_uuid: null,
});

class SkinCatalog {
  constructor(kv) {
    this.kv = kv;
    this._indexMem = null; // 仅限单次请求生命周期内复用，不跨请求存全局
    this._indexPromise = null; // 合并同一次请求内的并发拉取，防止并发重复写 KV 触发 429
    this._bundlesMem = null;
    this._bundlesPromise = null;
    this._versionMem = null;
    this._versionPromise = null;
  }

  async _getData(url) {
    try {
      const resp = await fetchWithTimeout(url, { headers: { "User-Agent": CONFIG.USER_AGENT } }, 25000);
      if (resp.status !== 200) return null;
      const json = await resp.json();
      return json?.data ?? null;
    } catch (err) {
      logWarn("valorant-api fetch failed", { url, error: err?.name || String(err) });
      return null;
    }
  }

  async clientVersion() {
    if (this._versionMem) return this._versionMem;
    if (!this._versionPromise) {
      this._versionPromise = (async () => {
        const cached = await this.kv.get("catalog:version", "json");
        if (cached && cached.version && Date.now() / 1000 - (cached.fetched_at || 0) < CONFIG.CATALOG_CACHE_TTL) {
          this._versionMem = cached.version;
          return cached.version;
        }
        const data = (await this._getData(`${CONFIG.VALORANT_API}/version`)) || {};
        const candidates = [
          String(data.riotClientVersion || ""),
          String(data.version || ""),
          String(data.branch || ""),
        ];
        let chosen = "";
        for (const val of candidates) {
          if (val.includes("shipping") || val.split(".").length >= 3) {
            chosen = val;
            break;
          }
        }
        chosen = chosen || cached?.version || CONFIG.FALLBACK_CLIENT_VERSION;
        this._versionMem = chosen;
        await safeKvPut(
          this.kv,
          "catalog:version",
          JSON.stringify({ version: chosen, fetched_at: Math.floor(Date.now() / 1000) }),
          { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
          { bestEffort: true },
        );
        return chosen;
      })().finally(() => {
        this._versionPromise = null;
      });
    }
    return this._versionPromise;
  }

  async bundleName(bundleId) {
    if (!bundleId) return null;
    if (!this._bundlesMem) {
      if (!this._bundlesPromise) {
        this._bundlesPromise = (async () => {
          const cached = await this.kv.get("catalog:bundles", "json");
          if (cached && cached.bundles && Date.now() / 1000 - (cached.fetched_at || 0) < CONFIG.CATALOG_CACHE_TTL) {
            this._bundlesMem = cached.bundles;
            return this._bundlesMem;
          }
          const data = await this._getData(`${CONFIG.VALORANT_API}/bundles?language=zh-CN`);
          if (Array.isArray(data) && data.length > 0) {
            const map = {};
            for (const b of data) {
              if (b && b.uuid && b.displayName) map[b.uuid] = b.displayName;
            }
            this._bundlesMem = map;
            await safeKvPut(
              this.kv,
              "catalog:bundles",
              JSON.stringify({ bundles: map, fetched_at: Math.floor(Date.now() / 1000) }),
              { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
              { bestEffort: true },
            );
          } else {
            this._bundlesMem = cached?.bundles || {};
          }
          return this._bundlesMem;
        })().finally(() => {
          this._bundlesPromise = null;
        });
      }
      await this._bundlesPromise;
    }
    return this._bundlesMem[bundleId] || null;
  }

  async _ensureIndex() {
    if (this._indexMem) return this._indexMem;
    if (!this._indexPromise) {
      this._indexPromise = (async () => {
        const cached = await this.kv.get("catalog:v3", "json");
        const nowSec = Math.floor(Date.now() / 1000);
        if (
          cached &&
          cached.schema === CATALOG_SCHEMA &&
          cached.skins &&
          nowSec - (cached.index_at || 0) < CONFIG.CATALOG_CACHE_TTL
        ) {
          this._indexMem = cached;
          return cached;
        }

        const [tiersRaw, skinsRaw] = await Promise.all([
          this._getData(`${CONFIG.VALORANT_API}/contenttiers?language=zh-CN`),
          this._getData(`${CONFIG.VALORANT_API}/weapons/skins?language=zh-CN`),
        ]);
        if (!Array.isArray(skinsRaw) || skinsRaw.length === 0) {
          logWarn("failed to fetch full skin catalog");
          return cached || null;
        }

        const tiers = {};
        for (const t of tiersRaw || []) {
          if (t && t.uuid) {
            tiers[t.uuid] = [t.displayName || null, t.highlightColor || null];
          }
        }
        const skins = {};
        const levels = {};
        for (const skin of skinsRaw) {
          if (!skin || !skin.uuid) continue;
          const name = skin.displayName || "未知皮肤";
          const icon = skin.displayIcon || null;
          const tierUuid = skin.contentTierUuid || null;
          skins[skin.uuid] = [name, icon, tierUuid];
          for (const level of skin.levels || []) {
            if (level && level.uuid) {
              levels[level.uuid] = [skin.uuid, level.displayIcon || null];
            }
          }
        }

        const index = {
          schema: CATALOG_SCHEMA,
          index_at: nowSec,
          tiers,
          skins,
          levels,
        };
        this._indexMem = index;
        await safeKvPut(
          this.kv,
          "catalog:v3",
          JSON.stringify(index),
          { expirationTtl: CONFIG.CATALOG_CACHE_TTL },
          { bestEffort: true },
        );
        logInfo("skin catalog indexed", { skins: Object.keys(skins).length, levels: Object.keys(levels).length });
        return index;
      })().finally(() => {
        this._indexPromise = null;
      });
    }
    return this._indexPromise;
  }

  _lookupInIndex(index, uuid) {
    if (!index) return null;
    const skinEntry = index.skins[uuid];
    if (skinEntry) {
      const [name, icon, tierUuid] = skinEntry;
      const tier = tierUuid ? index.tiers[tierUuid] : null;
      return {
        name,
        icon,
        tier_uuid: tierUuid,
        tier_name: tier ? tier[0] : null,
        tier_color: tier ? tier[1] : null,
        kind: "skin",
        parent_uuid: uuid,
      };
    }
    const levelEntry = index.levels[uuid];
    if (levelEntry) {
      const [parentUuid, levelIcon] = levelEntry;
      const parent = index.skins[parentUuid];
      if (parent) {
        const [name, skinIcon, tierUuid] = parent;
        const tier = tierUuid ? index.tiers[tierUuid] : null;
        return {
          name,
          icon: levelIcon || skinIcon,
          tier_uuid: tierUuid,
          tier_name: tier ? tier[0] : null,
          tier_color: tier ? tier[1] : null,
          kind: "level",
          parent_uuid: parentUuid,
        };
      }
    }
    return null;
  }

  async skinInfo(uuid) {
    const index = await this._ensureIndex();
    const hit = this._lookupInIndex(index, uuid);
    if (hit) return hit;

    const urls = [`${CONFIG.VALORANT_API}/weapons/skins/${uuid}?language=zh-CN`];
    if (!index) {
      urls.push(`${CONFIG.VALORANT_API}/weapons/skinlevels/${uuid}?language=zh-CN`);
    }
    for (const url of urls) {
      const data = await this._getData(url);
      if (data && typeof data === "object") {
        const tierObj = data.contentTier;
        const tierUuid = tierObj?.uuid || data.contentTierUuid || null;
        const knownTier = tierUuid && index?.tiers ? index.tiers[tierUuid] : null;
        return {
          name: data.displayName || "未知皮肤",
          icon: data.displayIcon || null,
          tier_uuid: tierUuid,
          tier_name: tierObj?.displayName || (knownTier ? knownTier[0] : null),
          tier_color: tierObj?.highlightColor || (knownTier ? knownTier[1] : null),
          kind: "unknown",
          parent_uuid: null,
        };
      }
    }
    return index ? { ...NON_SKIN } : { ...EMPTY_SKIN };
  }

  async allSkins() {
    const index = await this._ensureIndex();
    if (!index) return [];
    const out = [];
    for (const [uuid, entry] of Object.entries(index.skins)) {
      const [name, icon, tierUuid] = entry;
      const tier = tierUuid ? index.tiers[tierUuid] : null;
      out.push({
        skin_uuid: uuid,
        name: name || "未知皮肤",
        icon: icon || null,
        tier_name: tier ? tier[0] : null,
        tier_color: toCssColor(tier ? tier[1] : null),
      });
    }
    out.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    return out;
  }
}

// ---------------------------------------------------------------------------
// Riot 玩家数据（PD）客户端（自动重登状态机）
// ---------------------------------------------------------------------------
function isSessionExpired(session, skewSeconds = 60) {
  if (!session || !session.expires_at) return true;
  const exp = Date.parse(session.expires_at);
  if (Number.isNaN(exp)) return true;
  return exp <= Date.now() + skewSeconds * 1000;
}

class RiotClient {
  constructor(vault, catalog) {
    this.vault = vault;
    this.catalog = catalog;
  }

  async ensureSession(accountId, forceRefresh = false) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");

    const session = await this.vault.loadSession(accountId);
    if (!forceRefresh && session && !isSessionExpired(session)) {
      return session;
    }

    if (session && session.cookies && Object.keys(session.cookies).length > 0) {
      try {
        logInfo("reauthenticating account via cookie", { account_id: accountId });
        const fresh = await new RiotAuth().reauth(session.cookies, account.region, account.shard);
        await this.vault.saveSession(accountId, fresh);
        return fresh;
      } catch (err) {
        if (err instanceof NetworkError) throw err;
        logInfo("cookie reauth failed, falling back to password", { account_id: accountId });
      }
    }

    const creds = await this.vault.getCredentials(accountId);
    if (!creds) throw new NeedsLogin("该账号没有已存凭证，请重新登录");
    if (!creds.password) {
      throw new SessionExpired("该账号用浏览器 Cookie 登录，服务端不保存密码，请重新粘贴一次 Cookie 续期");
    }

    try {
      const fresh = await new RiotAuth().fullLogin(creds.username, creds.password, account.region, account.shard);
      await this.vault.saveSession(accountId, fresh);
      return fresh;
    } catch (err) {
      if (err instanceof MFARequired && err.pendingCookies) {
        await this.vault.savePendingMfa(accountId, err.pendingCookies);
      }
      throw err;
    }
  }

  async loginWithCookies(accountId, cookies) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");
    const fresh = await new RiotAuth().loginWithCookies(cookies, account.region, account.shard);
    await this.vault.saveSession(accountId, fresh);
    return fresh;
  }

  async loginWithTokenUrl(accountId, tokenUrl) {
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");
    const fresh = await new RiotAuth().loginWithTokenUrl(tokenUrl, account.region, account.shard);
    await this.vault.saveSession(accountId, fresh);
    return fresh;
  }

  async submitMfa(accountId, code) {
    const pendingCookies = await this.vault.loadPendingMfa(accountId);
    if (!pendingCookies) {
      throw new AuthError("当前没有待处理的两步验证或已过期，请重新触发登录");
    }
    const account = await this.vault.getAccount(accountId);
    if (!account) throw new NeedsLogin("账号不存在");

    const auth = new RiotAuth(pendingCookies);
    try {
      const fresh = await auth.submitMfa(code, account.region, account.shard);
      await this.vault.clearPendingMfa(accountId);
      await this.vault.saveSession(accountId, fresh);
      return fresh;
    } catch (err) {
      if (err instanceof CredentialsInvalid) {
        // 验证码输入错误时保留待处理 MFA cookies 以便重试
        await this.vault.savePendingMfa(accountId, auth.cookies);
      } else {
        await this.vault.clearPendingMfa(accountId);
      }
      throw err;
    }
  }

  async _pdHeaders(session) {
    return {
      Authorization: `Bearer ${session.access_token}`,
      "X-Riot-Entitlements-JWT": session.entitlements_token,
      "X-Riot-ClientPlatform": CONFIG.CLIENT_PLATFORM,
      "X-Riot-ClientVersion": await this.catalog.clientVersion(),
      "User-Agent": CONFIG.USER_AGENT,
    };
  }

  async probeShard(session) {
    if (!session || !session.puuid) return null;
    const headers = {
      ...(await this._pdHeaders(session)),
      "Content-Type": "application/json",
    };
    for (const shard of CONFIG.SHARD_CANDIDATES) {
      try {
        const url = `${CONFIG.PD_BASE_TEMPLATE.replace("{shard}", shard)}/store/v3/storefront/${session.puuid}`;
        const resp = await fetchWithTimeout(url, { method: "POST", headers, body: "{}" }, 15000);
        if (resp.status === 200) return shard;
      } catch {
        continue;
      }
    }
    return null;
  }

  async fetchDisplayName(session) {
    const url = `${CONFIG.PD_BASE_TEMPLATE.replace("{shard}", session.shard)}/name-service/v2/players`;
    try {
      const resp = await fetchWithTimeout(url, {
        method: "PUT",
        headers: {
          ...(await this._pdHeaders(session)),
          "Content-Type": "application/json",
        },
        body: JSON.stringify([session.puuid]),
      });
      if (resp.status >= 400) return null;
      const data = await resp.json();
      for (const item of data || []) {
        if (item?.GameName && item?.TagLine) {
          return `${item.GameName}#${item.TagLine}`;
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  async _pdRequest(session, method, path, body = undefined) {
    const headers = await this._pdHeaders(session);
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const url = CONFIG.PD_BASE_TEMPLATE.replace("{shard}", session.shard) + path;
    let resp;
    try {
      resp = await fetchWithTimeout(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new NetworkError(`无法连接玩家数据服务：${err?.name || "FetchError"}`);
    }

    if (resp.status === 401 || resp.status === 403) {
      throw new SessionInvalid("登录态在请求时失效");
    }
    if (resp.status === 429) {
      throw classifyAuthFailure(429, { error: "rate_limited" });
    }
    if (resp.status >= 400) {
      const text = (await resp.text()).slice(0, 300).replace(/\n/g, " ");
      logWarn("PD API error", { method, path, status: resp.status, body: text });
      throw new StoreUnavailable(`商店接口返回 HTTP ${resp.status}：${text}`);
    }
    try {
      return await resp.json();
    } catch {
      throw new StoreUnavailable("商店接口响应不是合法 JSON");
    }
  }

  async fetchStoreRaw(accountId, { initialSession = null } = {}) {
    let lastErr = null;
    let shardFixed = false;
    const delays = [0, ...CONFIG.RELOGIN_BACKOFF_MS];

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt] > 0) {
        await sleep(delays[attempt]);
      }
      try {
        const session =
          attempt === 0 && initialSession
            ? initialSession
            : await this.ensureSession(accountId, attempt > 0);
        const puuid = session.puuid;
        const storefront = await this._pdRequest(session, "POST", `/store/v3/storefront/${puuid}`, {});
        const panel = storefront?.SkinsPanelLayout || {};
        const offers = {
          Offers: (panel.SingleItemStoreOffers || []).filter((o) => o && typeof o === "object"),
        };
        const wallet = await this._pdRequest(session, "GET", `/store/v1/wallet/${puuid}`);
        return { session, storefront, offers, wallet };
      } catch (err) {
        if (err instanceof MFARequired || err instanceof NeedsLogin) throw err;
        lastErr = err;
        logWarn("fetchStoreRaw attempt failed", {
          account_id: accountId,
          attempt: attempt + 1,
          error: err?.message || String(err),
        });
        if (String(err?.message || "").includes("404") && !shardFixed) {
          shardFixed = true;
          const stored = (await this.vault.loadSession(accountId)) || initialSession;
          const found = await this.probeShard(stored);
          if (found && stored) {
            logWarn("corrected account shard", { account_id: accountId, shard: found });
            stored.shard = found;
            await this.vault.saveSession(accountId, stored);
            await this.vault.updateShard(accountId, found);
          }
        }
      }
    }
    throw new StoreUnavailable(`多次重试后仍无法获取商店：${lastErr?.message || "未知错误"}`);
  }
}

// ---------------------------------------------------------------------------
// 商店视图构建（纯函数 + 聚合服务）
// ---------------------------------------------------------------------------
function buildOfferIndex(offersPayload) {
  const byOffer = {};
  const costByItem = {};
  for (const offer of offersPayload?.Offers || []) {
    if (!offer || !offer.OfferID) continue;
    byOffer[offer.OfferID] = offer;
    const vp = extractVp(offer.Cost);
    for (const itemId of extractItemIds(offer.Rewards)) {
      if (!(itemId in costByItem)) {
        costByItem[itemId] = vp !== null ? vp : 0;
      }
    }
  }
  return { byOffer, costByItem };
}

function priceFor(itemId, offerId, index) {
  if (offerId && index.byOffer[offerId]) {
    const vp = extractVp(index.byOffer[offerId].Cost);
    if (vp !== null) return vp;
  }
  return itemId in index.costByItem ? index.costByItem[itemId] : null;
}

function buildStoreView(storefront, offersPayload, walletPayload, skinMeta, bundleName = null, now = new Date()) {
  const index = buildOfferIndex(offersPayload);
  const sf = storefront || {};
  const balances = walletPayload?.Balances || {};

  const panel = sf.SkinsPanelLayout || {};
  const itemIds = Array.isArray(panel.SingleItemOffers) ? panel.SingleItemOffers : [];
  const offerIds = (panel.SingleItemStoreOffers || []).map((entry) =>
    entry && typeof entry === "object" ? entry.OfferID : entry,
  );

  const daily = itemIds.map((itemId, i) => {
    const offerId = i < offerIds.length ? offerIds[i] : null;
    const meta = skinMeta[itemId] || {};
    return {
      item_id: itemId,
      skin_uuid: meta.parent_uuid || null,
      name: meta.name || "未知皮肤",
      icon: meta.icon || null,
      tier_name: meta.tier_name || null,
      tier_color: toCssColor(meta.tier_color),
      price_vp: priceFor(itemId, offerId, index),
    };
  });

  let nightMarket = null;
  const bonus = sf.BonusStore;
  if (bonus) {
    const nmOffers = [];
    for (const entry of bonus.BonusStoreOffers || []) {
      const offer = entry?.Offer || {};
      const rewards = extractItemIds(offer.Rewards);
      const itemId = rewards[0] || null;
      if (!itemId) continue;
      const meta = skinMeta[itemId] || {};
      nmOffers.push({
        item_id: itemId,
        skin_uuid: meta.parent_uuid || null,
        name: meta.name || "未知皮肤",
        icon: meta.icon || null,
        tier_name: meta.tier_name || null,
        tier_color: toCssColor(meta.tier_color),
        original_vp: extractVp(offer.Cost),
        final_vp: extractVp(entry.DiscountCosts || {}),
        discount_percent: entry.DiscountPercent ?? null,
      });
    }
    nightMarket = {
      remaining_seconds: bonus.BonusStoreRemainingDurationInSeconds ?? null,
      offers: nmOffers,
    };
  }

  let featuredBundle = null;
  const fb = sf.FeaturedBundle || {};
  const bundle = fb.Bundle || null;
  if (bundle) {
    const items = [];
    for (const entry of bundle.Items || []) {
      const itemId = entry?.Item?.ItemID;
      if (!itemId) continue;
      const meta = skinMeta[itemId] || {};
      const basePrice = entry.BasePrice || 0;
      const discounted = entry.DiscountedPrice || 0;
      const hasItemDiscount = discounted > 0 && discounted < basePrice;
      items.push({
        item_id: itemId,
        skin_uuid: meta.parent_uuid || null,
        name: meta.name || "未知皮肤",
        icon: meta.icon || null,
        tier_name: meta.tier_name || null,
        tier_color: toCssColor(meta.tier_color),
        price_vp: hasItemDiscount ? discounted : basePrice || null,
        discount_percent: hasItemDiscount ? (entry.DiscountPercent ?? null) : null,
      });
    }
    if (items.length > 0) {
      const originalTotal = extractVp(bundle.TotalBaseCost);
      const finalTotal = extractVp(bundle.TotalDiscountedCost);
      let percent = null;
      if (
        typeof originalTotal === "number" &&
        typeof finalTotal === "number" &&
        finalTotal > 0 &&
        finalTotal < originalTotal
      ) {
        percent = Math.round((1 - finalTotal / originalTotal) * 100);
      }
      featuredBundle = {
        name: bundleName || "当前捆绑包",
        remaining_seconds: fb.BundleRemainingDurationInSeconds ?? bundle.DurationRemainingInSeconds ?? null,
        original_vp: originalTotal,
        final_vp: finalTotal,
        discount_percent: percent,
        items,
      };
    }
  }

  return {
    generated_at: now.toISOString(),
    next_reset_at: nextResetUtc(now).toISOString(),
    daily_offers: daily,
    daily_remaining_seconds: panel.SingleItemOffersRemainingDurationInSeconds ?? null,
    night_market: nightMarket,
    featured_bundle: featuredBundle,
    wallet: {
      vp: balances[CONFIG.CURRENCY_VP] ?? null,
      rp: balances[CONFIG.CURRENCY_RP] ?? null,
    },
  };
}

class StoreService {
  constructor(catalog) {
    this.catalog = catalog;
  }

  async aggregate(raw) {
    const storefront = raw?.storefront || {};
    const itemIds = new Set(storefront?.SkinsPanelLayout?.SingleItemOffers || []);
    for (const entry of storefront?.BonusStore?.BonusStoreOffers || []) {
      for (const id of extractItemIds(entry?.Offer?.Rewards)) {
        itemIds.add(id);
      }
    }
    for (const entry of storefront?.FeaturedBundle?.Bundle?.Items || []) {
      const id = entry?.Item?.ItemID;
      if (id) itemIds.add(id);
    }

    const ids = Array.from(itemIds);
    const metas = await Promise.all(ids.map((id) => this.catalog.skinInfo(id)));
    const skinMeta = {};
    ids.forEach((id, idx) => {
      skinMeta[id] = metas[idx];
    });

    const bundle = storefront?.FeaturedBundle?.Bundle || {};
    let bName = null;
    for (const key of ["DataAssetID", "ID"]) {
      if (bundle[key]) {
        bName = await this.catalog.bundleName(bundle[key]);
        if (bName) break;
      }
    }

    return buildStoreView(storefront, raw?.offers, raw?.wallet, skinMeta, bName);
  }
}

// ---------------------------------------------------------------------------
// 历史记录与统计（KV 持久化）
// ---------------------------------------------------------------------------
class StoreHistory {
  constructor(kv, maxDays = CONFIG.HISTORY_MAX_DAYS) {
    this.kv = kv;
    this.maxDays = maxDays;
    this._mem = null;
  }

  async _load() {
    if (this._mem) return this._mem;
    const raw = await this.kv.get("store:history", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.rotations)) {
      this._mem = { version: 1, rotations: [] };
      return this._mem;
    }
    this._mem = raw;
    return raw;
  }

  async _save(data) {
    let rotations = Array.isArray(data.rotations) ? data.rotations : [];
    if (this.maxDays && rotations.length > this.maxDays) {
      rotations = [...rotations]
        .sort((a, b) => String(b.rotation_date || "").localeCompare(String(a.rotation_date || "")))
        .slice(0, this.maxDays);
      data.rotations = rotations;
    }
    this._mem = data;
    await safeKvPut(this.kv, "store:history", JSON.stringify(data));
  }

  static _sameOffers(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (
        a[i]?.item_id !== b[i]?.item_id ||
        a[i]?.skin_uuid !== b[i]?.skin_uuid ||
        a[i]?.name !== b[i]?.name ||
        a[i]?.price_vp !== b[i]?.price_vp
      ) {
        return false;
      }
    }
    return true;
  }

  async record(accountId, dailyOffers, now = new Date()) {
    if (!accountId || !Array.isArray(dailyOffers) || dailyOffers.length === 0) return false;
    const date = rotationDate(now);
    const stamp = now.toISOString();
    const offers = dailyOffers
      .filter((o) => o && typeof o === "object")
      .map((o) => ({
        item_id: o.item_id ?? null,
        skin_uuid: o.skin_uuid ?? null,
        name: o.name ?? null,
        icon: o.icon ?? null,
        tier_name: o.tier_name ?? null,
        tier_color: o.tier_color ?? null,
        price_vp: o.price_vp ?? null,
      }));
    if (offers.length === 0) return false;

    const data = await this._load();
    const existing = data.rotations.find(
      (entry) => entry.account_id === accountId && entry.rotation_date === date,
    );
    if (existing) {
      // 当天轮换皮肤未发生变化时跳过 KV 写入，节省配额并避免频繁刷新触发 429
      if (StoreHistory._sameOffers(existing.offers, offers)) {
        return false;
      }
      existing.last_seen_at = stamp;
      existing.offers = offers;
      await this._save(data);
      return false;
    }

    data.rotations.push({
      account_id: accountId,
      rotation_date: date,
      first_seen_at: stamp,
      last_seen_at: stamp,
      offers,
    });
    await this._save(data);
    return true;
  }

  async stats(accountId = null) {
    const data = await this._load();
    const rotations = data.rotations
      .filter((r) => !accountId || r.account_id === accountId)
      .sort((a, b) => String(a.rotation_date || "").localeCompare(String(b.rotation_date || "")));

    const buckets = new Map();
    for (const entry of rotations) {
      const date = entry.rotation_date;
      for (const offer of entry.offers || []) {
        if (!offer || typeof offer !== "object") continue;
        const key = offer.skin_uuid || offer.item_id || offer.name || "unknown";
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            key,
            skin_uuid: offer.skin_uuid ?? null,
            item_id: offer.item_id ?? null,
            name: offer.name || "未知皮肤",
            icon: offer.icon ?? null,
            tier_name: offer.tier_name ?? null,
            tier_color: offer.tier_color ?? null,
            count: 0,
            dates: [],
            last_price_vp: null,
          };
          buckets.set(key, bucket);
        }
        bucket.count += 1;
        if (date && !bucket.dates.includes(date)) {
          bucket.dates.push(date);
        }
        for (const field of ["name", "icon", "tier_name", "tier_color", "price_vp"]) {
          const val = offer[field];
          if (val !== undefined && val !== null && val !== "") {
            bucket[field === "price_vp" ? "last_price_vp" : field] = val;
          }
        }
      }
    }

    const skins = Array.from(buckets.values());
    for (const skin of skins) {
      skin.dates.sort((a, b) => b.localeCompare(a));
      skin.last_date = skin.dates[0] || null;
    }
    skins.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const dCmp = String(b.last_date || "").localeCompare(String(a.last_date || ""));
      if (dCmp !== 0) return dCmp;
      return String(a.name || "").localeCompare(String(b.name || ""), "zh-CN");
    });

    return {
      rotation_count: rotations.length,
      first_date: rotations[0]?.rotation_date || null,
      last_date: rotations[rotations.length - 1]?.rotation_date || null,
      total_appearances: skins.reduce((sum, s) => sum + s.count, 0),
      unique_skins: skins.length,
      skins,
    };
  }

  async clear(accountId = null) {
    const data = await this._load();
    const before = data.rotations.length;
    data.rotations = accountId ? data.rotations.filter((r) => r.account_id !== accountId) : [];
    await this._save(data);
    return before - data.rotations.length;
  }

  async lastSeen(skinUuid, accountId = null) {
    if (!skinUuid) return null;
    const data = await this._load();
    const sorted = [...data.rotations].sort((a, b) =>
      String(b.rotation_date || "").localeCompare(String(a.rotation_date || "")),
    );
    for (const entry of sorted) {
      if (accountId && entry.account_id !== accountId) continue;
      for (const offer of entry.offers || []) {
        if (offer?.skin_uuid === skinUuid) return entry.rotation_date || null;
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// 心愿皮肤（KV 持久化）
// ---------------------------------------------------------------------------
class Wishlist {
  constructor(kv) {
    this.kv = kv;
  }

  async _load() {
    const raw = await this.kv.get("store:wishlist", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.items)) {
      return { version: 1, items: [] };
    }
    return raw;
  }

  async _save(data) {
    await safeKvPut(this.kv, "store:wishlist", JSON.stringify(data));
  }

  async list() {
    const data = await this._load();
    return data.items
      .filter((i) => i && typeof i === "object")
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh-CN"));
  }

  async add(skinUuid, name, { icon = null, tier_name = null, tier_color = null } = {}) {
    const id = String(skinUuid || "").trim();
    if (!id) throw new Error("skin_uuid 不能为空");
    const data = await this._load();
    const existing = data.items.find((i) => i.skin_uuid === id);
    if (existing) {
      existing.name = name || existing.name || "未知皮肤";
      existing.icon = icon || existing.icon || null;
      existing.tier_name = tier_name || existing.tier_name || null;
      existing.tier_color = tier_color || existing.tier_color || null;
      await this._save(data);
      return existing;
    }
    const record = {
      skin_uuid: id,
      name: name || "未知皮肤",
      icon: icon || null,
      tier_name: tier_name || null,
      tier_color: tier_color || null,
      added_at: new Date().toISOString(),
    };
    data.items.push(record);
    await this._save(data);
    return record;
  }

  async remove(skinUuid) {
    const data = await this._load();
    const before = data.items.length;
    data.items = data.items.filter((i) => i.skin_uuid !== skinUuid);
    if (data.items.length === before) return false;
    await this._save(data);
    return true;
  }

  async match(offers) {
    const items = await this.list();
    if (items.length === 0 || !Array.isArray(offers) || offers.length === 0) return [];
    const byUuid = new Map();
    const byName = new Map();
    for (const item of items) {
      if (item.skin_uuid) byUuid.set(item.skin_uuid, item);
      if (item.name) byName.set(item.name.trim(), item);
    }

    const hits = [];
    const seen = new Set();
    for (const offer of offers) {
      if (!offer || typeof offer !== "object") continue;
      let wish = offer.skin_uuid ? byUuid.get(offer.skin_uuid) : null;
      if (!wish && offer.name) {
        wish = byName.get(String(offer.name).trim()) || null;
      }
      if (!wish || seen.has(wish.skin_uuid)) continue;
      seen.add(wish.skin_uuid);
      hits.push({ ...wish, offer });
    }
    return hits;
  }
}

// ---------------------------------------------------------------------------
// Server 酱推送与去重（KV 持久化）
// ---------------------------------------------------------------------------
class ServerChanNotifier {
  constructor(vault, kv) {
    this.vault = vault;
    this.kv = kv;
  }

  async isConfigured() {
    const key = await this.vault.getSetting("serverchan_key");
    return Boolean(String(key || "").trim());
  }

  async maskedKey() {
    const key = await this.vault.getSetting("serverchan_key");
    return maskSendKey(key);
  }

  async setKey(key) {
    const text = String(key || "").trim();
    if (!text) throw new Error("SendKey 不能为空");
    if (!looksLikeSendKey(text)) throw new Error("SendKey 看起来不合法（不应包含空格）");
    await this.vault.setSetting("serverchan_key", text);
  }

  async clearKey() {
    await this.vault.deleteSetting("serverchan_key");
  }

  async _loadState() {
    const raw = await this.kv.get("notify:state", "json");
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !raw.sent) {
      return { version: 1, sent: {} };
    }
    return raw;
  }

  async _saveState(data) {
    const cutoffMs = Date.now() - CONFIG.NOTIFY_STATE_KEEP_DAYS * 86400 * 1000;
    const kept = {};
    for (const [k, v] of Object.entries(data.sent || {})) {
      const datePart = k.split(":").pop();
      const parsed = Date.parse(`${datePart}T00:00:00Z`);
      if (Number.isNaN(parsed) || parsed >= cutoffMs) {
        kept[k] = v;
      }
    }
    data.sent = kept;
    await safeKvPut(this.kv, "notify:state", JSON.stringify(data));
  }

  async send(title, desp = "") {
    const key = String((await this.vault.getSetting("serverchan_key")) || "").trim();
    if (!key) return { ok: false, reason: "还没有配置 Server 酱 SendKey" };

    const url = CONFIG.SERVERCHAN_API.replace("{key}", encodeURIComponent(key));
    const body = new URLSearchParams({ title: String(title || "").slice(0, 32), desp: String(desp || "") });
    let resp;
    try {
      resp = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        },
        CONFIG.SERVERCHAN_TIMEOUT_MS,
      );
    } catch (err) {
      logWarn("serverchan network error", { error: err?.name || String(err) });
      return { ok: false, reason: `网络错误：${err?.name || "FetchError"}` };
    }

    if (resp.status !== 200) {
      logWarn("serverchan non-200", { status: resp.status });
      return { ok: false, reason: `Server 酱返回 HTTP ${resp.status}` };
    }
    let payload;
    try {
      payload = await resp.json();
    } catch {
      return { ok: false, reason: "Server 酱返回内容无法解析" };
    }
    if (payload.code === 0) return { ok: true, reason: "" };
    const reason = payload.message || payload.info || `code=${payload.code}`;
    logWarn("serverchan rejected", { reason });
    return { ok: false, reason: `Server 酱返回：${reason}` };
  }

  static buildWishMessage(hits, { accountLabel, rotDate, at = new Date() }) {
    const names = hits.map((h) => String(h.name || "未知皮肤")).join("、");
    let title = `瓦罗兰特每日商店：${names} 出现了`;
    if (title.length > 32) {
      title = `每日商店：${names}`.slice(0, 32);
    }
    const lines = [`## 你许愿的皮肤出现了（${hits.length} 款）`, ""];
    for (const hit of hits) {
      const offer = hit.offer || {};
      const tier = hit.tier_name || offer.tier_name || "未知品质";
      const price = offer.price_vp;
      const priceText = typeof price === "number" ? `${price} VP` : "价格未知";
      lines.push(`- **${hit.name || "未知皮肤"}**（${tier}）— ${priceText}`);
    }
    lines.push(
      "",
      `- 账号：${accountLabel}`,
      `- 商店轮换日：${rotDate}（UTC）`,
      `- 刷新时间：${formatBeijingTimestamp(at)}（北京时间）`,
      "",
      "> 每日商店于北京时间 08:00 轮换，本提醒由 Cloudflare Workers 定时任务自动刷新后发出。",
    );
    return { title, desp: lines.join("\n") };
  }

  async notifyWishHits(hits, { accountId, accountLabel, rotDate, at = new Date() }) {
    if (!hits || hits.length === 0) {
      return { sent: false, reason: "没有命中的心愿皮肤", fresh: [] };
    }
    const scope = `${accountId}:${rotDate}`;
    const state = await this._loadState();
    const sentSet = new Set(state.sent[scope] || []);
    const fresh = hits.filter((h) => h.skin_uuid && !sentSet.has(h.skin_uuid));
    if (fresh.length === 0) {
      return { sent: false, reason: "本轮已提醒过", fresh: [] };
    }

    const { title, desp } = ServerChanNotifier.buildWishMessage(fresh, { accountLabel, rotDate, at });
    const res = await this.send(title, desp);
    if (res.ok) {
      for (const h of fresh) sentSet.add(h.skin_uuid);
      state.sent[scope] = Array.from(sentSet).sort();
      await this._saveState(state);
    }
    return { sent: res.ok, reason: res.reason, fresh };
  }
}

// ---------------------------------------------------------------------------
// 刷新与定时任务协调器
// ---------------------------------------------------------------------------
class StoreCoordinator {
  constructor(kv, env) {
    this.kv = kv;
    this.vault = new KvVault(kv, env);
    this.catalog = new SkinCatalog(kv);
    this.riot = new RiotClient(this.vault, this.catalog);
    this.storeService = new StoreService(this.catalog);
    this.history = new StoreHistory(kv);
    this.wishlist = new Wishlist(kv);
    this.notifier = new ServerChanNotifier(this.vault, kv);
  }

  async applyDisplayName(accountId, session) {
    const account = await this.vault.getAccount(accountId);
    if (!account) return null;
    if (!PLACEHOLDER_NAMES.has(String(account.username || "").trim())) return account;
    const display = await this.riot.fetchDisplayName(session);
    if (display) {
      await this.vault.updateUsername(accountId, display);
      return (await this.vault.getAccount(accountId)) || account;
    }
    return account;
  }

  async resolveAccountId(requestedId) {
    const accounts = await this.vault.listAccounts();
    if (accounts.length === 0) return null;
    if (requestedId && accounts.some((a) => a.id === requestedId)) return requestedId;
    const active = await this.vault.getActiveAccountId();
    if (active && accounts.some((a) => a.id === active)) return active;
    return accounts[0].id;
  }

  async refreshAll(reason = "manual") {
    const accounts = await this.vault.listAccounts();
    const results = [];
    const rotDate = rotationDate();

    for (const account of accounts) {
      const entry = { account_id: account.id, ok: true, wish_hits: [] };
      try {
        const raw = await this.riot.fetchStoreRaw(account.id);
        const view = await this.storeService.aggregate(raw);
        entry.store = view;

        const daily = view.daily_offers || [];
        await this.history.record(account.id, daily);
        await this.applyDisplayName(account.id, raw.session);

        const hits = await this.wishlist.match(daily);
        if (hits.length > 0) {
          entry.wish_hits = hits.map((h) => ({
            skin_uuid: h.skin_uuid,
            name: h.name,
            tier_name: h.tier_name,
            tier_color: h.tier_color,
            icon: h.icon,
            price_vp: h.offer?.price_vp ?? null,
          }));
          const configured = await this.notifier.isConfigured();
          if (!configured) {
            entry.notify = { configured: false, sent: false, reason: "未配置 Server 酱 SendKey" };
          } else {
            const label = account.username || account.id;
            const notifyRes = await this.notifier.notifyWishHits(hits, {
              accountId: account.id,
              accountLabel: label,
              rotDate,
            });
            entry.notify = { configured: true, sent: notifyRes.sent, reason: notifyRes.reason };
          }
        }
      } catch (err) {
        logWarn("account refresh failed", { account_id: account.id, reason, error: err?.message });
        entry.ok = false;
        entry.error = err?.message || String(err);
      }
      results.push(entry);
    }
    return results;
  }

  async getAutoRefreshStatus() {
    const state = (await this.kv.get("auto_refresh:state", "json")) || {};
    return {
      hour_local: CONFIG.AUTO_REFRESH_HOUR_LOCAL,
      enabled: true,
      catch_up: false,
      last_date: state.last_auto_date || null,
      last_at: state.last_auto_at || null,
      last_error: state.last_error || null,
      today: todayLocalBeijing(),
    };
  }

  async runScheduledRefresh(now = new Date()) {
    const date = todayLocalBeijing(now);
    const state = {
      last_auto_date: date,
      last_auto_at: now.toISOString(),
      last_error: null,
    };

    const accounts = await this.vault.listAccounts();
    if (accounts.length === 0) {
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logInfo("scheduled refresh skipped: no accounts");
      return [];
    }

    try {
      const results = await this.refreshAll("auto");
      const failures = results.filter((r) => !r.ok);
      state.last_error = failures.length > 0 ? `${failures.length} 个账号失败` : null;
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logInfo("scheduled refresh finished", { date, total: results.length, failures: failures.length });
      return results;
    } catch (err) {
      state.last_error = err?.message || String(err);
      await safeKvPut(this.kv, "auto_refresh:state", JSON.stringify(state));
      logError("scheduled refresh error", { error: state.last_error });
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// 静态资源托管（从内嵌前端包提供 HTML / CSS / JS / 自托管字体）
// ---------------------------------------------------------------------------
function serveStaticAsset(pathname, method) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  let asset = EMBEDDED_ASSETS[cleanPath];
  let isFallback = false;

  if (!asset && !cleanPath.startsWith("/assets/")) {
    asset = EMBEDDED_ASSETS["/index.html"];
    isFallback = true;
  }

  if (!asset) {
    return new Response("Not Found", { status: 404, headers: SECURITY_HEADERS });
  }

  const headers = {
    "Content-Type": asset.contentType,
    "Cache-Control": asset.immutable && !isFallback ? "public, max-age=31536000, immutable" : "no-cache",
    ...SECURITY_HEADERS,
  };

  if (method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }

  if (asset.encoding === "base64") {
    return new Response(base64ToBytes(asset.body), { status: 200, headers });
  }
  return new Response(asset.body, { status: 200, headers });
}

// ---------------------------------------------------------------------------
// HTTP 路由处理
// ---------------------------------------------------------------------------
async function readJsonBody(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const webAuth = new WebAuthService(env);

  // 1. 公开端点：健康检查 & 公网账号密码登录会话接口
  if (path === "/api/health" && method === "GET") {
    return jsonResponse({ status: "ok", runtime: "cloudflare-workers" });
  }

  if (path === "/api/auth/session" && method === "GET") {
    const check = await webAuth.verifyRequest(request);
    return jsonResponse({
      authenticated: check.authenticated,
      configured: webAuth.isConfigured(),
      kv_bound: webAuth.hasKv(),
      username: check.authenticated ? check.username : null,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  if (path === "/api/auth/login" && method === "POST") {
    if (!webAuth.hasKv()) {
      return apiErrorResponse(
        503,
        "kv_not_bound",
        "尚未绑定 KV Namespace（STORE_KV），请在 Cloudflare Workers 设置 -> 绑定中添加后再试。",
      );
    }
    if (!webAuth.isConfigured()) {
      return apiErrorResponse(
        503,
        "auth_not_configured",
        "尚未配置环境变量 AUTH_USERNAME 和 AUTH_PASSWORD，请在 Cloudflare Workers 设置 -> 变量和机密中添加。",
      );
    }

    const limit = await webAuth.checkLoginRateLimit(request);
    if (limit.blocked) {
      return apiErrorResponse(429, "rate_limited", "登录失败次数过多，请 15 分钟后再试");
    }

    const body = await readJsonBody(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const remember = body.remember !== false;

    if (!username || !password) {
      return apiErrorResponse(400, "invalid_input", "请输入访问账号和密码");
    }

    const valid = await webAuth.verifyCredentials(username, password);
    if (!valid) {
      await webAuth.recordLoginFailure(request);
      logWarn("web login failed", { attempts: limit.count + 1 });
      return apiErrorResponse(401, "invalid_credentials", "账号或密码不正确");
    }

    await webAuth.clearLoginFailures(request, limit.count);
    const setCookie = await webAuth.issueSessionCookie(request, remember);
    logInfo("web login succeeded");
    return jsonResponse(
      { authenticated: true, username: String(env.AUTH_USERNAME).trim() },
      200,
      { "Set-Cookie": setCookie },
    );
  }

  if (path === "/api/auth/logout" && method === "POST") {
    return jsonResponse(
      { authenticated: false },
      200,
      { "Set-Cookie": webAuth.clearSessionCookie(request) },
    );
  }

  // 2. 强制公网访问鉴权守卫（其余所有 /api/* 必须通过登录校验）
  if (!webAuth.hasKv()) {
    return apiErrorResponse(
      503,
      "kv_not_bound",
      "尚未绑定 KV Namespace（STORE_KV），请在 Cloudflare Workers 设置中完成绑定。",
    );
  }
  if (!webAuth.isConfigured()) {
    return apiErrorResponse(
      503,
      "auth_not_configured",
      "尚未配置公网访问账号密码（AUTH_USERNAME / AUTH_PASSWORD）。",
    );
  }

  const authCheck = await webAuth.verifyRequest(request);
  if (!authCheck.authenticated) {
    return apiErrorResponse(401, "auth_required", "请先使用账号密码登录");
  }

  // 注销所有已登录设备（使全部现有 Cookie 立即失效）
  if (path === "/api/auth/revoke-all" && method === "POST") {
    await webAuth.bumpSessionVersion();
    logInfo("all web sessions revoked");
    return jsonResponse(
      { revoked: true, authenticated: false },
      200,
      { "Set-Cookie": webAuth.clearSessionCookie(request) },
    );
  }

  const app = new StoreCoordinator(env.STORE_KV, env);

  // 3. 基础元信息
  if (path === "/api/meta" && method === "GET") {
    return jsonResponse({
      regions: CONFIG.REGIONS,
      reset_hour_utc: CONFIG.RESET_HOUR_UTC,
      vault_backend: "cloudflare-kv-aes256gcm",
      auto_refresh_hour_local: CONFIG.AUTO_REFRESH_HOUR_LOCAL,
      auto_refresh: await app.getAutoRefreshStatus(),
      auth_username: authCheck.username,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  // 4. Riot 账号管理
  if (path === "/api/accounts" && method === "GET") {
    const [accounts, activeId] = await Promise.all([
      app.vault.listAccounts(),
      app.vault.getActiveAccountId(),
    ]);
    return jsonResponse({
      accounts: accounts.map(toPublicMaskedAccount),
      active_account_id: activeId || accounts[0]?.id || null,
    });
  }

  if (path === "/api/accounts/login" && method === "POST") {
    const body = await readJsonBody(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const region = normalizeRegion(String(body.region || "ap"));
    const shard = regionToShard(region);
    if (!username || !password) {
      return apiErrorResponse(400, "invalid_input", "用户名和密码不能为空");
    }
    if (username.includes("#")) {
      return apiErrorResponse(
        400,
        "riot_id_not_username",
        "这里要填 Riot 用户名或注册邮箱，不是游戏内的 Riot ID（名称#标签）。" +
          "不确定就打开 account.riotgames.com 登录，Settings 第一行即为用户名；直接用注册邮箱登录也可以。",
      );
    }

    // 先完成 Riot 认证再写 KV：避免失败回滚或回填时对 vault:accounts 连续写入触发 KV 429
    let session;
    try {
      session = await new RiotAuth().fullLogin(username, password, region, shard);
    } catch (err) {
      if (err instanceof MFARequired) {
        const account = await app.vault.createAccount(username, password, region, { shard });
        await app.vault.setActiveAccountId(account.id);
        if (err.pendingCookies) {
          await app.vault.savePendingMfa(account.id, err.pendingCookies);
        }
        return authErrorToResponse(err, { account_id: account.id });
      }
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }

    const account = await app.vault.createAccount(username, password, region, { shard, session });
    await app.vault.setActiveAccountId(account.id);
    try {
      const raw = await app.riot.fetchStoreRaw(account.id, { initialSession: session });
      const view = await app.storeService.aggregate(raw);
      await app.history.record(account.id, view.daily_offers || []);
      return jsonResponse({ account: toPublicMaskedAccount(account), store: view });
    } catch (err) {
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }
  }

  if (path === "/api/accounts/login-cookie" && method === "POST") {
    const body = await readJsonBody(request);
    const rawCookie = String(body.cookie || "").trim();
    const region = normalizeRegion(String(body.region || "ap"));
    const shard = regionToShard(region);

    const isTokenUrl = rawCookie.startsWith("http") || rawCookie.includes("#access_token=");
    const cookies = isTokenUrl ? {} : parseCookieInput(rawCookie);

    if (isTokenUrl) {
      if (!rawCookie.includes("access_token=")) {
        return apiErrorResponse(
          400,
          "invalid_token_url",
          "这是链接但里面没有 access_token：请打开登录页完成登录后，复制跳转后的地址栏链接",
        );
      }
    } else if (!cookies.ssid) {
      return apiErrorResponse(
        400,
        "missing_ssid",
        "没解析到 ssid：请复制 auth.riotgames.com 的整段 Cookie 请求头（必须同时含 asid 和 ssid）",
      );
    } else if (!cookies.asid) {
      return apiErrorResponse(
        400,
        "missing_asid",
        "缺少 asid：asid 与 ssid 是绑定的一套会话，只粘 ssid 一定失败。" +
          "请从 F12 → Network 里复制 auth.riotgames.com 请求的整行 Cookie 请求头（形如 asid=…; clid=…; ssid=…）",
      );
    }

    // 先完成 Riot Cookie 校验与 Riot ID 查询，再一次性落库 KV（只写 1 次 vault:accounts，彻底避免 429）
    let session;
    try {
      const auth = new RiotAuth();
      session = isTokenUrl
        ? await auth.loginWithTokenUrl(rawCookie, region, shard)
        : await auth.loginWithCookies(cookies, region, shard);
    } catch (err) {
      if (err instanceof AuthError) return authErrorToResponse(err);
      throw err;
    }

    const displayName = (await app.riot.fetchDisplayName(session)) || "Cookie 登录（免密码）";
    const account = await app.vault.createAccount(displayName, "", region, { shard: session.shard, session });
    await app.vault.setActiveAccountId(account.id);

    try {
      const raw = await app.riot.fetchStoreRaw(account.id, { initialSession: session });
      const view = await app.storeService.aggregate(raw);
      await app.history.record(account.id, view.daily_offers || []);
      return jsonResponse({ account: toPublicMaskedAccount(account), store: view });
    } catch (err) {
      if (err instanceof AuthError) {
        logWarn("cookie login ok but store fetch failed", { error: err.message });
        return authErrorToResponse(err);
      }
      throw err;
    }
  }

  // /api/accounts/:id/mfa | activate | relogin | DELETE
  const accountMatch = path.match(/^\/api\/accounts\/([^/]+)(?:\/(mfa|activate|relogin))?$/);
  if (accountMatch) {
    const accountId = decodeURIComponent(accountMatch[1]);
    const action = accountMatch[2] || "";

    if (action === "mfa" && method === "POST") {
      const body = await readJsonBody(request);
      const code = String(body.code || "").trim();
      if (!code) return apiErrorResponse(400, "invalid_input", "验证码不能为空");
      try {
        const session = await app.riot.submitMfa(accountId, code);
        const raw = await app.riot.fetchStoreRaw(accountId, { initialSession: session });
        const view = await app.storeService.aggregate(raw);
        await app.history.record(accountId, view.daily_offers || []);
        return jsonResponse({ store: view });
      } catch (err) {
        if (err instanceof AuthError) return authErrorToResponse(err);
        throw err;
      }
    }

    if (action === "activate" && method === "POST") {
      const exists = await app.vault.getAccount(accountId);
      if (!exists) return apiErrorResponse(404, "not_found", "账号不存在");
      await app.vault.setActiveAccountId(accountId);
      return jsonResponse({ active_account_id: accountId });
    }

    if (action === "relogin" && method === "POST") {
      try {
        const session = await app.riot.ensureSession(accountId, true);
        const raw = await app.riot.fetchStoreRaw(accountId, { initialSession: session });
        const view = await app.storeService.aggregate(raw);
        await app.history.record(accountId, view.daily_offers || []);
        return jsonResponse({ store: view });
      } catch (err) {
        if (err instanceof AuthError) {
          return authErrorToResponse(err, err.code === "mfa_required" ? { account_id: accountId } : {});
        }
        throw err;
      }
    }

    if (!action && method === "DELETE") {
      const ok = await app.vault.deleteAccount(accountId);
      if (!ok) return apiErrorResponse(404, "not_found", "账号不存在");
      return jsonResponse({ deleted: accountId });
    }
  }

  // 5. 商店
  if (path === "/api/store" && method === "GET") {
    const requestedId = url.searchParams.get("account_id");
    const targetId = await app.resolveAccountId(requestedId);
    if (!targetId) return apiErrorResponse(404, "no_account", "尚未添加任何账号");
    await app.vault.setActiveAccountId(targetId);

    try {
      const raw = await app.riot.fetchStoreRaw(targetId);
      const view = await app.storeService.aggregate(raw);
      await app.history.record(targetId, view.daily_offers || []);
      await app.applyDisplayName(targetId, raw.session);
      return jsonResponse({ account_id: targetId, store: view });
    } catch (err) {
      if (err instanceof AuthError) {
        return authErrorToResponse(err, err.code === "mfa_required" ? { account_id: targetId } : {});
      }
      throw err;
    }
  }

  if (path === "/api/store/refresh" && method === "POST") {
    const results = await app.refreshAll("manual");
    return jsonResponse({ results });
  }

  // 6. 历史记录
  if (path === "/api/history" && method === "GET") {
    const requestedId = url.searchParams.get("account_id");
    const targetId = requestedId || (await app.resolveAccountId(null));
    const stats = await app.history.stats(targetId);
    return jsonResponse({ account_id: targetId, stats });
  }

  if (path === "/api/history" && method === "DELETE") {
    const requestedId = url.searchParams.get("account_id");
    const removed = await app.history.clear(requestedId || null);
    return jsonResponse({ removed });
  }

  // 7. 心愿皮肤与皮肤目录
  if (path === "/api/wishlist" && method === "GET") {
    const items = await app.wishlist.list();
    for (const item of items) {
      item.last_seen = await app.history.lastSeen(item.skin_uuid || "");
    }
    return jsonResponse({ items });
  }

  if (path === "/api/wishlist" && method === "POST") {
    const body = await readJsonBody(request);
    const skinUuid = String(body.skin_uuid || "").trim();
    if (!skinUuid) return apiErrorResponse(400, "invalid_input", "缺少 skin_uuid");
    let { name, icon, tier_name, tier_color } = body;
    if (!name) {
      const meta = await app.catalog.skinInfo(skinUuid);
      name = meta.name;
      icon = icon || meta.icon;
      tier_name = tier_name || meta.tier_name;
      tier_color = tier_color || toCssColor(meta.tier_color);
    }
    const item = await app.wishlist.add(skinUuid, name || "未知皮肤", { icon, tier_name, tier_color });
    item.last_seen = await app.history.lastSeen(skinUuid);
    return jsonResponse({ item });
  }

  const wishDeleteMatch = path.match(/^\/api\/wishlist\/([^/]+)$/);
  if (wishDeleteMatch && method === "DELETE") {
    const skinUuid = decodeURIComponent(wishDeleteMatch[1]);
    const removed = await app.wishlist.remove(skinUuid);
    if (!removed) return apiErrorResponse(404, "not_found", "心愿里没有这款皮肤");
    return jsonResponse({ removed: skinUuid });
  }

  if (path === "/api/skins" && method === "GET") {
    const limitParam = Number.parseInt(url.searchParams.get("limit") || "3000", 10);
    const limit = Math.max(1, Math.min(Number.isFinite(limitParam) ? limitParam : 3000, 5000));
    const items = await app.catalog.allSkins();
    return jsonResponse({ items: items.slice(0, limit), total: items.length });
  }

  // 8. 设置（Server 酱 + 自动刷新状态）
  if (path === "/api/settings" && method === "GET") {
    const [configured, maskedKey, autoRefresh] = await Promise.all([
      app.notifier.isConfigured(),
      app.notifier.maskedKey(),
      app.getAutoRefreshStatus(),
    ]);
    return jsonResponse({
      serverchan: { configured, masked_key: maskedKey },
      auto_refresh: autoRefresh,
      vault_backend: "cloudflare-kv-aes256gcm",
      auth_username: authCheck.username,
      has_encryption_key: webAuth.hasDedicatedEncryptionKey(),
    });
  }

  if (path === "/api/settings/serverchan" && method === "PUT") {
    const body = await readJsonBody(request);
    try {
      await app.notifier.setKey(String(body.key || "").trim());
    } catch (err) {
      return apiErrorResponse(400, "invalid_key", err?.message || "SendKey 无效");
    }
    return jsonResponse({
      serverchan: {
        configured: await app.notifier.isConfigured(),
        masked_key: await app.notifier.maskedKey(),
      },
    });
  }

  if (path === "/api/settings/serverchan" && method === "DELETE") {
    await app.notifier.clearKey();
    return jsonResponse({
      serverchan: {
        configured: false,
        masked_key: null,
      },
    });
  }

  if (path === "/api/settings/serverchan/test" && method === "POST") {
    if (!(await app.notifier.isConfigured())) {
      return apiErrorResponse(400, "not_configured", "还没有配置 Server 酱 SendKey");
    }
    const res = await app.notifier.send(
      "瓦罗兰特每日商店：测试推送",
      "这是一条测试消息。\n\n收到就说明 Server 酱配置成功了 —— " +
        "之后每日商店刷出你许愿的皮肤时，Cloudflare Workers 定时任务会自动推给你。",
    );
    if (!res.ok) {
      return apiErrorResponse(502, "send_failed", res.reason);
    }
    return jsonResponse({ sent: true });
  }

  return apiErrorResponse(404, "not_found", "接口不存在");
}

// ---------------------------------------------------------------------------
// Cloudflare Worker 入口
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) {
        return await handleApi(request, env, url);
      }
      if (request.method === "GET" || request.method === "HEAD") {
        return serveStaticAsset(url.pathname, request.method);
      }
      return new Response("Method Not Allowed", { status: 405, headers: SECURITY_HEADERS });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logError("unhandled worker error", { path: url.pathname, method: request.method, error: message });
      return apiErrorResponse(500, "internal_error", "服务器内部错误，请查看 Worker 日志");
    }
  },

  async scheduled(controller, env, ctx) {
    if (!env || !env.STORE_KV) {
      logError("scheduled trigger skipped: STORE_KV not bound");
      return;
    }
    const app = new StoreCoordinator(env.STORE_KV, env);
    ctx.waitUntil(
      app.runScheduledRefresh(new Date(controller?.scheduledTime || Date.now())).catch((err) => {
        logError("scheduled refresh unhandled error", { error: err?.message || String(err) });
      }),
    );
  },
};

