# 爱莉的 OAuth 小信使 · Cloudflare Worker

吃瓜专页（`pages/rattle/`）的 **「使用 GitHub 登录」** 需要一小块服务端来帮忙：GitHub 的 OAuth 端点（`github.com/login/device/code`、`github.com/login/oauth/access_token`）不发放 CORS 头，浏览器里的 `fetch` 会被直接拦下；传统授权码流程还要求 `client_secret`，而静态页面没有安全的地方存放秘密。

这个 Worker 就是那座小桥：只把 **Device Flow（设备流）** 的两个 POST 请求转发给 GitHub，再替白名单里的网页来源补上 CORS 头。它**不需要 client_secret**，也**不保存任何 token**。

## 它做什么 / 不做什么

| 路由 | 作用 |
| --- | --- |
| `POST /login/device/code` | 转发到 GitHub，申请设备码与用户验证码；scope 被钉死在最小权限 `public_repo` |
| `POST /login/oauth/access_token` | 转发到 GitHub，用 `device_code` 轮询／换取用户自己的 access token |
| `GET /healthz` | 健康检查：`{ "ok": true, "configured": true }` |
| `OPTIONS *` | CORS 预检；仅放行 `ALLOWED_ORIGINS` 里的来源 |

- ❌ 不转发任意路径、不是开放代理；除了上面两条 OAuth 小径，其它路径一律 404。
- ❌ 不保存、不记录 token / device_code，没有 KV、D1、R2 之类的小仓库。
- ❌ 不接受页面递来的 scope（不论页面写什么都只要 `public_repo`）。
- ✅ 只需要公开的 `GITHUB_CLIENT_ID`，不需要任何 wrangler secret。
- 免费套餐每天 100,000 次请求，对吃瓜站绰绰有余。

## 部署前的准备：一个 GitHub OAuth App

1. 打开 GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**（组织账号则是组织设置里）。
2. 填写：
   - **Application name**：`Rattle 吃瓜小信使`（随意起名）。
   - **Homepage URL**：`https://proxy.yusulif.xyz/pages/rattle/`
   - **Authorization callback URL**：`https://proxy.yusulif.xyz/pages/rattle/`（Device Flow 不会用到它，但表单必填）
3. 勾选 **Enable Device Flow**（设备流开关，很重要！），点 Register application。
4. 复制 **Client ID**（**原样复制，别加前缀**）：2024 年 11 月后新建的 OAuth App 是 `Ov23…` 开头的 20 位字符串；更早的旧 App 才是 `Iv1.xxxxxxxxxxxxxxxx` 形状。两者不能混搭——把 `Iv1.` 拼到 `Ov23…` 前面会让 GitHub 的 device flow 返回 `404 Not Found`。**不需要** Generate a new client secret——小信使也用不到它～

> 如果只想本地预览，Homepage URL 可以随便填一个 `https://example.com/`；Client ID 对本地与线上是同一个。

## 部署到 Cloudflare Workers

### 方式 A：Wrangler 命令行（推荐）

需要 Node.js 18+ 和一个 Cloudflare 账号（免费计划即可）。

```powershell
cd cloudflare/github-oauth-proxy

# 先把 wrangler.toml 里的 GITHUB_CLIENT_ID 换成你的 Client ID，
# 并按需检查 ALLOWED_ORIGINS（见下方「配置项」）

npx wrangler login        # 首次会弹出浏览器，让舰长授权 Cloudflare
npx wrangler deploy
```

部署成功后会打印一个地址，形如 `https://rattle-oauth-envoy.<你的子域>.workers.dev`。把它记下来，等会儿填进吃瓜专页的「OAuth 代理地址」。

### 方式 B：Cloudflare Dashboard 粘贴

1. Cloudflare Dashboard → **Workers & Pages → Create → Create Worker**，起名 `rattle-oauth-envoy`，先 Deploy。
2. 点 **Edit code**，把 `worker.mjs` 的内容整份粘贴进去 → Deploy。
3. **Settings → Variables and Secrets → Production → Add variable**，添加两条纯文本变量：
   - `GITHUB_CLIENT_ID` = 你的 OAuth App Client ID
   - `ALLOWED_ORIGINS` = `https://proxy.yusulif.xyz,http://127.0.0.1:43127,http://localhost:43127,http://127.0.0.1:4173,http://localhost:4173`
4. Deploy，记下 `https://rattle-oauth-envoy.<你的子域>.workers.dev`。

