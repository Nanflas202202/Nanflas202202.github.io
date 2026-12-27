# Yusulif Studio · Fluent Workspace

欢迎来到用 **React 16 + react-uwp** 重新绘制的 Yusulif Studio 数字花园～♪ 这一版保留原有内容、功能与入口，全站像一个完整的 WinUI 2 应用：参照 Outlook for Windows 的双窗格布局，左侧是固定、仅保留五个主入口的 Outlook 蓝色 **Acrylic 导航窗格**，右侧是浅色工作区与恢复的原壁纸；采用浅色主题与 Windows 蓝 `#0078D7`、Segoe UI 排版、原生无边框控件、统一的既有 Logo，并使用 react-uwp Theme 自己生成的 **Acrylic 亚克力材质**铺设导航窗格、页脚、卡片与对话框。

> **只读约定**：`site-old/` 是老站点备份，`pages/legacy/kwy-virus-trainer.html` 与 `pages/legacy/nfls-virus-trainer-classic.html` 是两页指定保留的旧产品页。请不要重构或移动它们；构建脚本只会读取、原样复制它们。

## 页面一览

| 地址（相对站点根） | React 页面 | 内容 |
| --- | --- | --- |
| `index.html` | `HomePage` | Fluent 主页：启动环、实时时钟、立绘切换、版权弹窗、作品轮播、导航、回到旧版 |
| `pages/products/index.html` | `ProductsPage` | 产品列表：当前两件产品的平台筛选、详情与官方下载入口，以及历史档案连接 |
| `pages/products/nfls-virus-trainer.html` | `NvtPage` | Nanflas Virus Trainer：产品卖点、Python 代码秀、官方下载 |
| `pages/products/zako-countdown.html` | `ZakoPage` | ZakoCountdown：滑杆 + 精度切换的倒计时预览、浅色预览、四组功能卡 |
| `pages/studio/download-center.html` | `DownloadPage` | 下载中心：搜索、分类筛选、官方 Releases 跳转 |
| `pages/studio/changelog.html` | `ChangelogPage` | 更新日志：14 个版本、类型筛选、关键词搜索、仅可下载筛选 |
| `pages/studio/history.html` | `HistoryPage` | 历史项目档案：四段工作室时期、阶段筛选，保留必要历史详情入口 |
| `pages/legacy/index.html` | `AboutPage` | 工作室沿革与联系方式（由原占位页重构为正式的「关于我们」页） |
| `pages/blog/index.html` | `BlogIndexPage` | Outlook 式收件箱：搜索、标签页、按日期分组的手记列表，右侧 Acrylic 阅读预览窗格 |
| `pages/blog/post.html?id=test` | `BlogPostPage` | Outlook 式独立阅读窗格：主题、发件人、日期、封面与 Markdown 正文，含加载 / 错误状态 |
| `pages/rattle/index.html` | 独立静态页（不经 React） | 吃瓜专线：anthropics/rattle PR #27「No Thanks」的本地快照——作者原文、reactions、1,877 条讨论、3,040 条审查与 67 条行内批注，支持搜索、筛选、排序与分页；可选连接 GitHub（OAuth 设备流 / Fine-grained PAT）后同步最新数据、发评论与点亮 reaction |
| `404.html` | `NotFoundPage` | ProgressRing 启动态、Fluent 错误卡、返回主页 / 上一页 / 下载中心 |

主页左下角的「回到旧版」现在直接指向 `site-old/index.html`。原来的 `pages/legacy/index.html` 已作为新的「关于我们」页面重生，不再是旧版首页。

## 目录结构

