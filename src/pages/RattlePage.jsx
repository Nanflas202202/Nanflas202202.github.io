import React from 'react';
import GitHubIcon from '../components/GitHubIcon';
import { UButton, Tag } from '../components/Ui';
import { href, go, openExternal, classNames } from '../lib/site';

const PAGE_SIZE = 20;
const REACTION_LABELS = { '+1': '👍', '-1': '👎', laugh: '😄', hooray: '🎉', confused: '😕', heart: '❤️', rocket: '🚀', eyes: '👀' };
const REVIEW_LABELS = { APPROVED: '已批准', COMMENTED: '已评论', CHANGES_REQUESTED: '请求修改', DISMISSED: '已忽略', PENDING: '待处理' };
const REVIEW_COLORS = { APPROVED: 'mint', COMMENTED: 'cyan', CHANGES_REQUESTED: 'amber', DISMISSED: 'neutral', PENDING: 'neutral' };

function fmt(value) { return Number(value || 0).toLocaleString('en-US'); }
function beijing(iso) {
  if (!iso) return '—';
  const date = new Date(iso); if (Number.isNaN(date.getTime())) return String(iso);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).reduce((all, part) => { all[part.type] = part.value; return all; }, {});
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute;
}
function safeMarkdown(text) {
  const md = typeof window !== 'undefined' ? window.RattleMarkdown : null;
  if (md && typeof md.render === 'function') return md.render(String(text || ''));
  return String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
}
function Avatar({ login, src, small = false }) {
  const [failed, setFailed] = React.useState(false);
  const letter = String(login || '?').replace(/\[bot\]$/i, '').slice(0, 1).toUpperCase();
  return <span className={classNames('rattle-avatar', small && 'rattle-avatar--small')}>{!failed && src ? <img src={src} alt='' loading='lazy' referrerPolicy='no-referrer' onError={() => setFailed(true)} /> : null}<i aria-hidden='true'>{letter}</i></span>;
}
function MarkdownBlock({ text, className = '' }) { return <div className={classNames('rattle-markdown', className)} dangerouslySetInnerHTML={{ __html: safeMarkdown(text) }} />; }
function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const items = Array.from(new Set([1, page - 1, page, page + 1, pages].filter(n => n >= 1 && n <= pages))).sort((a, b) => a - b);
  return <nav className='rattle-pager' aria-label='分页'><UButton tone='secondary' disabled={page <= 1} onClick={() => onPage(page - 1)}>上一页</UButton><div>{items.map((n, i) => <React.Fragment key={n}>{i > 0 && n - items[i - 1] > 1 && <span>…</span>}<button type='button' className={classNames('rattle-page', n === page && 'is-active')} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button></React.Fragment>)}</div><UButton tone='secondary' disabled={page >= pages} onClick={() => onPage(page + 1)}>下一页</UButton></nav>;
}

