import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const bundle = readFileSync(resolve(dist, 'assets/react/app.js'), 'utf8');
// pnpm 的提升式布局把 jsdom 与依赖放在可解析的物理目录里。
const jsdomEntry = join(root, 'node_modules', 'jsdom', 'lib', 'api.js');
const jsdomModule = await import(pathToFileURL(jsdomEntry).href);
const { JSDOM, VirtualConsole } = jsdomModule.default || jsdomModule;
const wait = ms => new Promise(done => setTimeout(done, ms));
const plain = value => String(value).replace(/[\uE000-\uF8FF]/g, '').trim();
let routeList = [
  ['index.html', 'home', 'Yusulif Studio'],
  ['pages/products/index.html', 'products', '产品列表'],
  ['pages/webapps/index.html', 'webapps', 'WebApps'],
  ['pages/products/nfls-virus-trainer.html', 'nvt', '一个纯粹、免费、开源的安全工具'],
  ['pages/products/zako-countdown.html', 'zako', '把每一个值得期待的'],
  ['pages/studio/download-center.html', 'download', '选择分类或搜索名称'],
  ['pages/studio/changelog.html', 'changelog', '每一次进步'],
  ['pages/studio/history.html', 'history', '历史项目合集'],
  ['pages/legacy/index.html', 'about', '初三二班工作室'],
  ['pages/blog/index.html', 'blog-index', '收件箱'],
  ['pages/blog/post.html?id=test', 'blog-post', '时雨初风的博客'],
  ['404.html', 'not-found', '404'],
];
if (process.env.SMOKE_ROUTE) routeList = routeList.filter(([route]) => route === process.env.SMOKE_ROUTE);
if (!process.env.SMOKE_IS_WORKER) {
  // 旧版 react-uwp 与 jsdom 会在同一进程留下较大的全局样式缓存；每一页放进独立小进程里验证更干净。
  const cases = [...routeList.map(([route]) => route), 'missing'];
  let failed = false;
  for (const route of cases) {
    const child = spawnSync(process.execPath, ['--max-old-space-size=512', fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, SMOKE_IS_WORKER: '1', SMOKE_ROUTE: route } });
    if (child.status !== 0) failed = true;
  }
  console.log(failed ? 'React UWP smoke checks: FAILED' : 'React UWP smoke checks: all worker cases passed ✓');
  process.exit(failed ? 1 : 0);
}

function makeCanvasContext() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') return () => gradient;
      if (prop === 'measureText') return () => ({ width: 0 });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set() { return true; },
  });
}

