import React from 'react';
import Glyph from '../components/Icons';
import { UButton, ButtonLink, SiteHeader, SiteFooter, Eyebrow, Tag } from '../components/Ui';
import { classNames, go, href, openExternal } from '../lib/site';

const TIMELINE = [
  { year: '2022', date: '2022 · 起点', title: '工作室成立', text: '初三二班工作室正式成立，开始了我们的创新之旅。', tone: 'pink' },
  { year: '2022/9/13', date: '2022 / 09 / 13', title: '发布首个项目', text: '我们推出了第一款产品——NFLS Virus Trainer，在南夫拉斯迎来一定关注。', tone: 'cyan' },
  { year: '2024', date: '2024 · 新篇章', title: '团队重组', text: '团队重组，项目范围扩大，致力于更多创意实现。', tone: 'violet' },
  { year: '2025', date: '2025 · 并肩', title: '团队全新合作开始', text: '与 Errorsia Studio 的长期合作正式启动。', tone: 'amber' },
];

const PROJECTS = [
  { name: 'NFLS Virus Trainer', tag: 'SECURITY · 已发布', tone: 'cyan', icon: 'shield', logo: 'assets/brand/nfls-virus-trainer-logo.webp', text: '曾经的南夫拉斯联邦共和国最强的安全软件。从一支小小的安全工具出发，我们也把它带到了新的阶段。', action: '了解更多', available: true, onClick: () => go('pages/products/nfls-virus-trainer.html') },
  { name: 'JIV Toolkit', tag: 'TOOLBOX · 开发中', tone: 'violet', icon: 'puzzle', text: '下一代的课堂工具箱。开发中……等它长出第一片叶子，再邀请你来试用呀。', available: false },
  { name: '更多项目', tag: 'ARCHIVE · 持续收录', tone: 'amber', icon: 'layers', text: '从 KWY Tech 到 SY Tech，从 Virus Trainer 到 KWY OS，每一段尝试都值得被记住。官网迁移进行中……', action: '翻阅历史项目', available: true, onClick: () => go('pages/studio/history.html') },
];