```text
.
├─ index.html / 404.html / CNAME / .nojekyll   # 发布入口与托管配置
├─ src/
│  ├─ main.jsx                   # 入口：读取 data-page，套上 react-uwp Theme
│  ├─ pages/                     # 十个 React 页面组件
│  ├─ components/                # Ui（Button、Outlook 式导航窗格、页脚）、Acrylic 桥接与 SVG 图标
│  ├─ lib/site.js                # 相对链接、外部打开、根前缀
│  ├─ data/                      # 更新日志、历史项目、博客文章元数据
│  └─ styles/                    # Fluent 主题与各页面响应式样式
├─ scripts/
│  ├─ build.mjs                  # esbuild 打包 → 生成 HTML 壳 → 组装 dist
│  ├─ serve.mjs                  # 本地预览 dist，模拟 Pages 的 404 行为
│  ├─ smoke.mjs                  # jsdom 逐页渲染与核心交互测试
│  ├─ smoke-rattle.mjs           # 吃瓜专页：安全笔墨单测 + 全量快照审计 + jsdom 交互预演
│  └─ smoke-rattle-github.mjs    # 吃瓜专页在线功能：木偶 fetch 模拟登录、同步、评论、引用回复与 PR / 评论级 reaction
├─ assets/
│  ├─ react/app.js · app.css     # 构建产物（minified）
│  ├─ brand/yusulif-studio-logo.webp # 既有品牌 Logo（顶部、页脚、启动页共用）
│  ├─ home/images/               # 桌面壁纸（Acrylic 材质来源）与优化后的立绘 WebP
│  └─ favicon.ico
├─ pages/blog/                   # 博客 Markdown 与本地 WebP 配图
├─ pages/rattle/                 # 吃瓜专页（独立静态页）：index.html · rattle.css · rattle.js · github.js · markdown.js · data.js（PR #27 快照）
├─ cloudflare/github-oauth-proxy/ # 爱莉的 OAuth 小信使：Worker 源码 · wrangler.toml · 部署说明 · 本地测试
├─ site-old/                     # 老站备份，只读！
├─ dist/                         # 可直接部署的干净产物（构建生成、不提交）
├─ site-old/                     # 老站备份，只读！
├─ package.json / pnpm-lock.yaml
└─ .github/workflows/deploy-pages.yml
```

## 技术栈与版本

