import React from 'react';
import { Button as UwpButton } from 'react-uwp/Button';
import Glyph from './Icons';
import { NAV_ITEMS, RELEASES, classNames, href } from '../lib/site';
import { Acrylic } from './Acrylic';

const LOGO = 'assets/brand/yusulif-studio-logo.webp';
const RAIL_LOGO = 'assets/brand/yusulif-studio-wordmark-white.webp';

// react-uwp 的按钮 + 一层轻盈的语气外观；类型、禁用等原生能力原封不动。
export function UButton({ tone = 'accent', className = '', children, type = 'button', ...rest }) {
  return (
    <UwpButton type={type} className={classNames('u-btn', `u-btn--${tone}`, className)} {...rest}>
      {children}
    </UwpButton>
  );
}

export function ButtonLink({ to, external = false, tone = 'accent', icon, children, className = '', ...rest }) {
  const externalProps = external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  const resolved = /^(https?:|mailto:)/.test(to) ? to : href(to);
  return (
    <a className={classNames('btn-link', `btn-link--${tone}`, className)} href={resolved} {...externalProps} {...rest}>
      {icon && <Glyph name={icon} size={18} />}
      <span>{children}</span>
      {external && <Glyph name='external' size={15} className='glyph--trailing' />}
    </a>
  );
}

export function BrandGlyph({ small = false }) {
  return (
    <span className={classNames('brand-glyph', small && 'brand-glyph--small')} aria-hidden='true'>
      <Glyph name='sparkles' size={small ? 19 : 23} strokeWidth={1.7} />
    </span>
  );
}

const BACK_FALLBACKS = {
  nvt: 'pages/products/index.html',
  zako: 'pages/products/index.html',
  history: 'pages/products/index.html',
  webapps: 'pages/products/index.html',
  changelog: 'index.html',
  'blog-post': 'pages/blog/index.html',
};
const PARENT_HIGHLIGHT = { nvt: 'products', zako: 'products', webapps: 'products', history: 'products', changelog: 'products', 'blog-post': 'blog' };
const PRODUCT_OF = { nvt: 'nvt', zako: 'zako', webapps: 'webapps', changelog: 'nvt' };

