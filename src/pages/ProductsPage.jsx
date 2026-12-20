import React from 'react';
import Glyph from '../components/Icons';
import { UButton, SiteHeader, SiteFooter, Eyebrow, Tag } from '../components/Ui';
import { PRODUCTS } from './DownloadPage';
import { classNames, go, href, openExternal } from '../lib/site';

const FILTERS = [
  { id: 'all', label: '全部产品' },
  { id: 'desktop', label: '桌面应用' },
  { id: 'mobile', label: '移动应用' },
];

export default function ProductsPage() {
  const [filter, setFilter] = React.useState('all');
  const visible = PRODUCTS.filter(product => filter === 'all' || product.category === filter);
  return (
    <div className="app-shell products-page">
      <SiteHeader active="products" />
      <main>
        <section className="page-intro products-intro">
          <div className="page-intro__copy">
            <Eyebrow>PRODUCT CATALOG · NC2 STUDIO</Eyebrow>
            <p className="page-intro__lead">从守护校园电脑的 Nanflas Virus Trainer，到认真记住每一个期待日的 ZakoCountdown。这里陈列着 Yusulif Studio 当前维护的作品，每一件都坚持免费、开源，并认真打磨细节。</p>
            <div className="products-intro__facts"><span><strong>{PRODUCTS.length}</strong> 件在维护作品</span><i /><span><strong>2</strong> 个平台</span><i /><span><strong>100%</strong> 开源免费</span></div>
          </div>
          <div className="products-intro__tile glass-card">
            <span className="products-intro__icon"><Glyph name="layers" size={30} /></span>
            <div><small>YUSULIF APP COLLECTION</small><strong>当前产品</strong><p>每件作品都有详细介绍页与官方下载渠道。</p></div>
          </div>
        </section>

        <section className="section-wrap products-catalog">
          <div className="products-catalog__head">
            <div><Eyebrow>AVAILABLE NOW</Eyebrow><h2>正在维护的产品</h2></div>
            <div className="catalog-filter" role="group" aria-label="筛选产品平台">
              {FILTERS.map(item => <UButton key={item.id} tone={filter === item.id ? 'accent' : 'ghost'} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>{item.label}</UButton>)}
            </div>
          </div>
          <div className="download-grid products-grid">
            {visible.map(product => (
              <article className="store-card glass-card" key={product.id} style={{ '--tile-accent': product.accent }}>
                <div className="store-card__accent" aria-hidden="true" />
                <div className="store-card__head">
                  <span className="store-card__icon store-card__icon--brand"><img src={href(product.logo)} alt={product.name + ' Logo'} /></span>
                  <div className="store-card__identity"><span className="store-card__meta">{product.meta}</span><h3>{product.name}</h3><p>{product.summary}</p></div>
                  <Tag tone={product.category === 'desktop' ? 'cyan' : 'pink'}>{product.categoryLabel}</Tag>
                </div>
                <p className="store-card__desc">{product.description}</p>
                <div className="tag-row">{product.tags.map(tag => <Tag key={tag} tone={tag === '新上架' ? 'pink' : 'neutral'} dot>{tag}</Tag>)}<Tag tone="neutral">{product.platform}</Tag></div>
                <div className="store-card__footer">
                  <div className="store-card__facts"><span><Glyph name="code" size={15} />{product.version}</span><span><Glyph name="check" size={15} />开源免费</span></div>
                  <div className="store-card__actions"><UButton onClick={() => go(product.page)}>查看产品详情 <Glyph name="arrow" size={16} /></UButton><UButton tone="secondary" onClick={() => openExternal(product.releases)}>官方下载 <Glyph name="download" size={15} /></UButton></div>
                </div>
              </article>
            ))}
          </div>
          {visible.length === 0 && <div className="empty-state glass-card"><span className="empty-state__icon"><Glyph name="search" size={34} /></span><h3>这个分类下暂时没有产品</h3><p>切换其他平台，或查看全部产品吧。</p><div className="action-row"><UButton onClick={() => setFilter('all')}>查看全部产品</UButton></div></div>}

          <div className="products-archive glass-card">
            <div className="products-archive__copy">
              <span className="products-archive__icon"><Glyph name="book" size={26} /></span>
              <div><small>STUDIO ARCHIVE</small><h2>想看看过去的作品吗？</h2><p>从 KWY Virus Trainer 到 KWY OS，再到 NFLS Virus Trainer 的早期版本，每一段尝试都收在历史项目档案里。</p></div>
            </div>
            <div className="action-row"><UButton onClick={() => go('pages/studio/history.html')}>打开历史项目档案 <Glyph name="arrow" size={16} /></UButton><UButton tone="ghost" onClick={() => go('pages/studio/changelog.html')}>阅读 NVT 更新日志</UButton></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}