- **Node.js ≥ 20**；本次实测环境为 **Node 24.22.3**、**pnpm 11.28.5**。`.nvmrc` 固定为 24，`package.json` 的 `engines` 为 `>=20`。
- **React 16.14.0 + ReactDOM 16.14.0**：react-uwp 1.3.4 的 `peerDependencies` 是 `react ^16.0.0`，源码还使用 `findDOMNode` 与旧生命周期，因此不能直接升到 React 18/19。
- **react-uwp 1.3.4**：Theme（`themeName: 'light'`, `accent: '#0078D7'`, `useFluentDesign: true`）、Button、Toggle、Slider、TextBox、ProgressRing、ListView、CommandBar、AppBarButton、ContentDialog、Icon；导航、列表选择、命令栏、弹窗与焦点/Reveal 都由库组件承担，而非用 CSS 重造控件。`enableCDN={false}`，图标字体不再从 cdnjs 加载；图标统一经 `Glyph` 包装器渲染为 react-uwp 内置的 Windows 10 MDL2 Assets 图标字体字形，不再自绘 SVG；MDL2 中没有合适语义的 GitHub 标志暂留空，等待提供官方图标资源。
- **Acrylic / 壁纸**：`Theme` 配置 `desktopBackgroundImage` 指向壁纸，`renderToScreen: true` 渲染固定桌面背景；`forceGenerateAcrylicTextures={false}` 让支持 `backdrop-filter` 的现代浏览器直接使用 react-uwp 生成的半透明着色 + 原生背景模糊样式（旧浏览器由库自动回退到 canvas 纹理）。侧栏使用 `acrylicTexture80.style` 作为基础，并以 3.5% 白色、46% 透明 Outlook 蓝与 `backdrop-filter: blur(26px) saturate(1.28)` 呈现半透明磨砂；博客根容器保持透明让侧栏采样随机壁纸，白色邮件窗格则独立隔离。卡片使用 `acrylicTexture20` 等库材质。`src/components/Acrylic.jsx` 直接读取库生成的 `style` 并桥接 CSS 变量。
- **WinUI 2 视觉**：左侧导航窗格、页脚、主页启动页与 404 品牌区均使用从只读备份读取并压缩的既有 Logo（`assets/brand/yusulif-studio-logo.webp`）；控件与卡片不加外边框，靠 Acrylic、填充与悬停高光区分层级。
- **marked 4.3.0**：仅博客阅读页使用。
- **吃瓜专页（`pages/rattle/`）**：完全独立的原生 HTML / CSS / JS 静态页，不经 React 或 esbuild。游客模式下脚本不主动请求任何 API，只展示 `data.js`——2026-12-27 12:22（北京时间）通过 GitHub REST API 只读抓取的公开快照（PR 正文、reactions、1,877 条 issue comments、3,040 条 reviews、67 条 review comments 与 1 个 commit）；评论 Markdown 由自带的 `markdown.js` 先转义再做白名单渲染（只放行来自 http(s) 的图片与 `<br>` / `<sub>` / `<sup>`，脚本、事件属性、`javascript:` 链接与 HTML 注释都不会生效）。样式全在 `rattle.css` 里，不引入外部字体或追踪器（评论配图与用户头像由浏览器按需从 GitHub 图床加载，加载失败会退回字母小圆片）；`scripts/smoke-rattle.mjs` 负责它的安全与交互回归。
- **可选的 GitHub 小连接（`pages/rattle/github.js` + `cloudflare/github-oauth-proxy/`）**：点「连接 GitHub」后可用两种方式登录——① **OAuth 设备流**：GitHub 的 OAuth 端点不发放 CORS 头，所以经舰长自己的 Cloudflare Worker 小信使转发 `/login/device/code` 与 `/login/oauth/access_token`；Worker 只认这两条 POST、CORS 来源白名单、scope 固定最小权限 `public_repo`、不保存也不记录任何令牌、不需要 client_secret。② **Fine-grained PAT**（`Issues: Read and write`，`Contents: Read-only` 可选）：不想部署 Worker 时用。access token 只放在当前标签页的 `sessionStorage`（不可用时退回内存），不写进文件/URL/console；登录后可「同步最新数据」（REST 全量分页 + 归一化成快照形状，结果缓存到 sessionStorage）、在讨论区发评论（带 Markdown 预览）、点反应送出或收回自己的 reaction；每条讨论评论还有「↩ 回复」与「＋ 表情」：回复会自动把原评论引用进评论框并 @ 作者（GitHub 的 issue 评论是平铺的，没有原生嵌套回复 API，所以采用 GitHub 的 quote reply 方式，发表后是一条带引用的新评论）；「＋ 表情」可从 8 种 reaction 里挑，点已有表情可送出 / 收回，登录后还会读取当前页评论 reaction 列表的末页，尽量把你已经点亮的那些高亮出来。目前已部署的 Worker 是 `https://rattle-oauth-envoy.yslf2009.workers.dev`，作为 `github.js` 的默认 OAuth 代理地址预填在连接面板里（`RattleGitHub.DEFAULT_PROXY_BASE`，可在面板里改成自己的）。Worker 的部署步骤见 [cloudflare/github-oauth-proxy/README.md](cloudflare/github-oauth-proxy/README.md)；`scripts/smoke-rattle-github.mjs` 用木偶 fetch 在不联网的前提下覆盖这些流程。
- **GitHub 式界面细节**：发帖作者用 API 返回的真实头像，评论者 / 审查者 / 行内批注作者用 GitHub 头像小径（`github.com/<login>.png` 会 302 到真头像）；头像和用户名都可点击通往其 GitHub 个人空间（`[bot]` 账号通向对应的应用页），时间戳是通往 GitHub 评论 / 审查 / 批注锚点的链接，Markdown 中的 `@提及` 也会点亮成个人空间链接；签名、仓库名与 `#27` 同样是可点的 GitHub 链接。
- **WebApps 目录与独立 Rattle React-UWP 页面**：侧栏「产品列表」下新增可展开的二级 `WebApps` 文件夹，第三列列出 `XJZNote 便签本`、`Rydirect`、`Rattle PR #27 · 吃瓜专线`；同时新增统一的 `/pages/webapps/index.html` 目录页。`/pages/rattle/index.html` 现在是独立的完整互动 React 16 + react-uwp 应用（没有主站侧栏或 app-shell，沿用相同 Acrylic/字体/直角/原生图标语言）：概览、讨论、审查、行内批注、搜索筛选排序分页之外，UI 本身已提供 GitHub 设备流／Fine-grained PAT 连接弹窗、React 状态驱动的同步最新快照、PR 与评论 Reaction、Markdown 评论编辑器与预览、引用回复、凭据退出与全局状态提示。`data.js`、`markdown.js`、`github.js` 继续作为独立资源在入口页 defer 加载，凭证仍只保存在 sessionStorage。独立页面的所有图标改用 GitHub 官方开源包 `@primer/octicons-react@19.12.0`（Octicons React，peer `react >=16.3`），如 `CommentDiscussionIcon`、`HomeIcon`、`AppsIcon`、`LinkExternalIcon`、`SyncIcon`、`BookIcon`、`PencilIcon`、`SearchIcon` 等；Reaction 也使用 GitHub 同款表情符号。主站 UWP 页面继续使用 react-uwp 的 MDL2 原生图标，两套视觉互不混用。旧的完整互动引擎原样保留在 `/pages/rattle/legacy.html` 作为兼容回退；原有 Rattle 73 项静态 smoke 与 104 项在线 smoke 已指向 legacy 并继续通过，新增 `scripts/smoke-rattle-react.mjs` 验证独立 React 页面（包括命令栏、账户弹窗与评论编辑器）并纳入 `pnpm test`。产物约 661 KB JS + 207 KB CSS。- **评论 Reaction 修复与历史页组件 Acrylic**：React Rattle 的评论级 Reaction 现会在登录后预读当前页已点亮表情，创建接口返回 `200`（此前已点亮）时不会重复加计数，遇到 `422` 时会回查该评论最后分页中属于当前账号的 reaction id；新增线程互斥，避免连点竞态，并开放 GitHub 全部八种表情。历史项目页的筛选按钮、阶段标题、项目徽章、状态标签、项目图标、事实卡与操作按钮都补上独立的暖象牙／琥珀半透明 Acrylic 表面和背景模糊。

