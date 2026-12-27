import React from 'react';
import { ProgressRing } from 'react-uwp/ProgressRing';
import { TextBox } from 'react-uwp/TextBox';
import { ListView } from 'react-uwp/ListView';
import { CommandBar } from 'react-uwp/CommandBar';
import { AppBarButtonButton as AppBarButton } from 'react-uwp/AppBarButton';
import { MarkdownRender, getMd } from 'react-uwp/MarkdownRender';
import Glyph from '../components/Icons';
import { UButton, SiteHeader, Eyebrow, Tag } from '../components/Ui';
import { POSTS, TAGLINES } from '../data/blog';
import { classNames, href, go } from '../lib/site';

const AUTHOR = '时雨初风';
const AUTHOR_ROLE = '发件人 · 时雨初风的博客';
const AUDIENCE = '所有路过的朋友';

// 一封信的正文：按文章 id 读取 Markdown 原文，统一交给 react-uwp 的 MarkdownRender 渲染。
function useArticle(post) {
  const [state, setState] = React.useState({ status: post ? 'loading' : 'empty', text: '', reason: '' });
  React.useEffect(() => {
    let cancelled = false;
    if (!post) { setState({ status: 'empty', text: '', reason: '' }); return undefined; }
    setState({ status: 'loading', text: '', reason: '' });
    fetch(href('pages/blog/posts/' + post.id + '.md')).then(response => {
      if (!response.ok) throw new Error('文章飞向了外太空…');
      return response.text();
    }).then(text => {
      if (cancelled) return;
      setState({ status: 'ready', text, reason: '' });
    }).catch(error => {
      if (!cancelled) setState({ status: 'error', text: '', reason: error.message || '读取文章时遇到了小麻烦。' });
    });
    return () => { cancelled = true; };
  }, [post]);
  return state;
}

function niceDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  return match ? match[1] + '年' + Number(match[2]) + '月' + Number(match[3]) + '日' : value;
}
function monthLabel(value) {
  const match = /^(\d{4})-(\d{2})/.exec(value || '');
  return match ? match[1] + '年' + Number(match[2]) + '月' : '更早的手记';
}

function MailAvatar({ small = false }) {
  return <span className={classNames('mail-avatar', small && 'mail-avatar--small')} aria-hidden='true'><Glyph name='feather' size={small ? 16 : 19} /></span>;
}

function MessageBody({ state, className = '' }) {
  // 使用 react-uwp 自带的 markdown-it 工厂与 MarkdownRender；列表预览与独立文章页共用同一渲染入口。
  const md = React.useMemo(() => getMd(), []);
  if (state.status === 'loading') return <div className='mail-body-state' role='status'><ProgressRing size={42} dotsNumber={6} speed={1800} /><strong>正在展开信纸…</strong><span>把文字从星尘里取出来</span></div>;
  if (state.status === 'error') return <div className='mail-body-state mail-body-state--error'><span className='empty-state__icon'><Glyph name='book' size={32} /></span><strong>这一封信暂时打不开</strong><span>{state.reason}</span></div>;
  if (state.status === 'empty') return <div className='mail-body-state'><span className='empty-state__icon'><Glyph name='mail' size={32} /></span><strong>选择一封手记开始阅读</strong><span>{TAGLINES[0]}</span></div>;
  return <MarkdownRender md={md} text={state.text} className={classNames('article-markdown mail-prose', className)} />;
}

