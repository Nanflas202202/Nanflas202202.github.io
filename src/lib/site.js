// 小星尘导航：所有站内地址都从页面自身的根前缀出发，部署到子路径也能找到彼此。
export const RELEASES = {
  nvt: 'https://github.com/Nanflas202202/OpenNVT/releases',
  zako: 'https://github.com/Nanflas202202/ZakoCountdown/releases',
  nvtRepo: 'https://github.com/Nanflas202202/OpenNVT',
  zakoRepo: 'https://github.com/Nanflas202202/ZakoCountdown',
};

export function siteRoot() {
  return document.documentElement.getAttribute('data-root') || './';
}

export function href(path = '') {
  return siteRoot() + String(path).replace(/^\/+/, '');
}

export function go(path) {
  window.location.href = href(path);
}

export function openExternal(url) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}

export const NAV_ITEMS = [
  { id: 'home', label: '首页', path: 'index.html', icon: 'home' },
  {
    id: 'products', label: '产品列表', path: 'pages/products/index.html', icon: 'layers',
    children: [
      { id: 'nvt', label: 'Nanflas Virus Trainer', icon: 'shield', logo: 'assets/brand/nfls-virus-trainer-logo.webp', railLogo: 'assets/brand/nvt-mark.webp', path: 'pages/products/nfls-virus-trainer.html', children: [
        { id: 'nvt-overview', label: '产品概览', path: 'pages/products/nfls-virus-trainer.html' },
        { id: 'nvt-features', label: '功能特性', path: 'pages/products/nfls-virus-trainer.html#features' },
        { id: 'nvt-changelog', label: '更新日志', path: 'pages/studio/changelog.html' },
        { id: 'nvt-download', label: '官方下载', path: RELEASES.nvt, external: true },
      ] },
      { id: 'zako', label: 'ZakoCountdown', icon: 'hourglass', logo: 'assets/brand/zako-countdown-logo.webp', railLogo: 'assets/brand/zako-notify.webp', path: 'pages/products/zako-countdown.html', children: [
        { id: 'zako-overview', label: '产品概览', path: 'pages/products/zako-countdown.html' },
        { id: 'zako-preview', label: '界面预览', path: 'pages/products/zako-countdown.html#preview' },
        { id: 'zako-features', label: '功能特色', path: 'pages/products/zako-countdown.html#features' },
        { id: 'zako-download', label: '官方下载', path: RELEASES.zako, external: true },
      ] },
      { id: 'webapps', label: 'WebApps', folder: true, icon: 'apps', path: 'pages/webapps/index.html', children: [
        { id: 'xjznote', label: 'XJZNote 便签本', icon: 'edit', path: 'site-old/WebApps/XJZNote.html' },
        { id: 'rydirect', label: 'Rydirect', icon: 'arrow', path: 'site-old/WebApps/Rydirect.html' },
        { id: 'rattle', label: 'Rattle PR #27 · 吃瓜专线', icon: 'chat', path: 'pages/rattle/index.html' },
      ] },
      { id: 'history', label: '历史项目档案', direct: true, icon: 'book', path: 'pages/studio/history.html' },
    ],
  },
  { id: 'download', label: '下载中心', path: 'pages/studio/download-center.html', icon: 'download' },
  { id: 'blog', label: '博客', path: 'pages/blog/index.html', icon: 'book' },
  { id: 'about', label: '关于我们', path: 'pages/legacy/index.html', icon: 'sparkles' },
];