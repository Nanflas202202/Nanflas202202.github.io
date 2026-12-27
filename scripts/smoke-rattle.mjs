// 爱莉的吃瓜专页小考场～♪
// 直接检查源目录 pages/rattle（不依赖 dist，也不联网）：
//   1. 安全笔墨：Markdown 渲染器的格式、防 XSS 小考，以及全部快照内容的逐条审计；
//   2. 舞台预演：用 jsdom 点亮标签页、搜索、筛选、翻页与评论深链接。
import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rattleDir = join(root, 'pages', 'rattle');

const jsdomEntry = join(root, 'node_modules', 'jsdom', 'lib', 'api.js');
const jsdomModule = await import(pathToFileURL(jsdomEntry).href);
const { JSDOM, VirtualConsole } = jsdomModule.default || jsdomModule;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let passed = 0;
const failures = [];
function check(name, condition, detail) {
  if (condition) { passed++; return; }
  failures.push(name + (detail === undefined ? '' : ' → ' + detail));
  console.log('  ✗ ' + name + (detail === undefined ? '' : ' → ' + detail));
}

// ============================================================
// 第一幕：安全笔墨
// ============================================================
await import(pathToFileURL(join(rattleDir, 'markdown.js')).href);
const { render } = globalThis.RattleMarkdown;

function fragment(html) {
  return new JSDOM('<!doctype html><body><div id="x">' + html + '</div>').window.document.getElementById('x');
}

