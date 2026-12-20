import React from 'react';
import { Slider } from 'react-uwp/Slider';
import { Toggle } from 'react-uwp/Toggle';
import Glyph from '../components/Icons';
import { UButton, ButtonLink, SiteHeader, SiteFooter, Eyebrow, Tag } from '../components/Ui';
import { RELEASES, classNames, href, openExternal } from '../lib/site';

const FEATURES = [
  {
    id: 'remind', no: '01', icon: 'bell', tone: 'pink', title: '业界领先的主动式提醒系统', tagline: '# 不止被动查看，更能主动提醒',
    summary: '你不需要时刻记着打开 APP，ZakoCountdown 会在关键时刻主动找到你，用最醒目的方式提醒你。',
    bullets: [
      { title: '【独家】开屏弹窗提醒', text: '设置“重点日程”后，打开指定应用（如游戏、社交软件）时，全屏沉浸式倒计时界面优雅浮现，强制提醒，绝不错过！' },
      { title: '常驻通知面板', text: '通知栏创建不可划掉的“信息面板”，实时显示多个重要日程，无需解锁一目了然。' },
      { title: '智能定时提醒', text: '自定义在日程到达前（如 1 天、1 周）发送标准通知。' },
    ],
    note: 'NOTE：智能兼容 MIUI、HyperOS、ColorOS 等系统。部分国产 ROM 需开启“允许后台弹窗”及无障碍模式。常驻通知在 MIUI / HyperOS 上可能需更改为“经典通知样式”。',
  },
  {
    id: 'theme', no: '02', icon: 'palette', tone: 'violet', title: '极致个性化，打造你的专属风格', tagline: '# 千人千面，你的倒数日，你做主',
    summary: '拒绝千篇一律。从整体主题到单个卡片，ZakoCountdown 的每一个像素都由你定义。',
    bullets: [
      { title: '三代主题系统', text: '内置 Material Design 1（怀旧）、2（经典）、3（现代）三套设计语言。', status: 'MD1 暂不可用' },
      { title: 'Monet 动态取色', text: '（Android 12+）UI 自动从壁纸提取颜色，完美融入系统。', status: 'Dev 中' },
      { title: '全局强调色 & 主页背景', text: '内置多种预设色，或从相册选择图片作为背景。' },
      { title: '卡片级自定义', text: '独立设置单个日程卡片的背景色与透明度。' },
    ],
  },
  {
    id: 'precision', no: '03', icon: 'clock', tone: 'cyan', title: '精准到秒，掌控每一刻', tagline: '# time_t precision = HIGH;',
    summary: '无论是期待未来的激动，还是回味过往的温馨，ZakoCountdown 都能为你精确呈现。',
    bullets: [
      { title: '双向计时', text: '支持未来的倒数日（Countdown）和过去的纪念日（Anniversary）。' },
      { title: '三档精度切换', text: '简洁模式：仅显示核心“总天数”。详细模式：天:时:分:秒，感受时间流逝。完整模式：年:月:周:天，适用于超长期规划。' },
    ],
  },
  {
    id: 'widget', no: '04', icon: 'grid', tone: 'amber', title: '桌面微件，信息一瞥即得', tagline: '# Widget Connect();',
    summary: '将最重要的倒数日直接“钉”在桌面上，让期待感时刻伴随。',
    bullets: [
      { title: '高度可配置 & 一键添加', text: 'APP 内长按日程即可快速添加对应微件。' },
      { title: '低功耗动态更新', text: 'WorkManager 后台驱动，准时刷新且省电。' },
      { title: '个性化背景', text: '支持半透明等设置。', status: '主题色 Bug 修复中，自定义图片待实现' },
      { title: '快捷交互', text: '点击微件直达 APP 相关设置页。' },
    ],
  },
];

const MODES = [
  { id: 'simple', label: '简洁' },
  { id: 'detail', label: '详细' },
  { id: 'full', label: '完整' },
];
function pad(value) { return String(value).padStart(2, '0'); }

