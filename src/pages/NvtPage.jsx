import React from 'react';
import { Toggle } from 'react-uwp/Toggle';
import Glyph from '../components/Icons';
import { UButton, ButtonLink, SiteHeader, SiteFooter, Eyebrow, Tag } from '../components/Ui';
import { RELEASES, go, href, openExternal } from '../lib/site';

const FEATURES = [
  { icon: 'bolt', no: '01', title: '原生性能', tone: 'cyan', text: '基于 PySide6 构建，充分利用系统原生组件，带来轻快、流畅、低资源占用的使用体验。' },
  { icon: 'feather', no: '02', title: '精美设计', tone: 'violet', text: '严格遵循 KISS 规范，每一个像素都精心打磨，为您提供一个赏心悦目的工作界面。' },
  { icon: 'code', no: '03', title: '开放透明', tone: 'mint', text: '我们坚信开源的力量。软件完全免费且代码公开，您可以审查、修改并参与到我们的开发中来。' },
];

const CODE = [
  'import sys',
  'from PySide6.QtWidgets import (',
  '    QApplication, QMainWindow, QPushButton',
  ')',
  '',
  'class MainWindow(QMainWindow):',
  '    def __init__(self):',
  '        super().__init__()',
  '        self.setWindowTitle("NVT Alpha 8")',
  '        button = QPushButton("Welcome to the world of NC2S!")',
  '        button.setCheckable(True)',
  '        self.setCentralWidget(button)',
  '',
  'app = QApplication(sys.argv)',
  'window = MainWindow()',
  'window.show()',
  'app.exec()',
];