- **esbuild 0.28.2**：直接调用官方 CLI 完成 JSX / CSS 打包；产物约 661 KB JS + 207 KB CSS（minified，未单独统计 gzip）。
- **jsdom 24.1.3**：仅开发测试使用，不会进入部署目录。
- 游客浏览无需任何后端、数据库或 SSR；只有可选的 GitHub 登录需要那个小小的 Cloudflare Worker（见 [cloudflare/github-oauth-proxy/README.md](cloudflare/github-oauth-proxy/README.md)）。浏览器只需现代 ES2018，并且必须启用 JavaScript。

## 本地开发

```powershell
# 在仓库根目录执行
corepack enable                 # 或单独安装 pnpm@11.28.5
pnpm install --frozen-lockfile
pnpm build                      # 生成根目录静态壳 + assets/react + 干净的 dist/
pnpm preview                    # http://127.0.0.1:4173/，可设 PORT / HOST
pnpm test                       # 逐页挂载并验证主交互
pnpm dev                        # 只观察 src 的 JS/CSS 重新打包；刷新预览即可
```

> 在受限的 Windows 沙盒里若 pnpm 的安装脚本无法 spawn，可改用 `pnpm install --ignore-scripts --frozen-lockfile`；esbuild 的平台二进制来自可选依赖，本项目的构建脚本也能直接定位它。普通本机与 CI 正常执行 `pnpm install --frozen-lockfile` 即可。

