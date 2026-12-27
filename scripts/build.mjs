import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, copyFileSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');
const debugReact = process.env.DEBUG_REACT === '1';
const siteBase = ('/' + (process.env.SITE_BASE || '/').replace(/^\/+|\/+$/g, '')).replace(/\/+$/, '') + '/';

// 在受限的 Windows 测试环境中，pnpm 的嵌套链接需要显式指向平台二进制；普通 CI 会自动找到它。
if (process.platform === 'win32' && !process.env.ESBUILD_BINARY_PATH) {
  const pnpmDir = join(root, 'node_modules', '.pnpm');
  if (existsSync(pnpmDir)) {
    const nativeDir = readdirSync(pnpmDir).find(name => name.startsWith('@esbuild+win32-x64@'));
    if (nativeDir) {
      const candidate = join(pnpmDir, nativeDir, 'node_modules', '@esbuild', 'win32-x64', 'esbuild.exe');
      if (existsSync(candidate)) process.env.ESBUILD_BINARY_PATH = candidate;
    }
  }
}

// 每一页都有独立的小档案：页面标识交给 React，静态壳只负责点亮星尘。
const ROUTES = [
  { page: 'home', path: 'index.html', accent: '#ff6fc7', title: 'Yusulif Studio · 把小小的灵感，酿成闪耀的作品', description: 'Yusulif Studio 的 Fluent / UWP 风格数字花园：Nanflas Virus Trainer、ZakoCountdown、时雨初风的博客与工作室档案。' },
  { page: 'not-found', path: '404.html', accent: '#38bdf8', title: '404 · 迷失星海 — Yusulif Studio', description: '目标页面不存在，让爱莉带你重新校准航道。' },
  { page: 'nvt', path: 'pages/products/nfls-virus-trainer.html', accent: '#38bdf8', title: 'Nanflas Virus Trainer · 为校园信息安全而生', description: '免费、开源、由 Python 与 PySide6 打造的校园电脑安全工具。' },
  { page: 'zako', path: 'pages/products/zako-countdown.html', accent: '#ff74c8', title: 'ZakoCountdown · Your Worst Timekeeper', description: '一款拥有灵魂的倒数日应用：主动提醒、桌面微件、三代主题与精确计时。' },
  { page: 'products', path: 'pages/products/index.html', accent: '#0078D7', title: '产品列表 · Yusulif Studio', description: '浏览 Yusulif Studio 当前维护的产品：Nanflas Virus Trainer、ZakoCountdown，以及历史项目档案入口。' },
  { page: 'webapps', path: 'pages/webapps/index.html', accent: '#0078D7', title: 'WebApps · Yusulif Studio', description: '随仓库收藏的网页应用：XJZNote、Rydirect 与 Rattle PR #27 吃瓜专线。' },
  { page: 'rattle', path: 'pages/rattle/index.html', accent: '#0078D7', title: 'PR #27「No Thanks」· 吃瓜专线 — Yusulif Studio', description: 'anthropics/rattle PR #27 的独立 React-UWP 阅读快照。', extraScripts: ['pages/rattle/data.js', 'pages/rattle/markdown.js', 'pages/rattle/github.js'] },
  { page: 'download', path: 'pages/studio/download-center.html', accent: '#60a5fa', title: '产品下载中心 · Yusulif Studio', description: '浏览 Yusulif Studio 当前公开作品，并前往官方 GitHub Releases 获取应用。' },
  { page: 'changelog', path: 'pages/studio/changelog.html', accent: '#a78bfa', title: '更新日志 · Nanflas Virus Trainer', description: 'Nanflas Virus Trainer 从 v0.3.0 到 v0.8.0 的全部更新足迹。' },
  { page: 'history', path: 'pages/studio/history.html', accent: '#fbbf24', title: '历史项目档案 · 初三二班工作室', description: '从 CS2B Studio 到 KWY Tech / SY Tech，翻阅初三二班工作室的历史项目合集。' },
  { page: 'about', path: 'pages/legacy/index.html', accent: '#fb8acb', title: '关于我们 · 初三二班工作室', description: '认识初三二班工作室：从 2022 年成立到与 Errorsia Studio 并肩同行。' },
  { page: 'blog-index', path: 'pages/blog/index.html', accent: '#f6b45a', title: '时雨初风的博客 · 灵感与代码', description: '记录生活中清澈的灵感与代码，在数字世界里留一处慢慢写字的地方。' },
  { page: 'blog-post', path: 'pages/blog/post.html', accent: '#f6b45a', title: '文章阅读 · 时雨初风的博客', description: '阅读时雨初风写下的手记。' },
];