function FeatureVisual({ id, mode, days, clock }) {
  if (id === 'remind') {
    return (
      <div className="zako-mock zako-mock--remind" aria-hidden="true">
        <div className="zako-notification zako-notification--main">
          <span className="zako-notification__icon"><Glyph name="bell" size={24} /></span>
          <div><small>重点日程 · 开屏提醒</small><strong>距离期待的那一天</strong><div className="zako-mini-count"><b>12</b><span>天</span><i>08 : 45 : 33</i></div></div>
        </div>
        <div className="zako-notification zako-notification--strip"><Glyph name="bell" size={17} /><span>ZakoCountdown · 常驻通知面板</span><b>2 个日程</b></div>
        <div className="zako-notification zako-notification--small"><span className="zako-ping" /><div><strong>智能定时提醒</strong><small>提前 1 周轻轻敲敲你</small></div></div>
      </div>
    );
  }
  if (id === 'theme') {
    return (
      <div className="zako-mock zako-mock--theme" aria-hidden="true">
        <div className="theme-swatch theme-swatch--one"><span>MD1</span><strong>怀旧</strong><small>暂不可用</small></div>
        <div className="theme-swatch theme-swatch--two"><span>MD2</span><strong>经典</strong><small>Material Design</small></div>
        <div className="theme-swatch theme-swatch--three"><span>MD3</span><strong>现代</strong><small>Material You</small></div>
        <div className="theme-palette"><i /><i /><i /><i /><i /><i /><span>Monet · 从壁纸取色</span></div>
      </div>
    );
  }
  if (id === 'precision') {
    let display;
    if (mode === 'simple') display = <><b>{days}</b><span> DAYS</span></>;
    else {
      const rem = Math.max(0, new Date(clock.getTime() + days * 86400000) - clock);
      const d = Math.floor(rem / 86400000), h = Math.floor(rem / 3600000) % 24, m = Math.floor(rem / 60000) % 60, s = Math.floor(rem / 1000) % 60;
      if (mode === 'detail') display = <><b>{pad(d)}</b><span> 天 </span><b>{pad(h)}:{pad(m)}:{pad(s)}</b></>;
      else { const y = Math.floor(d / 365), mo = Math.floor((d % 365) / 30), w = Math.floor(((d % 365) % 30) / 7), dd = ((d % 365) % 30) % 7; display = <><b>{y}<small>年</small> {mo}<small>月</small> {w}<small>周</small> {dd}<small>天</small></b></>; }
    }
    return (
      <div className="zako-mock zako-mock--precision" aria-hidden="true">
        <div className="zako-dial"><span className="zako-dial__ring" /><span className="zako-dial__glow" /><small>COUNTDOWN / PREVIEW</small><div className="zako-dial__value">{display}</div><span className="zako-dial__mode">精度模式 · {MODES.find(item => item.id === mode).label}</span></div>
      </div>
    );
  }
  return (
    <div className="zako-mock zako-mock--widget" aria-hidden="true">
      <div className="widget-tile widget-tile--wide"><small>距离 · 期待的日子</small><strong>12 <span>天</span></strong><div className="widget-progress"><i /></div><span>还有 288 小时</span></div>
      <div className="widget-tile widget-tile--square"><span className="widget-flower"><Glyph name="sparkles" size={27} /></span><strong>星期五</strong><small>Good things ahead.</small></div>
      <div className="widget-tile widget-tile--pill"><span className="zako-ping" /><div><small>日程提醒</small><strong>别错过今天的星光</strong></div></div>
      <div className="widget-tile widget-tile--mini"><span>周年纪念</span><strong>365</strong><small>DAYS TOGETHER</small></div>
    </div>
  );
}