## 部署到 GitHub Pages

推荐用仓库自带的 GitHub Actions 工作流（`.github/workflows/deploy-pages.yml`），**只发布 `dist/`**，不要把 `src/`、`node_modules/` 等源码目录传给 Pages。

1. 推送到 `main` 分支。
2. 打开 GitHub 仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 工作流会自动完成：检出 → 安装 pnpm 11.28.5 与 Node 24 → `pnpm install --frozen-lockfile` → `pnpm test` → `pnpm build` → 上传 `dist` → 部署到 `github-pages` 环境。
4. 当前仓库是带自定义域名的用户站，`dist/CNAME` 会保留 `proxy.yusulif.xyz`，根路径就是 `/`。若是没有自定义域名的项目站（`https://<user>.github.io/<repo>/`），在构建前设置环境变量 `SITE_BASE=/<repo>/`，让 `404.html` 的资源和返回主页地址也带上仓库前缀；普通页面使用相对路径，本身已支持子路径。

**Pages 运行环境需要什么？** 只有 GitHub Actions Runner 的 Node 20+（本项目用 Node 24）与 pnpm 11.28.5 用于构建；Pages 托管本身只接收静态 `dist`，不需要安装 Node 或启动服务。`dist` 里同时包含只读复制的老站备份 `site-old`，所以主页的「回到旧版」在线也能打开。

## 部署到 Cloudflare Pages

Cloudflare Pages 连接同一个 Git 仓库即可：

| 设置 | 值 |
| --- | --- |
| Production branch | `main` |
| Framework preset | `None`（纯静态构建） |
| Root directory | 仓库根目录（留空或 `/`） |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| 环境变量 `NODE_VERSION` | `24`（或 `22`，需 ≥20） |
| 环境变量 `PNPM_VERSION` | `11.28.5`（如构建镜像未自动识别 packageManager） |

也可以本地运行 `pnpm build` 后，把整个 `dist` 文件夹用 Direct Upload / Wrangler 上传。国内访问 Cloudflare Pages 的速度受网络线路影响，必要时为 `proxy.yusulif.xyz` 配置自定义域与 DNS。GitHub Pages 与 Cloudflare Pages 同时部署都可以；站点没有服务端依赖，也没有写死站点域名。

## 维护小纸条