const markdownCases = [
  ['plain', 'LGTM', (el) => el.textContent.trim() === 'LGTM' && el.firstElementChild.tagName === 'P'],
  ['bold / italic / strike', '**bold** and *em* and ~~gone~~', (el) => el.querySelector('strong')?.textContent === 'bold' && el.querySelector('em')?.textContent === 'em' && el.querySelector('del')?.textContent === 'gone'],
  ['markdown link', '[click](https://example.com/a?x=1&y=2)', (el) => { const a = el.querySelector('a'); return a && a.href === 'https://example.com/a?x=1&y=2' && a.rel.includes('noopener'); }],
  ['bare autolink', 'see https://example.com/a?x=1&y=2.', (el) => { const a = el.querySelector('a'); return a && a.getAttribute('href') === 'https://example.com/a?x=1&y=2' && el.textContent.endsWith('.'); }],
  ['markdown image', '![alt text](https://example.com/pic.png)', (el) => { const i = el.querySelector('img'); return i && i.src === 'https://example.com/pic.png' && i.alt === 'alt text' && i.getAttribute('loading') === 'lazy'; }],
  ['html img whitelist', '<img src="https://example.com/a.png" alt="yo" onerror="alert(1)" width="640" height="480">', (el) => { const i = el.querySelector('img'); return i && i.getAttribute('onerror') === null && i.getAttribute('width') === '640'; }],
  ['html img xss stays text', '<img src=x onerror=alert(1)>', (el) => el.querySelector('img') === null && el.textContent.includes('<img src=x onerror=alert(1)>')],
  ['script tag escaped', '<script>alert("xss")</script>', (el) => el.querySelector('script') === null && el.textContent.includes('<script>')],
  ['javascript link refused', '[click](javascript:alert(1))', (el) => el.querySelector('a') === null],
  ['javascript image refused', '![x](javascript:alert(1))', (el) => el.querySelector('img') === null],
  ['data image refused', '![x](data:text/html;base64,PHNjcmlwdD4=)', (el) => el.querySelector('img') === null],
  ['img attribute breakout', '<img src="https://example.com/a.png" title="x\\" onerror=alert(1)">', (el) => { const i = el.querySelector('img'); return i && i.getAttribute('onerror') === null; }],
  ['markdown attribute breakout', '[x](https://example.com/\\" onmouseover=\\"alert(1))', (el) => { const a = el.querySelector('a'); return !a || a.getAttribute('onmouseover') === null; }],
  ['raw anchor escaped', '<a href="javascript:alert(1)">x</a>', (el) => el.querySelector('a') === null],
  ['sub allowed', 'h<sub>2</sub>O', (el) => el.querySelector('sub')?.textContent === '2'],
  ['sub inner html escaped', '<sub><img src=x onerror=alert(1)></sub>', (el) => el.querySelector('img') === null && el.textContent.includes('<img src=x')],
  ['sub inner safe img keeps safe attrs', '<sub><img src="https://example.com/a.png" onerror="alert(1)"></sub>', (el) => { const i = el.querySelector('sub img'); return i && i.getAttribute('onerror') === null; }],
  ['inline code escaped', 'use `a < b && c > d` here', (el) => el.querySelector('code')?.textContent === 'a < b && c > d'],
  ['code fence escaped', '```html\n<script>alert(1)</script>\n```', (el) => el.querySelector('pre.code-block') && el.querySelector('script') === null && el.querySelector('pre code').textContent.includes('<script>')],
  ['blockquote with emphasis', '> quoted **text**\n> second', (el) => el.querySelector('blockquote strong')?.textContent === 'text'],
  ['unordered list', '- one\n- two', (el) => el.querySelectorAll('ul li').length === 2],
  ['heading', '### hello', (el) => el.querySelector('h3')?.textContent === 'hello'],
  ['underscore words stay intact', 'snake_case_name stays', (el) => el.querySelector('em') === null],
  ['html comment hidden like GitHub', '<!-- secret reasoning -->\n### Title\nhello', (el) => !el.textContent.includes('secret reasoning') && el.querySelector('h3')?.textContent === 'Title'],
  ['comment inside inline code kept', '`<!-- kept -->`', (el) => el.querySelector('code')?.textContent === '<!-- kept -->'],
  ['emoji shortcode lights up', 'LGTM :rocket:', (el) => el.textContent.includes('🚀')],
  ['mention becomes a profile link', '你好 @alice 和 @bob-2！', (el) => { const links = el.querySelectorAll('a.mention'); return links.length === 2 && links[0].getAttribute('href') === 'https://github.com/alice' && links[0].textContent === '@alice' && links[1].getAttribute('href') === 'https://github.com/bob-2' && links[1].rel.includes('noopener'); }],
  ['emails are not mentions', 'mail a@b.com stays', (el) => el.querySelector('a.mention') === null && el.textContent.includes('a@b.com')],
  ['mention inside code stays text', '`@alice`', (el) => el.querySelector('a.mention') === null && el.querySelector('code')?.textContent === '@alice'],
  ['mention inside a markdown link stays safe', '[profile](https://example.com/@alice)', (el) => el.querySelectorAll('a').length === 1 && el.querySelector('a').getAttribute('href') === 'https://example.com/@alice'],
  ['br allowed', '<br>next', (el) => el.querySelector('br') !== null],
];

for (const [name, text, verify] of markdownCases) {
  let el;
  try { el = fragment(render(text)); } catch (error) { check(name, false, 'threw ' + error.message); continue; }
  check(name, !!verify(el), JSON.stringify(el.innerHTML).slice(0, 160));
}
console.log('安全笔墨格式/防注入小考：' + (failures.length ? '有 ✗' : '全部通过') + ' ✓');

// 全量审计：把快照里每一段公开文字都过一遍小笔墨，看看输出的标签与属性是否全都守规矩。
const snapshotSandbox = { window: {} };
vm.runInNewContext(readFileSync(join(rattleDir, 'data.js'), 'utf8'), snapshotSandbox, { filename: 'pages/rattle/data.js' });
const snapshot = snapshotSandbox.window.RATTLE_SNAPSHOT;