function scrollTo(id) { const el = document.getElementById(id); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

export default function AboutPage() {
  return (
    <div className="app-shell about-page">
      <SiteHeader active="about" />
      <main>
        <section className="about-hero">
          <div className="about-orb about-orb--a" aria-hidden="true" /><div className="about-orb about-orb--b" aria-hidden="true" />
          <div className="about-hero__copy">
            <Eyebrow>ABOUT · 初三二班工作室</Eyebrow>
            <h1>欢迎来到<br /><span className="text-gradient">初三二班工作室</span></h1>
            <p className="about-hero__lead">Beyond Exception, Innovation Ignites. 从一次小小的尝试开始，我们一路收集灵感、写下代码，也认识了许多愿意一起把想法变成现实的人。</p>
            <div className="action-row"><UButton onClick={() => scrollTo('about')}>认识我们 <Glyph name="arrow" size={17} /></UButton><UButton tone="secondary" onClick={() => scrollTo('projects')}>看看作品</UButton></div>
            <div className="about-hero__chips"><span><i />2022 成立</span><span><i />创意驱动</span><span><i />Errorsia Yusulif Studios</span></div>
          </div>
          <div className="about-hero__art" aria-hidden="true">
            <img className="about-brand-logo" src={href('assets/brand/errorsia-yusulif-studio-logo.webp')} alt="Errorsia Yusulif Studio · Exception Ignites Evolution" />
            <div className="about-float-card about-float-card--one"><Glyph name="code" size={20} /><div><strong>Write something.</strong><small>把灵感写成现实</small></div></div>
            <div className="about-float-card about-float-card--two"><Glyph name="sparkles" size={20} /><div><strong>Beyond Exception.</strong><small>Innovation Ignites.</small></div></div>
          </div>
        </section>

        <section className="section-wrap about-story" id="about">
          <div className="about-story__intro">
            <Eyebrow>OUR LITTLE STORY</Eyebrow>
            <h2>关于初三二班工作室<span> / ABOUT US</span></h2>
            <blockquote>“我们是一支偶尔咕咕、却始终对世界充满好奇的团队，最擅长在课间十分钟里，认真地把一个离谱的想法变成真的。”</blockquote>
            <p>这是我们的故事页，也是一封写给所有同路人的短信。无论你是从哪一个小工具认识了我们，都谢谢你愿意在这里停一停。</p>
            <div className="about-signature"><span>初三二班工作室</span><small>Yusulif Studio · Nanflas CS2B Studio</small></div>
          </div>
          <div className="about-timeline">
            {TIMELINE.map((item, index) => (
              <div className={'about-timeline__item about-timeline__item--' + item.tone} key={item.year}>
                <div className="about-timeline__marker"><span>{String(index + 1).padStart(2, '0')}</span></div>
                <div className="about-timeline__card glass-card"><small>{item.date}</small><h3>{item.title}</h3><p>{item.text}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="section-wrap about-projects" id="projects">
          <div className="section-heading"><div><Eyebrow>THINGS WE MAKE</Eyebrow><h2>我们的项目<span> / PROJECTS</span></h2><p>每一个项目都是一颗小小的种子：有的已经长成大树，有的还在土里悄悄积蓄力量。</p></div></div>
          <div className="about-projects__grid">
            {PROJECTS.map(project => (
              <article className={'about-project-card about-project-card--' + project.tone} key={project.name}>
                <div className="about-project-card__top"><span className={'about-project-card__icon' + (project.logo ? ' about-project-card__icon--brand' : '')}>{project.logo ? <img src={href(project.logo)} alt="NFLS Virus Trainer Logo" /> : <Glyph name={project.icon} size={28} />}</span><Tag tone={project.tone === 'cyan' ? 'cyan' : project.tone === 'violet' ? 'violet' : 'amber'}>{project.tag}</Tag></div>
                <h3>{project.name}</h3><p>{project.text}</p>
                <div className="about-project-card__foot">{project.available ? <UButton tone="secondary" onClick={project.onClick}>{project.action} <Glyph name="arrow" size={16} /></UButton> : <span className="about-project-card__soon"><Glyph name="clock" size={16} />正在认真打磨中，敬请期待</span>}</div>
              </article>
            ))}
          </div>
        </section>

        <section className="section-wrap about-contact" id="contact">
          <div className="about-contact__panel glass-card">
            <div className="about-contact__copy"><Eyebrow>SAY HELLO</Eyebrow><h2>联系方式<span> / CONTACT</span></h2><p>你可以通过以下方式找到我们。无论是聊聊一个有趣的想法，还是指出小站里的小 bug，我们都很愿意听。</p></div>
            <div className="about-contact__cards">
              <a className="contact-card" href="mailto:yusulif@outlook.com"><span><Glyph name="mail" size={24} /></span><div><small>E-MAIL</small><strong>yusulif@outlook.com</strong><em>给我们写一封信</em></div><Glyph name="arrow" size={18} /></a>
              <a className="contact-card" href="https://github.com/nanflas202202" target="_blank" rel="noopener noreferrer"><span><Glyph name="github" size={24} /></span><div><small>GITHUB</small><strong>github.com/nanflas202202</strong><em>看看我们的开源足迹</em></div><Glyph name="arrow" size={18} /></a>
              <a className="contact-card" href="mailto:feedback@elysianrealm.xyz"><span><Glyph name="bell" size={24} /></span><div><small>FEEDBACK</small><strong>feedback@elysianrealm.xyz</strong><em>产品反馈与问题报告</em></div><Glyph name="arrow" size={18} /></a>
            </div>
          </div>
          <div className="about-closing"><Glyph name="sparkles" size={20} /><span>愿每一份认真打磨的好奇心，都能在自己的时区里闪闪发光。</span><span className="about-closing__credit">© 2022–2026 Nanflas CS2B Studio · Errorsia Yusulif Studios</span></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}