const TOKEN = /(\b(?:import|from|class|def|super|self|return|if|else|None|True|False)\b|"[^"]*"|'[^']*'|\b(?:QApplication|QMainWindow|QPushButton|MainWindow)\b|\b\d+\b)/g;
function highlight(line) {
  if (line.trim().startsWith('#')) return <span className="tok-comment">{line}</span>;
  const bits = line.split(TOKEN).filter(value => value !== undefined && value !== '');
  return bits.map((value, index) => {
    if (/^\s*(?:import|from|class|def|super|self|return|if|else|None|True|False)\s*$/.test(value) && /^(?:import|from|class|def|super|self|return|if|else|None|True|False)$/.test(value.trim())) return <span key={index} className="tok-keyword">{value}</span>;
    if (/^["']/.test(value)) return <span key={index} className="tok-string">{value}</span>;
    if (/^(?:QApplication|QMainWindow|QPushButton|MainWindow)$/.test(value)) return <span key={index} className="tok-class">{value}</span>;
    if (/^\d+$/.test(value)) return <span key={index} className="tok-number">{value}</span>;
    return <React.Fragment key={index}>{value}</React.Fragment>;
  });
}

function scrollTo(id) {
  const el = document.getElementById(id);
  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export default function NvtPage() {
  const [guardOn, setGuardOn] = React.useState(true);
  return (
    <div className="app-shell nvt-page">
      <SiteHeader active="nvt" />
      <main>
        <section className="product-hero nvt-hero">
          <div className="product-glow product-glow--a" aria-hidden="true" />
          <div className="product-glow product-glow--b" aria-hidden="true" />
          <div className="product-hero__copy">
            <Eyebrow>NANFLAS VIRUS TRAINER · ALPHA 8</Eyebrow>
            <div className="product-title-row">
              <div>
                <img className="product-logo product-logo--nvt" src={href('assets/brand/nfls-virus-trainer-logo.webp')} alt="Nanflas Virus Trainer · Alpha" />
                <h1>一个纯粹、免费、<br /><span className="text-gradient">开源的安全工具</span></h1>
              </div>
            </div>
            <p className="product-hero__lead">由纯 Python 匠心打造，为解决您——南夫拉斯联邦的人民的 U 盘中毒而生。我们相信，强大的功能可以与简洁的设计完美共存。</p>
            <div className="tag-row product-tags">
              <Tag tone="cyan">OPEN SOURCE</Tag><Tag tone="cyan">PYTHON + PYSIDE6</Tag><Tag tone="neutral">WINDOWS 8+</Tag>
            </div>
            <div className="action-row">
              <UButton onClick={() => openExternal(RELEASES.nvt)}>免费下载最新版 <Glyph name="download" size={17} /></UButton>
              <UButton tone="secondary" onClick={() => go('pages/studio/changelog.html')}>查看更新日志</UButton>
              <ButtonLink to={RELEASES.nvtRepo} external tone="ghost" icon="github">GitHub 仓库</ButtonLink>
            </div>
            <p className="product-requirement"><Glyph name="check" size={16} /> 需要 Windows 8 或更新版本 <span>（Windows 7 正在适配中）</span></p>
          </div>

          <div className="nvt-console glass-card">
            <div className="console-bar"><span className="console-dots"><i /><i /><i /></span><span className="console-title">Nanflas Virus Trainer — MainWindow</span><Tag tone="cyan">ALPHA 8</Tag></div>
            <div className="nvt-console__body">
              <div className={guardOn ? 'shield-stage is-on' : 'shield-stage'}>
                <div className="shield-orbit shield-orbit--outer"><i /><i /><i /><i /></div>
                <div className="shield-orbit shield-orbit--inner" />
                <div className="shield-core"><img src={href('assets/brand/nfls-virus-trainer-logo.webp')} alt="Nanflas Virus Trainer Logo" /></div>
              </div>
              <div className="console-status">
                <span className="console-status__eyebrow">PROTECTION PREVIEW</span>
                <h2>{guardOn ? '防护就绪' : '预览已暂停'}</h2>
                <p>{guardOn ? '原生组件 · 轻快流畅 · 开源透明' : '随时可以重新打开这段界面预览。'}</p>
                <div className="console-toggle"><Toggle defaultToggled={guardOn} onToggle={setGuardOn} size={22} label="实时防护预览" /><span>{guardOn ? 'ON' : 'OFF'}</span></div>
              </div>
              <div className="console-stats">
                <div><span>语言</span><strong>Python</strong></div>
                <div><span>界面</span><strong>PySide6</strong></div>
                <div><span>价格</span><strong>Free</strong></div>
              </div>
            </div>
            <div className="console-line"><span>›</span> welcome to the world of NC2S!<i className="console-caret" /></div>
          </div>
        </section>

        <div className="proof-strip">
          <div><Glyph name="shield" size={19} /><span><strong>100%</strong> 免费开放</span></div>
          <div><Glyph name="code" size={19} /><span><strong>Open Source</strong> 代码公开</span></div>
          <div><Glyph name="bolt" size={19} /><span><strong>Native</strong> 原生性能</span></div>
          <div><Glyph name="feather" size={19} /><span><strong>KISS</strong> 简洁而强大</span></div>
        </div>

        <section className="section-wrap" id="features">
          <div className="section-heading section-heading--center">
            <div><Eyebrow>DESIGNED FOR EFFICIENCY</Eyebrow><h2>为效率而设计</h2><p>把安全做进每一个流畅的细节里，也把选择权交还给每一位使用者。</p></div>
          </div>
          <div className="feature-grid feature-grid--three">
            {FEATURES.map(item => (
              <article className={'feature-tile feature-tile--' + item.tone} key={item.title}>
                <span className="feature-tile__number">{item.no}</span>
                <span className="feature-tile__icon"><Glyph name={item.icon} size={27} /></span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-wrap nvt-opensource" id="opensource">
          <div className="nvt-opensource__copy">
            <Eyebrow>BUILT FOR MAKERS</Eyebrow>
            <h2>为开发者与极客打造</h2>
            <p className="nvt-opensource__lead">我们和您一样，热爱编写简洁而强大的代码。</p>
            <h3><span>01</span> 由 Python 强力驱动</h3>
            <p>我们选择 Python 是因为它无与伦比的开发效率和庞大的生态系统。借助 PySide6（Qt for Python），我们得以将 Python 的灵活性与 Qt 的高性能界面结合起来。</p>
            <p>欢迎访问我们的 GitHub 仓库，查看源码，提交您的 Issue 或 Pull Request。让我们一起把它变得更好！</p>
            <div className="action-row">
              <ButtonLink to={RELEASES.nvtRepo} external tone="secondary" icon="github">查看源码 &amp; 贡献</ButtonLink>
              <ButtonLink to={RELEASES.nvtRepo + '/issues'} external tone="ghost" icon="bell">提交 Bug</ButtonLink>
            </div>
          </div>
          <div className="code-window glass-card">
            <div className="code-window__bar"><span><i /><i /><i /></span><span>main_window.py</span><Tag tone="cyan">PYTHON</Tag></div>
            <pre className="code-window__code"><code>{CODE.map((line, index) => <span className="code-line" key={index}><em>{String(index + 1).padStart(2, '0')}</em><span>{line ? highlight(line) : ' '}</span></span>)}</code></pre>
            <div className="code-window__foot"><span><Glyph name="check" size={15} /> PySide6 · Qt for Python</span><span>tab-size: 4</span></div>
          </div>
        </section>

        <section className="section-wrap nvt-cta" id="cta">
          <div className="cta-panel glass-card">
            <div className="cta-panel__glow" aria-hidden="true" />
            <div>
              <Eyebrow>READY WHEN YOU ARE</Eyebrow>
              <h2>准备好开始了吗？</h2>
              <p>立即下载，体验这款为 Windows 精心打造的开源工具。无需安装，即下即用。</p>
              <span className="cta-caption"><Glyph name="check" size={15} /> 支持在线自动更新，时刻保持最佳体验</span>
            </div>
            <div className="cta-panel__actions">
              <UButton onClick={() => openExternal(RELEASES.nvt)}>免费下载最新版 <Glyph name="download" size={18} /></UButton>
              <UButton tone="secondary" onClick={() => go('pages/studio/download-center.html')}>前往下载中心</UButton>
            </div>
          </div>
          <p className="cta-note">下载将前往 GitHub 上的 OpenNVT Releases · 遇到问题？<a href="mailto:feedback@elysianrealm.xyz">联系我们</a> · <a href={href('pages/studio/privacy-policy.pdf')} target="_blank" rel="noopener noreferrer">隐私政策</a></p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}