async function mount(route) {
  const html = readFileSync(resolve(dist, route.split('?')[0]), 'utf8');
  const errors = [];
  const capture = (kind, args) => { if (errors.length >= 4) return; let message = kind; for (const value of args) { try { message += ' ' + String(value).slice(0, 1400); } catch { message += ' [unprintable]'; } } message = message.slice(0, 1800); errors.push(message); if (process.env.SMOKE_TRACE) console.log('      [capture] ' + message.slice(0, 1400)); };
  const vc = new VirtualConsole();
  vc.on('jsdomError', error => { const text = String(error); if (!/Could not parse CSS stylesheet|Not implemented: HTMLCanvasElement/.test(text)) capture('jsdomError', [error.message]); });
  vc.on('error', (...args) => capture('console.error', args));
  const dom = new JSDOM(html, { url: 'https://yusulif.test/' + route, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.HTMLCanvasElement.prototype.getContext = function () { return makeCanvasContext(); };
  if (!w.matchMedia) w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = function () {};
  if (process.env.SMOKE_TRACE) {
    const counts = { timeout: 0, interval: 0, raf: 0 };
    for (const name of ['setTimeout', 'setInterval']) { const original = w[name].bind(w); w[name] = (...args) => { if (counts[name]++ % 1000 === 0) console.log('      [timer] ' + name + ' #' + counts[name] + ' delay=' + args[1]); return original(...args); }; }
    const originalRaf = w.requestAnimationFrame.bind(w); w.requestAnimationFrame = cb => { if (counts.raf++ % 1000 === 0) console.log('      [timer] rAF #' + counts.raf); return originalRaf(cb); };
  }
  const opened = [];
  w.open = (url, target, features) => { opened.push({ url, target, features }); return null; };
  w.fetch = async url => {
    const file = resolve(dist, 'pages/blog/posts/test.md');
    if (String(url).includes('test.md')) return { ok: true, text: async () => readFileSync(file, 'utf8') };
    return { ok: false, status: 404, text: async () => '' };
  };
  if (process.env.SMOKE_TRACE) console.log('      [trace] before eval');
  w.eval(bundle);
  if (process.env.SMOKE_TRACE) console.log('      [trace] after eval DOM=' + w.document.documentElement.innerHTML.length + ' elements=' + w.document.querySelectorAll('*').length + ' styles=' + [...w.document.querySelectorAll('style')].map(x => x.textContent.length).join(','));
  return { dom, w, doc: w.document, errors, opened };
}

const reports = [];
for (const [route, page, needle] of routeList) {
  console.log('  · mounting ' + route);
  const env = await mount(route);
  const { doc } = env;
  try {
    const rootEl = doc.getElementById('root');
    assert.equal(rootEl.dataset.page, page, 'page identifier');
  } catch (error) { /* 404 renders a boot screen first; evaluated below */ }
  if (process.env.SMOKE_TRACE) console.log('      [trace] before wait');
  await wait(80);
  if (process.env.SMOKE_TRACE) console.log('      [trace] after wait');
  if (page === 'not-found') {
    assert.ok(doc.querySelector('.notfound-boot'), '404 should start with boot screen');
    await wait(1000);
    assert.ok(doc.querySelector('.notfound-card'), '404 should finish booting');
    assert.match(doc.querySelector('.notfound-code').textContent, /4.*4/);
    assert.equal(plain(doc.querySelector('.notfound-actions a, .notfound-actions button').textContent), '返回主页');
    assert.equal(doc.querySelector('.notfound-card').querySelector('h1').textContent, '目标页面不存在 · 已偏离航线');
    assert.match(doc.querySelector('.notfound-brand img.site-logo').getAttribute('src'), /assets\/brand\/yusulif-studio-logo\.webp$/);
    assert.match(doc.querySelector('.acrylic-bridge').getAttribute('style'), /--uwp-acrylic-20-background/);
  } else {
    assert.ok(doc.querySelector('.app-shell'), 'app shell mounted; errors=' + env.errors.join(' | ') + '; body=' + doc.body.textContent.slice(0,300));
    assert.equal(doc.querySelector('.boot-fallback'), null, 'React replaced boot fallback');
    assert.ok(doc.body.textContent.includes(needle), 'contains expected content: ' + needle);
    const buttons = doc.querySelectorAll('button.u-btn');
    if (page === 'blog-index') {
      assert.ok(doc.querySelector('.mail-search input'), 'renders react-uwp TextBox search');
      assert.ok(doc.querySelector('.mail-list > div[class^="list-view-root"] .mail-item'), 'renders react-uwp ListView rows');
    } else if (page === 'home') {
      assert.equal(doc.querySelector('.home-character__controls'), null, 'home has no character selector strip');
    } else {
      assert.ok(buttons.length > 0, 'renders real react-uwp Button controls');
    }
    // WinUI 2 shell checks: existing logo, shared acrylic surface variables generated by react-uwp Theme.
    assert.match(doc.querySelector('.app-rail img.rail-logo-img, .app-rail .rail-logo img').getAttribute('src'), /assets\/brand\/yusulif-studio-wordmark-white\.webp$/);
    assert.ok(doc.querySelector('.app-rail.acrylic'), 'Outlook-style left rail is a react-uwp Acrylic surface');
    const railTopChildren = [...doc.querySelector('.rail-top').children];
    assert.ok(railTopChildren[0].classList.contains('rail-toggle') && railTopChildren[railTopChildren.length - 1].classList.contains('rail-logo'), 'menu toggle sits left of the logo');
    if (doc.querySelector('.app-rail .rail-back')) assert.ok(doc.querySelector('.app-rail').firstElementChild.classList.contains('rail-back'), 'contextual back button is the topmost rail item');
    const railLabels = [...doc.querySelectorAll('.app-rail .rail-link')].map(a => plain(a.textContent));
    assert.deepEqual(railLabels, ['首页', '产品列表', '下载中心', '博客', '关于我们'], 'navigation pane keeps only the five requested destinations');
    const primaryPages = ['home', 'products', 'download', 'blog-index', 'about'];
    assert.equal(Boolean(doc.querySelector('.app-rail .rail-back')), !primaryPages.includes(page), 'contextual back button appears only on secondary pages');
    if (['nvt', 'zako', 'history'].includes(page)) assert.equal(plain(doc.querySelector('.app-rail .rail-link.is-active').textContent), '产品列表');
    if (page === 'blog-post') assert.equal(plain(doc.querySelector('.app-rail .rail-link.is-active').textContent), '博客');
    assert.match(doc.querySelector('.acrylic-bridge').getAttribute('style'), /--uwp-acrylic-20-background/);
  }
  assert.equal(env.errors.length, 0, 'console errors: ' + env.errors.join(' | '));
  reports.push(route + ' → ' + page + ' ✓');
  console.log('    ✓ ' + page);
  if (page === 'home') {
    assert.ok(doc.querySelector('.splash-screen'), 'splash initially visible');
    await wait(1350);
    assert.equal(doc.querySelector('.splash-screen'), null, 'splash dismisses');
    assert.equal(doc.querySelectorAll('.home-character button').length, 0, 'no selector arrows or dots are rendered');
    const before = doc.querySelector('.home-portrait__image').getAttribute('src');
    doc.querySelector('.home-portrait__image').click();
    await wait(30);
    const after = doc.querySelector('.home-portrait__image').getAttribute('src');
    assert.notEqual(before, after, 'portrait switch works');
    assert.match(after, /char2\.webp$/);
    doc.querySelector('.home-portrait__image').dispatchEvent(new env.w.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await wait(30);
    const nativeDialog = doc.querySelector('.copyright-dialog');
    assert.ok(nativeDialog, 'react-uwp ContentDialog is mounted in the native portal');
    assert.equal(env.w.getComputedStyle(nativeDialog).opacity, '1', 'copyright dialog opens on right click through controlled defaultShow');
    assert.equal(env.w.getComputedStyle(nativeDialog).pointerEvents, 'all');
    assert.ok(nativeDialog.textContent.includes('版权与致谢'));
    [...nativeDialog.querySelectorAll('button')].find(b => b.textContent.includes('知道啦')).click();
    await wait(40);
    assert.equal(env.w.getComputedStyle(doc.querySelector('.copyright-dialog')).opacity, '0', 'native ContentDialog closes');
    const oldLink = doc.querySelector('.home-quick a:first-child');
    assert.equal(oldLink.getAttribute('href'), './site-old/index.html', 'legacy link targets site-old');
    const about = [...doc.querySelectorAll('.rail-link')].find(a => plain(a.textContent) === '关于我们');
    assert.equal(about.getAttribute('href'), './pages/legacy/index.html');
    assert.equal(doc.querySelectorAll('main h1, main h2, main h3').length, 0, 'home has no secondary headings');
    assert.match(doc.querySelector('.home-masthead .home-brand__logo').getAttribute('src'), /assets\/brand\/yusulif-studio-logo\.webp$/);
    assert.ok(doc.querySelector('.home-masthead .home-clock__time'), 'logo and live clock share one masthead row');
    assert.match(doc.querySelector('.home-clock__time').textContent, /^\d{2}:\d{2}\d{2}$/);
    assert.equal(doc.querySelectorAll('.home-project').length, 2, 'two projects are listed below the logo and clock');
    assert.deepEqual([...doc.querySelectorAll('.home-project__logo img')].map(img => img.getAttribute('src').split('/').pop()), ['nvt-mark.webp', 'zako-app.webp']);
    assert.deepEqual([...doc.querySelectorAll('.home-quick a')].map(a => plain(a.textContent)), ['回到旧版', '产品列表', '下载中心', '博客', '关于我们']);
    assert.ok(doc.querySelector('.home-left .home-brand') && doc.querySelector('.home-left .home-clock') && doc.querySelector('.home-left .home-projects') && doc.querySelector('.home-left .home-quick'));
    assert.ok(doc.querySelector('.home-stage > .home-character .home-portrait__image'), 'character stands in the right column');
    // Three-level collapsible navigation: expand products, open product leaves, collapse rail, open flyout.
    const rail = doc.querySelector('.app-rail');
    const railToggle = doc.querySelector('.rail-toggle');
    assert.ok(!rail.classList.contains('is-collapsed'), 'rail starts expanded on desktop');
    assert.ok(rail.querySelector('.rail-logo img'), 'white transparent logo is present without a tile');
    doc.querySelector('.rail-parent').click();
    await wait(40);
    assert.deepEqual([...doc.querySelectorAll('.rail-product__toggle')].map(el => plain(el.textContent)), ['Nanflas Virus Trainer', 'ZakoCountdown']);
    assert.equal(doc.querySelectorAll('.rail-submenu .rail-product__direct').length, 1, 'history archive is a second-level entry beside the products');
    assert.equal(plain(doc.querySelector('.rail-submenu .rail-product__direct').textContent), '历史项目档案');
    assert.match(doc.querySelector('.rail-submenu .rail-product__direct').getAttribute('href'), /pages\/studio\/history\.html$/);
    assert.equal(doc.querySelector('.rail-leaves-panel'), null, 'no product third column is open initially');
    doc.querySelector('.rail-product__toggle').click();
    await wait(40);
    assert.deepEqual([...doc.querySelectorAll('.rail-submenu .rail-product__brand img')].map(img => img.getAttribute('src').split('/').pop()), ['nvt-mark.webp', 'zako-notify.webp'], 'blue rail products use their dedicated marks');
    assert.ok(doc.querySelector('.rail-leaves-panel') && !doc.querySelector('.rail-leaves-panel').classList.contains('rail-leaves-panel--after-flyout'), 'clicking NVT opens a separate third column beside the expanded rail');
    assert.equal(doc.querySelectorAll('.rail-submenu .rail-leaves').length, 0, 'third-level links are not nested inline under the product');
    const firstLeaves = [...doc.querySelectorAll('.rail-leaves-panel .rail-leaf')].map(el => plain(el.textContent));
    assert.equal(firstLeaves.length, 4, 'the third column lists NVT directory entries after history moved out');
    assert.ok(!firstLeaves.includes('历史项目档案'), 'history is no longer an NVT third-level leaf');
    assert.ok(firstLeaves.includes('产品概览') && firstLeaves.includes('更新日志') && firstLeaves.includes('官方下载'));
    railToggle.click();
    await wait(50);
    assert.ok(doc.querySelector('.app-rail').classList.contains('is-collapsed'), 'sidebar collapses to an icon rail');
    assert.ok(doc.documentElement.classList.contains('rail-is-collapsed'), 'content reflows for collapsed rail');
    assert.equal(doc.querySelector('.rail-submenu'), null, 'inline children hide when collapsed');
    doc.querySelector('.rail-parent').click();
    await wait(40);
    assert.ok(doc.querySelector('.rail-flyout'), 'collapsed primary opens the WinUI flyout pane');
    assert.equal(doc.querySelectorAll('.rail-flyout__toggle').length, 2);
    assert.equal(doc.querySelectorAll('.rail-flyout .rail-product__brand img').length, 2, 'flyout products use official logos');
    assert.equal(plain(doc.querySelector('.rail-flyout .rail-flyout__direct').textContent), '历史项目档案', 'folded second-level panel also lists the history archive');
    [...doc.querySelectorAll('.rail-flyout__toggle')].find(el => el.textContent.includes('ZakoCountdown')).click();
    await wait(40);
    assert.ok(doc.querySelector('.rail-leaves-panel--after-flyout'), 'third-level panel opens as a new column after the grey product column');
    assert.ok(doc.querySelector('.rail-flyout') && doc.querySelector('.rail-leaves-panel'), 'grey second column and white third column stay open together');
    assert.equal(doc.querySelectorAll('.rail-flyout .rail-leaves').length, 0, 'third-level directory is not expanded inside the grey column');
    const flyLeaves = [...doc.querySelectorAll('.rail-leaves-panel--after-flyout .rail-leaf')].map(el => plain(el.textContent));
    assert.equal(flyLeaves.length, 4, 'clicking Zako opens its third-level column');
    assert.ok(flyLeaves.includes('界面预览') && flyLeaves.includes('功能特色') && flyLeaves.includes('官方下载'));
    doc.querySelector('.rail-toggle').click();
    await wait(50);
    assert.ok(!doc.querySelector('.app-rail').classList.contains('is-collapsed'));
    assert.equal(doc.querySelector('.rail-flyout'), null, 'expanding the rail dismisses the flyout');
    assert.ok(!doc.documentElement.classList.contains('rail-is-collapsed'));
  }
  if (page === 'products') {
    assert.deepEqual([...doc.querySelectorAll('.store-card__icon--brand img')].map(img => img.getAttribute('src').split('/').pop()), ['nfls-virus-trainer-logo.webp', 'zako-countdown-logo.webp']);
    assert.equal(doc.querySelectorAll('.store-card').length, 2);
    assert.deepEqual([...doc.querySelectorAll('.store-card h3')].map(h => h.textContent), ['Nanflas Virus Trainer', 'ZakoCountdown']);
    const mobile = [...doc.querySelectorAll('.catalog-filter button.u-btn')].find(b => b.textContent.trim() === '移动应用');
    mobile.click();
    await wait(30);
    assert.equal(doc.querySelectorAll('.store-card').length, 1);
    assert.equal(doc.querySelector('.store-card h3').textContent, 'ZakoCountdown');
    const all = [...doc.querySelectorAll('.catalog-filter button.u-btn')].find(b => b.textContent.trim() === '全部产品');
    all.click();
    await wait(30);
    assert.equal(doc.querySelectorAll('.store-card').length, 2);
    assert.ok(doc.body.textContent.includes('打开历史项目档案'));
  }
  if (page === 'nvt') {
    assert.match(doc.querySelector('img.product-logo--nvt').getAttribute('src'), /assets\/brand\/nfls-virus-trainer-logo\.webp$/);
    assert.match(doc.querySelector('.shield-core img').getAttribute('src'), /nfls-virus-trainer-logo\.webp$/);
    assert.equal(doc.querySelectorAll('.feature-tile').length, 3);
    assert.equal(doc.querySelectorAll('.code-line').length, 17);
    const download = [...doc.querySelectorAll('button.u-btn')].find(b => b.textContent.includes('免费下载最新版'));
    download.click();
    assert.equal(env.opened[0].url, 'https://github.com/Nanflas202202/OpenNVT/releases');
  }
  if (page === 'zako') {
    assert.match(doc.querySelector('img.product-logo--zako').getAttribute('src'), /assets\/brand\/zako-countdown-logo\.webp$/);
    assert.match(doc.querySelector('.zako-signoff__logo').getAttribute('src'), /errorsia-yusulif-studio-logo\.webp$/);
    assert.ok(doc.querySelector('.zako-preview__days').textContent.includes('30'));
    assert.equal(doc.querySelectorAll('.zako-module').length, 4);
    const simple = [...doc.querySelectorAll('.zako-preview__modes button')].find(b => b.textContent.includes('简洁'));
    simple.click();
    await wait(30);
    assert.match(doc.querySelector('.zako-preview__display .zako-dial__value').textContent, /^30\s*DAYS$/);
    const download = [...doc.querySelectorAll('button.u-btn')].find(b => b.textContent.includes('立即下载'));
    download.click();
    assert.equal(env.opened[0].url, 'https://github.com/Nanflas202202/ZakoCountdown/releases');
  }
  if (page === 'download') {
    assert.deepEqual([...doc.querySelectorAll('.store-card__icon--brand img')].map(img => img.getAttribute('src').split('/').pop()), ['nfls-virus-trainer-logo.webp', 'zako-countdown-logo.webp']);
    assert.equal(doc.querySelectorAll('.store-card').length, 2);
    assert.equal(doc.querySelectorAll('.download-cats button.u-btn').length, 6);
    const hrefs = [...doc.querySelectorAll('.store-card__actions button.u-btn')].map(b => plain(b.textContent));
    assert.deepEqual(hrefs, ['立即下载', '查看详情', '获取应用', '查看详情']);
    const mobile = [...doc.querySelectorAll('.download-cats button.u-btn')].find(b => b.textContent.includes('移动应用'));
    mobile.click();
    await wait(30);
    assert.equal(doc.querySelectorAll('.store-card').length, 1);
    assert.equal(doc.querySelector('.store-card h3').textContent, 'ZakoCountdown');
    const cloud = [...doc.querySelectorAll('.download-cats button.u-btn')].find(b => b.textContent.includes('云服务'));
    cloud.click();
    await wait(30);
    assert.equal(doc.querySelectorAll('.store-card').length, 0);
    assert.ok(doc.querySelector('.empty-state').textContent.includes('此分类下暂时没有产品'));
  }
  if (page === 'changelog') {
    const rows = doc.querySelectorAll('.release-row');
    assert.equal(rows.length, 14, 'all fourteen releases are rendered by native ListView');
    assert.ok(doc.querySelector('.release-list-native > div[class^="list-view-root-"]'), 'release list uses react-uwp ListView');
    assert.equal(rows[0].querySelector('strong').textContent, 'v0.8.0');
    assert.ok(rows[0].classList.contains('is-selected'));
    assert.equal(doc.querySelector('.release-detail h2').textContent, 'v0.8.0', 'right pane shows the latest release detail');
    rows[2].click();
    await wait(40);
    assert.equal(doc.querySelector('.release-detail h2').textContent, 'v0.6.5.20240813', 'clicking a ListView row updates the detail pane');
    assert.ok(doc.querySelectorAll('.release-detail .release-change__type').length > 0);
    const filter = [...doc.querySelectorAll('.changelog-filters button.u-btn')].find(b => plain(b.textContent) === '修复');
    filter.click();
    await wait(60);
    const cards = doc.querySelectorAll('.release-row');
    assert.ok(cards.length > 0 && cards.length < 14, 'type filter reduces versions');
    assert.ok([...doc.querySelectorAll('.release-change__type')].every(el => el.textContent === '修复'), 'detail shows only matching change types');
    assert.ok(doc.querySelector('.release-row.is-selected'), 'filter keeps a valid selected release');
  }
  if (page === 'history') {
    assert.equal(plain(doc.querySelector('.rail-submenu .rail-product__direct.is-active').textContent), '历史项目档案');
    const rows = doc.querySelectorAll('.project-row');
    assert.equal(rows.length, 11, 'all eleven historical projects are rendered by native ListView');
    assert.ok(doc.querySelector('.archive-list-group > div[class^="list-view-root-"]'), 'archive list uses react-uwp ListView');
    assert.ok(rows[0].classList.contains('is-selected'));
    assert.equal(doc.querySelector('.archive-detail h2').textContent, 'Nanflas Virus Trainer');
    const links = [...doc.querySelectorAll('.archive-detail button.u-btn')].map(b => b.textContent.trim());
    assert.ok(links.includes('查看项目'));
    const kwyOs = [...doc.querySelectorAll('.project-row')].find(row => row.textContent.includes('KWY OS'));
    kwyOs.click();
    await wait(40);
    assert.equal(doc.querySelector('.archive-detail h2').textContent, 'KWY OS', 'clicking a project updates the detail pane');
    assert.ok(doc.querySelector('.archive-detail').textContent.includes('此为系统镜像修改项目'));
    const group = [...doc.querySelectorAll('.history-filter button.u-btn')].find(b => b.textContent.includes('KWY Tech / SY Tech'));
    group.click();
    await wait(60);
    assert.equal(doc.querySelectorAll('.project-row').length, 4, 'stage filter reduces the project list');
    assert.ok(doc.querySelector('.archive-detail h2'), 'filter keeps a valid selected project');
  }
  if (page === 'about') {
    assert.match(doc.querySelector('.about-brand-logo').getAttribute('src'), /errorsia-yusulif-studio-logo\.webp$/);
    assert.match(doc.querySelector('.about-project-card__icon--brand img').getAttribute('src'), /nfls-virus-trainer-logo\.webp$/);
    assert.equal(doc.querySelectorAll('.about-timeline__item').length, 4);
    assert.equal(doc.querySelectorAll('.about-project-card').length, 3);
    assert.ok([...doc.querySelectorAll('.contact-card')].some(a => a.getAttribute('href') === 'mailto:yusulif@outlook.com'));
  }
  if (page === 'blog-index') {
    const wallpaperVar = doc.documentElement.style.getPropertyValue('--blog-background');
    assert.match(wallpaperVar, /pages\/blog\/assets\/backgrounds\/bg-(aurora|mountain|twilight|dream|sky)\.webp/, 'random original-derived blog wallpaper is assigned');
    assert.equal(doc.querySelectorAll('.mail-item').length, 1, 'inbox contains the article mail item');
    assert.equal(doc.querySelector('.mail-item').classList.contains('is-selected'), false, 'no message is selected on first load');
    assert.ok(doc.querySelector('.mail-reading-pane .mail-wallpaper-empty'), 'right pane shows only the random wallpaper before any click');
    assert.equal(doc.querySelector('.mail-preview'), null, 'reading pane is not opened yet');
    assert.equal(doc.querySelector('.mail-item strong').textContent, '测试文章');
    assert.equal(doc.querySelector('.mail-item').getAttribute('href'), '../../pages/blog/post.html?id=test');
    assert.ok(doc.querySelector('.mail-pane-icon'), 'inbox header icon is present');
    assert.deepEqual([...doc.querySelectorAll('.mail-tab')].map(tab => tab.textContent.replace(/[0-9]+$/, '')), ['全部', '随笔', '建站手记']);
    assert.equal(doc.querySelector('.site-footer'), null, 'mail app uses the full viewport instead of a marketing footer');
    const pointerClickMessage = () => { const item = doc.querySelector('.mail-item'); item.dispatchEvent(new env.w.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })); item.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 })); };
    pointerClickMessage();
    await wait(260);
    assert.equal(doc.querySelector('.mail-item').classList.contains('is-selected'), true, 'clicking marks the message as selected');
    assert.ok(doc.querySelector('.mail-app').classList.contains('has-selection'));
    assert.equal(doc.querySelector('.mail-wallpaper-empty'), null, 'wallpaper is replaced after clicking a message');
    assert.ok(doc.querySelector('.mail-preview .mail-prose.uwp-markdown[data-uwp-markdown]'), 'right reading pane renders Markdown from react-uwp getMd tokens after click');
    assert.equal(doc.querySelector('.mail-preview .mail-prose h1').textContent, '测试');
    assert.ok(doc.querySelector('.mail-preview .mail-cover img'), 'message cover is shown after click');
    assert.ok([...doc.querySelectorAll('.mail-preview button.u-btn')].some(b => b.textContent.includes('打开这封手记')));
    const otherTab = [...doc.querySelectorAll('.mail-tab')].find(tab => tab.textContent.startsWith('建站手记'));
    otherTab.click();
    await wait(30);
    assert.ok(otherTab.classList.contains('is-active'));
    assert.ok(doc.querySelector('.mail-preview .mail-prose'), 'selected Markdown message stays open within matching tag');
    const nativeCommands = [...doc.querySelectorAll('.mail-preview [class^="app-bar-button-"]')];
    assert.ok(nativeCommands.some(b => b.textContent.includes('独立页面阅读')), 'react-uwp AppBarButton renders the reading action');
    assert.ok(nativeCommands.some(b => b.textContent.includes('返回列表')), 'react-uwp AppBarButton renders the back-to-wallpaper action');
    // Second click on the same selected message collapses the reading pane and restores the wallpaper.
    pointerClickMessage();
    await wait(60);
    assert.equal(doc.querySelector('.mail-preview'), null, 'second click closes the reading pane');
    assert.ok(doc.querySelector('.mail-wallpaper-empty'), 'random wallpaper returns after second click');
    assert.equal(doc.querySelector('.mail-item').classList.contains('is-selected'), false);
    // First click opens again; the native CommandBar close action also collapses it.
    pointerClickMessage();
    await wait(230);
    assert.ok(doc.querySelector('.mail-preview .mail-prose'), 'third click opens the Markdown reading pane again');
    const reopenedCommands = [...doc.querySelectorAll('.mail-preview [class^="app-bar-button-"]')];
    reopenedCommands.find(b => b.textContent.includes('返回列表')).click();
    await wait(50);
    assert.equal(doc.querySelector('.mail-preview'), null, 'native CommandBar closes the reading pane');
    assert.ok(doc.querySelector('.mail-wallpaper-empty'), 'random wallpaper returns after closing the message');
    assert.equal(doc.querySelector('.mail-item').classList.contains('is-selected'), false);
  }
  if (page === 'blog-post') {
    assert.match(doc.documentElement.style.getPropertyValue('--blog-background'), /pages\/blog\/assets\/backgrounds\/bg-(aurora|mountain|twilight|dream|sky)\.webp/);
    await wait(200);
    assert.ok(doc.querySelector('.mail-reader .article-reader__content .mail-prose.uwp-markdown[data-uwp-markdown]'), 'standalone article renders componentized react-uwp Markdown in the Acrylic content column');
    assert.ok(doc.querySelector('.article-reader__side .mail-reader__cover img'));
    assert.ok(doc.querySelector('.mail-reader.article-reader'));
    assert.equal(doc.querySelector('.mail-reader__subject h1').textContent, '测试文章');
    const infoPanel = doc.querySelector('.article-reader__side');
    assert.ok(['.mail-reader__cover','.mail-reader__subject h1','.mail-from','.article-reader__meta','.article-reader__signature'].every(sel => infoPanel.querySelector(sel)), 'cover, title, author, metadata and signature share one left panel');
    assert.ok(infoPanel.querySelector('.mail-reader__subject').nextElementSibling.classList.contains('mail-from'), 'title block is placed directly above the author row');
    assert.ok(infoPanel.querySelector('.mail-reader__head').contains(infoPanel.querySelector('.mail-from')), 'author belongs to the left title block');
    assert.equal(doc.querySelector('.mail-reader .mail-prose h1').textContent, '测试');
    assert.equal(doc.querySelector('.mail-back-link').getAttribute('href'), '../../pages/blog/index.html');
    assert.ok(doc.querySelector('.mail-reader__from, .mail-reader__head .mail-from'));
    assert.ok(doc.querySelector('.mail-reader__cover img').getAttribute('src').endsWith('cover-test.webp'));
    const imgs = [...doc.querySelectorAll('.mail-reader .mail-prose img')].map(img => img.getAttribute('src'));
    assert.deepEqual(imgs, ['./assets/img/testphoto-75393724.webp', './assets/img/testphoto-137120763.webp']);
    assert.ok(doc.querySelector('.mail-reader .mail-prose table.uwp-md-table'));
    assert.ok(doc.querySelector('.mail-reader .mail-prose pre'));
    const taskRows = [...doc.querySelectorAll('.mail-reader .mail-prose .uwp-task-item')];
    assert.equal(taskRows.length, 2, 'task list lines become native UWP CheckBox rows');
    assert.deepEqual(taskRows.map(row => row.getAttribute('data-task-checked')), ['true', 'false']);
    assert.ok(taskRows.every(row => row.querySelector('.uwp-task-checkbox > div')), 'each task row mounts react-uwp CheckBox');
    assert.match(taskRows[0].textContent, /内容1/);
    taskRows[0].querySelector('.uwp-task-checkbox > div').dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.equal(taskRows[0].getAttribute('data-task-checked'), 'false', 'clicking the UWP CheckBox unchecks a completed task');
    taskRows[1].querySelector('.uwp-task-text').dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.equal(taskRows[1].getAttribute('data-task-checked'), 'true', 'clicking the native CheckBox label toggles the task too');
    taskRows[1].querySelector('.uwp-task-checkbox > div').dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.equal(taskRows[1].getAttribute('data-task-checked'), 'false', 'second click on the box toggles back');
    assert.ok(doc.querySelector('.mail-reader .mail-prose a.uwp-md-link'), 'Markdown links render through react-uwp HyperLink');
    assert.ok(doc.querySelector('.mail-reader .mail-prose img.uwp-md-image'), 'Markdown images render through react-uwp Image');
    assert.ok(doc.querySelector('.mail-reader .mail-prose .uwp-md-separator'), 'Markdown horizontal rules render through react-uwp Separator');
    assert.equal(env.errors.length, 0);
  }
  env.dom.window.close();
}

// Unknown post id should show a friendly error instead of an unhandled rejection.
if (!process.env.SMOKE_ROUTE || process.env.SMOKE_ROUTE === 'missing') {
  const env = await mount('pages/blog/post.html?id=missing');
  await wait(100);
  assert.ok(env.doc.querySelector('.mail-standalone-state'));
  assert.ok(env.doc.querySelector('.mail-standalone-state').textContent.includes('暂时找不到'));
  env.dom.window.close();
}

console.log('React UWP smoke checks passed:');
for (const line of reports) console.log('  ' + line);
console.log('  interactions: portrait/copyright/home links, product downloads, Zako precision switch, download filters, changelog filters, history group filters, native ListView release/archive master-detail, blog markdown toggle + missing post state ✓');