function assert(condition, message) { if (!condition) throw new Error(message); }
function makeRootPrefix(route) {
  if (route.page === 'not-found') return siteBase;
  const depth = posix.dirname(route.path).split('/').filter(part => part && part !== '.').length;
  return depth === 0 ? './' : '../'.repeat(depth);
}
function escapeHtml(value) { return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function htmlShell(route) {
  const rp = makeRootPrefix(route);
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN" data-root="' + rp + '">',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '  <meta name="theme-color" content="#f3f2f1" />',
    '  <meta name="description" content="' + escapeHtml(route.description) + '" />',
    '  <meta name="generator" content="React 16 + react-uwp + esbuild" />',
    '  <title>' + escapeHtml(route.title) + '</title>',
    '  <link rel="icon" href="' + rp + 'assets/favicon.ico" />',
    '  <link rel="stylesheet" href="' + rp + 'assets/react/app.css" />',
    '  <style>html{background:#f3f2f1}body{margin:0}.boot-fallback{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#201f1e;font-family:Segoe UI,Microsoft YaHei,sans-serif;font-size:14px}.boot-fallback span{color:#0078d7;font-size:38px}.boot-fallback p{color:#605e5c}</style>',
    '</head>',
    '<body>',
    '  <div id="root" data-page="' + route.page + '"><div class="boot-fallback"><span>✦</span><p>正在点亮 Yusulif Studio…</p></div></div>',
    '  <noscript><div style="padding:32px;text-align:center;color:#201f1e;font-family:Segoe UI,Microsoft YaHei,sans-serif"><h1>需要启用 JavaScript</h1><p>本站的 Fluent 界面由 React 与 react-uwp 在浏览器中渲染，请启用 JavaScript 后再回来呀。</p></div></noscript>',
    ...(route.extraScripts || []).map(script => '  <script defer src="' + rp + script + '"></script>'),
    '  <script defer src="' + rp + 'assets/react/app.js"></script>',
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

const reactOut = join(root, 'assets', 'react');
rmSync(reactOut, { recursive: true, force: true });
mkdirSync(reactOut, { recursive: true });

// 先准备好 HTML 静态壳；esbuild 官方 CLI 继承标准流，在本机与 CI 上都很稳。
for (const route of ROUTES) {
  const file = join(root, route.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, htmlShell(route), 'utf8');
}

const cli = join(root, 'node_modules', 'esbuild', 'bin', 'esbuild');
const args = [
  join(root, 'src/main.jsx'),
  '--bundle',
  '--outdir=' + reactOut,
  '--entry-names=app',
  '--format=iife',
  '--platform=browser',
  '--target=es2018',
  '--legal-comments=eof',
  '--define:process.env.NODE_ENV="' + (debugReact ? 'development' : 'production') + '"',
].concat(debugReact ? [] : ['--minify']).concat([
  '--define:global=window',
  '--log-level=info',
  '--color=true',
]);
if (watch) args.push('--watch');

const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);

if (!watch) {
  assert(existsSync(join(reactOut, 'app.js')), 'esbuild 未生成 app.js');
  assert(existsSync(join(reactOut, 'app.css')), 'esbuild 未生成 app.css');
  // 组装干净的部署目录 dist；site-old 与两个指定旧页只被读取和复制，绝不修改。
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
  for (const route of ROUTES) { mkdirSync(dirname(join(dist, route.path)), { recursive: true }); copyFileSync(join(root, route.path), join(dist, route.path)); }
  // 博客是自带资源的小模块：样式表、图片与 Markdown 文章都属于发布产物。
  for (const runtimeDir of ['pages/blog/assets', 'pages/blog/posts']) {
    cpSync(join(root, runtimeDir), join(dist, runtimeDir), { recursive: true });
  }
  // 吃瓜专页是不经过 React 的轻量静态页：页面、样式、安全笔墨与 PR #27 快照一起原样带进发布目录。
  cpSync(join(root, 'pages/rattle'), join(dist, 'pages/rattle'), { recursive: true });
  for (const legacy of ['pages/legacy/kwy-virus-trainer.html', 'pages/legacy/nfls-virus-trainer-classic.html']) {
    mkdirSync(dirname(join(dist, legacy)), { recursive: true });
    copyFileSync(join(root, legacy), join(dist, legacy));
  }
  for (const meta of ['CNAME', '.nojekyll', 'README.md']) {
    if (existsSync(join(root, meta))) copyFileSync(join(root, meta), join(dist, meta));
  }
  cpSync(join(root, 'site-old'), join(dist, 'site-old'), { recursive: true });
  // 远端仍在维护的更新检查接口与旧站入口：原样带入发布目录，避免合并后丢失上游更新。
  for (const upstreamDir of ['update', 'WebApps', 'yusulifstudio']) {
    if (existsSync(join(root, upstreamDir))) cpSync(join(root, upstreamDir), join(dist, upstreamDir), { recursive: true });
  }
  const total = statSync(join(dist, 'assets/react/app.js')).size + statSync(join(dist, 'assets/react/app.css')).size;
  console.log('已生成 ' + ROUTES.length + ' 个 React 页面；JS + CSS 共 ' + (total / 1024).toFixed(1) + ' KB（minified）。');
  console.log('部署目录：' + relative(root, dist) + '（已包含只读复制的老站备份与两页指定的旧产品页）。');
}