# 安全说明（Security Policy）

## 敏感数据保护建议

在自行部署或二次开发本项目时，请务必遵守以下安全准则：

1. **切勿在代码或 `wrangler.jsonc` 中硬编码任何真实密钥或密码**
   - `AUTH_USERNAME`、`AUTH_PASSWORD`、`AUTH_SECRET`、`ENCRYPTION_KEY` 应始终在 Cloudflare Workers 控制台的 **Variables and Secrets（变量和机密）** 或通过 `npx wrangler secret put <NAME>` 配置。
   - 本地调试使用的 `.dev.vars` 已被 `.gitignore` 忽略，请勿强制提交到 Git 仓库。
2. **保护好你的 Riot 会话 Cookie（`asid` / `ssid`）**
   - `asid` + `ssid` 等同于你的 Riot 登录凭证，请勿在 Issue、讨论区或截图中泄露未脱敏的 Cookie 原文。
   - 配套浏览器插件默认对预览区的 Cookie 进行了脱敏处理。
3. **建议单独设置 `ENCRYPTION_KEY`**
   - 生产环境中建议配置独立的随机长字符串作为 `ENCRYPTION_KEY`（32 位以上），用于加密 KV 中的 Riot 登录态和 Server 酱 `SendKey`。

## 漏洞反馈

如发现与鉴权绕过、加密实现或浏览器插件权限相关的安全问题，请直接通过 GitHub Security Advisories（Report a vulnerability）私密提交，避免在公开 Issue 中披露未修复的利用细节。