export default function RattlePage() {
  const gh = typeof window !== 'undefined' ? window.RattleGitHub : null;
  const fallback = (typeof window !== 'undefined' && window.RATTLE_SNAPSHOT) || null;
  const [data, setData] = React.useState(() => { try { return (gh && gh.loadCachedSnapshot && gh.loadCachedSnapshot()) || fallback; } catch (error) { return fallback; } });
  const [tab, setTab] = React.useState('overview');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState('asc');
  const [reviewState, setReviewState] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [viewer, setViewer] = React.useState(null);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [authBusy, setAuthBusy] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [proxyBase, setProxyBase] = React.useState(() => { try { return (gh && gh.loadConfig && gh.loadConfig().proxyBase) || (gh && gh.DEFAULT_PROXY_BASE) || ''; } catch (error) { return ''; } });
  const [pat, setPat] = React.useState('');
  const [device, setDevice] = React.useState(null);
  const [myReactions, setMyReactions] = React.useState({});
  const [commentReactions, setCommentReactions] = React.useState({});
  const commentReactionBusy = React.useRef(false);
  const commentReactionLoaded = React.useRef({});
  const [syncing, setSyncing] = React.useState(false);
  const [syncProgress, setSyncProgress] = React.useState('');
  const [draft, setDraft] = React.useState('');
  const [preview, setPreview] = React.useState(false);
  const [replyTo, setReplyTo] = React.useState(null);
  const [posting, setPosting] = React.useState(false);
  const keyword = query.trim().toLowerCase();
  React.useEffect(() => { setPage(1); }, [tab, keyword, sort, reviewState]);
  React.useEffect(() => { if (data) document.title = 'PR #27「' + data.pr.title + '」· 吃瓜专线 — Yusulif Studio'; }, [data]);
  React.useEffect(() => { if (!notice) return undefined; const timer = window.setTimeout(() => setNotice(''), 4200); return () => window.clearTimeout(timer); }, [notice]);
  React.useEffect(() => {
    let cancelled = false;
    if (!gh) return undefined;
    (async () => {
      const stored = gh.loadToken(); if (!stored) return;
      try {
        const user = await gh.verifyToken(stored);
        if (cancelled) return;
        setViewer(gh.viewerFromUser(user));
        const info = await gh.fetchViewerReactions(stored);
        if (!cancelled && info) { setMyReactions(info.mine || {}); setData(prev => ({ ...prev, reactions: { ...prev.reactions, total_count: info.total_count, ...info.counts } })); prefetchReactionsFor(stored, user.login, data.comments); }
      } catch (error) { if (error && error.status === 401) gh.clearToken(); }
    })();
    return () => { cancelled = true; };
  }, []);
  React.useEffect(() => {
    if (!gh || !device || !device.deviceCode) return undefined;
    let cancelled = false; let timer = null;
    const tick = async () => {
      try {
        const result = await gh.pollAccessToken(device.proxyBase, device.deviceCode);
        if (cancelled) return;
        if (result.status === 'ok') {
          const user = await gh.verifyToken(result.accessToken);
          if (cancelled) return;
          gh.saveToken(result.accessToken); setViewer(gh.viewerFromUser(user)); setDevice(null); setAccountOpen(false); setNotice('GitHub 已连接，欢迎 @' + user.login + '～');
          const info = await gh.fetchViewerReactions(result.accessToken);
          if (!cancelled && info) { setMyReactions(info.mine || {}); setData(prev => ({ ...prev, reactions: { ...prev.reactions, total_count: info.total_count, ...info.counts } })); prefetchReactionsFor(result.accessToken, user.login, data.comments); }
          return;
        }
        if (result.status === 'expired' || result.status === 'denied') { setDevice(current => ({ ...current, status: result.status === 'expired' ? '验证码已过期，请重新获取一枚。' : '已拒绝授权；想再试的话请重新获取验证码。', intervalMs: null })); return; }
        setDevice(current => ({ ...current, status: result.status === 'slow_down' ? 'GitHub 请我们慢一点再问，正在等待授权…' : '正在等待你在 GitHub 上确认授权…' }));
        timer = window.setTimeout(tick, device.intervalMs + (result.status === 'slow_down' ? 5000 : 0));
      } catch (error) { if (!cancelled) setDevice(current => ({ ...current, status: error.message || '轮询授权时遇到了小问题。', intervalMs: null })); }
    };
    timer = window.setTimeout(tick, device.intervalMs || 5000);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [device && device.deviceCode]);
  if (!data) return <div className='rattle-app rattle-missing'><GitHubIcon name='chat' size={34} /><h1>吃瓜专线</h1><p>PR 快照没有随页面加载，请刷新后再试试。</p><UButton onClick={() => go('index.html')}>返回工作室</UButton></div>;
  const { pr, comments = [], reviews = [], reviewComments = [], reactions = {}, source = {} } = data;

  const requireViewer = message => { if (viewer) return true; setNotice(message); setAccountOpen(true); return false; };
  const finishSignIn = async (token, user) => { if (!gh) return; gh.saveToken(token); const next = gh.viewerFromUser(user); setViewer(next); setAccountOpen(false); setDevice(null); setPat(''); setNotice('欢迎回来，@' + next.login + '！GitHub 已经连上啦～'); prefetchReactionsFor(token, next.login, data.comments); try { const info = await gh.fetchViewerReactions(token); if (info) { setMyReactions(info.mine || {}); setData(prev => ({ ...prev, reactions: { ...prev.reactions, total_count: info.total_count, ...info.counts } })); } } catch (error) { /* 账户已连接，反应状态稍后再读 */ } };
  const startDevice = async () => { if (!gh || authBusy) return; const base = gh.normalizeProxyBase(proxyBase); if (!base) { setNotice('请填写正确的 OAuth 代理地址。'); return; } try { setAuthBusy('device'); const saved = gh.saveConfig({ proxyBase: base }); setProxyBase(saved.proxyBase || base); const code = await gh.requestDeviceCode(saved.proxyBase || base); setDevice({ proxyBase: saved.proxyBase || base, deviceCode: code.deviceCode, userCode: code.userCode, verificationUri: code.verificationUri || 'https://github.com/login/device', intervalMs: Math.max(1, code.interval) * 1000, status: '正在等待你在 GitHub 上确认授权…' }); } catch (error) { setNotice(error.message || '没能取得设备验证码。'); } finally { setAuthBusy(''); } };
  const connectPat = async () => { if (!gh || authBusy) return; if (!pat.trim()) { setNotice('请先填入 Fine-grained PAT。'); return; } try { setAuthBusy('pat'); const user = await gh.verifyToken(pat.trim()); await finishSignIn(pat.trim(), user); } catch (error) { setNotice(error.message || '令牌验证失败，请检查权限后重试。'); } finally { setAuthBusy(''); } };
  const signOut = () => { if (!gh) return; gh.clearToken(); setViewer(null); setMyReactions({}); setCommentReactions({}); commentReactionLoaded.current = {}; setAccountOpen(false); setNotice('已断开 GitHub 连接，凭据已清除。'); };
  const syncNow = async () => { if (!gh || syncing) return; const token = gh.loadToken(); if (!token) { setAccountOpen(true); setNotice('先连接 GitHub，再同步最新快照。'); return; } try { setSyncing(true); const fresh = await gh.syncSnapshot(token, progress => setSyncProgress(progress && progress.label ? progress.label + (progress.page ? ' ' + progress.page + '/' + progress.pages : '') : '同步中…')); setData(fresh); if (gh.saveCachedSnapshot) gh.saveCachedSnapshot(fresh); setNotice('最新 PR 快照已经同步完成～'); } catch (error) { if (error && error.status === 401) signOut(); setNotice(error.message || '同步失败，请稍后再试。'); } finally { setSyncing(false); setSyncProgress(''); } };
  const toggleReaction = async key => { if (!gh || !requireViewer('先连接 GitHub，才能给 PR 送 reaction。')) return; const token = gh.loadToken(); try { if (myReactions[key]) { const id = await gh.findMyReactionId(token, key, viewer.login); if (id) await gh.deleteReaction(token, id); setMyReactions(prev => ({ ...prev, [key]: false })); setData(prev => ({ ...prev, reactions: { ...prev.reactions, [key]: Math.max(0, (Number(prev.reactions[key]) || 0) - 1), total_count: Math.max(0, (Number(prev.reactions.total_count) || 0) - 1) } })); } else { await gh.createReaction(token, key); setMyReactions(prev => ({ ...prev, [key]: true })); setData(prev => ({ ...prev, reactions: { ...prev.reactions, [key]: (Number(prev.reactions[key]) || 0) + 1, total_count: (Number(prev.reactions.total_count) || 0) + 1 } })); } } catch (error) { if (error && error.status === 401) signOut(); setNotice(error.message || 'Reaction 操作失败。'); } };
  const submitComment = async () => { if (!gh || posting || !requireViewer('先连接 GitHub，才能发表评论。')) return; const value = draft.trim(); if (!value) { setNotice('先写点什么再发表吧～'); return; } try { setPosting(true); const created = await gh.createComment(gh.loadToken(), value); setData(prev => { const next = { ...prev, comments: prev.comments.concat(created), pr: { ...prev.pr, comments: prev.comments.length + 1 } }; if (gh.saveCachedSnapshot) gh.saveCachedSnapshot(next); return next; }); setDraft(''); setPreview(false); setReplyTo(null); setSort('desc'); setQuery(''); setPage(1); setNotice('评论发表成功，已显示在讨论列表最前。'); } catch (error) { if (error && error.status === 401) signOut(); setNotice(error.message || '评论发布失败，请稍后再试。'); } finally { setPosting(false); } };
  const prefetchReactionsFor = (token, login, list) => {
    if (!gh || !token || !login) return;
    (list || []).slice(0, 20).forEach(comment => {
      const bucket = String(comment.id);
      if (commentReactionLoaded.current[bucket]) return;
      const total = Object.keys(REACTION_LABELS).reduce((sum, key) => sum + (Number(comment.reactions && comment.reactions[key]) || 0), 0);
      if (total <= 0) { commentReactionLoaded.current[bucket] = true; return; }
      commentReactionLoaded.current[bucket] = true;
      gh.listCommentReactions(token, comment.id, Math.max(1, Math.ceil(total / 100))).then(items => {
        const found = {}; (items || []).forEach(reaction => { if (reaction && reaction.user && reaction.content && String(reaction.user.login).toLowerCase() === String(login).toLowerCase()) found[reaction.content] = reaction.id; });
        if (Object.keys(found).length) setCommentReactions(prev => ({ ...prev, [bucket]: { ...(prev[bucket] || {}), ...found } }));
      }).catch(() => { /* 无法预读时，点击表情会再通过写接口确认 */ });
    });
  };
  const toggleCommentReaction = async (comment, key) => {
    if (!gh || commentReactionBusy.current || !requireViewer('连接 GitHub 后就能给评论送 reaction。')) return;
    const token = gh.loadToken(); const bucket = String(comment.id); const mine = commentReactions[bucket] || {};
    commentReactionBusy.current = true;
    try {
      if (mine[key]) {
        await gh.deleteCommentReaction(token, comment.id, mine[key]);
        setCommentReactions(prev => ({ ...prev, [bucket]: { ...mine, [key]: null } }));
        setData(prev => ({ ...prev, comments: prev.comments.map(c => c.id === comment.id ? { ...c, reactions: { ...(c.reactions || {}), [key]: Math.max(0, (Number(c.reactions && c.reactions[key]) || 0) - 1) } } : c) }));
        setNotice('已收回评论上的 ' + REACTION_LABELS[key] + ' reaction。');
      } else {
        const created = await gh.createCommentReaction(token, comment.id, key);
        const already = created && created.status === 200;
        const rid = created && created.reaction && created.reaction.id !== undefined ? created.reaction.id : true;
        setCommentReactions(prev => ({ ...prev, [bucket]: { ...mine, [key]: rid } }));
        if (!already) setData(prev => ({ ...prev, comments: prev.comments.map(c => c.id === comment.id ? { ...c, reactions: { ...(c.reactions || {}), [key]: (Number(c.reactions && c.reactions[key]) || 0) + 1 } } : c) }));
        setNotice(already ? '这枚 ' + REACTION_LABELS[key] + ' 之前已经点亮过啦，再点一次可以收回。' : '已给评论送出 ' + REACTION_LABELS[key] + ' reaction。');
      }
      commentReactionLoaded.current[bucket] = true;
    } catch (error) {
      if (error && error.status === 401) signOut();
      else if (error && error.status === 422 && gh && viewer) {
        try {
          const total = Object.keys(REACTION_LABELS).reduce((sum, k) => sum + (Number(comment.reactions && comment.reactions[k]) || 0), 0);
          const items = await gh.listCommentReactions(token, comment.id, Math.max(1, Math.ceil(total / 100)));
          const found = (items || []).find(r => r && r.content === key && r.user && String(r.user.login).toLowerCase() === String(viewer.login).toLowerCase());
          if (found) { setCommentReactions(prev => ({ ...prev, [bucket]: { ...mine, [key]: found.id } })); setNotice('这枚 ' + REACTION_LABELS[key] + ' 之前已经点亮过啦，再点一次可以收回。'); return; }
        } catch (lookupError) { /* 回落到常规错误提示 */ }
        setNotice(error.message || '评论 reaction 操作失败。');
      } else setNotice(error.message || '评论 reaction 操作失败。');
    } finally { commentReactionBusy.current = false; }
  };
  const startReply = comment => { if (!requireViewer('连接 GitHub 后就能引用回复评论。')) return; setReplyTo(comment); setDraft('> @' + comment.author + ': ' + String(comment.body || '').split('\n')[0].slice(0, 180) + '\n\n'); setPreview(false); const el = typeof document !== 'undefined' && document.getElementById('rattle-composer'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  const filteredComments = React.useMemo(() => comments.filter(c => !keyword || String(c.author || '').toLowerCase().includes(keyword) || String(c.body || '').toLowerCase().includes(keyword)).sort((a, b) => sort === 'asc' ? String(a.createdAt).localeCompare(String(b.createdAt)) : String(b.createdAt).localeCompare(String(a.createdAt))), [comments, keyword, sort]);
  const filteredReviews = React.useMemo(() => reviews.filter(r => (reviewState === 'ALL' || r.state === reviewState) && (!keyword || String(r.author || '').toLowerCase().includes(keyword) || String(r.body || '').toLowerCase().includes(keyword))).sort((a, b) => sort === 'asc' ? String(a.submittedAt).localeCompare(String(b.submittedAt)) : String(b.submittedAt).localeCompare(String(a.submittedAt))), [reviews, keyword, reviewState, sort]);
  const filteredInline = React.useMemo(() => reviewComments.filter(c => !keyword || [c.author, c.path, c.body].some(v => String(v || '').toLowerCase().includes(keyword))).sort((a, b) => sort === 'asc' ? String(a.createdAt).localeCompare(String(b.createdAt)) : String(b.createdAt).localeCompare(String(a.createdAt))), [reviewComments, keyword, sort]);
  const currentList = tab === 'comments' ? filteredComments : tab === 'reviews' ? filteredReviews : tab === 'inline' ? filteredInline : [];
  const pages = Math.max(1, Math.ceil(currentList.length / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const pageItems = currentList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const reviewCounts = reviews.reduce((all, r) => { all[r.state] = (all[r.state] || 0) + 1; return all; }, {});
  const tabs = [{ id: 'overview', label: '概览', icon: 'book', count: null }, { id: 'comments', label: '讨论', icon: 'mail', count: comments.length }, { id: 'reviews', label: '审查', icon: 'check', count: reviews.length }, { id: 'inline', label: '行内批注', icon: 'edit', count: reviewComments.length }];
  const selectTab = id => { setTab(id); setQuery(''); setReviewState('ALL'); if (id === 'comments' && viewer && gh) prefetchReactionsFor(gh.loadToken(), viewer.login, data.comments); };

  return (
    <div className='rattle-app' data-rattle-react='true'>
      <header className='rattle-topbar'><div className='rattle-topbar__inner'>
        <a className='rattle-brand' href={href('index.html')}><span className='rattle-brand__mark'><GitHubIcon name='chat' size={21} /></span><span><strong>吃瓜专线</strong><small>Yusulif Studio · 独立 WebApp</small></span></a>
        <nav className='rattle-topbar__actions' aria-label='快捷入口'><UButton tone='ghost' onClick={() => go('index.html')}><GitHubIcon name='home' size={16} />返回工作室</UButton><UButton tone='secondary' onClick={() => go('pages/webapps/index.html')}><GitHubIcon name='apps' size={16} />所有 WebApps</UButton><UButton onClick={() => openExternal(pr.htmlUrl)}>GitHub 原页面 <GitHubIcon name='external' size={15} /></UButton></nav>
      </div></header>

      <main className='rattle-main'>
        <section className='rattle-hero glass-card'>
          <div className='rattle-hero__repo'><a href='https://github.com/anthropics' target='_blank' rel='noopener noreferrer'>anthropics</a><span>/</span><a href='https://github.com/anthropics/rattle' target='_blank' rel='noopener noreferrer'>rattle</a><span>·</span><span>Pull request #{pr.number}</span><Tag tone={pr.state === 'closed' ? 'amber' : 'mint'} dot>{pr.state === 'closed' ? (pr.merged ? '已合并' : '已关闭 · 未合并') : '开放中'}</Tag></div>
          <h1>{pr.title}</h1>
          <div className='rattle-hero__byline'><a href={'https://github.com/' + pr.author} target='_blank' rel='noopener noreferrer'><Avatar login={pr.author} src={pr.authorAvatar} small /></a><span><strong>{pr.author}</strong> · 创建于 {beijing(pr.createdAt)}（北京时间）</span><span className='rattle-hero__branches'><code>{pr.headLabel}</code> → <code>{pr.baseLabel}</code></span></div>
          <div className='rattle-hero__stats'><div><strong>−{fmt(pr.deletions)}</strong><span>行删除</span></div><div><strong>+{fmt(pr.additions)}</strong><span>行新增</span></div><div><strong>{fmt(pr.changedFiles)}</strong><span>个文件变更</span></div><div><strong>{fmt(pr.commits)}</strong><span>次提交</span></div></div>
          <p className='rattle-hero__note'><GitHubIcon name='clock' size={15} />快照抓取于 {beijing(source.harvestedAt)}（北京时间）；这是独立的 React-UWP 网页应用，不属于工作室 UWP 应用框架。</p>
        </section>

        <section className='rattle-commandbar' aria-label='GitHub 连接与同步'>
          <div className='rattle-connect-status'><i className={viewer ? 'is-online' : ''} /><div><strong>{viewer ? '已连接 @' + viewer.login : '游客阅读模式'}</strong><span>{syncing ? (syncProgress || '正在同步最新快照…') : viewer ? '可以同步、发评论、引用回复并送出 Reaction' : '连接 GitHub 后可以同步最新数据并参与讨论'}</span></div></div>
          <div className='rattle-commandbar__actions'><UButton tone='secondary' disabled={syncing} onClick={syncNow}><GitHubIcon name='refresh' size={16} />{syncing ? '同步中…' : '同步最新'}</UButton><UButton onClick={() => viewer ? signOut() : setAccountOpen(true)}><GitHubIcon name={viewer ? 'check' : 'people'} size={16} />{viewer ? '退出连接' : '连接 GitHub'}</UButton></div>
        </section>

        <nav className='rattle-tabs' aria-label='PR 内容分区'>{tabs.map(item => <button type='button' key={item.id} className={classNames('rattle-tab', tab === item.id && 'is-active')} onClick={() => selectTab(item.id)} aria-selected={tab === item.id}><GitHubIcon name={item.icon} size={17} /><span>{item.label}</span>{item.count !== null && <em>{fmt(item.count)}</em>}</button>)}</nav>

        {tab === 'overview' && <div className='rattle-overview'>
          <section className='rattle-panel glass-card'><header><div><h2>作者的话</h2><p>PR 描述原文 · Markdown 安全渲染，未删改</p></div><Tag tone='cyan'>PR #{pr.number}</Tag></header><div className='rattle-lead'><strong>30 秒速读</strong><p>作者 bond15 用这个 PR 开了个玩笑：把 Rattle 仓库里的代码统统删掉。他也认真表达了对研究成果发布方式的担忧，希望形式化验证与类型论领域的研究者获得更多尊重与真正的合作。</p></div><MarkdownBlock text={pr.body} className='rattle-pr-body' /></section>
          <aside className='rattle-overview__side'>
            <section className='rattle-panel glass-card'><header><div><h2>围观账本</h2><p>GitHub Reactions · 共 {fmt(reactions.total_count)} 个</p></div></header><div className='rattle-reactions'>{Object.keys(REACTION_LABELS).map(key => <button type='button' key={key} className={myReactions[key] ? 'is-reacted' : ''} onClick={() => toggleReaction(key)} aria-pressed={!!myReactions[key]} title={viewer ? '点击送出或收回 ' + REACTION_LABELS[key] : '连接 GitHub 后可送出 reaction'}><span>{REACTION_LABELS[key]}</span><strong>{fmt(reactions[key])}</strong></button>)}</div></section>
            <section className='rattle-panel glass-card'><header><div><h2>审查分布</h2><p>共 {fmt(reviews.length)} 条审查记录</p></div></header><div className='rattle-review-board'>{Object.keys(REVIEW_LABELS).filter(key => reviewCounts[key]).map(key => <div key={key}><span>{REVIEW_LABELS[key]}</span><strong>{fmt(reviewCounts[key])}</strong></div>)}</div></section>
            <section className='rattle-panel glass-card'><header><div><h2>快照信息</h2><p>{source.harvestedWith || 'GitHub REST API'}</p></div></header><dl className='rattle-facts'><div><dt>仓库</dt><dd>{source.repo}</dd></div><div><dt>抓取时间</dt><dd>{beijing(source.harvestedAt)}</dd></div><div><dt>讨论</dt><dd>{fmt(comments.length)} 条</dd></div><div><dt>行内批注</dt><dd>{fmt(reviewComments.length)} 条</dd></div></dl><p className='rattle-compat-note'>旧版完整互动引擎仍保留为兼容回退；以上功能现已由 React-UWP 界面直接提供。</p></section>
          </aside>
        </div>}

        {tab !== 'overview' && <section className='rattle-panel rattle-list-panel glass-card'>
          {tab === 'comments' && <section className='rattle-composer' id='rattle-composer' aria-label='发表评论'>
            {viewer ? <React.Fragment>
              <div className='rattle-composer__head'><Avatar login={viewer.login} src={viewer.avatarUrl} small /><span>以 <strong>@{viewer.login}</strong> 的身份发言</span>{replyTo && <Tag tone='cyan'>引用 @{replyTo.author}</Tag>}<button type='button' className='rattle-composer__cancel' onClick={() => { setReplyTo(null); setDraft(''); }}>清除</button></div>
              <textarea className='rattle-composer__input' value={draft} onChange={event => setDraft(event.target.value)} rows={4} maxLength={65536} placeholder='说点什么吧… 支持 Markdown、链接、图片与代码块。' aria-label='评论内容' onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); submitComment(); } }} />
              {preview && <div className='rattle-composer__preview'><MarkdownBlock text={draft || '还没有可预览的内容。'} /></div>}
              <div className='rattle-composer__foot'><span>支持 Markdown · Ctrl + Enter 发送</span><div><UButton tone='ghost' onClick={() => setPreview(value => !value)}>{preview ? '收起预览' : '预览'}</UButton><UButton disabled={posting} onClick={submitComment}>{posting ? '发送中…' : '发表评论'}</UButton></div></div>
            </React.Fragment> : <div className='rattle-composer__guest'><GitHubIcon name='people' size={23} /><div><strong>想一起参与讨论吗？</strong><span>连接 GitHub 后就能以你的账号发评论、引用回复，还能送出 Reaction。</span></div><UButton onClick={() => setAccountOpen(true)}>连接 GitHub</UButton></div>}
          </section>}
          <div className='rattle-toolbar'><label className='rattle-search'><GitHubIcon name='search' size={17} /><input value={query} onChange={event => setQuery(event.target.value)} type='search' placeholder={tab === 'comments' ? '搜索作者或讨论内容…' : tab === 'reviews' ? '搜索审查者或留言…' : '搜索文件路径、作者或批注…'} aria-label='搜索当前列表' /></label>{tab === 'reviews' && <div className='rattle-filters'>{['ALL', 'APPROVED', 'COMMENTED', 'CHANGES_REQUESTED'].map(state => <button type='button' key={state} className={reviewState === state ? 'is-active' : ''} onClick={() => setReviewState(state)}>{state === 'ALL' ? '全部' : REVIEW_LABELS[state]} <em>{state === 'ALL' ? reviews.length : (reviewCounts[state] || 0)}</em></button>)}</div>}<select className='rattle-sort' value={sort} onChange={event => setSort(event.target.value)} aria-label='排序方式'><option value='asc'>最早在前</option><option value='desc'>最新在前</option></select></div>
          <p className='rattle-summary'>共找到 <strong>{fmt(currentList.length)}</strong> 条 · 第 {safePage} / {fmt(pages)} 页</p>
          <ol className='rattle-list'>
            {pageItems.map(item => <li key={item.id} className='rattle-item'>
              <Avatar login={item.author} src={item.avatarUrl} />
              <div className='rattle-item__body'><header><strong>{item.author}</strong><Tag tone={item.authorType === 'Bot' || /\[bot\]$/i.test(String(item.author)) ? 'cyan' : 'neutral'}>{String(item.author).includes('[bot]') ? 'Bot' : item.state ? REVIEW_LABELS[item.state] || item.state : item.path ? '行内批注' : '参与者'}</Tag><time>{beijing(item.createdAt || item.submittedAt)}</time></header>{item.path && <div className='rattle-line-ref'><code>{item.path}</code><span>第 {item.line || item.originalLine || '?'} 行 · {item.side || 'RIGHT'}</span></div>}<MarkdownBlock text={item.body} className='rattle-comment-body' />{item.reactions && Object.values(item.reactions).some(Boolean) && <div className='rattle-reaction-chips'>{Object.keys(REACTION_LABELS).filter(key => item.reactions[key]).map(key => <span key={key}>{REACTION_LABELS[key]} <strong>{fmt(item.reactions[key])}</strong></span>)}</div>}{tab === 'comments' && <div className='rattle-comment-actions'><button type='button' onClick={() => startReply(item)}>引用回复</button>{Object.keys(REACTION_LABELS).map(key => { const mine = commentReactions[item.id] && commentReactions[item.id][key]; return <button type='button' key={key} className={mine ? 'is-reacted' : ''} onClick={() => toggleCommentReaction(item, key)} aria-pressed={!!mine} title={'给评论送出或收回 ' + key + ' reaction'}>{REACTION_LABELS[key]} <strong>{fmt(item.reactions && item.reactions[key])}</strong></button>; })}</div>}</div>
            </li>)}
            {pageItems.length === 0 && <li className='rattle-empty'><GitHubIcon name='search' size={30} /><strong>没有找到匹配的记录</strong><p>换一个关键词或清除筛选再看看。</p><UButton onClick={() => { setQuery(''); setReviewState('ALL'); }}>清除筛选</UButton></li>}
          </ol>
          <Pager page={safePage} pages={pages} onPage={setPage} />
        </section>}
      </main>
      <footer className='rattle-footer'><p><strong>吃瓜专线</strong> · 这是 <a href={pr.htmlUrl} target='_blank' rel='noopener noreferrer'>anthropics/rattle PR #27</a> 的本地静态快照，不是 GitHub 官方页面。</p><p>PR 正文、评论与表情版权归原作者们所有，不代表 Yusulif Studio 的立场。 · <button type='button' onClick={() => go('pages/rattle/legacy.html')}>旧版兼容引擎</button> · <button type='button' onClick={() => go('index.html')}>回到 Yusulif Studio</button></p></footer>
      {notice && <div className='rattle-toast' role='status' aria-live='polite'><GitHubIcon name='sparkles' size={16} /><span>{notice}</span><button type='button' onClick={() => setNotice('')} aria-label='关闭提示'>×</button></div>}
      {accountOpen && <div className='rattle-dialog-backdrop' role='presentation' onMouseDown={event => { if (event.target === event.currentTarget) setAccountOpen(false); }}>
        <div className='rattle-dialog' role='dialog' aria-modal='true' aria-labelledby='rattle-account-title'>
          <header><div><h2 id='rattle-account-title'>{viewer ? 'GitHub 已连接' : '连接 GitHub'}</h2><p>{viewer ? '当前标签页的会话凭据' : '登录后即可同步最新快照、发评论、引用回复与送出 Reaction'}</p></div><button type='button' className='rattle-dialog__close' onClick={() => setAccountOpen(false)} aria-label='关闭账户面板'>×</button></header>
          {viewer ? <div className='rattle-account'><div className='rattle-account__identity'><Avatar login={viewer.login} src={viewer.avatarUrl} /><div><strong>@{viewer.login}</strong><span>access token 仅保存在本标签页的 sessionStorage，关闭标签页即清除。</span></div></div><div className='action-row'><UButton onClick={() => { setAccountOpen(false); syncNow(); }} disabled={syncing}><GitHubIcon name='refresh' size={15} />同步最新数据</UButton><UButton tone='secondary' onClick={signOut}>退出连接</UButton></div></div> : <div className='rattle-auth'>
            <section><header><h3>① OAuth 设备流登录</h3><Tag tone='cyan'>推荐 · 无需粘贴令牌</Tag></header><label className='rattle-field'><span>OAuth 代理地址（Cloudflare Worker origin）</span><input type='url' value={proxyBase} onChange={event => setProxyBase(event.target.value)} placeholder='https://rattle-oauth-envoy.你的子域.workers.dev' autoComplete='off' spellCheck='false' /></label><p>Worker 只负责转发 GitHub 设备流握手；不会保存或记录你的令牌。</p><div className='action-row'><UButton disabled={authBusy === 'device'} onClick={startDevice}>{authBusy === 'device' ? '正在获取验证码…' : device ? '重新获取验证码' : '获取设备验证码'}</UButton></div>{device && <div className='rattle-device'><span>请打开 <a href={device.verificationUri} target='_blank' rel='noopener noreferrer'>github.com/login/device</a> 并输入这串验证码：</span><strong>{device.userCode}</strong><p role='status'>{device.status}</p>{device.intervalMs && <button type='button' onClick={() => setDevice(null)}>取消等待</button>}</div>}</section>
            <section><header><h3>② 使用 Fine-grained 个人访问令牌</h3></header><label className='rattle-field'><span>Fine-grained PAT</span><input type='password' value={pat} onChange={event => setPat(event.target.value)} placeholder='github_pat_…' autoComplete='off' spellCheck='false' /></label><p>仅选择公开仓库与 <code>anthropics/rattle</code>；权限给 <strong>Issues: Read and write</strong> 即可参与评论与 Reaction，<code>Contents: Read-only</code> 可选。</p><div className='action-row'><UButton disabled={authBusy === 'pat'} onClick={connectPat}>{authBusy === 'pat' ? '正在验证…' : '用令牌连接'}</UButton></div></section>
            <p className='rattle-auth__security'><GitHubIcon name='shield' size={16} />令牌只保存在当前标签页的 <code>sessionStorage</code>，不会写进站点文件或发送给 GitHub 与你的 Worker 之外的任何地方。</p>
          </div>}
        </div>
      </div>}
    </div>
  );
}