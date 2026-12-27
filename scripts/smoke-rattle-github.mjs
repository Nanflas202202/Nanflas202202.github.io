// 爱莉的吃瓜专页 · 在线功能小考～♪
// 用 jsdom + 一只「小木偶 fetch」假装 GitHub 与 Worker：不联网、不消耗额度，更不会真的往 PR 里发测试评论。
// 检查：游客态、PAT 连接、设备流轮询、GraphQL 状态灯、PR reaction 送出/收回、同步最新、评论预览与发表、评论级 reaction、引用回复、退出连接。
import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rattleDir = join(root, 'pages', 'rattle');
const jsdomEntry = join(root, 'node_modules', 'jsdom', 'lib', 'api.js');
const jsdomModule = await import(pathToFileURL(jsdomEntry).href);
const { JSDOM, VirtualConsole } = jsdomModule.default || jsdomModule;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function waitUntil(predicate, timeoutMs = 4000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    let ok = false;
    try { ok = predicate(); } catch (error) { ok = false; }
    if (ok) return true;
    await wait(25);
  }
  return false;
}

let passed = 0;
const failures = [];
function check(name, condition, detail) {
  if (condition) { passed++; return; }
  failures.push(name + (detail === undefined ? '' : ' → ' + detail));
  console.log('  ✗ ' + name + (detail === undefined ? '' : ' → ' + detail));
}