export function BlogIndexPage() {
  const [query, setQuery] = React.useState('');
  const [tab, setTab] = React.useState('all');
  const [selectedId, setSelectedId] = React.useState(null);
  const tags = React.useMemo(() => Array.from(new Set(POSTS.reduce((all, post) => all.concat(post.tags || []), []))), []);
  const tabs = [{ id: 'all', label: '全部' }].concat(tags.map(tag => ({ id: tag, label: tag })));
  const keyword = query.trim().toLowerCase();
  const visible = POSTS.filter(post => {
    const matchesTab = tab === 'all' || (post.tags || []).includes(tab);
    const haystack = [post.title, post.summary, post.date, AUTHOR, (post.tags || []).join(' ')].join(' ').toLowerCase();
    return matchesTab && (!keyword || haystack.includes(keyword));
  });
  // 首次打开不预选任何文章：右侧只显示随机壁纸。点击列表中的一封手记后，才打开白底阅读窗格。
  const selected = visible.find(post => post.id === selectedId) || null;
  const article = useArticle(selected);
  // 记住按下鼠标之前选中的文章，避免 ListView 的 onMouseDown 先选中、随后 onClick 又把它当成第二次点击关掉。
  const pointedSelected = React.useRef(null);
  const openMessage = (event, post) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const wasSelectedBeforePointer = pointedSelected.current === post.id;
    pointedSelected.current = null;
    if (event.detail === 0) { setSelectedId(current => current === post.id ? null : post.id); return; }
    setSelectedId(wasSelectedBeforePointer ? null : post.id);
  };

  React.useEffect(() => { document.title = '收件箱 · 时雨初风的博客'; }, []);

  return (
    <div className='app-shell blog-page outlook-blog'>
      <SiteHeader active='blog' />
      <main className={classNames('mail-app', selected && 'has-selection')}>
        <section className='mail-list-pane' aria-label='手记列表'>
          <header className='mail-list-head'>
            <div className='mail-list-title'>
              <span className='mail-pane-icon'><Glyph name='mail' size={20} /></span>
              <div><small>OUTLOOK · SHIYU'S JOURNAL</small><h1>收件箱</h1></div>
              <span className='mail-list-count'>{POSTS.length}</span>
            </div>
            <div className='mail-search'>
              <TextBox placeholder='搜索主题、摘要或标签…' leftNode={<span className='search-leading'><Glyph name='search' size={17} /></span>} onChangeValue={setQuery} style={{ width: '100%', fontSize: 13 }} background='rgba(255,255,255,.65)' />
            </div>
            <div className='mail-tabs' role='tablist' aria-label='按手记标签分类'>
              {tabs.map(item => {
                const count = item.id === 'all' ? POSTS.length : POSTS.filter(post => (post.tags || []).includes(item.id)).length;
                return <button type='button' role='tab' aria-selected={tab === item.id} key={item.id} className={tab === item.id ? 'mail-tab is-active' : 'mail-tab'} onClick={() => setTab(item.id)}><span>{item.label}</span><small>{count}</small></button>;
              })}
            </div>
          </header>
          <div className='mail-list' role='list'>
            {visible.length > 0 ? (() => {
              const groups = [];
              visible.forEach(post => { const label = monthLabel(post.date); const last = groups[groups.length - 1]; if (last && last.label === label) last.posts.push(post); else groups.push({ label, posts: [post] }); });
              return groups.map(group => (
                <React.Fragment key={group.label}>
                  <div className='mail-group-label'>{group.label}</div>
                  {/* WinUI 2 ListView：键盘、鼠标按下选择、焦点与 Reveal 高光交给 react-uwp。 */}
                  <ListView
                    className='mail-list-view'
                    aria-label={group.label + ' 的手记'}
                    listSource={group.posts.map(post => ({
                      itemNode: (
                        <a className={classNames('mail-item', selected && selected.id === post.id && 'is-selected')} role='listitem' href={href('pages/blog/post.html?id=' + post.id)} onMouseDown={() => { pointedSelected.current = selected ? selected.id : null; }} onClick={event => openMessage(event, post)} aria-current={selected && selected.id === post.id ? 'true' : undefined}>
                          <MailAvatar />
                          <div className='mail-item__body'>
                            <div className='mail-item__top'><strong>{post.title}</strong><time dateTime={post.date}>{post.date.replace(/-/g, '/')}</time></div>
                            <span className='mail-item__sender'>{AUTHOR}</span>
                            <p>{post.summary}</p>
                            <div className='mail-item__tags'>{(post.tags || []).map(tag => <span key={tag}>{tag}</span>)}<em>{post.readingTime}</em></div>
                          </div>
                        </a>
                      ),
                    }))}
                    defaultFocusListIndex={Math.max(0, group.posts.findIndex(post => selected && post.id === selected.id))}
                    onChooseItem={index => { if (group.posts[index]) setSelectedId(group.posts[index].id); }}
                    style={{ width: '100%', display: 'block', padding: 0, margin: 0, border: 'none', background: 'transparent', color: 'inherit', fontSize: 'inherit' }}
                    listItemStyle={{ padding: 0, width: '100%' }}
                  />
                </React.Fragment>
              ));
            })() : (
              <div className='mail-list-empty'><span className='empty-state__icon'><Glyph name='search' size={27} /></span><strong>没有找到匹配的手记</strong><p>换一个关键词，或切回「全部」看看吧。</p><button type='button' className='mail-clear' onClick={() => { setTab('all'); setQuery(''); }}>清除筛选</button></div>
            )}
          </div>
          <footer className='mail-list-foot'><Glyph name='check' size={15} /><span>共 {POSTS.length} 篇公开手记 · 已同步</span></footer>
        </section>

        <section className='mail-reading-pane' aria-label='阅读预览'>
          {selected ? (
            <article className='mail-preview'>
              {/* WinUI 2 CommandBar + AppBarButton：阅读窗格的操作由库组件承担。 */}
              <div className='mail-commandbar'>
              <CommandBar
                labelPosition='right'
                background='#ffffff'
                contentNode={<div className='mail-commandbar__lead'><span className='mail-commandbar__crumb'><Glyph name='book' size={16} />时雨初风的博客 / 阅读窗格</span><span className='mail-commandbar__tag'><Glyph name='sparkles' size={15} />{selected.readingTime}</span></div>}
                primaryCommands={[
                  <AppBarButton key='standalone' icon='OpenInNewWindow' label='独立页面阅读' onClick={() => go('pages/blog/post.html?id=' + selected.id)} />,
                  <AppBarButton key='close' icon='Back' label='返回列表' onClick={() => setSelectedId(null)} />,
                ]}
              />
              </div>
              <header className='mail-message-head'>
                <h2>{selected.title}</h2>
                <div className='mail-from'>
                  <MailAvatar />
                  <div className='mail-from__identity'><strong>{AUTHOR}</strong><span>{AUTHOR_ROLE}</span></div>
                  <time dateTime={selected.date}>{niceDate(selected.date)} · {selected.readingTime}</time>
                </div>
                <div className='mail-recipient'><span>收件人：</span>{AUDIENCE}<span className='mail-recipient__sep'>·</span><span>主题：</span>{selected.title}</div>
              </header>
              <div className='mail-preview__content'>
                <div className='mail-cover'><img src={href(selected.cover)} alt={selected.title + ' 封面'} /></div>
                <MessageBody state={article} />
              </div>
              <footer className='mail-preview__foot'>
                <div className='mail-signature'><Glyph name='sparkles' size={17} /><span>感谢你读到这里。愿这些文字，为你带来一点小小的光。</span></div>
                <UButton onClick={() => go('pages/blog/post.html?id=' + selected.id)}>打开这封手记 <Glyph name='arrow' size={16} /></UButton>
              </footer>
            </article>
          ) : (
            <div className='mail-wallpaper-empty' role='img' aria-label='随机博客壁纸，请从左侧列表选择一封手记开始阅读' />
          )}
        </section>
      </main>
    </div>
  );
}

