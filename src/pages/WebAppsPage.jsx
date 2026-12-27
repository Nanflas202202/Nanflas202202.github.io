import React from 'react';
import Glyph from '../components/Icons';
import { UButton, SiteHeader, Tag } from '../components/Ui';
import { href, openExternal } from '../lib/site';

const APPS = [
  { id: 'xjznote', name: 'XJZNote 便签本', kicker: 'WEB APP · 轻量便签', icon: 'edit', status: '可在浏览器使用', tone: 'cyan', desc: '一款简洁的本地便签网页应用，打开就能记录临时想法与课堂备忘。', path: 'site-old/WebApps/XJZNote.html', source: '随仓库保留的网页应用' },
  { id: 'rydirect', name: 'Rydirect', kicker: 'WEB APP · 网页跳转', icon: 'arrow', status: '可在浏览器使用', tone: 'amber', desc: '终极网页跳转生成器，支持高级编码、短链接、密码保护与文件隐写。', path: 'site-old/WebApps/Rydirect.html', source: '随仓库保留的网页应用' },
  { id: 'rattle', name: 'Rattle PR #27 · 吃瓜专线', kicker: 'INDEPENDENT APP · PR 快照', icon: 'chat', status: 'React-UWP 独立页面', tone: 'mint', desc: 'anthropics/rattle PR #27「No Thanks」的阅读快照：一页看完作者原文、讨论、审查与行内批注，并可进入完整互动版。', path: 'pages/rattle/index.html', source: '新增的 PR #27 代理阅读页' },
];

export default function WebAppsPage() {
  return <div className='app-shell webapps-page'><SiteHeader active='webapps' /><main className='webapps-main'>
    <header className='webapps-head'><span className='webapps-head__icon'><Glyph name='apps' size={27} /></span><div><h1>WebApps</h1><p>随仓库收藏的轻量网页应用，以及新增的 Rattle PR #27 独立阅读页。</p></div></header>
    <div className='webapps-grid'>{APPS.map(app => <article className='webapps-card glass-card' key={app.id}>
      <div className='webapps-card__top'><span className='webapps-card__icon'><Glyph name={app.icon} size={28} /></span><Tag tone={app.tone}>{app.status}</Tag></div>
      <small>{app.kicker}</small><h2>{app.name}</h2><p>{app.desc}</p>
      <footer><span>{app.source}</span><div className='action-row'>{app.id === 'rattle' && <UButton tone='secondary' onClick={() => openExternal(href('pages/rattle/legacy.html'))}>完整互动版</UButton>}<UButton onClick={() => window.open(href(app.path), '_blank', 'noopener,noreferrer')}>打开应用 <Glyph name='external' size={15} /></UButton></div></footer>
    </article>)}</div>
  </main></div>;
}
