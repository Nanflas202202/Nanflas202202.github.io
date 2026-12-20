import React from 'react';
import { ProgressRing } from 'react-uwp/ProgressRing';
import { Toggle } from 'react-uwp/Toggle';
import { ContentDialog } from 'react-uwp/ContentDialog';
import Glyph from '../components/Icons';
import { SiteHeader } from '../components/Ui';
import { classNames, go, href } from '../lib/site';

const CHARACTERS = [
  { src: 'assets/home/images/char1.webp', name: '星尘蔷薇', note: '把每一缕微光，都写成今天的注脚。' },
  { src: 'assets/home/images/char2.webp', name: '花信微风', note: '在代码与灵感之间，留一小块空白给自己。' },
  { src: 'assets/home/images/char3.webp', name: '夜航星光', note: '夜色很深，但星光和未读的灵感都还亮着。' },
];
const WORKS = [
  { id: 'nvt', title: 'Nanflas Virus Trainer', desc: '守护校园电脑的免费开源安全工具。', logo: 'assets/brand/nfls-virus-trainer-logo.webp', path: 'pages/products/nfls-virus-trainer.html' },
  { id: 'zako', title: 'ZakoCountdown', desc: '有“灵魂”的开源倒数日与纪念日应用。', logo: 'assets/brand/zako-countdown-logo.webp', path: 'pages/products/zako-countdown.html' },
];
const QUICK_LINKS = [
  { title: '回到旧版', icon: 'arrowLeft', path: 'site-old/index.html' },
  { title: '产品列表', icon: 'layers', path: 'pages/products/index.html' },
  { title: '下载中心', icon: 'download', path: 'pages/studio/download-center.html' },
  { title: '博客', icon: 'mail', path: 'pages/blog/index.html' },
  { title: '关于我们', icon: 'people', path: 'pages/legacy/index.html' },
];
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
function pad(value) { return String(value).padStart(2, '0'); }

export default function HomePage() {
  const [now, setNow] = React.useState(() => new Date());
  const [charIndex, setCharIndex] = React.useState(0);
  const [autoCycle, setAutoCycle] = React.useState(true);
  const [splashVisible, setSplashVisible] = React.useState(true);
  const [splashLeaving, setSplashLeaving] = React.useState(false);
  const [copyrightOpen, setCopyrightOpen] = React.useState(false);
  React.useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  React.useEffect(() => { const fade = window.setTimeout(() => setSplashLeaving(true), 850); const hide = window.setTimeout(() => setSplashVisible(false), 1250); return () => { window.clearTimeout(fade); window.clearTimeout(hide); }; }, []);
  React.useEffect(() => {
    if (!autoCycle) return undefined;
    const timer = window.setInterval(() => setCharIndex(index => (index + 1) % CHARACTERS.length), 6000);
    return () => window.clearInterval(timer);
  }, [autoCycle]);
  const switchCharacter = step => setCharIndex(index => (index + step + CHARACTERS.length) % CHARACTERS.length);
  const dateLabel = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
  const character = CHARACTERS[charIndex];
  return (
    <div className='app-shell home-page uwp-home-app home-classic'>
      {splashVisible && (
        <div className={classNames('splash-screen', splashLeaving && 'is-leaving')} role='status' aria-label='正在启动 Yusulif Studio'>
          <div className='splash-screen__content'><img className='splash-screen__logo' src={href('assets/brand/yusulif-studio-logo.webp')} alt='Yusulif Studio' /><ProgressRing size={36} dotsNumber={6} speed={1600} style={{ marginTop: 24 }} /><small>正在启动工作区…</small></div>
        </div>
      )}
      <SiteHeader active='home' />
      <main className='home-stage'>
        <section className='home-left'>
          <div className='home-masthead'>
            <a className='home-brand' href={href('index.html')} aria-label='Yusulif Studio 首页'><img className='home-brand__logo' src={href('assets/brand/yusulif-studio-logo.webp')} alt='Yusulif Studio · Beyond Exception, Innovation Ignites' /></a>
            <div className='home-clock' aria-label={dateLabel + ' ' + WEEKDAYS[now.getDay()] + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())}>
              <div className='home-clock__date'><span>{dateLabel}</span><span>{WEEKDAYS[now.getDay()]}</span></div>
              <div className='home-clock__time'>{pad(now.getHours())}:{pad(now.getMinutes())}<span>{pad(now.getSeconds())}</span></div>
            </div>
          </div>

          <div className='home-projects'>
            {WORKS.map(work => (
              <a className='home-project' href={href(work.path)} key={work.id}>
                <span className='home-project__logo'><img src={href(work.logo)} alt={work.title + ' Logo'} /></span>
                <span className='home-project__copy'><strong>{work.title}</strong><span>{work.desc}</span></span>
                <Glyph name='chevron' size={18} />
              </a>
            ))}
          </div>

          <nav className='home-quick' aria-label='快捷入口'>
            {QUICK_LINKS.map(item => <a key={item.path} href={href(item.path)}><Glyph name={item.icon} size={19} /><span>{item.title}</span></a>)}
          </nav>

          <div className='home-bottom'>
            <span className='home-bottom__copyright'>© 2022–2026 Yusulif Studio</span>
          </div>
        </section>

        <aside className='home-character'>
          <img key={character.src} className='home-portrait__image' src={href(character.src)} alt={character.name + '立绘'} draggable='false' onClick={() => switchCharacter(1)} onContextMenu={event => { event.preventDefault(); setCopyrightOpen(true); }} />
          <div className='home-character__controls'>
            <button type='button' className='round-btn' onClick={() => switchCharacter(-1)} aria-label='上一幅立绘'><Glyph name='arrowLeft' size={16} /></button>
            <div className='portrait-dots' aria-label='立绘列表'>{CHARACTERS.map((item, index) => <button type='button' key={item.src} aria-label={'切换到' + item.name} aria-pressed={charIndex === index} className={charIndex === index ? 'is-active' : ''} onClick={() => setCharIndex(index)} />)}</div>
            <button type='button' className='round-btn' onClick={() => switchCharacter(1)} aria-label='下一幅立绘'><Glyph name='arrow' size={16} /></button>
            <span className='home-character__sep' />
            <Toggle defaultToggled={autoCycle} onToggle={value => setAutoCycle(Boolean(value))} label='自动切换' size={18} />
          </div>
        </aside>
      </main>

      <ContentDialog className='copyright-dialog' defaultShow={copyrightOpen} title='版权与致谢' contentNode={(<div className='copyright-dialog__content'><p>版权所有 © Yusulif Studio。本站内容谢绝未经授权的二改，欢迎带着链接分享呀。</p><p>立绘来源：Pixiv 作品 <strong>119790605</strong>、<strong>88522626</strong>；背景来源：<strong>136760061</strong>。感谢每一位创作者让这些画面闪耀。</p></div>)} primaryButtonText='知道啦' secondaryButtonText={null} onCloseDialog={() => setCopyrightOpen(false)} primaryButtonAction={() => setCopyrightOpen(false)} />
    </div>
  );
}