### 配完检查一下

```powershell
curl.exe https://rattle-oauth-envoy.<你的子域>.workers.dev/healthz
# => {"ok":true,"service":"rattle-oauth-envoy","configured":true}
```

`configured` 为 `true` 就说明 Client ID 已填好。如果为 `false`，检查变量名是不是写成了 `GITHUB_CLIENTID` 之类的拼写错误。

## 配置项

| 变量（`wrangler.toml` 的 `[vars]` 或 Dashboard） | 说明 |
| --- | --- |
| `GITHUB_CLIENT_ID` | 上一步拿到的 Client ID，公开信息，不是秘密 |
| `ALLOWED_ORIGINS` | 允许调用 Worker 的网页来源，英文逗号分隔，**scheme + host + port 必须完全一致**。默认模板已含线上域名 `https://proxy.yusulif.xyz` 与本地预览的 `http://127.0.0.1:43127`、`http://localhost:43127`、`http://127.0.0.1:4173`、`http://localhost:4173`；换成你自己的域名时记得同步改这里 |

想给 Worker 绑个更漂亮的自定义域（例如 `oauth.proxy.yusulif.xyz`）：Dashboard → 该 Worker → **Settings → Domains & Routes → Add → Custom Domain**，然后把 `https://oauth.proxy.yusulif.xyz` 填进吃瓜专页的「OAuth 代理地址」即可。

## 在吃瓜专页里点亮它

1. 打开吃瓜专页（本地 `http://127.0.0.1:43127/pages/rattle/`，或线上 `https://proxy.yusulif.xyz/pages/rattle/`）。
2. 点 **连接 GitHub** → 在「① OAuth 设备流登录」里填 Worker 的 **origin**（例如 `https://rattle-oauth-envoy.你的子域.workers.dev`，不要带结尾斜杠或路径）→ 点 **获取设备验证码**。
3. 页面会显示一串 8 位小暗号（形如 `WDJB-MJHT`），点开 `github.com/login/device` 输入它，然后在 GitHub 页面上点 **Authorize**（授权范围只有 `public_repo`）。
4. 页面每几秒会悄悄问一次，授权一完成就会自动连上：状态栏变绿、按钮显示 `@你的账号`，接着就能 **⟳ 同步最新**、在「讨论」里发评论、在「围观账本」点亮或收回 reaction 啦～♪

登录令牌只保存在当前标签页的 `sessionStorage` 里；关掉标签页或点「退出连接」就消失。OAuth 代理地址（不是秘密）会存在 `localStorage` 里免得每次重填。

## 本地测试

```powershell
# 仓库根目录
node cloudflare/github-oauth-proxy/worker.test.mjs
```

不需要 Cloudflare 账号、不联网：测试把上游 `fetch` 换成小木偶，逐条核对路由、CORS、scope 固定、错误处理等（35 项）。它也被包含在 `pnpm test` 里。

## 不想部署 Worker？

也可以用 **Fine-grained 个人访问令牌** 连接（连接面板里的方式 ②）：在 <https://github.com/settings/personal-access-tokens/new> 新建一枚，只选公开仓库、仅 `anthropics/rattle`，权限给 **Issues: Read and write**；如果想让 GraphQL 状态灯更准确，可以再给 **Contents: Read-only**（可选）。把它粘贴到面板里，同样能同步、发评论与送 reaction。

## 常见小状况

| 现象 | 多半是 |
| --- | --- |
| 页面提示「小信使没能拿到验证码：Not Found」 | `GITHUB_CLIENT_ID` 写错，或者 OAuth App 没勾 **Enable Device Flow** |
| 浏览器控制台 CORS 报错 / 页面提示网络没能碰到小信使 | `ALLOWED_ORIGINS` 没包含当前页面来源（`https://` 与 `http://`、端口、`localhost` 与 `127.0.0.1` 都算不同来源） |
| `/healthz` 的 `configured` 是 `false` | Worker 环境变量 `GITHUB_CLIENT_ID` 没填或拼错 |
| 轮询很久一直 pending | 还没在 GitHub 页面输入验证码并点 Authorize；验证码 15 分钟过期，过期后重新获取即可 |
| Worker 返回 403 `origin_not_allowed` | 请求来源不在白名单里，检查 `ALLOWED_ORIGINS` |
| 同步时返回 `rate_limit` / `forbidden` | 令牌权限不够（需要 `public_repo` 或 Issues 读写）或者触发限额了 |
