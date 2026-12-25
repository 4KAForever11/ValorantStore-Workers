# ValorantStore-Workers · 瓦罗兰特每日商店（Cloudflare Workers 版 + 浏览器提取插件）

[![CI](https://github.com/4KAForever11/ValorantStore-Workers/actions/workflows/ci.yml/badge.svg)](https://github.com/4KAForever11/ValorantStore-Workers/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/4KAForever11/ValorantStore-Workers?color=ff4655)](https://github.com/4KAForever11/ValorantStore-Workers/releases)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Browser Extension](https://img.shields.io/badge/Extension-Chrome%20%26%20Edge%20MV3-4285F4?logo=googlechrome&logoColor=white)](./extension)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

将 **瓦罗兰特（Valorant / 国际服）每日商店** 部署到你自己的 **Cloudflare Workers** 免费节点上：手机、平板、电脑随时打开网页即可查看今日商店、夜市与捆绑包，无需本地电脑常开，也无需每次重复输入 Riot 账号密码。

仓库内同时包含：
1. **单文件可直接复制部署的 [`index.js`](./index.js)**：已将完整战术工业 HUD 前端（React + 自托管字体）与后端打包为单一 ES Module 文件，**无需本地配置命令行**，直接粘贴进 Cloudflare 网页控制台即可上线（或直接在 [Releases](https://github.com/4KAForever11/ValorantStore-Workers/releases) 下载一键懒人包）。
2. **配套浏览器插件 [`extension/`](./extension)**：**Edge / Chrome 通用（Manifest V3）**，免开 `F12` 一键提取 `auth.riotgames.com` 下的 `HttpOnly` 完整会话 Cookie（`asid` + `ssid`）并一键填入商店网页。

---

## 界面预览

### 01 · 每日商店 & 战术 HUD 顶栏（倒计时 / VP & RP 余额 / 一键许愿）
![每日商店界面预览](./docs/screenshots/daily-store.jpg)

### 02 · 夜市（Night Market 限时折扣）
![夜市界面预览](./docs/screenshots/night-market.jpg)

### 03 · 精选捆绑包（Featured Bundle）
![精选捆绑包界面预览](./docs/screenshots/featured-bundle.jpg)

---

## 功能特性

- **完整商店视图**：
  - **每日商店（4 张单品）**：武器皮肤立绘、中文名、品质档位与品质色（`tier_color`）、VP 价格、距北京时间 `08:00` 轮换实时倒计时。
  - **夜市（Night Market）**：开启期间自动展示原价划线、折后价与折扣比例。
  - **精选捆绑包（Featured Bundle）**：当前主打捆绑包名称、总价折扣与包含单品。
  - **钱包余额**：实时显示 VP / RP 余额。
- **公网账号密码安全门禁**：
  - 默认拒绝一切未登录 API 请求（fail-closed）；
  - SHA-256 + 常量时间比对校验账号密码，内置按 IP 的防暴力破解限流（15 分钟内连续错误 10 次锁定）；
  - HMAC-SHA256 签名的 `HttpOnly + Secure + SameSite=Lax` 登录 Cookie（支持记住 30 天），支持一键**注销所有已登录设备**。
- **KV + AES-256-GCM 加密保险库**：
  - 所有数据仅存于你自己的 Cloudflare KV（`STORE_KV`）；
  - Riot 登录态、凭证、两步验证临时会话、Server 酱 `SendKey` 全部经 Web Crypto `AES-256-GCM` 加密后落库，日志绝不输出敏感字段。
- **多账号管理 & 自动续期**：支持保存并随时切换多个 Riot 账号，Cookie 会话一般可自动续期 1～3 周；支持区域自动分片探测纠正。
- **商店历史统计**：按 UTC 轮换日自动去重记录每天刷出过的皮肤，统计累计出现次数与具体日期排行。
- **心愿皮肤 & Server 酱微信推送**：内置 1400+ 全量中文皮肤库搜索许愿；配合 Cloudflare Cron Triggers 每天北京时间 `09:00` 云端自动刷新，命中心愿皮肤自动发微信提醒（同一轮换日自动去重不刷屏）。
- **配套 Chrome / Edge 插件**：一键打开 Riot 官方授权页、检测 `asid + ssid` 状态与剩余有效期、一键复制或直接填入当前商店页面、支持一键清理 Riot 会话快速切号。

---

## 架构概览

```mermaid
flowchart LR
  User["手机 / 电脑浏览器"] -->|"HTTPS + 账号密码门禁"| Worker["Cloudflare Worker (index.js)"]
  Ext["Chrome / Edge 插件 (extension/)"] -->|"一键提取 asid+ssid 并填入"| User
  Cron["Cloudflare Cron (0 1 * * *)"] -->|"每日 09:00 北京时间"| Worker
  Worker <-->|"AES-256-GCM 加密读写"| KV[("Cloudflare KV (STORE_KV)")]
  Worker -->|"Cookie 重认证 & PD 接口"| Riot["Riot 官方接口"]
  Worker -->|"中文皮肤目录 (7天紧凑缓存)"| ValAPI["valorant-api.com"]
  Worker -->|"心愿命中推送"| ServerChan["Server 酱 (微信提醒)"]
```

---

## 快速部署（方式一：直接复制 `index.js` 到 Cloudflare 网页控制台，零命令行）

### 第 1 步：创建 KV 命名空间
1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)。
2. 左侧进入 **存储和数据库（Storage & Databases）→ Workers KV**。
3. 点击 **Create a namespace**，名称随意（例如 `valorant-store-kv`），确认创建。

### 第 2 步：创建 Worker 并粘贴单文件代码
1. 左侧进入 **计算（Workers）→ Workers 和 Pages → Create → 创建 Worker**，起名并点击 **Deploy**。
2. 点击右上角 **Edit code（编辑代码）**。
3. 打开本仓库根目录的 **[`index.js`](./index.js)**，全选复制，完整替换编辑器内的默认代码，点击右上角 **Deploy（部署）**。

### 第 3 步：绑定 KV 与设置访问账号密码
进入该 Worker 的 **Settings（设置）**：

1. **Bindings（绑定）→ Add binding → KV Namespace**：
   - **Variable name（变量名）**：填写 **`STORE_KV`**（必须大写且完全一致）
   - **KV namespace**：选择第 1 步创建的命名空间。
2. **Variables and Secrets（变量和机密）→ Add**：

| 变量名 | 是否必填 | 推荐类型 | 说明 |
| :--- | :---: | :---: | :--- |
| `AUTH_USERNAME` | **必填** | Plaintext / Secret | 打开网页时的公网登录账号 |
| `AUTH_PASSWORD` | **必填** | **Secret** | 打开网页时的公网登录密码 |
| `AUTH_SECRET` | 可选（推荐） | **Secret** | Cookie HMAC 签名密钥（建议 32 位以上随机字符串） |
| `ENCRYPTION_KEY` | 可选（推荐） | **Secret** | KV 敏感数据 AES-256-GCM 加密密钥（单独设置后，日后修改 `AUTH_PASSWORD` 不会影响已保存的 Riot 会话） |

3. （国内访问建议）在 **Domains & Routes（域和路由）** 中为 Worker 绑定一个你托管在 Cloudflare 的**自定义域名**，手机和电脑直连更稳定。

### 第 4 步：开启每日自动刷新与Server酱提醒（可选，推荐）
1. 进入该 Worker 的 **Settings → Triggers（触发器）→ Cron Triggers → Add Cron Trigger**。
2. Cron 表达式填入：**`0 1 * * *`**（代表每天 `01:00 UTC` = **北京时间 `09:00`** 自动拉取所有已存账号的商店并检查心愿列表）。
3. 登录你的商店网页 → **设置 → Server 酱提醒**，填入从 [Server 酱](https://sct.ftqq.com/) 获取的 `SendKey` 并点「发送测试消息」即可。

---

## 快速部署（方式二：使用 Wrangler CLI）

```bash
# 1. 克隆仓库
git clone https://github.com/4KAForever11/ValorantStore-Workers.git
cd ValorantStore-Workers

# 2. 创建 KV Namespace，并将输出的 id 填入 wrangler.jsonc 的 kv_namespaces[0].id
npx wrangler kv namespace create STORE_KV

# 3. 配置机密环境变量
npx wrangler secret put AUTH_USERNAME
npx wrangler secret put AUTH_PASSWORD
npx wrangler secret put AUTH_SECRET
npx wrangler secret put ENCRYPTION_KEY

# 4. 一键部署
npm run deploy
```

---

## 配套浏览器插件安装与使用（Edge / Chrome 通用）

由于 Riot 登录页启用了人机验证（hCaptcha），云端 IP 直接提交账号密码容易被拒，因此推荐使用 **Riot 官方 Cookie 重认证**。本仓库自带的 [`extension/`](./extension) 插件可免去手动按 `F12` 找 Cookie 的步骤：

1. 将本仓库下载或 `git clone` 到本地文件夹。
2. 打开扩展管理页：
   - **Microsoft Edge**：打开 `edge://extensions/` → 开启 **「开发人员模式」** → 点击 **「加载解压缩的扩展」**
   - **Google Chrome**：打开 `chrome://extensions/` → 开启 **「开发者模式」** → 点击 **「加载已解压的扩展程序」**
3. 选择仓库中的 **`extension`** 文件夹完成安装，并将图标固定到浏览器工具栏。
4. 使用流程：
   - 点插件图标 → 若显示未登录，点 **「打开 Riot 登录页」** 在官方页面完成登录（插件图标会自动亮起绿色 `OK` 角标）；
   - 打开你的每日商店网页进入「连接 Riot 账号」界面 → 点开插件 → 点 **「一键填入当前页」**（或「复制完整 Cookie」粘贴）→ 选择账号所在区域（亚太服默认 `ap`）→ 点击登录即可！

更多说明见 [`extension/README.md`](./extension/README.md)。

---

## 目录结构

```text
ValorantStore-Workers/
├── index.js                     # 构建好的单文件 Cloudflare Worker（可直接复制粘贴部署）
├── wrangler.jsonc               # Wrangler 部署配置（含 KV 绑定、Cron 触发器、Observability）
├── extension/                   # Chrome / Edge 通用 Cookie 提取浏览器插件（Manifest V3，免构建）
│   ├── manifest.json
│   ├── core.js                  # Cookie 优先级去重、校验与脱敏核心逻辑
│   ├── background.js            # 图标状态角标 Service Worker
│   ├── popup.html / css / js    # 战术 HUD 风格弹窗与一键填入注入逻辑
│   └── icons/                   # 16 / 32 / 48 / 128 PNG 图标
├── worker/
│   ├── src/worker.js            # Worker 后端源码（鉴权、AES-GCM 保险库、Riot 客户端、历史、心愿、推送）
│   └── tests/                   # Node 自动化单测与集成测试（含 KV 限流回归测试与插件测试）
├── frontend/                    # React + TypeScript + Vite 前端源码
│   └── src/
│       ├── assets/fonts/        # 自托管字体（Chakra Petch & JetBrains Mono，OFL-1.1）
│       ├── styles/              # 战术工业 HUD 设计令牌与组件样式
│       ├── components/          # 倒计时、皮肤卡片、导航、两步验证弹窗
│       └── pages/               # 公网访问门禁、Riot 登录、每日商店、历史统计、心愿、设置
└── scripts/
    ├── build.mjs                # 将 frontend/dist 内嵌进 worker.js 生成单文件 index.js
    └── gen-extension-icons.mjs  # 纯 Node 生成浏览器插件抗锯齿 PNG 图标
```

---

## 本地二次开发与测试

需要 Node.js `>= 20`：

```bash
# 安装前端依赖
npm run install:frontend

# 修改 frontend/ 或 worker/src/worker.js 后，重新编译前端并打包生成根目录单文件 index.js
npm run build

# 运行全部单元测试与集成测试
npm test

# 本地启动 Wrangler 调试（先将 .dev.vars.example 复制为 .dev.vars 并填入测试密码）
cp .dev.vars.example .dev.vars
npm run dev
```

---

## 免责声明与致谢

- **合规与免责**：ValorantStore-Workers 仅供个人自建与学习交流使用，所有凭证均加密保存在部署者自己的 Cloudflare 账号下，不收集、不托管他人账号数据。本项目未获 Riot Games 官方认可或授权（*ValorantStore-Workers isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.*）。
- **开源数据与字体致谢**：
  - 皮肤中文元数据与立绘索引来自社区项目 [valorant-api.com](https://valorant-api.com/)；
  - 界面内嵌字体为 [Chakra Petch](https://github.com/cadsondemak/Chakra-Petch) 与 [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono)（均遵循 SIL Open Font License 1.1）。

## License

[MIT License](./LICENSE)