const allowedTags = new Set(['P', 'BR', 'STRONG', 'EM', 'DEL', 'CODE', 'PRE', 'A', 'IMG', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'H3', 'H4', 'H5', 'H6', 'HR', 'SUB', 'SUP']);
const allowedAttrs = {
  A: new Set(['href', 'target', 'rel', 'class']),
  IMG: new Set(['class', 'src', 'alt', 'loading', 'decoding', 'referrerpolicy', 'title', 'width', 'height']),
  PRE: new Set(['class', 'data-lang']),
  DEFAULT: new Set(['class']),
};
const violations = [];
let audited = 0;
function audit(label, text) {
  let htmlText;
  try { htmlText = render(text); } catch (error) { violations.push(label + ': threw ' + error.message); return; }
  audited++;
  const body = new JSDOM('<!doctype html><body><div id="r">' + htmlText + '</div>').window.document.getElementById('r');
  for (const el of body.querySelectorAll('*')) {
    const tag = el.tagName;
    if (!allowedTags.has(tag)) { violations.push(label + ': unexpected <' + tag + '>'); continue; }
    const allowed = allowedAttrs[tag] || allowedAttrs.DEFAULT;
    for (const attr of Array.from(el.attributes)) {
      if (!allowed.has(attr.name.toLowerCase())) violations.push(label + ': unexpected attribute ' + tag + '@' + attr.name);
    }
    if (tag === 'A' && (!/^https?:\/\//i.test(el.getAttribute('href') || '') || el.getAttribute('rel') !== 'noopener noreferrer nofollow')) violations.push(label + ': unsafe anchor');
    if (tag === 'A' && el.getAttribute('class') && el.getAttribute('class') !== 'mention') violations.push(label + ': unexpected anchor class ' + el.getAttribute('class'));
    if (tag === 'IMG' && !/^https?:\/\//i.test(el.getAttribute('src') || '')) violations.push(label + ': unsafe image src');
  }
  if (/<\s*(script|iframe|object|embed|svg|math|style|link|meta|form|base)\b/i.test(htmlText)) violations.push(label + ': suspicious raw tag');
}
for (const c of snapshot.comments) audit('comment#' + c.id, c.body);
for (const r of snapshot.reviews) audit('review#' + r.id, r.body || '');
for (const c of snapshot.reviewComments) audit('inline#' + c.id, c.body || '');
audit('pr.body', snapshot.pr.body);
audit('commit', snapshot.commits.map((c) => c.message).join('\n'));
check('全量快照渲染审计零违规', violations.length === 0, violations.slice(0, 4).join(' | '));
console.log('全量快照渲染审计：' + audited + ' 份文档，' + violations.length + ' 处违规');

// ============================================================
// 第二幕：舞台预演（jsdom 加载真实的 index.html 与三份脚本）
// ============================================================
const htmlPath = join(rattleDir, 'legacy.html');
const url = pathToFileURL(htmlPath).href;
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => { if (!/Not implemented/.test(error.message)) errors.push(error.message); });
virtualConsole.on('error', (...args) => errors.push(args.join(' ')));
const dom = new JSDOM(readFileSync(htmlPath, 'utf8'), { url, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole });
const { window } = dom;
window.HTMLElement.prototype.scrollIntoView = function () {};
window.scrollTo = function () {};
if (dom.window.document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }));
await wait(500);

const doc = window.document;
const $ = (selector) => doc.querySelector(selector);
const $$ = (selector) => Array.from(doc.querySelectorAll(selector));
const text = (selector) => ($(selector)?.textContent || '').trim();

