import React from 'react';
import { TextBox } from 'react-uwp/TextBox';
import Glyph from '../components/Icons';
import { UButton, ButtonLink, SiteHeader, SiteFooter, Eyebrow, Tag } from '../components/Ui';
import { RELEASES, classNames, go, href, openExternal } from '../lib/site';

const CATEGORIES = [
  { id: 'all', label: '全部产品', icon: 'grid' },
  { id: 'desktop', label: '桌面应用', icon: 'layers' },
  { id: 'cloud', label: '云服务', icon: 'sparkles' },
  { id: 'devtool', label: '开发工具', icon: 'code' },
  { id: 'mobile', label: '移动应用', icon: 'hourglass' },
  { id: 'analytics', label: '数据分析', icon: 'calendar' },
];

export const PRODUCTS = [
  {
    id: 'nvt', name: 'Nanflas Virus Trainer', short: 'NVT', category: 'desktop', categoryLabel: '桌面应用', summary: '全方位校园电脑安全防护系统',
    description: '由 NC2S 开发的免费开源安全工具，为校园电脑撑起一把轻盈的防护伞。', tags: ['最新更新', '个人版'], icon: 'shield', logo: 'assets/brand/nfls-virus-trainer-logo.webp', platform: 'Windows', accent: '#38bdf8',
    releases: RELEASES.nvt, action: '立即下载', page: 'pages/products/nfls-virus-trainer.html', meta: 'PYTHON · PYSIDE6', version: 'ALPHA 8',
  },
  {
    id: 'zako', name: 'ZakoCountdown', short: 'Zako', category: 'mobile', categoryLabel: '移动应用', summary: '开源免费的日期规划应用',
    description: '会主动提醒你的倒数日与纪念日，支持多主题和桌面微件。', tags: ['新上架'], icon: 'hourglass', logo: 'assets/brand/zako-countdown-logo.webp', platform: 'Android', accent: '#ff72c6',
    releases: RELEASES.zako, action: '获取应用', page: 'pages/products/zako-countdown.html', meta: 'ANDROID · OPEN SOURCE', version: 'RELEASES',
  },
];

export default function DownloadPage() {
  const [category, setCategory] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [searchKey, setSearchKey] = React.useState(0);
  const keyword = query.trim().toLowerCase();
  const visible = PRODUCTS.filter(product => (category === 'all' || product.category === category) && (!keyword || [product.name, product.summary, product.description, product.categoryLabel, product.platform, product.tags.join(' ')].join(' ').toLowerCase().includes(keyword)));
  const activeCategory = CATEGORIES.find(item => item.id === category) || CATEGORIES[0];
  const resetFilters = () => { setCategory('all'); setQuery(''); setSearchKey(value => value + 1); };

  return (
    <div className="app-shell download-page">
      <SiteHeader active="download" />
      <main>
        <section className="page-intro download-intro">
          <div className="page-intro__copy">
            <Eyebrow>NC2S · DOWNLOAD HUB</Eyebrow>
            <p className="page-intro__lead">这里收录了 Yusulif Studio 当前公开发布的作品。选择分类或搜索名称，找到适合你的那一件；每一次下载都会带你前往官方 GitHub Releases。</p>
            <div className="download-intro__stats"><span><strong>{PRODUCTS.length}</strong> 个在架应用</span><i /><span><strong>{PRODUCTS.filter(item => item.category === 'desktop').length}</strong> 个桌面应用</span><i /><span><strong>{PRODUCTS.filter(item => item.category === 'mobile').length}</strong> 个移动应用</span></div>
          </div>
          <div className="download-intro__badge glass-card"><span><Glyph name="layers" size={26} /></span><div><small>YUSULIF APP LIBRARY</small><strong>官方发布通道</strong><p>由 GitHub Releases 提供安装包与版本更新</p></div><i className="signal-dot" /></div>
        </section>

        <section className="download-workspace section-wrap">
          <div className="download-toolbar">
            <div className="download-search"><TextBox key={searchKey} placeholder="搜索应用名称、简介或平台…" onChangeValue={setQuery} style={{ width: '100%', fontSize: 15 }} background="#ffffff" /><span className="download-search__hint"><Glyph name="search" size={17} /></span></div>
            <div className="download-toolbar__count"><span className="signal-dot" /> 正在展示 <strong>{visible.length}</strong> / {PRODUCTS.length} 个资源</div>
          </div>

          <div className="download-layout">
            <aside className="download-sidebar glass-card">
              <div className="download-sidebar__title"><span><Glyph name="grid" size={18} /></span><strong>应用分类</strong></div>
              <div className="download-cats" role="group" aria-label="按应用分类筛选">
                {CATEGORIES.map(item => {
                  const count = item.id === 'all' ? PRODUCTS.length : PRODUCTS.filter(product => product.category === item.id).length;
                  return (
                    <UButton key={item.id} tone={category === item.id ? 'accent' : 'ghost'} className={classNames('download-cat', count === 0 && 'is-quiet')} onClick={() => setCategory(item.id)} aria-pressed={category === item.id}>
                      <span className="download-cat__icon"><Glyph name={item.icon} size={17} /></span><span>{item.label}</span><small>{count}</small>
                    </UButton>
                  );
                })}
              </div>
              <div className="download-sidebar__note"><Glyph name="sparkles" size={18} /><p>云服务、开发工具与数据分析分类正在等待新的星尘落座，暂时空空如也呀。</p></div>
            </aside>

            <div className="download-results">
              <div className="download-results__head"><div><small>LIBRARY / {activeCategory.id.toUpperCase()}</small><h2>{keyword ? '搜索结果' : activeCategory.label}</h2></div>{query && <span className="tag tag--neutral">关键词：{query}</span>}</div>
              {visible.length > 0 ? (
                <div className="download-grid">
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
                        <div className="store-card__actions"><UButton onClick={() => openExternal(product.releases)}>{product.action} <Glyph name="download" size={17} /></UButton><UButton tone="secondary" onClick={() => go(product.page)}>查看详情</UButton></div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state glass-card">
                  <span className="empty-state__icon"><Glyph name="search" size={34} /></span>
                  <h3>{keyword ? '没有找到匹配的应用' : '此分类下暂时没有产品'}</h3>
                  <p>{keyword ? '换一个关键词，或者回到全部产品再看看？' : '这里还是一片安静的星空，新的作品正在路上。'}</p>
                  <div className="action-row"><UButton onClick={resetFilters}>{keyword ? '清空搜索' : '看看全部产品'}</UButton>{category !== 'all' && <UButton tone="secondary" onClick={() => setCategory('all')}>返回全部产品</UButton>}</div>
                </div>
              )}
              <div className="download-tip"><Glyph name="sparkles" size={17} /><span>找不到想要的东西？<strong>所有发布版本与历史构建</strong>都可以在对应的 GitHub Releases 页面找到。</span></div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}