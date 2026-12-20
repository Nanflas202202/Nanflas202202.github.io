import React from 'react';
import { ProgressRing } from 'react-uwp/ProgressRing';
import Glyph from '../components/Icons';
import { UButton, ButtonLink, Eyebrow, SiteHeader } from '../components/Ui';
import { href, go } from '../lib/site';

export default function NotFoundPage() {
  const [booting, setBooting] = React.useState(true);
  const [path, setPath] = React.useState('/');
  React.useEffect(() => {
    setPath(window.location.pathname + window.location.search);
    const timer = window.setTimeout(() => setBooting(false), 900);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="app-shell notfound-page">
      <SiteHeader active="not-found" />
      <div className="notfound-stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
      <div className="notfound-glow" aria-hidden="true" />
      <main className="notfound-main">
        <a className="site-brand notfound-brand" href={href('index.html')} aria-label='返回 Yusulif Studio 首页'><img className="site-logo" src={href('assets/brand/yusulif-studio-logo.webp')} alt="Yusulif Studio · Beyond Exception, Innovation Ignites" /></a>
        {booting ? (
          <div className="notfound-boot" role="status" aria-live="polite"><div className="notfound-radar"><ProgressRing size={74} dotsNumber={6} speed={1700} /><Glyph name="sparkles" size={28} /></div><strong>正在重新校准航道…</strong><span>Looking for the page you requested</span><code>NF-404 / SIGNAL SEARCH</code></div>
        ) : (
          <section className="notfound-card glass-card">
            <div className="notfound-code" aria-label="404">4<span><Glyph name="sparkles" size={70} strokeWidth={1.25} /></span>4</div>
            <Eyebrow>REQUESTED NODE UNREACHABLE</Eyebrow>
            <h1>目标页面不存在 · 已偏离航线</h1>
            <p>这枚星尘好像飘到了别的轨道。页面可能已被移走、改名，或者它正躲在一个暂时找不到的角落。</p>
            <div className="notfound-path"><span>请求的足迹</span><code>{path}</code></div>
            <div className="notfound-error"><Glyph name="sparkles" size={21} /><div><strong>ERROR CODE : NF-404</strong><p>This target page does not exist on the Yusulif Studio server.<br />It may have been removed, renamed, or is temporarily unavailable.</p></div></div>
            <div className="action-row notfound-actions"><UButton onClick={() => go('index.html')}><Glyph name="home" size={17} />返回主页</UButton><UButton tone="secondary" onClick={() => window.history.back()}>返回上一页</UButton><UButton tone="ghost" onClick={() => go('pages/studio/download-center.html')}>下载中心</UButton></div>
          </section>
        )}
        <footer className="notfound-footer"><span>© 2026 Yusulif Studio</span><span>别担心，迷路也是探索的一部分。</span></footer>
      </main>
    </div>
  );
}