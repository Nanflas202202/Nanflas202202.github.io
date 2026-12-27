import React from 'react';
import ReactDOM from 'react-dom';
import { Theme, getTheme } from 'react-uwp/Theme';
import HomePage from './pages/HomePage';
import NvtPage from './pages/NvtPage';
import ZakoPage from './pages/ZakoPage';
import DownloadPage from './pages/DownloadPage';
import ProductsPage from './pages/ProductsPage';
import WebAppsPage from './pages/WebAppsPage';
import RattlePage from './pages/RattlePage';
import ChangelogPage from './pages/ChangelogPage';
import HistoryPage from './pages/HistoryPage';
import AboutPage from './pages/AboutPage';
import { BlogIndexPage, BlogPostPage } from './pages/BlogPages';
import NotFoundPage from './pages/NotFoundPage';
import { href } from './lib/site';
import { pickBlogBackground } from './data/blog';
import { AcrylicThemeBridge } from './components/Acrylic';
import './styles/main.css';

// 每一间房间都有自己的主色，但都住在同一个 react-uwp 主题里。
const ACCENT = '#0078D7';
const PAGES = {
  home: { accent: ACCENT, Component: HomePage },
  nvt: { accent: ACCENT, Component: NvtPage },
  zako: { accent: ACCENT, Component: ZakoPage },
  products: { accent: ACCENT, Component: ProductsPage },
  webapps: { accent: ACCENT, Component: WebAppsPage },
  rattle: { accent: ACCENT, Component: RattlePage },
  download: { accent: ACCENT, Component: DownloadPage },
  changelog: { accent: ACCENT, Component: ChangelogPage },
  history: { accent: ACCENT, Component: HistoryPage },
  about: { accent: ACCENT, Component: AboutPage },
  'blog-index': { accent: ACCENT, Component: BlogIndexPage },
  'blog-post': { accent: ACCENT, Component: BlogPostPage },
  'not-found': { accent: ACCENT, Component: NotFoundPage },
};

class LittleStarBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { if (window.console && window.console.error) window.console.error('UWP view error:', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, color: '#201f1e', fontFamily: 'Segoe UI, Microsoft YaHei, sans-serif', textAlign: 'center', background: '#f3f2f1' }}>
        <div><div style={{ fontSize: 38, marginBottom: 10, color: '#0078D7' }}>✦</div><h1>页面正在整理星尘</h1><p style={{ color: '#605e5c' }}>界面遇到了一点小状况，刷新一下或返回首页再试试吧。</p><a href={href('index.html')} style={{ color: '#0078D7' }}>返回 Yusulif Studio 首页</a></div>
      </div>
    );
  }
}

function MountainView() {
  const mount = document.getElementById('root');
  const pageId = (mount && mount.dataset.page) || 'home';
  const config = PAGES[pageId] || PAGES['not-found'];
  const { accent, Component } = config;
  // 壁纸与 Acrylic 材质都交给 react-uwp Theme 自己生成；forceGenerateAcrylicTextures 让各浏览器都拿到相同的亚克力图层。
  // 博客沿用旧站的随机背景体验：每次打开在五张原图优化版里随机选一张，桌面与蓝色 Acrylic 导航都从它取色。
  const isBlog = pageId === 'blog-index' || pageId === 'blog-post';
  const wallpaperPath = isBlog ? pickBlogBackground() : 'assets/home/images/bg.jpg';
  const wallpaper = new URL(href(wallpaperPath), window.location.href).href;
  if (isBlog) document.documentElement.style.setProperty('--blog-background', 'url("' + wallpaper + '")');
  const theme = getTheme({ themeName: 'light', accent, useFluentDesign: true, desktopBackgroundImage: wallpaper, acrylicConfig: { blurSize: 24 } });
  return (
    <LittleStarBoundary>
      <Theme theme={theme} className="app-theme" style={{ '--accent': accent, minHeight: '100vh' }} enableCDN={false} desktopBackgroundConfig={{ enableRender: true, renderToScreen: true }} forceGenerateAcrylicTextures={false} enableNoiseTexture={false}>
        <AcrylicThemeBridge><Component /></AcrylicThemeBridge>
      </Theme>
    </LittleStarBoundary>
  );
}

document.documentElement.classList.add('js-ready');
ReactDOM.render(<MountainView />, document.getElementById('root'));