- **全站共享 Outlook 式 UWP 外壳**：`SiteHeader` 是固定左侧蓝色 Acrylic 多级导航。一级保留：`首页`、`产品列表`、`下载中心`、`博客`、`关于我们`；`产品列表` 展开二级入口 `Nanflas Virus Trainer`、`ZakoCountdown` 与直接跳转的 `历史项目档案`，点击产品后，三级产品目录（概览、功能特性／界面预览、更新日志、官方下载）会在右侧以独立的白色第三列飞出，不在父面板里向下展开。桌面端可用汉堡按钮在 258px 文字栏与 56px 图标轨道之间收缩；收缩后点击一级入口，会依次出现蓝色图标轨道 → 灰色二级「所有产品」面板 → 白色三级目录列，灰色与白色两列可同时保持打开，也可用关闭按钮或 `Esc` 收起第三列。产品详情、更新日志、历史档案与文章阅读等次级页面仍有上下文返回键，移动端变为底部导航。侧栏顺序统一为：有返回键的页面将返回键置顶，其下菜单按钮在左、白色透明 Logo 紧挨菜单键右侧（不推到最右）；`acrylicTexture80.style` 上只保留 3.5% 白色与 46% 透明 Outlook 蓝，使用 `backdrop-filter: blur(26px) saturate(1.28)` 更明显地透出随机壁纸。样式入口是 `src/styles/uwp-shell.css`。
- **Outlook 式博客**：`BlogIndexPage` 是两栏邮件界面（`TextBox` 搜索 + React 标签筛选 + 原生 `ListView` 邮件列表 + 阅读窗格）。首次打开不选中文章，右侧显示随机原图壁纸；第一次点击使用 `ListView` 选中并在右侧渲染 Markdown，**第二次点击同一篇才收起阅读窗格、恢复壁纸**（已用真实 mousedown→click 顺序测试按下选中与点击切换的竞态）。阅读窗格操作栏使用原生 `CommandBar` + `AppBarButton`（独立阅读、返回列表）。封面不放在列表头像里，而是置于阅读窗格发件人信息之后、Markdown 正文之前的题图位置。五张随机壁纸来自 `site-old/blog/assets/img/` 原图，优化为 `pages/blog/assets/backgrounds/` 下的 WebP；样式入口是 `src/styles/uwp-mail.css`。
- **正式品牌资产**：`assets/brand/zako-countdown-logo.webp`（ZakoCountdown）、`assets/brand/nfls-virus-trainer-logo.webp`（Nanflas Virus Trainer）、`assets/brand/errorsia-yusulif-studio-logo.webp`（Errorsia Yusulif Studio）由提供的 PNG 无损转存并裁去透明外边距。首页应用卡、产品列表/下载中心、两个产品详情页、关于页、Zako 署名以及侧栏二级/弹出目录均改用正式 Logo，不再用盾牌、沙漏或星形占位。折叠侧栏的灰色二级面板按 Outlook「所有文件夹」样式重做：深色标题、品牌字标行与浅蓝选中态；三级目录改为右侧独立白色列，带产品 Logo 标题、关闭按钮、深色目录项和浅蓝选中态。
- **2026 品牌与材质校正**：新增 `assets/brand/nvt-mark.webp`（图1，用于主页项目与蓝色侧栏的 NVT）、`assets/brand/zako-app.webp`（图2，用于主页 Zako 项目）、`assets/brand/zako-notify.webp`（图3，用于蓝色侧栏的 Zako）、`assets/brand/yusulif-studio-wordmark-white.webp`（图4，白底黑字已转为透明底白色，用于侧栏顶部）。`uwp-polish.css` 让所有矩形 UI 元素 `border-radius: 0`，只对 react-uwp 原生 Toggle 轨道／滑块、Slider、ProgressRing 以及头像、状态点等圆形语义保留圆角；非主页、非博客的 `main` 使用统一 Acrylic 磨砂底板（背景模糊 + 半透明浅色），更新日志／历史工作区保留同系浅色磨砂分层；博客列表和阅读窗格用高优先级纯白／#fafafa 实色与 `backdrop-filter: none` 隔离，不再让壁纸或侧栏亚克力透到邮件栏上。
- **分页面 Acrylic 材质（`uwp-materials.css`）**：根容器统一透明，所有页面的蓝色侧栏都按主页同一组透明度参数（3.5% 白 + 46% Outlook 蓝 + 26px 背景模糊）采样原始壁纸。正文采用不同色相的磨砂 Acrylic：更新日志为冷蓝（蓝宝石色半透明底板、列表行与详情层独立透色），历史档案为暖象牙／琥珀（暖色列表行、暖色选中态与象牙色详情面）；NVT 偏冰蓝、Zako 偏玫瑰、下载中心偏长春花蓝、产品列表偏浅青、关于页偏鼠尾草绿。博客邮件栏仍是例外：根透明供侧栏采样，邮件列表与阅读窗格保持纯白不透明。
- **全屏 Acrylic 文章页（post.html）**：独立文章页不再限制在 1150px 纯白窄列中，主舞台铺满右侧全部可用宽度和剩余高度；使用雾蓝紫磨砂背景；左侧是一整块贯穿高度的半透明信息面板，封面图置顶，其下依次是文章标题、日期、作者行、元数据与签名（标题明确位于作者上方）；右侧为宽幅 Acrylic 正文纸。正文与收件箱预览的 Markdown 继续由 react-uwp 自带 `getMd()`（markdown-it）解析 token，再由新增的 `src/components/UwpMarkdown.jsx` 映射成 React 节点：任务清单的勾选框用原生 `CheckBox`（直接使用其 label 排版与整行点击区域，并由 React 状态同步 checked／onCheck，点击方框或文字都可切换），链接用 `HyperLink`，图片用 `Image`，水平线用 `Separator`；标题、段落、引用、列表、表格与代码块没有对应基础组件，保持语义化 HTML。`uwp-article.css` 继续统一 WinUI 风格，不再调用 `marked`。