export function SiteHeader({ active }) {
  const fallback = BACK_FALLBACKS[active];
  const activeGroup = PARENT_HIGHLIGHT[active] || active;
  const activeProduct = PRODUCT_OF[active] || null;
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const activeLeaf = active === 'nvt' ? (hash === '#features' ? 'nvt-features' : 'nvt-overview')
    : active === 'zako' ? (hash === '#preview' ? 'zako-preview' : hash === '#features' ? 'zako-features' : 'zako-overview')
      : active === 'changelog' ? 'nvt-changelog' : null;
  const [collapsed, setCollapsed] = React.useState(() => typeof window !== 'undefined' && window.innerWidth <= 980);
  const [openPrimary, setOpenPrimary] = React.useState(() => activeGroup === 'products' ? 'products' : null);
  const [openProduct, setOpenProduct] = React.useState(null);
  const [flyout, setFlyout] = React.useState(null);

  React.useEffect(() => {
    const root = document.documentElement;
    const sync = () => root.classList.toggle('rail-is-collapsed', collapsed && window.innerWidth > 620);
    sync();
    window.addEventListener('resize', sync);
    return () => { window.removeEventListener('resize', sync); root.classList.remove('rail-is-collapsed'); };
  }, [collapsed]);
  React.useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') { setFlyout(null); setOpenProduct(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleCollapsed = () => { setCollapsed(value => !value); setFlyout(null); setOpenProduct(null); };
  const togglePrimary = item => {
    if (collapsed) {
      if (flyout === item.id) { setFlyout(null); setOpenProduct(null); } else { setFlyout(item.id); setOpenPrimary(item.id); }
      return;
    }
    if (openPrimary === item.id) { setOpenPrimary(null); setOpenProduct(null); } else { setOpenPrimary(item.id); }
  };
  const toggleProduct = id => setOpenProduct(current => current === id ? null : id);
  const goBack = () => { if (window.history.length > 1) window.history.back(); else go(fallback); };
  const flyoutItem = NAV_ITEMS.find(item => item.id === flyout);
  const productsItem = NAV_ITEMS.find(item => item.id === 'products');
  const thirdProduct = openProduct && productsItem ? productsItem.children.find(product => product.id === openProduct) : null;
  const showThirdPanel = Boolean(thirdProduct && ((collapsed && flyoutItem) || (!collapsed && openPrimary === 'products')));

  const renderLeaves = product => (
    <div className='rail-leaves'>
      {product.children.map(leaf => {
        const isCurrent = activeLeaf === leaf.id;
        return <a key={leaf.id} className={classNames('rail-leaf', isCurrent && 'is-active')} href={leaf.external ? leaf.path : href(leaf.path)} target={leaf.external ? '_blank' : undefined} rel={leaf.external ? 'noopener noreferrer' : undefined} aria-current={isCurrent ? 'page' : undefined}><span className='rail-leaf__dot' aria-hidden='true' />{leaf.label}{leaf.external && <Glyph name='external' size={12} />}</a>;
      })}
    </div>
  );

  return (
    <React.Fragment>
    <Acrylic as='aside' level={80} className={classNames('app-rail', collapsed && 'is-collapsed')} aria-label='Yusulif Studio 应用导航'>
      {fallback && <UButton tone='ghost' className='rail-back' onClick={goBack} aria-label='返回上一页'><Glyph name='arrowLeft' size={18} /><span className='rail-back__label'>返回</span></UButton>}
      <div className='rail-top'>
        <button type='button' className='rail-toggle' onClick={toggleCollapsed} aria-label={collapsed ? '展开导航栏' : '收起导航栏'} aria-expanded={!collapsed} title={collapsed ? '展开导航栏' : '收起导航栏'}><Glyph name='menu' size={18} /></button>
        <a className='rail-logo' href={href('index.html')} aria-label='Yusulif Studio 首页'><img src={href(RAIL_LOGO)} alt='Yusulif Studio · Beyond Exception, Innovation Ignites' /></a>
      </div>
      <nav className='rail-nav' aria-label='主导航'>
        {NAV_ITEMS.map(item => {
          const isActive = activeGroup === item.id;
          if (!item.children) {
            return <a key={item.id} href={href(item.path)} className={classNames('rail-link', isActive && 'is-active')} aria-current={isActive ? 'page' : undefined} title={item.label}><Glyph name={item.icon} size={20} /><span className='rail-link__label'>{item.label}</span>{isActive && <i className='rail-link__marker' aria-hidden='true' />}</a>;
          }
          const isOpen = openPrimary === item.id;
          return (
            <React.Fragment key={item.id}>
              <button type='button' className={classNames('rail-link', 'rail-parent', isActive && 'is-active')} onClick={() => togglePrimary(item)} aria-expanded={collapsed ? flyout === item.id : isOpen} title={item.label}>
                <Glyph name={item.icon} size={20} /><span className='rail-link__label'>{item.label}</span><Glyph name='chevron' size={13} className={classNames('rail-parent__chevron', isOpen && 'is-open')} />{isActive && <i className='rail-link__marker' aria-hidden='true' />}
              </button>
              {!collapsed && isOpen && (
                <div className='rail-submenu' aria-label='产品'>
                  {item.children.map(product => {
                    if (product.folder) { const folderOpen = openProduct === product.id; return <button key={product.id} type='button' className={classNames('rail-product__folder', (folderOpen || activeProduct === product.id) && 'is-active')} onClick={() => toggleProduct(product.id)} aria-expanded={folderOpen}><Glyph name={product.icon} size={18} /><span className='rail-product__name'>{product.label}</span><Glyph name='chevron' size={12} className={classNames('rail-product__chevron', folderOpen && 'is-open')} /></button>; }
                    if (product.direct) return <a key={product.id} className={classNames('rail-product__direct', active === product.id && 'is-active')} href={href(product.path)} aria-current={active === product.id ? 'page' : undefined}><Glyph name={product.icon} size={18} /><span className='rail-product__name'>{product.label}</span><Glyph name='arrow' size={13} /></a>;
                    const productOpen = openProduct === product.id;
                    return (
                      <div className='rail-product' key={product.id}>
                        <button type='button' className={classNames('rail-product__toggle', (productOpen || activeProduct === product.id) && 'is-active')} onClick={() => toggleProduct(product.id)} aria-expanded={productOpen}>
                          <span className={'rail-product__brand rail-product__brand--rail rail-product__brand--' + product.id}><img src={href(product.railLogo)} alt='' /><span className='rail-product__name'>{product.label}</span></span><Glyph name='chevron' size={12} className={classNames('rail-product__chevron', productOpen && 'is-open')} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    </Acrylic>
    {collapsed && flyoutItem && (
      <div className='rail-flyout' role='menu' aria-label='产品目录'>
        <div className='rail-flyout__head'><strong>所有产品</strong><a href={href(flyoutItem.path)}><Glyph name='add' size={16} />查看全部</a></div>
        <div className='rail-flyout__list'>
          {flyoutItem.children.map(product => {
            if (product.folder) { const folderOpen = openProduct === product.id; return <button key={product.id} type='button' className={classNames('rail-flyout__folder', (folderOpen || activeProduct === product.id) && 'is-active')} onClick={() => toggleProduct(product.id)} aria-expanded={folderOpen}><span className='rail-flyout__icon'><Glyph name={product.icon} size={19} /></span><span>{product.label}</span><Glyph name='chevron' size={13} className={classNames('rail-product__chevron', folderOpen && 'is-open')} /></button>; }
            if (product.direct) return <a key={product.id} className={classNames('rail-flyout__direct', active === product.id && 'is-active')} href={href(product.path)} aria-current={active === product.id ? 'page' : undefined}><span className='rail-flyout__icon'><Glyph name={product.icon} size={19} /></span><span>{product.label}</span><Glyph name='arrow' size={13} /></a>;
            const productOpen = openProduct === product.id;
            return (
              <div className='rail-flyout__product' key={product.id}>
                <button type='button' className={classNames('rail-flyout__toggle', (productOpen || activeProduct === product.id) && 'is-active')} onClick={() => toggleProduct(product.id)} aria-expanded={productOpen}>
                  <span className='rail-product__brand rail-product__brand--flyout'><img src={href(product.logo)} alt='' /><span className='visually-hidden'>{product.label}</span></span><Glyph name='chevron' size={13} className={classNames('rail-product__chevron', productOpen && 'is-open')} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    )}
    {showThirdPanel && (
      <aside className={classNames('rail-leaves-panel', collapsed && 'rail-leaves-panel--after-flyout')} aria-label={thirdProduct.label + ' 三级目录'}>
        <div className='rail-leaves-panel__head'>{thirdProduct.logo ? <img src={href(thirdProduct.logo)} alt={thirdProduct.label} /> : <a className='rail-leaves-panel__brand' href={href(thirdProduct.path)}><Glyph name={thirdProduct.icon} size={22} /><span>{thirdProduct.label}</span></a>}<button type='button' onClick={() => setOpenProduct(null)} aria-label='关闭产品目录' title='关闭'><Glyph name='close' size={15} /></button></div>
        {renderLeaves(thirdProduct)}
      </aside>
    )}
    </React.Fragment>
  );
}

export function SiteFooter({ tagline = '把小小的灵感，酿成闪耀的作品。', copyright = '© 2022–2026 Yusulif Studio · Errorsia Yusulif Studios' }) {
  return (
    <Acrylic as='footer' level={40} className='site-footer'>
      <div className='site-footer__inner'>
        <div className='site-footer__brand'>
          <div className='brand-line'><img className='site-logo site-logo--footer' src={href(LOGO)} alt='Yusulif Studio' /></div>
          <p>{tagline}<br />Beyond Exception, Innovation Ignites.</p>
          <span className='site-footer__stack'>React 16 · react-uwp · Static on Pages</span>
        </div>
        <div className='site-footer__column'>
          <h3>作品</h3>
          <a href={href('pages/products/nfls-virus-trainer.html')}>Nanflas Virus Trainer</a>
          <a href={href('pages/products/zako-countdown.html')}>ZakoCountdown</a>
          <a href={href('pages/studio/history.html')}>历史项目档案</a>
        </div>
        <div className='site-footer__column'>
          <h3>工作室</h3>
          <a href={href('pages/studio/download-center.html')}>下载中心</a>
          <a href={href('pages/studio/changelog.html')}>更新日志</a>
          <a href={href('pages/blog/index.html')}>时雨初风的博客</a>
          <a href={href('pages/legacy/index.html')}>关于我们</a>
        </div>
        <div className='site-footer__column'>
          <h3>保持联络</h3>
          <a href='https://github.com/Nanflas202202' target='_blank' rel='noopener noreferrer'>GitHub ↗</a>
          <a href={RELEASES.nvt} target='_blank' rel='noopener noreferrer'>OpenNVT Releases ↗</a>
          <a href={RELEASES.zako} target='_blank' rel='noopener noreferrer'>Zako Releases ↗</a>
          <a href='mailto:feedback@elysianrealm.xyz'>feedback@elysianrealm.xyz</a>
        </div>
      </div>
      <div className='site-footer__bottom'>
        <span>{copyright}</span>
        <span>Crafted with ♥ &amp; code.</span>
      </div>
    </Acrylic>
  );
}

export function Eyebrow({ children, tone = 'accent' }) {
  return <div className={`eyebrow eyebrow--${tone}`}><i />{children}</div>;
}

export function SectionHeading({ eyebrow, title, lead, align = 'left', action }) {
  return (
    <div className={classNames('section-heading', `section-heading--${align}`)}>
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2>{title}</h2>
        {lead && <p>{lead}</p>}
      </div>
      {action && <div className='section-heading__action'>{action}</div>}
    </div>
  );
}

export function Tag({ children, tone = 'neutral', dot = false }) {
  return <span className={`tag tag--${tone}`}>{dot && <i />}{children}</span>;
}

export function PageIntro({ eyebrow, title, accentWord, lead, actions, children }) {
  return (
    <section className='page-intro'>
      <div className='page-intro__copy'>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1>{title}{accentWord && <><br /><span className='text-gradient'>{accentWord}</span></>}</h1>
        {lead && <p className='page-intro__lead'>{lead}</p>}
        {actions && <div className='action-row'>{actions}</div>}
      </div>
      {children && <div className='page-intro__extra'>{children}</div>}
    </section>
  );
}