// ============================================================
// 小木偶 GitHub：服务端的小账本
// ============================================================
const calls = [];
let tokenPolls = 0;
let nextReactionId = 987000;
let nextCommentId = 900000;
let nextCommentReactionId = 778000;
// 某条评论上「已存在」的 reaction 小账本。评论 1001 上 tester 已经点亮了 ❤️（id 7001）～
const commentReactionStore = new Map([
  ['1001', [
    { id: 7001, content: 'heart', user: { login: 'tester' } },
    { id: 7002, content: '+1', user: { login: 'alice' } },
  ]],
]);
const rawUser = { login: 'tester', name: '测试小星', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4', html_url: 'https://github.com/tester' };
const server = {
  counts: { '+1': 10, '-1': 0, laugh: 0, hooray: 0, confused: 0, heart: 6, rocket: 1, eyes: 4 },
  mine: new Map([['heart', 555]]), // content → reaction id
};
const totalOf = () => Object.values(server.counts).reduce((a, b) => a + b, 0);
const GQL = { '+1': 'THUMBS_UP', '-1': 'THUMBS_DOWN', laugh: 'LAUGH', hooray: 'HOORAY', confused: 'CONFUSED', heart: 'HEART', rocket: 'ROCKET', eyes: 'EYES' };

const rawPR = {
  number: 27, title: 'No Thanks', state: 'closed', merged: false, draft: false,
  user: { login: 'bond15', avatar_url: '' },
  created_at: '2026-12-18T17:58:10Z', updated_at: '2026-12-27T02:45:00Z', closed_at: '2026-12-22T21:48:59Z', merged_at: null,
  base: { label: 'anthropics:main', ref: 'main', sha: 'base123' }, head: { label: 'bond15:version2', ref: 'version2', sha: 'head456' },
  commits: 1, changed_files: 59151, additions: 0, deletions: 13271239, comments: 3, review_comments: 1,
  body: 'Have a good day\n\n**最新同步**回来的描述～', html_url: 'https://github.com/anthropics/rattle/pull/27', diff_url: 'https://github.com/anthropics/rattle/pull/27.diff', patch_url: 'https://github.com/anthropics/rattle/pull/27.patch',
};
const rawComments = [
  { id: 1001, user: { login: 'alice', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/11?v=4' }, created_at: '2026-12-20T01:00:00Z', updated_at: '2026-12-20T01:00:00Z', body: 'Synced comment **one**', reactions: { total_count: 3, '+1': 2, heart: 1 } },
  { id: 1002, user: { login: 'bob', type: 'User' }, created_at: '2026-12-20T02:00:00Z', updated_at: '2026-12-20T02:00:00Z', body: 'Synced comment two', reactions: { total_count: 0 } },
  { id: 1003, user: { login: 'tester', type: 'User' }, created_at: '2026-12-20T03:00:00Z', updated_at: '2026-12-20T03:00:00Z', body: 'From the future sync', reactions: { total_count: 0 } },
];
const rawReviews = [
  { id: 2001, user: { login: 'rev1', avatar_url: 'https://avatars.githubusercontent.com/u/21?v=4' }, state: 'APPROVED', submitted_at: '2026-12-21T01:00:00Z', body: 'LGTM' },
  { id: 2002, user: { login: 'rev2' }, state: 'COMMENTED', submitted_at: '2026-12-21T02:00:00Z', body: 'nice' },
];
const rawReviewComments = [
  { id: 3001, user: { login: 'coder' }, created_at: '2026-12-21T03:00:00Z', path: 'README.md', line: 1, original_line: 1, start_line: null, side: 'RIGHT', body: 'hmm', diff_hunk: '@@ -1 +0,0 @@\n-hello', reactions: { total_count: 1, '+1': 1 }, pull_request_review_id: 2001 },
];
const rawCommits = [
  { sha: '7caae6aff48f3a6f19cfbbc8a2e556cfd074f8ca', commit: { message: 'fixed', author: { name: 'bond15', date: '2026-12-18T17:55:31Z' } }, html_url: 'https://github.com/anthropics/rattle/commit/7caae6a' },
];

function mockResponse(status, body, extraHeaders = {}) {
  const textBody = body === undefined ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
  const headers = new Headers({ 'content-type': 'application/json', ...extraHeaders });
  return { ok: status >= 200 && status < 300, status, headers, async text() { return textBody; }, async json() { return JSON.parse(textBody); } };
}

async function puppetFetch(input, options = {}) {
  const url = String(input);
  const method = String(options.method || 'GET').toUpperCase();
  const headers = options.headers || {};
  const auth = headers.authorization || headers.Authorization || '';
  let parsedBody = null;
  if (options.body) { try { parsedBody = JSON.parse(options.body); } catch (error) { parsedBody = options.body; } }
  calls.push({ url, method, auth, body: parsedBody });
  const u = new URL(url);

  if (u.hostname === 'envoy.test') {
    if (method === 'POST' && u.pathname === '/login/device/code') {
      return mockResponse(200, { device_code: 'devcode123', user_code: 'ABCD-EFGH', verification_uri: 'https://github.com/login/device', expires_in: 900, interval: 1 });
    }
    if (method === 'POST' && u.pathname === '/login/oauth/access_token') {
      tokenPolls += 1;
      if (parsedBody && parsedBody.device_code !== 'devcode123') return mockResponse(200, { error: 'bad_verification_code' });
      if (tokenPolls === 1) return mockResponse(200, { error: 'authorization_pending', error_description: 'still waiting' });
      return mockResponse(200, { access_token: 'device_token_ok', token_type: 'bearer', scope: 'public_repo' });
    }
    return mockResponse(404, { error: 'not_found' });
  }

  if (u.hostname !== 'api.github.com') return mockResponse(500, { message: 'unexpected host ' + u.hostname });
  const path = u.pathname;

  if (path === '/user' && method === 'GET') {
    if (auth === 'Bearer pat_ok' || auth === 'Bearer device_token_ok') return mockResponse(200, rawUser);
    return mockResponse(401, { message: 'Bad credentials' });
  }
  if (path === '/graphql' && method === 'POST') {
    const groups = Object.keys(GQL).map((key) => ({ content: GQL[key], viewerHasReacted: server.mine.has(key), reactors: { totalCount: server.counts[key] } }));
    return mockResponse(200, { data: { repository: { pullRequest: { reactionGroups: groups } } } });
  }
  if (path === '/repos/anthropics/rattle/pulls/27' && method === 'GET') return mockResponse(200, rawPR);
  if (path === '/repos/anthropics/rattle/pulls/27/reviews' && method === 'GET') return mockResponse(200, rawReviews);
  if (path === '/repos/anthropics/rattle/pulls/27/comments' && method === 'GET') return mockResponse(200, rawReviewComments);
  if (path === '/repos/anthropics/rattle/pulls/27/commits' && method === 'GET') return mockResponse(200, rawCommits);
  if (path === '/repos/anthropics/rattle/issues/27' && method === 'GET') {
    return mockResponse(200, { locked: false, reactions: { total_count: totalOf(), ...server.counts } });
  }
  if (path === '/repos/anthropics/rattle/issues/27/comments' && method === 'GET') return mockResponse(200, rawComments);
  if (path === '/repos/anthropics/rattle/issues/27/comments' && method === 'POST') {
    if (auth !== 'Bearer pat_ok' && auth !== 'Bearer device_token_ok') return mockResponse(401, { message: 'Bad credentials' });
    const created = { id: ++nextCommentId, user: { login: 'tester', type: 'User', avatar_url: rawUser.avatar_url }, created_at: '2026-12-27T02:50:00Z', updated_at: '2026-12-27T02:50:00Z', body: (parsedBody && parsedBody.body) || '', reactions: { total_count: 0 } };
    return mockResponse(201, created);
  }
  // 评论级 reaction：GET 列表 / POST 送出 / DELETE 收回
  const commentReactionPath = /^\/repos\/anthropics\/rattle\/issues\/comments\/(\d+)\/reactions$/.exec(path);
  if (commentReactionPath && method === 'GET') {
    return mockResponse(200, commentReactionStore.get(commentReactionPath[1]) || []);
  }
  if (commentReactionPath && method === 'POST') {
    if (auth !== 'Bearer pat_ok' && auth !== 'Bearer device_token_ok') return mockResponse(401, { message: 'Bad credentials' });
    const content = parsedBody && parsedBody.content;
    if (!GQL[content]) return mockResponse(422, { message: 'bad content' });
    const cid = commentReactionPath[1];
    const list = commentReactionStore.get(cid) || [];
    const existing = list.find((r) => r.content === content && r.user && r.user.login === 'tester');
    if (existing) return mockResponse(200, existing);
    const created = { id: ++nextCommentReactionId, content, user: { login: 'tester' }, created_at: '2026-12-27T02:50:00Z' };
    list.push(created);
    commentReactionStore.set(cid, list);
    return mockResponse(201, created);
  }
  const commentReactionDeletePath = /^\/repos\/anthropics\/rattle\/issues\/comments\/(\d+)\/reactions\/(\d+)$/.exec(path);
  if (commentReactionDeletePath && method === 'DELETE') {
    if (auth !== 'Bearer pat_ok' && auth !== 'Bearer device_token_ok') return mockResponse(401, { message: 'Bad credentials' });
    const list = commentReactionStore.get(commentReactionDeletePath[1]) || [];
    const id = Number(commentReactionDeletePath[2]);
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return mockResponse(404, { message: 'Not Found' });
    list.splice(index, 1);
    return mockResponse(204, '');
  }
  if (path === '/repos/anthropics/rattle/issues/27/reactions' && method === 'GET') {
    const content = u.searchParams.get('content') || '';
    const items = [];
    if (server.mine.has(content)) items.push({ id: server.mine.get(content), content, user: { login: 'tester' } });
    items.push({ id: 111, content, user: { login: 'someone-else' } });
    return mockResponse(200, items);
  }
  if (path === '/repos/anthropics/rattle/issues/27/reactions' && method === 'POST') {
    if (auth !== 'Bearer pat_ok' && auth !== 'Bearer device_token_ok') return mockResponse(401, { message: 'Bad credentials' });
    const content = parsedBody && parsedBody.content;
    if (!Object.prototype.hasOwnProperty.call(server.counts, content)) return mockResponse(422, { message: 'bad content' });
    if (server.mine.has(content)) return mockResponse(200, { id: server.mine.get(content), content, user: { login: 'tester' } });
    const id = ++nextReactionId;
    server.mine.set(content, id);
    server.counts[content] += 1;
    return mockResponse(201, { id, content, user: { login: 'tester' }, created_at: '2026-12-27T02:50:00Z' });
  }
  const reactionMatch = /^\/repos\/anthropics\/rattle\/issues\/27\/reactions\/(\d+)$/.exec(path);
  if (reactionMatch && method === 'DELETE') {
    const id = Number(reactionMatch[1]);
    for (const [content, mineId] of Array.from(server.mine.entries())) {
      if (mineId === id) { server.mine.delete(content); server.counts[content] -= 1; return mockResponse(204, ''); }
    }
    return mockResponse(404, { message: 'Not Found' });
  }
  return mockResponse(404, { message: 'Not Found (puppet) ' + method + ' ' + path });
}

// ============================================================
// 搭起小舞台
// ============================================================
const htmlPath = join(rattleDir, 'legacy.html');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => { if (!/Not implemented/.test(error.message)) errors.push(error.message); });
virtualConsole.on('error', (...args) => errors.push(args.join(' ')));
const dom = new JSDOM(readFileSync(htmlPath, 'utf8'), {
  url: pathToFileURL(htmlPath).href,
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  virtualConsole,
  beforeParse(window) {
    window.fetch = puppetFetch;
    window.HTMLElement.prototype.scrollIntoView = function () {};
    window.scrollTo = function () {};
  },
});
const { window } = dom;
if (window.document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }));
await wait(600);