- **WinUI 2 排版统一**：`uwp-restyle.css` 将全站收敛到 Segoe UI 字阶、克制的阴影与留白，`uwp-polish.css` 再统一为所有控件与卡片的直角外观；首页按原版结构重排为右侧整幅立绘；左上同一行是一整块横向 Acrylic 品牌栏（原版 Logo 在左、大号实时时钟在右），下方是放大后的产品项目（正式 Logo）与均分整行的五个快捷入口：`回到旧版`排在第一位，其后依次是`产品列表`、`下载中心`、`博客`、`关于我们`（首页不再列更新日志快捷入口），首页不渲染任何二级标题；产品列表与下载中心移除大型视觉主标题；全站所有蓝色小号眉题与 KICKER 标签统一隐藏，只保留主标题、正文、灰色元数据与必要统计。首页立绘已移除自动轮播、开关以及立绘下方整条角色选择栏（左右箭头与圆点），仅保留点击立绘手动切换与右键版权入口。
- **原生主从工作区**：更新日志与历史项目都改为 Outlook/Settings 式列表／详情：左侧用 `ListView` 选择版本或项目，右侧白底详情随选择更新，搜索、类型筛选、下载开关、阶段筛选全部保留。样式入口是 `src/styles/uwp-workspace.css`。首页版权弹窗也已改为原生 `ContentDialog`。

- 改界面：优先编辑 `src/pages/*.jsx`、`src/components/*.jsx`、`src/styles/*.css`；改完运行 `pnpm build`。
- 新增文章：在 `pages/blog/posts/` 放 Markdown，在 `src/data/blog.js` 补一条元数据（`id`、标题、日期、摘要、封面等）。
- 新增页面：在 `src/main.jsx` 的 `PAGES` 与 `scripts/build.mjs` 的 `ROUTES` 各补一项，`data-page` 名称保持对应。
- 新增媒体：优先使用 WebP；站内路径统一通过 `href('...')` 拼上页面根前缀。
- 变更 react / react-dom / react-uwp 版本前先在分支验证；它们是一条相互依赖的旧技术链，不要单独升级某一个。
- `dist/` 每次 `pnpm build` 都会从零重新组装，不要直接手改它；带 `node_modules/`、`.pnpm-store/`、`dist/` 的忽略规则在 `.gitignore`。
- **吃瓜专页怎么刷新**：`pages/rattle/data.js` 是只读的静态快照；访客可在页面上登录后点「同步最新」实时更新（不写回文件）。若想更新给所有游客看的基线快照，用 GitHub REST API 重新抓取 `anthropics/rattle` PR #27（`pulls/27`、`issues/27`、`issues/27/comments`、`pulls/27/reviews`、`pulls/27/comments`、`pulls/27/commits`），整理后覆盖 `pages/rattle/data.js` 即可，HTML / CSS / JS 不需要动；`pnpm test` 里的 `smoke-rattle` 会重新跑安全审计与交互预演。`pnpm build` 会把 `pages/rattle/` 原样复制到 `dist/pages/rattle/`；`cloudflare/` 不进入 `dist`，它要单独用 `wrangler deploy` 部署（步骤见其 README）。
- 外部失效链接按委托要求不追修；例如旧产品页中原本漏写协议的赞助商链接保持原样。