// 首屏
check('标题是 PR #27「No Thanks」', text('#pr-title') === 'No Thanks' && doc.title.includes('No Thanks'));
check('状态徽章：已关闭 · 未合并', text('#pr-state').includes('已关闭') && text('#pr-state').includes('未合并'));
check('作者与北京时间正确', text('#pr-byline').includes('bond15') && text('#pr-byline').includes('2026-12-19 01:58'));
const authorAvatarLink = $('#pr-byline .byline-avatar-link');
const authorAvatarImg = authorAvatarLink ? authorAvatarLink.querySelector('img.avatar-img') : null;
check('发帖作者 bond15 的真头像来自 GitHub，并链接到他的空间', !!authorAvatarLink && authorAvatarLink.getAttribute('href') === 'https://github.com/bond15' && !!authorAvatarImg && authorAvatarImg.getAttribute('src') === snapshot.pr.authorAvatar && /^https:\/\/avatars\.githubusercontent\.com\//.test(authorAvatarImg.getAttribute('src') || ''));
check('仓库名与 #27 也都点亮成 GitHub 链接', $('.repo-line .repo-owner')?.getAttribute('href') === 'https://github.com/anthropics' && $('.repo-line .repo-name')?.getAttribute('href') === 'https://github.com/anthropics/rattle' && $('.repo-line .repo-pr-link')?.getAttribute('href') === 'https://github.com/anthropics/rattle/pull/27');
check('合并方向与提交数', text('#pr-branches').includes('bond15:version2') && text('#pr-branches').includes('anthropics:main'));
check('改动大数字', text('#pr-stats').includes('−13,271,239') && text('#pr-stats').includes('+0') && text('#pr-stats').includes('59,151'));
check('快照说明含抓取时间', text('#snapshot-note').includes('2026-12-27 12:22'), text('#snapshot-note').slice(0, 80));
check('正文完整渲染', text('#pr-body').includes('Have a good day') && text('#pr-body').includes('EDIT 5') && $$('#pr-body a').length >= 5);
check('四个标签计数', text('#count-comments') === '1,877' && text('#count-reviews') === '3,040' && text('#count-inline') === '67');
check('reactions 总账与八种表情', $('#reaction-board').textContent.includes('19,549') && $$('#reaction-board .reaction-cell').length === 8);
check('审查分布小账本', $('#review-board').textContent.includes('3,040') && $('#review-board').textContent.includes('2,846'));
check('吃瓜速记六条', $$('#fun-facts li').length === 6 && $('#fun-facts').textContent.includes('1,140') && $('#fun-facts').textContent.includes('1,725'));

// 讨论
check('初始显示概览', !$('#panel-overview').hidden && $('#panel-comments').hidden);
check('讨论首页 20 条', $$('#comment-list .comment').length === 20 && text('#comment-summary').includes('第 1 / 94 页'));
check('第一条是 Claude Approvals 机器人评论', text('#comment-list .comment .comment-author') === 'claude-approvals[bot]' && !!$('#comment-list .badge-bot'));
check('机器人评论的 HTML 注释已隐藏', !$('#comment-list .markdown').innerHTML.includes('claude-approvals:reasoning'));
check('评论区内没有脚本元素', $$('#comment-list .markdown script').length === 0);
const firstCommentEl = $('#comment-list .comment');
check('机器人评论的头像框通向它的应用空间，并留有字母兜底', firstCommentEl.querySelector('a.avatar-link')?.getAttribute('href') === 'https://github.com/apps/claude-approvals' && firstCommentEl.querySelector('.avatar-letter')?.textContent === 'C');
const humanEl = $$('#comment-list .comment').find((li) => li.querySelector('.comment-author')?.textContent === 'JuanForge');
const humanAvatarUrl = snapshot.comments.find((c) => c.author === 'JuanForge')?.avatarUrl || '';
check('普通评论者带着 GitHub 真头像，并链接到个人空间', !!humanEl && humanEl.querySelector('a.avatar-link').getAttribute('href') === 'https://github.com/JuanForge' && !!humanAvatarUrl && humanEl.querySelector('img.avatar-img').getAttribute('src') === humanAvatarUrl);
check('评论时间也是通往 GitHub 锚点的小链接', !!humanEl && /^https:\/\/github\.com\/anthropics\/rattle\/pull\/27#issuecomment-\d+$/.test(humanEl.querySelector('.comment-time-link')?.getAttribute('href') || ''));
check('头像懒加载且不发送来源页', $$('#comment-list img.avatar-img').length === 20 && $('#comment-list img.avatar-img').getAttribute('referrerpolicy') === 'no-referrer' && $('#comment-list img.avatar-img').getAttribute('loading') === 'lazy');
check('审查与行内批注也都戴上了可点的头像', $$('#review-list a.avatar-link img.avatar-img').length === 30 && $$('#inline-list a.avatar-link img.avatar-img').length === 15);

$$('#comment-pager .page-btn').find((b) => b.textContent === '2').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
check('点击页码翻到第 2 页', text('#comment-summary').includes('第 2 / 94 页') && doc.querySelector('#comment-list .comment').id !== 'issuecomment-1990814236');

const search = $('#comment-search');
search.value = 'LGTM';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await wait(300);
check('搜索 LGTM 得到 1,140 条并回到第 1 页', /找到 1,140 条/.test(text('#comment-summary')) && text('#comment-summary').includes('第 1 / 57 页'), text('#comment-summary'));
check('搜索结果都真的含 lgtm', $$('#comment-list .comment .markdown').every((el) => /lgtm/i.test(el.textContent)));

search.value = 'Noob-101-8988';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await wait(300);
check('按作者搜索得到 28 条', text('#comment-summary').includes('找到 28 条'), text('#comment-summary'));

search.value = '';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await wait(300);
const sort = $('#comment-sort');
sort.value = 'desc';
sort.dispatchEvent(new window.Event('change', { bubbles: true }));
await wait(60);
check('最新在前：第一条是刚发的 LGTM', text('#comment-list .comment .comment-author') === 'Nanflas202202');

// 审查
window.location.hash = '#reviews';
await wait(140);
check('切到审查标签', $('#tab-reviews').classList.contains('is-active') && !$('#panel-reviews').hidden && $('#panel-overview').hidden);
check('审查首页 30 条 / 共 102 页', $$('#review-list .review-item').length === 30 && text('#review-summary').includes('第 1 / 102 页'));
check('审查筛选计数已点亮', text('#review-filters [data-count="APPROVED"]') === '2,846' && text('#review-filters [data-count="CHANGES_REQUESTED"]') === '23');
const changesChip = $('#review-filters [data-filter="CHANGES_REQUESTED"]');
changesChip.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
check('「请求修改」筛选得到 23 条', text('#review-summary').includes('23 条') && $$('#review-list .review-item').length === 23 && $$('#review-list .review-icon').every((el) => el.classList.contains('changes')));
check('筛选按钮的 aria-pressed 正确', changesChip.getAttribute('aria-pressed') === 'true' && $('#review-filters [data-filter="ALL"]').getAttribute('aria-pressed') === 'false');

// 行内批注
window.location.hash = '#inline';
await wait(140);
check('切到行内批注', !$('#panel-inline').hidden && $$('#inline-list .inline-item').length === 15 && text('#inline-summary').includes('第 1 / 5 页'));
check('行内批注有路径、行号与 diff 片段', !!$('#inline-list .file-path') && !!$('#inline-list .line-chip') && !!$('#inline-list .hunk pre'));
$$('#inline-pager .page-btn').find((b) => /下一页/.test(b.textContent) && !b.disabled).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
check('行内批注翻到第 2 页', text('#inline-summary').includes('第 2 / 5 页'));

// 评论深链接
const deepIndex = 1000;
const deepComment = snapshot.comments[deepIndex];
window.location.hash = '#issuecomment-' + deepComment.id;
await wait(300);
const expectedPage = Math.floor(deepIndex / 20) + 1;
check('深链接切回讨论并翻到所在页', !$('#panel-comments').hidden && text('#comment-summary').includes('第 ' + expectedPage + ' / 94 页'), text('#comment-summary'));
const deepTarget = doc.getElementById('issuecomment-' + deepComment.id);
check('深链接目标被温柔地高亮', !!deepTarget && deepTarget.classList.contains('is-target'));

window.location.hash = '#overview';
await wait(140);
check('回到概览', !$('#panel-overview').hidden && $('#panel-comments').hidden);
check('全局没有内联事件或 javascript: 链接', $$('[onerror], [onload], [onclick]').length === 0 && $$('#comment-list a, #review-list a, #inline-list a, #pr-body a').every((a) => !/^\s*javascript:/i.test(a.getAttribute('href') || '')));
check('预演过程无运行时错误', errors.length === 0, errors.join(' | ').slice(0, 300));

window.close();

console.log('\n吃瓜专页 smoke：' + passed + ' 项通过' + (failures.length ? '，' + failures.length + ' 项失败：\n  - ' + failures.join('\n  - ') : '，零失败 ✨'));
process.exit(failures.length ? 1 : 0);