export function BlogPostPage() {
  const postId = React.useMemo(() => new URLSearchParams(window.location.search).get('id'), []);
  const post = POSTS.find(item => item.id === postId) || null;
  const article = useArticle(post);
  React.useEffect(() => { document.title = (post ? post.title + ' · ' : '') + '时雨初风的博客'; }, [post]);

  return (
    <div className='app-shell blog-page outlook-blog standalone-mail'>
      <SiteHeader active={post ? 'blog-post' : 'blog-post'} />
      <main className='mail-standalone'>
        {!post ? (
          <div className='mail-standalone-state'><span className='empty-state__icon'><Glyph name='book' size={36} /></span><h1>这一封信，暂时找不到</h1><p>文章 ID 不存在，或许它飞去外太空了。</p><div className='action-row'><UButton onClick={() => go('pages/blog/index.html')}>返回收件箱</UButton></div></div>
        ) : (
          <article className='mail-reader article-reader'>
            <div className='mail-reader__toolbar'>
              <a className='mail-back-link' href={href('pages/blog/index.html')}><Glyph name='arrowLeft' size={17} />返回收件箱</a>
              <div className='mail-reader__tools'><span><Glyph name='clock' size={15} />{post.readingTime}</span>{(post.tags || []).map(tag => <Tag key={tag} tone='cyan'>{tag}</Tag>)}</div>
            </div>
            <div className='mail-reader__body'>
              <aside className='article-reader__side'>
                <div className='article-reader__details'>
                  <div className='mail-cover mail-reader__cover'><img src={href(post.cover)} alt={post.title + ' 封面'} /></div>
                  <div className='article-reader__info'>
                    <header className='mail-reader__head article-reader__head'>
                      <div className='mail-reader__subject'><h1>{post.title}</h1><time dateTime={post.date}>{niceDate(post.date)}</time></div>
                      <div className='mail-from'>
                        <MailAvatar />
                        <div className='mail-from__identity'><strong>{AUTHOR}</strong><span>{AUTHOR_ROLE}</span></div>
                        <div className='mail-reader__to'><small>收件人</small><span>{AUDIENCE}</span></div>
                      </div>
                    </header>
                    <div className='article-reader__meta'>
                      <div><span>作者</span><strong>{AUTHOR}</strong></div>
                      <div><span>发布日期</span><strong>{niceDate(post.date)}</strong></div>
                      <div><span>阅读时长</span><strong>{post.readingTime}</strong></div>
                      <div><span>主题标签</span><div className='article-reader__tags'>{(post.tags || []).map(tag => <Tag key={tag} tone='cyan'>{tag}</Tag>)}</div></div>
                    </div>
                    <div className='article-reader__signature'><Glyph name='sparkles' size={17} /><span>感谢你读到这里。愿这些文字，为你带来一点小小的光。</span></div>
                  </div>
                </div>
              </aside>
              <section className='article-reader__content' aria-label='文章正文'>
                {article.status === 'error' ? <div className='mail-body-state mail-body-state--error'><span className='empty-state__icon'><Glyph name='book' size={32} /></span><strong>这一封信暂时打不开</strong><span>{article.reason}</span><div className='action-row'><UButton onClick={() => go('pages/blog/index.html')}>返回收件箱</UButton></div></div> : <MessageBody state={article} />}
              </section>
            </div>
            <footer className='mail-reader__foot'>
              <div><Glyph name='sparkles' size={18} /><span>时雨初风 · 记录生活中清澈的灵感与代码。</span></div>
              <UButton onClick={() => go('pages/blog/index.html')}><Glyph name='arrowLeft' size={17} />返回收件箱</UButton>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}