export default function ZakoPage() {
  const [days, setDays] = React.useState(30);
  const [mode, setMode] = React.useState('detail');
  const [previewLight, setPreviewLight] = React.useState(true);
  const [clock, setClock] = React.useState(() => new Date());
  React.useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  const target = new Date(clock.getTime() + days * 86400000);
  const targetLabel = (target.getMonth() + 1) + ' 月 ' + target.getDate() + ' 日';

  return (
    <div className="app-shell zako-page">
      <SiteHeader active="zako" />
      <main>
        <section className="product-hero zako-hero">
          <div className="product-glow product-glow--a" aria-hidden="true" />
          <div className="product-glow product-glow--b" aria-hidden="true" />
          <div className="product-hero__copy">
            <Eyebrow>ZAKOCOUNTDOWN · YOUR WORST TIMEKEEPER</Eyebrow>
            <div className="zako-wordmark"><img className="product-logo product-logo--zako" src={href('assets/brand/zako-countdown-logo.webp')} alt="ZakoCountdown · time_manager --worst / sudo apt install calendar" /></div>
            <h1>把每一个值得期待的<br />日子，<span className="text-gradient">装进掌心里。</span></h1>
            <p className="product-hero__lead">ZakoCountdown，一款拥有“灵魂”的倒数日应用。从独一无二的全屏弹窗提醒，到随心所欲的桌面微件，再到极致个性化的主题系统，我们用最强大的功能，守护你生命中每一个不容错过的瞬间。</p>
            <div className="action-row">
              <UButton onClick={() => openExternal(RELEASES.zako)}>立即下载 <Glyph name="download" size={17} /></UButton>
              <ButtonLink to={RELEASES.zakoRepo} external tone="secondary" icon="github">git clone ./source</ButtonLink>
            </div>
            <div className="zako-terminal-line"><span>time_manager</span> --worst / sudo apt install calendar</div>
          </div>

          <div id="preview" className={classNames('zako-preview glass-card', previewLight && 'is-light')}>
            <div className="zako-preview__head">
              <div><small>LIVE COMPONENT PREVIEW</small><h2>倒计时预览</h2></div>
              <Toggle defaultToggled={previewLight} onToggle={setPreviewLight} label="浅色主题" size={21} />
            </div>
            <div className="zako-preview__days"><span>距离目标日</span><strong>{days}<small>天</small></strong><span>{targetLabel} · 还有无限期待</span></div>
            <div className="zako-preview__modes" role="group" aria-label="预览显示精度">
              {MODES.map(item => <UButton key={item.id} tone={mode === item.id ? 'accent' : 'ghost'} onClick={() => setMode(item.id)} aria-pressed={mode === item.id}>{item.label}</UButton>)}
            </div>
            <div className="zako-preview__control">
              <Slider width="100%" height={52} minValue={1} maxValue={365} initValue={days} unit=" 天" label="拖动选择期待的日子" showValueInfo onChangeValue={value => setDays(Math.max(1, Math.round(value || 1)))} />
            </div>
            <div className="zako-preview__display" aria-live="polite"><FeatureVisual id="precision" mode={mode} days={days} clock={clock} /></div>
            <p className="zako-preview__hint"><Glyph name="sparkles" size={15} /> 拖动滑杆、切换精度或浅色主题，感受一下 Zako 的界面语言吧。</p>
          </div>
        </section>

        <div className="proof-strip proof-strip--pink">
          <div><Glyph name="bell" size={19} /><span><strong>主动提醒</strong> 不错过重要时刻</span></div>
          <div><Glyph name="palette" size={19} /><span><strong>三代主题</strong> 每一像素由你定义</span></div>
          <div><Glyph name="clock" size={19} /><span><strong>精确到秒</strong> 倒数与纪念都记得</span></div>
          <div><Glyph name="grid" size={19} /><span><strong>桌面微件</strong> 期待时刻相伴</span></div>
        </div>

        <section className="section-wrap zako-features" id="features">
          <div className="section-heading section-heading--center">
            <div><Eyebrow>FOUR LITTLE SUPERPOWERS</Eyebrow><h2>有“灵魂”的倒数日，是怎样炼成的？</h2><p>从提醒、外观到精准计时和桌面微件，四处细节都藏着 ZakoCountdown 的小心思。</p></div>
          </div>
          <div className="zako-module-list">
            {FEATURES.map((feature, index) => (
              <article className={classNames('zako-module', 'zako-module--' + feature.tone, index % 2 === 1 && 'zako-module--flip')} key={feature.id} id={feature.id}>
                <div className="zako-module__copy">
                  <div className="zako-module__meta"><span className="zako-module__no">{feature.no}</span><span className="zako-module__icon"><Glyph name={feature.icon} size={21} /></span><span>{feature.tagline}</span></div>
                  <h3>{feature.title}</h3>
                  <p className="zako-module__lead">{feature.summary}</p>
                  <ul className="zako-bullets">
                    {feature.bullets.map(bullet => (
                      <li key={bullet.title}><span className="zako-bullets__dot" /><div><strong>{bullet.title}{bullet.status && <em>{bullet.status}</em>}</strong><span>{bullet.text}</span></div></li>
                    ))}
                  </ul>
                  {feature.note && <div className="zako-note"><strong>NOTE</strong><span>{feature.note.replace(/^NOTE：/, '')}</span></div>}
                </div>
                <div className="zako-module__visual">
                  {feature.id === 'precision'
                    ? <><div className="zako-demo-controls"><span>切换精度预览：</span>{MODES.map(item => <button type="button" key={item.id} className={mode === item.id ? 'is-active' : ''} onClick={() => setMode(item.id)}>{item.label}</button>)}</div><FeatureVisual id="precision" mode={mode} days={days} clock={clock} /></>
                    : <FeatureVisual id={feature.id} mode={mode} days={days} clock={clock} />}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section-wrap zako-closing">
          <div className="zako-closing__panel glass-card">
            <div><Eyebrow>NEVER MISS A MOMENT</Eyebrow><h2>下一个值得期待的日子，交给 Zako 来记吧。</h2><p>开源、免费，把主动权留在你手里。所有版本与源码都在 GitHub 等你。</p></div>
            <div className="action-row"><UButton onClick={() => openExternal(RELEASES.zako)}>前往 GitHub Releases <Glyph name="download" size={18} /></UButton><ButtonLink to={RELEASES.zakoRepo} external tone="secondary" icon="github">浏览源代码</ButtonLink></div>
          </div>
          <div className="zako-signoff"><img className="zako-signoff__logo" src={href('assets/brand/errorsia-yusulif-studio-logo.webp')} alt="Errorsia Yusulif Studio · Exception Ignites Evolution" /><div><strong>Errorsia Yusulif Studio</strong><p>Exception Ignites Evolution</p></div><small>Designed &amp; Developed with ♥ &amp; Code.</small></div>
        </section>
      </main>
      <SiteFooter tagline="Exception Ignites Evolution. Designed & Developed with ♥ & Code." copyright="© 2024–2026 Errorsia Yusulif Studio · All Rights Reserved." />
    </div>
  );
}