const doc = window.document;
const $ = (selector) => doc.querySelector(selector);
const $$ = (selector) => Array.from(doc.querySelectorAll(selector));
const text = (selector) => ($(selector)?.textContent || '').trim();
const gh = window.RattleGitHub;
check('小管家已挂到 window.RattleGitHub', !!gh && typeof gh.syncSnapshot === 'function');
const reactionButton = (key) => doc.querySelector('#reaction-board button[data-reaction="' + key + '"]');
const reactionCount = (key) => Number((reactionButton(key)?.querySelector('.n')?.textContent || '0').replace(/,/g, ''));
const callsTo = (fragment) => calls.filter((c) => c.url.indexOf(fragment) !== -1);

// ============================================================
// 1. 游客态：一封信也不偷偷寄出
// ============================================================
console.log('== 游客态 ==');
check('游客状态文案', text('#gh-status-text').includes('游客模式') && text('#gh-status-text').includes('2026-12-27 12:22'), text('#gh-status-text'));
check('游客态按钮是「连接 GitHub」', text('#account-button') === '连接 GitHub' && $('#account-modal').hidden);
check('游客态评论区提示连接', !$('#composer-signed-out').hidden && $('#composer-signed-in').hidden);
check('打开页面没有发任何网络请求', calls.length === 0, calls.map((c) => c.url).join(', ').slice(0, 200));
check('reactions 是 8 个可点击按钮，初始都没点亮', $$('#reaction-board button.reaction-cell').length === 8 && $$('#reaction-board button.reaction-cell[aria-pressed="true"]').length === 0);
check('初始 reaction 计数来自静态快照', reactionCount('+1') === 11720 && reactionCount('heart') === 1421);
const firstAvatarImg = doc.querySelector('#comment-list img.avatar-img');
check('评论头像默认用静态快照里记录的真头像 URL', !!firstAvatarImg && firstAvatarImg.getAttribute('src') === window.RATTLE_SNAPSHOT.comments[0].avatarUrl && /^https:\/\//.test(firstAvatarImg.getAttribute('src') || ''));
firstAvatarImg.dispatchEvent(new window.Event('error'));
check('头像加载失败时温柔地露出字母兜底', firstAvatarImg.classList.contains('is-broken'));

reactionButton('+1').click();
await wait(60);
check('游客点 reaction → 弹出连接面板，不发请求', !$('#account-modal').hidden && calls.length === 0);
check('弹窗打开时 body 标记 modal-open', doc.body.classList.contains('modal-open'));
doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await wait(50);
check('按 Esc 关闭连接面板', $('#account-modal').hidden && !doc.body.classList.contains('modal-open'));
check('每条评论都带着「↩ 回复」与「＋ 表情」小按钮', $$('#comment-list .comment').every((li) => !!li.querySelector('button[data-reply-to]') && !!li.querySelector('button[data-picker-toggle]')));
$('#comment-list .comment button[data-reply-to]').click();
await wait(40);
check('游客点评论「回复」→ 弹出连接面板，评论框保持不动、不发请求', !$('#account-modal').hidden && $('#comment-input').value === '' && calls.length === 0);
doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await wait(40);
$('#comment-list .comment button[data-comment-react]').click();
await wait(40);
check('游客点评论上的已有表情 → 也弹出连接面板，不发请求', !$('#account-modal').hidden && calls.length === 0);
doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await wait(40);
check('再按 Esc 关闭面板', $('#account-modal').hidden);

// ============================================================
// 2. PAT 连接（先试一枚坏令牌，再换好的）
// ============================================================
console.log('== PAT 连接 ==');
$('#account-button').click();
await wait(50);
check('点击「连接 GitHub」打开面板，看到设备流与 PAT 两种方式', !$('#account-modal').hidden && !!$('#oauth-proxy-input') && !!$('#pat-input'));
check('OAuth 代理地址已预填为舰长部署的 Cloudflare Worker', $('#oauth-proxy-input').value === 'https://rattle-oauth-envoy.yslf2009.workers.dev' && gh.DEFAULT_PROXY_BASE === $('#oauth-proxy-input').value && gh.loadConfig().proxyBase === $('#oauth-proxy-input').value);
$('#oauth-proxy-input').value = '';
check('清空代理地址再点设备流 → 温柔提示，不发请求', await (async () => { $('#device-start').click(); await wait(50); return !$('#device-error').hidden && $('#device-error').textContent.indexOf('OAuth 代理地址') !== -1 && calls.length === 0; })());

$('#pat-input').value = 'pat_bad';
$('#pat-connect').click();
check('坏令牌：显示 GitHub 拒绝的原因', await waitUntil(() => !$('#pat-error').hidden && $('#pat-error').textContent.indexOf('过期或失效') !== -1), text('#pat-error'));
check('坏令牌后仍是游客', text('#account-button') === '连接 GitHub' && gh.loadToken() === '');

$('#pat-input').value = 'pat_ok';
$('#pat-connect').click();
check('好令牌：/user 通过并切入已连接态', await waitUntil(() => text('#account-button') === '@tester'));
check('状态栏显示已连接与静态快照提示', text('#gh-status-text').includes('@tester') && text('#gh-status-text').includes('已连接'), text('#gh-status-text'));
check('弹窗切到已连接视图', !$('#account-view-signedin').hidden && $('#account-view-signedout').hidden && text('#account-login') === 'tester');
check('令牌交给 sessionStorage / 内存保管，不在页面文字里', gh.loadToken() === 'pat_ok' && doc.body.textContent.indexOf('pat_ok') === -1);
check('评论区出现发表框', !$('#composer-signed-in').hidden && $('#composer-signed-out').hidden && text('#composer-login') === 'tester');
check('登录者的真头像出现在发表框与账号面板', $('#composer-avatar img.avatar-img')?.getAttribute('src') === rawUser.avatar_url && $('#account-avatar img.avatar-img')?.getAttribute('src') === rawUser.avatar_url);
const userCall = callsTo('/user').slice(-1)[0];
check('调用 /user 时带上了 Bearer，没把令牌放进 URL', userCall && userCall.auth === 'Bearer pat_ok' && userCall.url === 'https://api.github.com/user');

// GraphQL 状态灯与最新小账本
check('登录后向 GraphQL 问了自己的 reaction 状态', await waitUntil(() => calls.some((c) => c.url === 'https://api.github.com/graphql' && c.method === 'POST')));
check('GraphQL 计数替换了旧快照：共 21 个', await waitUntil(() => $('#reaction-board').textContent.includes('共 21 个')), $('#reaction-board').textContent.slice(0, 60));
check('❤️ 被标记为「已点亮」', reactionButton('heart').getAttribute('aria-pressed') === 'true' && reactionButton('heart').classList.contains('is-mine') && !!reactionButton('heart').querySelector('.mine-dot'));
check('其它 reaction 没有被误标', reactionButton('+1').getAttribute('aria-pressed') === 'false' && reactionButton('eyes').getAttribute('aria-pressed') === 'false');
$('.modal-close').click();
await wait(40);
check('× 按钮可关闭面板', $('#account-modal').hidden);

// ============================================================
// 3. reactions：送出 / 收回
// ============================================================
console.log('== reactions ==');
reactionButton('+1').click();
check('点 👍：POST 创建 reaction，201 后计数 +1', await waitUntil(() => reactionButton('+1').getAttribute('aria-pressed') === 'true' && reactionCount('+1') === 11 && $('#reaction-board').textContent.includes('共 22 个')), reactionCount('+1') + ' / ' + text('#gh-status-text'));
let reactionPost = calls.filter((c) => c.method === 'POST' && /\/issues\/27\/reactions$/.test(c.url)).slice(-1)[0];
check('POST 请求格式正确（URL、Bearer、content）', reactionPost && reactionPost.url === 'https://api.github.com/repos/anthropics/rattle/issues/27/reactions' && reactionPost.auth === 'Bearer pat_ok' && reactionPost.body.content === '+1');
check('送出后出现 toast 提示', !$('#toast').hidden && $('#toast').textContent.includes('reaction'));

reactionButton('+1').click();
check('再点 👍：DELETE 收回，计数回到 10 / 共 21', await waitUntil(() => reactionButton('+1').getAttribute('aria-pressed') === 'false' && reactionCount('+1') === 10 && $('#reaction-board').textContent.includes('共 21 个')));
check('DELETE 用的是服务器给的 reaction id', calls.some((c) => c.method === 'DELETE' && c.url === 'https://api.github.com/repos/anthropics/rattle/issues/27/reactions/' + nextReactionId));

reactionButton('heart').click();
check('收回 ❤️：先翻末尾的列表找到自己的 id，再 DELETE', await waitUntil(() => reactionButton('heart').getAttribute('aria-pressed') === 'false' && reactionCount('heart') === 5 && $('#reaction-board').textContent.includes('共 20 个')));
check('找 id 时带了 content 过滤并翻到末尾', calls.some((c) => c.method === 'GET' && c.url.indexOf('/issues/27/reactions?content=heart') !== -1));
check('心心的 DELETE 目标是自己的 555', calls.some((c) => c.method === 'DELETE' && c.url === 'https://api.github.com/repos/anthropics/rattle/issues/27/reactions/555'));

reactionButton('rocket').click();
check('点 🚀：新增成功，计数 1 → 2 / 共 21', await waitUntil(() => reactionButton('rocket').getAttribute('aria-pressed') === 'true' && reactionCount('rocket') === 2 && $('#reaction-board').textContent.includes('共 21 个')));
reactionButton('rocket').click();
check('再点 🚀：收回，计数回到 1 / 共 20', await waitUntil(() => reactionButton('rocket').getAttribute('aria-pressed') === 'false' && reactionCount('rocket') === 1 && $('#reaction-board').textContent.includes('共 20 个')));

// ============================================================
// 4. 同步最新数据
// ============================================================
console.log('== 同步最新 ==');
const beforeSyncCalls = calls.length;
$('#sync-button').click();
check('同步进行中：按钮禁用并显示同步中', await waitUntil(() => $('#sync-button').disabled && $('#sync-button').textContent.includes('同步中')));
check('同步完成：讨论数变为 3、审查 2、批注 1', await waitUntil(() => text('#count-comments') === '3' && text('#count-reviews') === '2' && text('#count-inline') === '1'), [text('#count-comments'), text('#count-reviews'), text('#count-inline')].join(','));
const syncCalls = calls.slice(beforeSyncCalls);
const wantedSyncUrls = [
  (c) => c.url.endsWith('/pulls/27'),
  (c) => c.url.endsWith('/issues/27'),
  (c) => c.url.includes('/issues/27/comments?'),
  (c) => c.url.includes('/pulls/27/reviews?'),
  (c) => c.url.includes('/pulls/27/comments?'),
  (c) => c.url.includes('/pulls/27/commits?'),
  (c) => c.url === 'https://api.github.com/graphql',
];
check('同步请求了 PR / issue / 评论 / 审查 / 批注 / 提交 / GraphQL', wantedSyncUrls.every((match) => syncCalls.some(match)), syncCalls.map((c) => c.url.replace('https://api.github.com/repos/anthropics/rattle', '')).join(' | ').slice(0, 300));
check('同步后按钮恢复可用', await waitUntil(() => !$('#sync-button').disabled && $('#sync-button').textContent.includes('同步最新')));
check('状态栏显示最近同步时间', text('#gh-status-text').includes('最近同步于 2026-12-27'), text('#gh-status-text'));
check('说明条改口为「同步到了这里」', text('#snapshot-note').includes('同步到了这里'));
check('讨论列表换成新鲜数据（3 条 / 1 页）', $$('#comment-list .comment').length === 3 && text('#comment-list .comment .comment-author') === 'alice' && text('#comment-summary').includes('第 1 / 1 页'), text('#comment-summary'));
const syncedFirst = $('#comment-list .comment');
check('同步回来的评论带着 GitHub 真头像与个人空间链接', syncedFirst.querySelector('img.avatar-img')?.getAttribute('src') === 'https://avatars.githubusercontent.com/u/11?v=4' && syncedFirst.querySelector('a.avatar-link')?.getAttribute('href') === 'https://github.com/alice' && syncedFirst.querySelector('.comment-author')?.getAttribute('href') === 'https://github.com/alice');
check('PR 正文换成了最新版本', text('#pr-body').includes('最新同步'));
check('审查列表也换上新鲜数据', $$('#review-list .review-item').length === 2 && text('#review-summary').includes('第 1 / 1 页'));
check('行内批注也同步到了', $$('#inline-list .inline-item').length === 1 && text('#inline-summary').includes('第 1 / 1 页'));
check('审查筛选计数同步更新（已批准 1 / 已评论 1）', text('#review-filters [data-count="APPROVED"]') === '1' && text('#review-filters [data-count="COMMENTED"]') === '1' && text('#review-filters [data-count="ALL"]') === '2');
check('GraphQL 又刷新了一次状态灯（当前无已点亮的）', await waitUntil(() => $$('#reaction-board .reaction-cell.is-mine').length === 0));
check('同步后用新账本覆盖了静态快照的计数', reactionCount('+1') === 10 && reactionCount('heart') === 5 && reactionCount('rocket') === 1 && reactionCount('eyes') === 4);
check('快照缓存里保存了最新一份（3 条讨论）', gh.loadCachedSnapshot() && gh.loadCachedSnapshot().comments.length === 3 && gh.loadCachedSnapshot().source.live === true);

// ============================================================
// 4.5 评论级 reaction：高亮已点亮、收回、表情小口袋送出与收回
// ============================================================
console.log('== 评论 reaction ==');
const commentEl = (id) => doc.getElementById('issuecomment-' + id);
const commentChip = (id, key) => { const li = commentEl(id); return li ? li.querySelector('button.chip-react-btn[data-comment-react="' + key + '"]') : null; };
const commentToggle = (id) => { const li = commentEl(id); return li ? li.querySelector('button[data-picker-toggle]') : null; };
check('评论已有表情变成可点按钮（1001：👍2、❤️1）', !!commentChip(1001, '+1') && !!commentChip(1001, 'heart') && commentEl(1001).querySelectorAll('button.chip-react-btn').length === 2);
check('悄悄读取当前页评论的 reaction 列表（翻到末尾）', await waitUntil(() => callsTo('/issues/comments/1001/reactions').some((c) => c.method === 'GET' && c.url.includes('per_page=100') && c.url.includes('page=1'))), callsTo('/issues/comments/1001/reactions').map((c) => c.url).join(', ').slice(0, 200));
check('登录者的 ❤️ 被认出来了：高亮且 aria-pressed=true', await waitUntil(() => { const h = commentChip(1001, 'heart'); return !!h && h.getAttribute('aria-pressed') === 'true' && h.classList.contains('is-mine'); }), (commentChip(1001, 'heart') || {}).outerHTML || 'no heart chip');
commentChip(1001, 'heart').click();
check('点评论上已点亮的 ❤️：收回后计数 1 → 0、按钮消失', await waitUntil(() => !commentChip(1001, 'heart') && commentEl(1001)?.querySelectorAll('button.chip-react-btn').length === 1));
check('收回用的是 GET 列表里找到的 id 7001（带 Bearer）', calls.some((c) => c.method === 'DELETE' && c.url === 'https://api.github.com/repos/anthropics/rattle/issues/comments/1001/reactions/7001' && c.auth === 'Bearer pat_ok'));
commentToggle(1001).click();
await wait(30);
let picker = commentEl(1001).querySelector('.react-picker');
check('点「＋ 表情」打开 8 枚表情的小口袋', !!picker && !picker.hidden && picker.querySelectorAll('.react-choice').length === 8 && commentToggle(1001).getAttribute('aria-expanded') === 'true');
picker.querySelector('.react-choice[data-comment-react="rocket"]').click();
check('从口袋点 🚀：POST 201 后评论上出现 🚀 1 并高亮为我的', await waitUntil(() => { const h = commentChip(1001, 'rocket'); return !!h && h.textContent.includes('1') && h.classList.contains('is-mine') && h.getAttribute('aria-pressed') === 'true'; }), commentEl(1001)?.querySelector('.comment-foot')?.innerHTML.slice(0, 200));
const commentReactionPost = calls.filter((c) => c.method === 'POST' && /\/issues\/comments\/1001\/reactions$/.test(c.url)).slice(-1)[0];
check('评论 reaction 的 POST 带着 Bearer 与 content=rocket', !!commentReactionPost && commentReactionPost.auth === 'Bearer pat_ok' && commentReactionPost.body.content === 'rocket');
check('送出后的 toast 提到这条评论的 reaction', !$('#toast').hidden && text('#toast').includes('评论') && text('#toast').includes('reaction'));
commentChip(1001, 'rocket').click();
check('再点评论上的 🚀：用新发的 id 778001 收回，计数归零', await waitUntil(() => !commentChip(1001, 'rocket') && commentEl(1001)?.querySelectorAll('button.chip-react-btn').length === 1));
check('评论 reaction DELETE 用的是服务器新发的 id 778001', calls.some((c) => c.method === 'DELETE' && c.url === 'https://api.github.com/repos/anthropics/rattle/issues/comments/1001/reactions/778001'));

// ============================================================
// 5. 发表评论（预览 + 空评论 + 真正提交给木偶）
// ============================================================
console.log('== 发表评论 ==');
window.location.hash = '#comments';
await wait(140);
check('切到讨论页，看到已登录的发表框', !$('#panel-comments').hidden && !$('#composer-signed-in').hidden);
$('#comment-submit').click();
await wait(60);
check('空评论不会发请求，只温柔提醒', text('#comment-status').includes('先写点什么') && callsTo('/issues/27/comments').filter((c) => c.method === 'POST').length === 0);
const commentText = '你好呀 **GitHub**，来自爱莉的小考卷～';
$('#comment-input').value = commentText;
$('#comment-input').dispatchEvent(new window.Event('input', { bubbles: true }));
$('#comment-preview-toggle').click();
check('点「预览」：安全笔墨把 Markdown 渲染进预览区', !$('#comment-preview').hidden && !!$('#comment-preview strong') && $('#comment-preview strong').textContent === 'GitHub' && $('#comment-preview-toggle').getAttribute('aria-expanded') === 'true');
await wait(30);
$('#comment-preview-toggle').click();
check('再点一次可收起预览', $('#comment-preview').hidden && $('#comment-preview-toggle').textContent === '预览');

$('#comment-submit').click();
check('点「发表评论」：POST 成功，列表多出一条（3 → 4）', await waitUntil(() => text('#count-comments') === '4' && text('#comment-list').includes('来自爱莉的小考卷')), text('#comment-status'));
const posted = calls.filter((c) => c.method === 'POST' && /\/issues\/27\/comments$/.test(c.url)).slice(-1)[0];
check('评论请求带着 Bearer 与完整 Markdown 原文', posted && posted.auth === 'Bearer pat_ok' && posted.body.body === commentText);
check('发表成功后输入框清空、状态提示成功', $('#comment-input').value === '' && text('#comment-status').includes('评论发表成功'));
check('新评论来自 tester 且带着格式化后的正文', $$('#comment-list .comment').some((li) => li.id === 'issuecomment-900001' && li.textContent.includes('tester') && li.querySelector('.markdown strong')?.textContent === 'GitHub'), $$('#comment-list .comment').map((li) => li.id).join(','));
const newCommentEl = doc.getElementById('issuecomment-900001');
check('新评论也带着自己的真头像与个人空间链接', !!newCommentEl.querySelector('img.avatar-img') && newCommentEl.querySelector('img.avatar-img').getAttribute('src') === rawUser.avatar_url && newCommentEl.querySelector('a.avatar-link').getAttribute('href') === 'https://github.com/tester');
check('评论计数、摘要与速记一起更新', text('#count-comments') === '4' && text('#comment-summary').includes('共 4 条讨论') && text('#fun-facts').includes('1,877') === false);
check('评论缓存也跟上了（4 条）', gh.loadCachedSnapshot() && gh.loadCachedSnapshot().comments.length === 4);

// ============================================================
// 5.5 引用回复：一键引用 + @作者，发表后作为带引用的新评论渲染
// ============================================================
console.log('== 引用回复 ==');
commentEl(1001).querySelector('button[data-reply-to]').click();
await wait(40);
check('点评论的「↩ 回复」：原评论变成 Markdown 引用，并 @alice', $('#comment-input').value === '> Synced comment **one**\n\n@alice ', JSON.stringify($('#comment-input').value));
check('评论框下方的状态提示正在引用谁', text('#comment-status').includes('引用') && text('#comment-status').includes('alice'), text('#comment-status'));
$('#comment-input').value += '谢谢你的分享～';
$('#comment-input').dispatchEvent(new window.Event('input', { bubbles: true }));
$('#comment-submit').click();
check('发表引用回复：作为一条新评论送给 GitHub（4 → 5）', await waitUntil(() => text('#count-comments') === '5' && text('#comment-list').includes('谢谢你的分享')), text('#comment-status'));
const replyPost = calls.filter((c) => c.method === 'POST' && /\/issues\/27\/comments$/.test(c.url)).slice(-1)[0];
check('回复正文 = 引用原评论 + @alice + 自己的话', !!replyPost && replyPost.body.body === '> Synced comment **one**\n\n@alice 谢谢你的分享～', replyPost && replyPost.body.body);
const replyEl = commentEl(900002);
check('新回复在列表中渲染出引用块与可点的 @alice 提及', !!replyEl && !!replyEl.querySelector('blockquote') && replyEl.querySelector('blockquote').textContent.includes('Synced comment') && !!replyEl.querySelector('.markdown a.mention') && replyEl.querySelector('.markdown a.mention').textContent.includes('alice'), replyEl ? replyEl.querySelector('.markdown')?.innerHTML.slice(0, 260) : 'reply element missing');
check('回复后计数、缓存与总结都更新到 5 条', text('#comment-summary').includes('共 5 条讨论') && gh.loadCachedSnapshot() && gh.loadCachedSnapshot().comments.length === 5);
check('回复也带着自己的「回复 / 表情」小尾巴', !!replyEl && !!replyEl.querySelector('button[data-reply-to]') && !!replyEl.querySelector('button[data-picker-toggle]'));

// ============================================================
// 6. 退出连接
// ============================================================
console.log('== 退出连接 ==');
$('#account-button').click();
await wait(40);
check('已连接时点账号按钮：面板显示退出按钮', !$('#account-modal').hidden && !$('#account-view-signedin').hidden && !!$('#account-signout'));
$('#account-signout').click();
await wait(60);
check('退出后回到游客态，凭据被擦掉', text('#account-button') === '连接 GitHub' && text('#gh-status-text').includes('游客模式') && gh.loadToken() === '');
check('退出后发表框回到游客提示', !$('#composer-signed-out').hidden && $('#composer-signed-in').hidden);
check('退出后 reaction 状态灯熄灭但数字保留', $$('#reaction-board .reaction-cell[aria-pressed="true"]').length === 0 && reactionCount('heart') === 5);
check('退出后弹窗显示两种登录方式', !$('#account-view-signedout').hidden && $('#account-view-signedin').hidden);

// ============================================================
// 7. OAuth 设备流（经过小木偶 Worker）
// ============================================================
console.log('== OAuth 设备流 ==');
$('#oauth-proxy-input').value = 'https://envoy.test/';
tokenPolls = 0;
const beforeDeviceCalls = calls.length;
$('#device-start').click();
check('点「获取设备验证码」：向代理请求并显示 8 位小暗号', await waitUntil(() => !$('#device-flow').hidden && text('#device-code') === 'ABCD-EFGH'), text('#device-error'));
const deviceCall = calls.slice(beforeDeviceCalls).find((c) => c.url === 'https://envoy.test/login/device/code');
check('设备码请求：POST + JSON + 只申请 public_repo', deviceCall && deviceCall.method === 'POST' && deviceCall.body.scope === 'public_repo');
check('验证链接指向 github.com/login/device', $('#device-link').getAttribute('href') === 'https://github.com/login/device');
check('状态显示正在等待授权', text('#device-status').includes('等待'));
check('第一次轮询：authorization_pending → 继续乖乖等待', await waitUntil(() => tokenPolls >= 1 && text('#device-status').includes('还在等你'), 2500), text('#device-status') + ' polls=' + tokenPolls);
check('第二次轮询拿到令牌 → 验证 /user → 已连接 @tester', await waitUntil(() => text('#account-button') === '@tester' && $('#device-flow').hidden, 4000), text('#device-error'));
const tokenCall = calls.filter((c) => c.url === 'https://envoy.test/login/oauth/access_token').slice(-1)[0];
check('轮询只把 device_code 交给代理（没有 client_secret）', tokenCall && tokenCall.body.device_code === 'devcode123' && !('client_secret' in tokenCall.body));
check('设备流令牌被用于 /user，且保存在会话里', calls.some((c) => c.url === 'https://api.github.com/user' && c.auth === 'Bearer device_token_ok') && gh.loadToken() === 'device_token_ok');
check('代理地址被记住（localStorage / 内存）', gh.loadConfig().proxyBase === 'https://envoy.test');
check('连上后弹窗显示已连接视图', !$('#account-view-signedin').hidden && text('#account-login') === 'tester');
check('页面文字里没有泄露任何令牌', !doc.body.textContent.includes('device_token_ok') && !doc.body.textContent.includes('devcode123'));

check('全程没有运行时错误', errors.length === 0, errors.join(' | ').slice(0, 300));

window.close();
console.log('\n吃瓜专页在线 smoke：' + passed + ' 项通过' + (failures.length ? '，' + failures.length + ' 项失败：\n  - ' + failures.join('\n  - ') : '，零失败 ✨'));
process.exit(failures.length ? 1 : 0);