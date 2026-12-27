/* 爱莉的吃瓜小舞台～♪
 * 读入 data.js 的小账本，把 PR #27 的概览、讨论、审查与行内批注分页点亮。
 * 游客模式下完全本地旋转、不发网络请求；只有用户亲手连上 GitHub 后，
 * 才会通过 github.js 小管家去同步最新数据、发评论与送 reaction 哟～
 */
(function () {
  'use strict';

  var data = window.RATTLE_SNAPSHOT;
  var md = window.RattleMarkdown;
  var gh = window.RattleGitHub || null;
  if (!data || !md) return;

  var pr = data.pr;
  var comments = data.comments || [];
  var reviews = data.reviews || [];
  var inlineComments = data.reviewComments || [];
  var source = data.source;

  var COMMENT_PAGE_SIZE = 20;
  var REVIEW_PAGE_SIZE = 30;
  var INLINE_PAGE_SIZE = 15;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 小工具 ----------
  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $all(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }
  function esc(value) { return md.escapeHtml(value); }
  function fmt(value) { return Number(value).toLocaleString('en-US'); }
  function pad2(value) { return value < 10 ? '0' + value : '' + value; }
  function beijing(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    var shifted = new Date(date.getTime() + 8 * 3600 * 1000);
    return shifted.getUTCFullYear() + '-' + pad2(shifted.getUTCMonth() + 1) + '-' + pad2(shifted.getUTCDate()) + ' ' + pad2(shifted.getUTCHours()) + ':' + pad2(shifted.getUTCMinutes());
  }
  function githubUser(login) { return 'https://github.com/' + encodeURIComponent(login); }
  function githubLink(fragment) { return 'https://github.com/' + source.repo + '/pull/' + source.number + '#' + fragment; }
  function isBotLogin(login, type) { return type === 'Bot' || /\[bot\]$/i.test(String(login || '')); }
  function profileUrl(login, type) {
    if (isBotLogin(login, type)) return 'https://github.com/apps/' + encodeURIComponent(String(login).replace(/\[bot\]$/i, ''));
    return githubUser(login);
  }
  function avatarSrc(login, explicitUrl, size) {
    if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) return explicitUrl;
    // GitHub 的 .png 小径会 302 到真头像；bot 若不走这条小径，就会温柔地露出下面的字母小圆片～
    var slug = String(login || '').replace(/\[bot\]$/i, '');
    return 'https://github.com/' + encodeURIComponent(slug) + '.png?size=' + (size || 96);
  }
  function avatarMarkup(login, explicitUrl, size) {
    var hue = hueFor(String(login || '?'));
    var src = avatarSrc(login, explicitUrl, size || 96);
    return '<span class="avatar" style="--h:' + hue + '">' +
      '<span class="avatar-letter" aria-hidden="true">' + esc(String(login || '?').slice(0, 1).toUpperCase()) + '</span>' +
      '<img class="avatar-img" src="' + esc(src) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
    '</span>';
  }
  function hueFor(name) {
    var hue = 0;
    for (var i = 0; i < name.length; i++) hue = (hue * 31 + name.charCodeAt(i)) % 360;
    return hue;
  }
  function scrollToTop(element, offset) {
    var top = element.getBoundingClientRect().top + window.pageYOffset - (offset || 86);
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  var REACTIONS = [
    ['+1', '👍', '赞'], ['-1', '👎', '踩'], ['laugh', '😄', '笑'], ['hooray', '🎉', '庆祝'],
    ['confused', '😕', '疑惑'], ['heart', '❤️', '喜欢'], ['rocket', '🚀', '火箭'], ['eyes', '👀', '围观']
  ];
  var REVIEW_META = {
    APPROVED: { label: '已批准', cls: 'approved', glyph: '✓' },
    COMMENTED: { label: '已评论', cls: 'commented', glyph: '✎' },
    CHANGES_REQUESTED: { label: '请求修改', cls: 'changes', glyph: '✕' }
  };

  // ---------- GitHub 在线小连接的状态 ----------
  var auth = { token: '', viewer: null };   // token 只在内存与 sessionStorage 里；viewer: { login, name, avatarUrl, htmlUrl }
  var myReactions = {};                      // reaction key → reaction id（数字）或 true（知道点过、但还没拿到 id）
  var myCommentReactions = {};               // 评论 id（字符串）→ { reaction key → reaction id 或 true }
  var commentReactionLoaded = {};            // 已经悄悄问过「我点亮了哪些评论 reaction」的评论 id
  var syncing = false;
  var reactionBusy = false;
  var composing = false;
  var lastSyncedAt = '';
  var toastTimer = null;
  var lastFocusedBeforeModal = null;
  var deviceState = { active: false, timer: null, proxyBase: '', deviceCode: '', intervalMs: 5000, deadline: 0 };

  function signedIn() { return !!(auth.token && auth.viewer); }

  function updateSnapshotNote() {
    var note = $('#snapshot-note');
    if (!note) return;
    var html = '<span class="note-icon" aria-hidden="true">🍉</span><span>GitHub 官方页面要现场渲染 <strong>' + fmt(pr.changedFiles) + '</strong> 个文件的 diff 和成千上万条互动，常常累得 504 走神。';
    if (lastSyncedAt) {
      html += '你在 <strong>' + beijing(lastSyncedAt) + '（北京时间）</strong>把最新数据同步到了这里——由 GitHub REST API 现场读来，所以这一份是热腾腾的哟～ 之后的新变化，再点一次「同步最新」就会跟上♪</span>';
    } else {
      html += '这里是 <strong>' + beijing(source.harvestedAt) + '（北京时间）</strong>透过 GitHub REST API 读到的静态快照——页面不会主动去敲 GitHub 的门，所以轻巧又稳当～ <strong>连接 GitHub</strong> 后还能同步最新数据、发评论与 reaction 哦♪</span>';
    }
    note.innerHTML = html;
  }

  // ---------- 顶部舞台：PR 的身份卡 ----------
  function stateInfo() {
    if (pr.merged) return { cls: 'is-merged', text: '已合并', glyph: '✓' };
    if (pr.state === 'closed') return { cls: 'is-closed', text: '已关闭 · 未合并', glyph: '✕' };
    if (pr.draft) return { cls: 'is-draft', text: '草稿', glyph: '✎' };
    return { cls: 'is-open', text: '开放中', glyph: '●' };
  }

  function fillHero() {
    var state = stateInfo();
    var badge = $('#pr-state');
    badge.className = 'state-badge ' + state.cls;
    badge.innerHTML = '<span class="state-glyph" aria-hidden="true">' + state.glyph + '</span>' + esc(state.text);

    $('#pr-title').textContent = pr.title;

    var byline = $('#pr-byline');
    var bits = [];
    bits.push('<a class="avatar-link byline-avatar-link" href="' + esc(profileUrl(pr.author)) + '" target="_blank" rel="noopener noreferrer" aria-label="访问 ' + esc(pr.author) + ' 的 GitHub 空间" title="' + esc(pr.author) + '">' + avatarMarkup(pr.author, pr.authorAvatar, 64) + '</a>');
    bits.push('<a class="byline-author" href="' + esc(profileUrl(pr.author)) + '" target="_blank" rel="noopener noreferrer">' + esc(pr.author) + '</a>');
    bits.push('<span class="badge badge-author">PR 作者</span>');
    bits.push('<span class="dot" aria-hidden="true">·</span>');
    bits.push('<span>创建于 <time datetime="' + esc(pr.createdAt) + '">' + beijing(pr.createdAt) + '</time></span>');
    if (pr.closedAt) {
      bits.push('<span class="dot" aria-hidden="true">·</span>');
      bits.push('<span>' + (pr.merged ? '合并于 ' : '关闭于 ') + '<time datetime="' + esc(pr.closedAt) + '">' + beijing(pr.closedAt) + '</time></span>');
    }
    bits.push('<span class="dot" aria-hidden="true">·</span>');
    bits.push('<span>最后更新 <time datetime="' + esc(pr.updatedAt) + '">' + beijing(pr.updatedAt) + '</time></span>');
    bits.push('<span class="byline-tz">（均为北京时间）</span>');
    byline.innerHTML = bits.join('');

    $('#pr-branches').innerHTML =
      '<span class="branch-label">' + esc(pr.author) + ' 想合并</span>' +
      '<code class="branch-code">' + esc(pr.headLabel) + '</code>' +
      '<span class="branch-arrow" aria-hidden="true">→</span>' +
      '<code class="branch-code">' + esc(pr.baseLabel) + '</code>' +
      '<span class="branch-arrow" aria-hidden="true">·</span>' +
      '<span>' + fmt(pr.commits) + ' 个提交</span>';

    var stats = [
      { value: '+' + fmt(pr.additions), label: '新增的行', cls: 'stat-add' },
      { value: '−' + fmt(pr.deletions), label: '删除的行', cls: 'stat-del' },
      { value: fmt(pr.changedFiles), label: '被改动的文件', cls: 'stat-neutral' },
      { value: fmt(pr.commits), label: '提交数', cls: 'stat-neutral' }
    ];
    $('#pr-stats').innerHTML = stats.map(function (s) {
      return '<div class="stat"><span class="stat-num ' + s.cls + '">' + s.value + '</span><span class="stat-label">' + s.label + '</span></div>';
    }).join('');

    updateSnapshotNote();
    $('#footer-harvested').textContent = beijing(source.harvestedAt);
  }

  // ---------- 概览：正文、reactions、审查分布、吃瓜速记 ----------
  function sumReactions(obj) {
    var total = 0;
    if (!obj) return 0;
    Object.keys(obj).forEach(function (key) { total += Number(obj[key]) || 0; });
    return total;
  }

  function reactionChips(obj) {
    if (!obj) return '';
    return REACTIONS.filter(function (item) { return obj[item[0]]; }).map(function (item) {
      return '<span class="chip-react" title="' + item[2] + '">' + item[1] + ' ' + fmt(obj[item[0]]) + '</span>';
    }).join('');
  }

  function reviewCounts() {
    var counts = { APPROVED: 0, COMMENTED: 0, CHANGES_REQUESTED: 0 };
    reviews.forEach(function (r) { if (Object.prototype.hasOwnProperty.call(counts, r.state)) counts[r.state] += 1; });
    return counts;
  }

  /* reactions 小账本：访客模式下是静静的数字；连上 GitHub 后每一格都变成可以点亮 / 收回的小按钮～ */
  function renderReactionBoard() {
    var board = $('#reaction-board');
    if (!board) return;
    var r = data.reactions || {};
    var html = '<h3 class="board-title">Reactions <span class="board-title-sub">· 共 ' + fmt(r.total_count || 0) + ' 个</span></h3>';
    html += '<div class="reaction-grid">';
    REACTIONS.forEach(function (item) {
      var key = item[0];
      var count = r[key] || 0;
      var top = key === '+1';
      var mine = !!myReactions[key];
      var label = item[2] + '，' + fmt(count) + ' 个' + (mine ? '，你已点亮，点击可收回' : '，点击送出这份 reaction');
      html += '<button type="button" class="reaction-cell' + (top ? ' is-top' : '') + (mine ? ' is-mine' : '') + '" data-reaction="' + key + '" aria-pressed="' + (mine ? 'true' : 'false') + '" aria-label="' + esc(label) + '" title="' + esc(item[2] + '（' + key + '）' + (mine ? ' · 你已点亮' : '')) + '">' +
        '<span class="emoji" aria-hidden="true">' + item[1] + '</span>' +
        '<span class="n">' + fmt(count) + '</span>' +
        (mine ? '<span class="mine-dot" aria-hidden="true">已点亮</span>' : '') +
      '</button>';
    });
    html += '</div>';
    board.innerHTML = html;
  }

  function renderOverview() {
    $('#pr-body').innerHTML = md.render(pr.body);

    // reactions 小账本（可点击的小按钮们）
    renderReactionBoard();

    // 审查结论分布
    var counts = reviewCounts();
    var reviewTotal = reviews.length || 1;
    var rows = [
      ['APPROVED', '已批准', 'approved'],
      ['COMMENTED', '已评论', 'commented'],
      ['CHANGES_REQUESTED', '请求修改', 'changes']
    ];
    var board = '<h3 class="board-title">审查结论 <span class="board-title-sub">· 共 ' + fmt(reviews.length) + ' 条</span></h3>';
    board += '<div class="review-bar" role="img" aria-label="审查结论分布：' + rows.map(function (row) { return row[1] + ' ' + fmt(counts[row[0]]); }).join('，') + '">';
    rows.forEach(function (row) {
      var pct = (counts[row[0]] / reviewTotal) * 100;
      if (pct > 0) board += '<span class="review-bar-seg bar-' + row[2] + '" style="width:' + pct.toFixed(2) + '%"></span>';
    });
    board += '</div>';
    rows.forEach(function (row) {
      var pct = ((counts[row[0]] / reviewTotal) * 100).toFixed(1);
      board += '<div class="review-row"><span class="swatch swatch-' + row[2] + '" aria-hidden="true"></span><span>' + row[1] + '</span><span class="n">' + fmt(counts[row[0]]) + '</span><span class="pct">' + pct + '%</span></div>';
    });
    $('#review-board').innerHTML = board;

    // 吃瓜速记（全部从快照里现场算出来，数据变了它也跟着变）
    var lgtmCount = comments.filter(function (c) { return /lgtm/i.test(c.body || ''); }).length;
    var chatterboxes = {};
    var commenters = {};
    var commentReactionTotal = 0;
    var topComment = null;
    var topCommentTotal = -1;
    comments.forEach(function (c) {
      commenters[c.author] = true;
      chatterboxes[c.author] = (chatterboxes[c.author] || 0) + 1;
      var total = sumReactions(c.reactions);
      commentReactionTotal += total;
      if (total > topCommentTotal) { topCommentTotal = total; topComment = c; }
    });
    var reviewers = {};
    reviews.forEach(function (item) { reviewers[item.author] = true; });
    var topChatter = Object.keys(chatterboxes).sort(function (a, b) { return chatterboxes[b] - chatterboxes[a]; })[0];
    var lgtmPct = comments.length ? ((lgtmCount / comments.length) * 100).toFixed(1) : '0.0';
    var facts = [
      '<strong>' + fmt(Object.keys(commenters).length) + '</strong> 位吃瓜群众写下了 <strong>' + fmt(comments.length) + '</strong> 条讨论，其中 <strong>' + fmt(lgtmCount) + '</strong> 条提到了 LGTM（约 ' + lgtmPct + '%）。',
      '评论区的小表情也有 <strong>' + fmt(commentReactionTotal) + '</strong> 个；最受瞩目的那条评论收获了 <strong>' + fmt(Math.max(0, topCommentTotal)) + '</strong> 个 reactions。',
      '' + fmt(reviews.length) + ' 条审查来自 <strong>' + fmt(Object.keys(reviewers).length) + '</strong> 位审查者，其中 <strong>' + fmt(counts.APPROVED) + '</strong> 条直接点了「已批准」。',
      '刷屏冠军是 <strong>' + esc(topChatter || '—') + '</strong>，一个人就留下了 ' + fmt(chatterboxes[topChatter] || 0) + ' 条讨论～',
      '这场「删库」大戏只用了 <strong>' + fmt(pr.commits) + '</strong> 个提交：提交信息是作者亲笔写的「' + esc((data.commits && data.commits[0] && data.commits[0].message) || '—') + '」。',
      '作者删掉了 <strong>' + fmt(pr.deletions) + '</strong> 行，却一行都没添加；审查区里还藏着 <strong>' + fmt(inlineComments.length) + '</strong> 条行内批注。'
    ];
    $('#fun-facts').innerHTML = facts.map(function (fact) { return '<li>' + fact + '</li>'; }).join('');
  }

  // ---------- 讨论：搜索、排序、分页 ----------
  var commentsState = { query: '', sort: 'asc', page: 1 };

  function filteredComments() {
    var q = commentsState.query.trim().toLowerCase();
    var list = comments;
    if (q) {
      list = comments.filter(function (c) {
        return c.author.toLowerCase().indexOf(q) !== -1 || (c.body || '').toLowerCase().indexOf(q) !== -1;
      });
    }
    if (commentsState.sort === 'desc') list = list.slice().reverse();
    return list;
  }

  function commentCard(c) {
    var badges = '';
    if (c.author === pr.author) badges += '<span class="badge badge-author">PR 作者</span>';
    if (c.authorType === 'Bot') badges += '<span class="badge badge-bot">BOT</span>';
    var space = profileUrl(c.author, c.authorType);
    var permalink = githubLink('issuecomment-' + c.id);
    return '<li class="comment" id="issuecomment-' + c.id + '">' +
      '<a class="avatar-link" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer" aria-label="访问 ' + esc(c.author) + ' 的 GitHub 空间" title="' + esc(c.author) + '">' + avatarMarkup(c.author, c.avatarUrl, 96) + '</a>' +
      '<div class="comment-main">' +
        '<header class="comment-head">' +
          '<a class="comment-author" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer">' + esc(c.author) + '</a>' +
          badges +
          '<a class="comment-time-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" title="在 GitHub 上打开这条评论的时间锚点"><time class="comment-time" datetime="' + esc(c.createdAt) + '">' + beijing(c.createdAt) + '</time></a>' +
          '<a class="comment-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" aria-label="在 GitHub 上查看 ' + esc(c.author) + ' 的这条评论">原文 ↗</a>' +
        '</header>' +
        '<div class="markdown">' + md.render(c.body) + '</div>' +
        '<footer class="comment-foot">' +
          '<button type="button" class="comment-action comment-reply-btn" data-reply-to="' + esc(String(c.id)) + '" title="引用这条评论并 @ 作者，写一条回复">↩ 回复</button>' +
          commentReactionChips(c) +
          '<button type="button" class="comment-action comment-react-btn" data-picker-toggle="' + esc(String(c.id)) + '" aria-expanded="false" aria-haspopup="true" title="从 8 种表情里挑一个 reaction">＋ 表情</button>' +
        '</footer>' +
        commentReactionPicker(c) +
      '</div>' +
    '</li>';
  }

  function commentReactionChips(c) {
    var obj = c.reactions || {};
    var mine = myCommentReactions[String(c.id)] || {};
    return REACTIONS.filter(function (item) { return obj[item[0]]; }).map(function (item) {
      var key = item[0];
      var on = !!mine[key];
      return '<button type="button" class="chip-react chip-react-btn' + (on ? ' is-mine' : '') + '" data-comment-react="' + key + '" data-comment-id="' + esc(String(c.id)) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(item[2] + ' · ' + (on ? '你已点亮，点击收回' : '点击送出这份 reaction')) + '">' + item[1] + ' ' + fmt(obj[key]) + '</button>';
    }).join('');
  }

  function commentReactionPicker(c) {
    var mine = myCommentReactions[String(c.id)] || {};
    var choices = REACTIONS.map(function (item) {
      var on = !!mine[item[0]];
      return '<button type="button" class="react-choice' + (on ? ' is-mine' : '') + '" data-comment-react="' + item[0] + '" data-comment-id="' + esc(String(c.id)) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc((on ? '收回 ' : '送出 ') + item[1] + ' ' + item[2]) + '" title="' + esc(item[1] + ' ' + item[2] + (on ? ' · 你已点亮，点击收回' : '')) + '">' + item[1] + '</button>';
    }).join('');
    return '<div class="react-picker" data-picker-for="' + esc(String(c.id)) + '" hidden role="group" aria-label="给 ' + esc(c.author) + ' 的这条评论送表情回应">' + choices + '</div>';
  }

  function closeCommentPickers() {
    $all('.react-picker').forEach(function (picker) { picker.hidden = true; });
    $all('button[data-picker-toggle]').forEach(function (btn) { btn.setAttribute('aria-expanded', 'false'); });
  }

  function toggleCommentPicker(id) {
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，才能给评论发表情哟～');
      return;
    }
    var picker = document.querySelector('.react-picker[data-picker-for="' + String(id) + '"]');
    if (!picker) return;
    var wasHidden = picker.hidden;
    closeCommentPickers();
    if (wasHidden) {
      picker.hidden = false;
      var toggle = document.querySelector('button[data-picker-toggle="' + String(id) + '"]');
      if (toggle) toggle.setAttribute('aria-expanded', 'true');
      var firstChoice = picker.querySelector('button');
      if (firstChoice && firstChoice.focus) firstChoice.focus();
    }
  }

  function startReply(commentId) {
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，才能引用回复评论哟～');
      return;
    }
    var c = null;
    for (var i = 0; i < comments.length; i++) { if (String(comments[i].id) === String(commentId)) { c = comments[i]; break; } }
    var input = $('#comment-input');
    if (!c || !input) return;
    var raw = (c.body || '').replace(/\r\n?/g, '\n').replace(/\s+$/, '');
    var quoted = raw.split('\n').map(function (line) { return '> ' + line; }).join('\n');
    var bot = c.authorType === 'Bot' || /\[bot\]$/i.test(c.author);
    var mention = bot ? '' : '@' + c.author + ' ';
    var snippet = quoted + '\n\n' + mention;
    var existing = input.value.replace(/\s+$/, '');
    input.value = (existing ? existing + '\n\n' : '') + snippet;
    var preview = $('#comment-preview');
    if (preview && !preview.hidden) updateCommentPreview();
    setComposerStatus(bot ? '已引用 ' + c.author + ' 的评论，接着写你的回复吧～' : '已引用 @' + c.author + ' 的评论并 @ 了 TA，接着写你的回复吧～', '');
    input.focus();
    var composer = $('#comment-composer');
    if (composer && composer.scrollIntoView) composer.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (error) { /* 有的小壳子不支持，没关系～ */ }
  }

  function pagerMarkup(totalPages, current) {
    var wanted = [1, totalPages, current, current - 1, current + 1];
    if (current <= 3) wanted.push(2, 3, 4);
    if (current >= totalPages - 2) wanted.push(totalPages - 1, totalPages - 2, totalPages - 3);
    var pages = [];
    wanted.forEach(function (p) { if (p >= 1 && p <= totalPages && pages.indexOf(p) === -1) pages.push(p); });
    pages.sort(function (a, b) { return a - b; });

    var html = '<button type="button" class="page-btn page-step" data-page="' + (current - 1) + '"' + (current <= 1 ? ' disabled' : '') + ' aria-label="上一页">← 上一页</button>';
    pages.forEach(function (p, index) {
      if (index > 0 && p - pages[index - 1] > 1) html += '<span class="pager-gap" aria-hidden="true">…</span>';
      html += '<button type="button" class="page-btn' + (p === current ? ' is-current' : '') + '" data-page="' + p + '"' + (p === current ? ' aria-current="page"' : '') + ' aria-label="第 ' + p + ' 页">' + p + '</button>';
    });
    html += '<button type="button" class="page-btn page-step" data-page="' + (current + 1) + '"' + (current >= totalPages ? ' disabled' : '') + ' aria-label="下一页">下一页 →</button>';
    return html;
  }

  function renderComments() {
    var list = filteredComments();
    var total = list.length;
    var totalPages = Math.max(1, Math.ceil(total / COMMENT_PAGE_SIZE));
    if (commentsState.page > totalPages) commentsState.page = totalPages;
    if (commentsState.page < 1) commentsState.page = 1;
    var start = (commentsState.page - 1) * COMMENT_PAGE_SIZE;
    var slice = list.slice(start, start + COMMENT_PAGE_SIZE);
    var q = commentsState.query.trim();

    var summary = q
      ? '找到 ' + fmt(total) + ' 条与「' + esc(q) + '」相关的讨论'
      : '共 ' + fmt(total) + ' 条讨论';
    summary += ' · 第 ' + fmt(commentsState.page) + ' / ' + fmt(totalPages) + ' 页 · 每页 ' + COMMENT_PAGE_SIZE + ' 条';

    $('#comment-summary').textContent = summary;
    $('#comment-list').innerHTML = slice.length ? slice.map(commentCard).join('') : '<li class="empty-tip">🍃 没有找到相关的讨论，换个关键词试试看吧～</li>';
    $('#comment-pager').innerHTML = total ? pagerMarkup(totalPages, commentsState.page) : '';
    prefetchCommentReactions(slice);
  }

  function renderReviews() {
    var counts = reviewCounts();
    var q = reviewsState.query.trim().toLowerCase();
    var list = reviews.filter(function (r) {
      if (reviewsState.filter !== 'ALL' && r.state !== reviewsState.filter) return false;
      if (q && r.author.toLowerCase().indexOf(q) === -1 && (r.body || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var total = list.length;
    var totalPages = Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE));
    if (reviewsState.page > totalPages) reviewsState.page = totalPages;
    if (reviewsState.page < 1) reviewsState.page = 1;
    var start = (reviewsState.page - 1) * REVIEW_PAGE_SIZE;
    var slice = list.slice(start, start + REVIEW_PAGE_SIZE);

    var summary = '共 ' + fmt(reviews.length) + ' 条审查';
    if (reviewsState.filter !== 'ALL') summary = '「' + REVIEW_META[reviewsState.filter].label + '」' + fmt(counts[reviewsState.filter]) + ' 条';
    if (q) summary += '，其中符合搜索的有 ' + fmt(total) + ' 条';
    summary += ' · 第 ' + fmt(reviewsState.page) + ' / ' + fmt(totalPages) + ' 页 · 每页 ' + REVIEW_PAGE_SIZE + ' 条';
    $('#review-summary').textContent = summary;

    $('#review-list').innerHTML = slice.length ? slice.map(reviewCard).join('') : '<li class="empty-tip">🍃 没有找到符合条件的审查，换个筛选或关键词试试看吧～</li>';
    $('#review-pager').innerHTML = total ? pagerMarkup(totalPages, reviewsState.page) : '';
  }

  function reviewCard(r) {
    var meta = REVIEW_META[r.state] || { label: r.state, cls: 'commented', glyph: '•' };
    var body = (r.body || '').trim();
    var space = profileUrl(r.author);
    var permalink = githubLink('pullrequestreview-' + r.id);
    return '<li class="review-item">' +
      '<span class="review-avatar-wrap">' +
        '<a class="avatar-link" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer" aria-label="访问 ' + esc(r.author) + ' 的 GitHub 空间" title="' + esc(r.author) + '">' + avatarMarkup(r.author, r.avatarUrl, 72) + '</a>' +
        '<span class="review-icon ' + meta.cls + '" aria-hidden="true">' + meta.glyph + '</span>' +
      '</span>' +
      '<div class="review-main">' +
        '<header class="review-head">' +
          '<span class="state-text ' + meta.cls + '">' + esc(meta.label) + '</span>' +
          '<a class="comment-author" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer">' + esc(r.author) + '</a>' +
          '<a class="comment-time-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" title="在 GitHub 上打开发布这次审查的时间锚点"><time class="comment-time" datetime="' + esc(r.submittedAt) + '">' + beijing(r.submittedAt) + '</time></a>' +
          '<a class="comment-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" aria-label="在 GitHub 上查看 ' + esc(r.author) + ' 的这次审查">原文 ↗</a>' +
        '</header>' +
        (body ? '<div class="markdown">' + md.render(body) + '</div>' : '') +
      '</div>' +
    '</li>';
  }

  var reviewsState = { query: '', filter: 'ALL', page: 1 };

  function renderInline() {
    var total = inlineComments.length;
    var totalPages = Math.max(1, Math.ceil(total / INLINE_PAGE_SIZE));
    if (inlineState.page > totalPages) inlineState.page = totalPages;
    if (inlineState.page < 1) inlineState.page = 1;
    var start = (inlineState.page - 1) * INLINE_PAGE_SIZE;
    var slice = inlineComments.slice(start, start + INLINE_PAGE_SIZE);

    $('#inline-summary').textContent = '共 ' + fmt(total) + ' 条行内批注 · 第 ' + fmt(inlineState.page) + ' / ' + fmt(totalPages) + ' 页 · 每页 ' + INLINE_PAGE_SIZE + ' 条';
    $('#inline-list').innerHTML = slice.length ? slice.map(inlineCard).join('') : '<li class="empty-tip">🍃 这里暂时没有行内批注～</li>';
    $('#inline-pager').innerHTML = total ? pagerMarkup(totalPages, inlineState.page) : '';
  }

  function inlineCard(c) {
    var lineLabel = '';
    if (c.line !== null && c.line !== undefined) {
      lineLabel = c.startLine && c.startLine !== c.line ? '第 ' + c.startLine + '–' + c.line + ' 行' : '第 ' + c.line + ' 行';
    }
    var hunk = c.diffHunk
      ? '<details class="hunk"><summary>看看被批注的代码片段</summary><pre><code>' + esc(c.diffHunk) + '</code></pre></details>'
      : '';
    var chips = reactionChips(c.reactions);
    var space = profileUrl(c.author);
    var permalink = githubLink('discussion_r' + c.id);
    return '<li class="inline-item">' +
      '<div class="inline-loc">' +
        '<span class="loc-icon" aria-hidden="true">💬</span>' +
        '<code class="file-path">' + esc(c.path) + '</code>' +
        (lineLabel ? '<span class="line-chip">' + esc(lineLabel) + '</span>' : '') +
        '<a class="comment-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" aria-label="在 GitHub 上查看 ' + esc(c.author) + ' 的行内批注">原文 ↗</a>' +
      '</div>' +
      '<header class="review-head">' +
        '<a class="avatar-link" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer" aria-label="访问 ' + esc(c.author) + ' 的 GitHub 空间" title="' + esc(c.author) + '">' + avatarMarkup(c.author, c.avatarUrl, 48) + '</a>' +
        '<a class="comment-author" href="' + esc(space) + '" target="_blank" rel="noopener noreferrer">' + esc(c.author) + '</a>' +
        '<a class="comment-time-link" href="' + permalink + '" target="_blank" rel="noopener noreferrer" title="在 GitHub 上打开这条行内批注的时间锚点"><time class="comment-time" datetime="' + esc(c.createdAt) + '">' + beijing(c.createdAt) + '</time></a>' +
      '</header>' +
      '<div class="markdown">' + md.render(c.body) + '</div>' +
      (chips ? '<footer class="comment-foot">' + chips + '</footer>' : '') +
      hunk +
    '</li>';
  }

  var inlineState = { page: 1 };

  // ---------- 小标签页与 hash 小径 ----------
  var TABS = ['overview', 'comments', 'reviews', 'inline'];
  var activeTab = 'overview';
  var tabsElement = $('#pr-tabs');

  function showTab(name, options) {
    options = options || {};
    if (TABS.indexOf(name) === -1) name = 'overview';
    activeTab = name;
    $all('.tab', tabsElement).forEach(function (btn) {
      var on = btn.getAttribute('data-tab') === name;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    TABS.forEach(function (t) {
      var panel = document.getElementById('panel-' + t);
      if (panel) panel.hidden = t !== name;
    });
    if (options.scroll) {
      var top = tabsElement.getBoundingClientRect().top + window.pageYOffset - 82;
      if (window.pageYOffset > top) window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  function openCommentAnchor(idString) {
    // 把讨论区的搜索与排序复位，找到那条评论所在的页，再温柔地滚过去～
    commentsState.query = '';
    var search = $('#comment-search');
    if (search) search.value = '';
    commentsState.sort = 'asc';
    var sort = $('#comment-sort');
    if (sort) sort.value = 'asc';
    var index = -1;
    for (var i = 0; i < comments.length; i++) { if (String(comments[i].id) === String(idString)) { index = i; break; } }
    commentsState.page = index >= 0 ? Math.floor(index / COMMENT_PAGE_SIZE) + 1 : 1;
    showTab('comments');
    renderComments();
    var target = document.getElementById('issuecomment-' + idString);
    if (target) {
      window.requestAnimationFrame(function () {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        target.classList.add('is-target');
        window.setTimeout(function () { target.classList.remove('is-target'); }, 2800);
      });
    }
  }

  var initialSync = true;
  function syncFromHash() {
    var raw = location.hash.replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (error) { /* 留着原样就好 */ }
    if (raw.indexOf('issuecomment-') === 0) {
      openCommentAnchor(raw.slice('issuecomment-'.length));
    } else if (TABS.indexOf(raw) !== -1) {
      showTab(raw, { scroll: !initialSync });
    } else {
      showTab('overview');
    }
    initialSync = false;
  }

  function bindEvents() {
    tabsElement.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.tab') : null;
      if (!btn) return;
      var name = btn.getAttribute('data-tab');
      if (location.hash === '#' + name) showTab(name, { scroll: true });
      else location.hash = name;
    });

    // 左右方向键在标签页之间轻巧穿梭
    tabsElement.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      var btn = event.target.closest ? event.target.closest('.tab') : null;
      if (!btn) return;
      event.preventDefault();
      var index = TABS.indexOf(btn.getAttribute('data-tab'));
      var next = TABS[(index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length];
      var nextBtn = tabsElement.querySelector('.tab[data-tab="' + next + '"]');
      if (nextBtn) { nextBtn.focus(); location.hash = next; }
    });

    window.addEventListener('hashchange', syncFromHash);

    // 外链图片走丢了？给个温柔的小提示，而不是一块空落落的灰框～
    document.addEventListener('error', function (event) {
      var img = event.target;
      if (!img || img.tagName !== 'IMG' || !img.classList) return;
      // 头像加载失败？就露出下面早已备好的字母小圆片，不让灰框抢戏～
      if (img.classList.contains('avatar-img')) { img.classList.add('is-broken'); return; }
      if (!img.classList.contains('md-img')) return;
      var src = img.getAttribute('src') || '';
      var note = document.createElement('span');
      note.className = 'img-fallback';
      note.appendChild(document.createTextNode('🖼️ 这张图没能加载出来'));
      if (src) {
        note.appendChild(document.createTextNode(' · '));
        var link = document.createElement('a');
        link.href = src;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '看看原图';
        note.appendChild(link);
      }
      if (img.parentNode) img.parentNode.replaceChild(note, img);
    }, true);

    // 讨论区
    var commentDebounce = null;
    var search = $('#comment-search');
    search.addEventListener('input', function () {
      window.clearTimeout(commentDebounce);
      commentDebounce = window.setTimeout(function () {
        commentsState.query = search.value;
        commentsState.page = 1;
        renderComments();
      }, 140);
    });
    $('#comment-sort').addEventListener('change', function (event) {
      commentsState.sort = event.target.value === 'desc' ? 'desc' : 'asc';
      commentsState.page = 1;
      renderComments();
      scrollToTop($('#comments-toolbar'));
    });
    $('#comment-pager').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-page]') : null;
      if (!btn || btn.disabled) return;
      commentsState.page = parseInt(btn.getAttribute('data-page'), 10) || 1;
      renderComments();
      scrollToTop($('#comments-toolbar'));
    });

    // 审查区
    var reviewDebounce = null;
    var reviewSearch = $('#review-search');
    reviewSearch.addEventListener('input', function () {
      window.clearTimeout(reviewDebounce);
      reviewDebounce = window.setTimeout(function () {
        reviewsState.query = reviewSearch.value;
        reviewsState.page = 1;
        renderReviews();
      }, 140);
    });
    $('#review-filters').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-filter]') : null;
      if (!btn) return;
      reviewsState.filter = btn.getAttribute('data-filter');
      reviewsState.page = 1;
      $all('#review-filters .chip-toggle').forEach(function (chip) {
        chip.setAttribute('aria-pressed', chip === btn ? 'true' : 'false');
      });
      renderReviews();
    });
    $('#review-pager').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-page]') : null;
      if (!btn || btn.disabled) return;
      reviewsState.page = parseInt(btn.getAttribute('data-page'), 10) || 1;
      renderReviews();
      scrollToTop($('#reviews-toolbar'));
    });

    // 行内批注
    $('#inline-pager').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-page]') : null;
      if (!btn || btn.disabled) return;
      inlineState.page = parseInt(btn.getAttribute('data-page'), 10) || 1;
      renderInline();
      scrollToTop($('#panel-inline'));
    });
  }

  // ============================================================
  // GitHub 在线小连接：登录、同步、评论与 reaction
  // ============================================================

  function toast(message) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.hidden = true; }, 4200);
  }

  function setInlineError(selector, message) {
    var el = $(selector);
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }

  function setComposerStatus(message, kind) {
    var el = $('#comment-status');
    if (!el) return;
    el.textContent = message || '';
    el.className = 'composer-status' + (kind ? ' is-' + kind : '');
  }

  function saveLiveSnapshot() {
    if (!gh) return;
    try { gh.saveCachedSnapshot(data); } catch (error) { /* 小缓存存不下也没关系～ */ }
  }

  function updateAuthUI() {
    var signed = signedIn();
    if ($('#gh-dot')) $('#gh-dot').className = 'gh-dot' + (signed ? ' is-online' : '');
    var status = $('#gh-status-text');
    if (status && !syncing) {
      if (signed) {
        status.innerHTML = '<strong>@' + esc(auth.viewer.login) + '</strong> 已连接 · ' + (lastSyncedAt ? '最近同步于 ' + beijing(lastSyncedAt) : '现在看到的还是静态快照');
      } else {
        status.textContent = '游客模式 · 正在浏览 ' + beijing(source.harvestedAt) + ' 的静态快照';
      }
    }
    var accountButton = $('#account-button');
    if (accountButton) {
      accountButton.textContent = signed ? ('@' + auth.viewer.login) : '连接 GitHub';
      accountButton.classList.toggle('btn-primary', !signed);
      accountButton.classList.toggle('btn-soft', signed);
    }
    var syncButton = $('#sync-button');
    if (syncButton) {
      syncButton.disabled = syncing;
      syncButton.textContent = syncing ? '同步中…' : '⟳ 同步最新';
    }
    var modalSync = $('#modal-sync');
    if (modalSync) {
      modalSync.disabled = syncing;
      modalSync.textContent = syncing ? '同步中…' : '⟳ 同步最新数据';
    }
    var guestView = $('#account-view-signedout');
    var signedView = $('#account-view-signedin');
    if (guestView) guestView.hidden = signed;
    if (signedView) signedView.hidden = !signed;
    if (signed) {
      $('#account-avatar').innerHTML = avatarMarkup(auth.viewer.login, auth.viewer.avatarUrl, 96);
      $('#account-login').textContent = auth.viewer.login;
      $('#account-note').textContent = lastSyncedAt ? ('最近同步：' + beijing(lastSyncedAt) + '（北京时间）') : '已连接 GitHub · 还没同步过最新数据';
    }
    var guestComposer = $('#composer-signed-out');
    var signedComposer = $('#composer-signed-in');
    if (guestComposer) guestComposer.hidden = signed;
    if (signedComposer) signedComposer.hidden = !signed;
    if (signed) {
      $('#composer-login').textContent = auth.viewer.login;
      $('#composer-avatar').innerHTML = avatarMarkup(auth.viewer.login, auth.viewer.avatarUrl, 52);
    }
    updateSnapshotNote();
  }

  // ---------- 连接面板（小弹窗） ----------
  function openAccountModal() {
    var modal = $('#account-modal');
    if (!modal) return;
    if (modal.hidden) lastFocusedBeforeModal = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    window.setTimeout(function () {
      var target = signedIn() ? $('#account-signout') : ($('#oauth-proxy-input').value ? $('#device-start') : $('#oauth-proxy-input'));
      if (target && target.focus) target.focus();
    }, 30);
  }

  function closeAccountModal() {
    var modal = $('#account-modal');
    if (!modal || modal.hidden) return;
    if (deviceState.active) resetDeviceFlow('');
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocusedBeforeModal && lastFocusedBeforeModal.focus) lastFocusedBeforeModal.focus();
  }

  function keepFocusInModal(event) {
    if (event.key !== 'Tab') return;
    var modal = $('#account-modal');
    if (!modal || modal.hidden) return;
    var focusable = $all('a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])', modal).filter(function (el) {
      return !el.hidden && el.offsetParent !== null;
    });
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function finishSignIn(token, user) {
    auth.token = token;
    auth.viewer = gh.viewerFromUser(user);
    gh.saveToken(token);
    myCommentReactions = {};
    commentReactionLoaded = {};
    updateAuthUI();
    renderComments();
    toast('欢迎回来，@' + auth.viewer.login + '！GitHub 已经连上啦～');
    loadMyReactions();
  }

  function signOut(silent) {
    if (deviceState.active) resetDeviceFlow('');
    auth.token = '';
    auth.viewer = null;
    myReactions = {};
    myCommentReactions = {};
    commentReactionLoaded = {};
    if (gh) gh.clearToken();
    updateAuthUI();
    renderReactionBoard();
    renderComments();
    if (!silent) toast('已断开 GitHub 连接，凭据已从这个小舞台擦掉啦～');
  }

  function handleApiFailure(error) {
    if (error && error.status === 401) {
      signOut(true);
      toast('登录信物过期了，重新连接一下 GitHub 吧～');
      openAccountModal();
      return;
    }
    toast((error && error.message) ? error.message : '遇到了一点小状况，稍后再试试吧～');
  }

  /* 登录后悄悄问一句 GraphQL：哪些 reaction 是“我”点亮的？顺便把计数刷新成最新～ */
  function loadMyReactions() {
    if (!gh || !signedIn()) return;
    gh.fetchViewerReactions(auth.token).then(function (info) {
      if (!info || !signedIn()) return;
      data.reactions = { total_count: info.total_count };
      REACTIONS.forEach(function (item) { data.reactions[item[0]] = info.counts[item[0]] || 0; });
      myReactions = {};
      Object.keys(info.mine).forEach(function (key) { myReactions[key] = true; });
      renderReactionBoard();
      saveLiveSnapshot();
    }).catch(function () { /* 拿不到也没关系，按钮照样能点～ */ });
  }

  async function initAuth() {
    if (!gh) return;
    var token = gh.loadToken();
    if (!token) { updateAuthUI(); return; }
    auth.token = token;
    try {
      var user = await gh.verifyToken(token);
      if (auth.token !== token) return;
      auth.viewer = gh.viewerFromUser(user);
      myCommentReactions = {};
      commentReactionLoaded = {};
      updateAuthUI();
      renderComments();
      loadMyReactions();
    } catch (error) {
      if (error && error.status === 401) {
        auth.token = '';
        gh.clearToken();
        updateAuthUI();
        toast('之前保存的登录信物已经失效啦，请重新连接 GitHub～');
      } else {
        toast('没能向 GitHub 确认登录状态：' + ((error && error.message) ? error.message : '网络似乎在打盹'));
      }
    }
  }

  // ---------- OAuth 设备流 ----------
  function setDeviceStatus(message) {
    var el = $('#device-status');
    if (el) el.textContent = message || '';
  }

  function stopDeviceTimer() {
    if (deviceState.timer) {
      window.clearTimeout(deviceState.timer);
      deviceState.timer = null;
    }
  }

  function resetDeviceFlow() {
    stopDeviceTimer();
    deviceState.active = false;
    deviceState.deviceCode = '';
    var flow = $('#device-flow');
    if (flow) flow.hidden = true;
    var btn = $('#device-start');
    if (btn) { btn.disabled = false; btn.textContent = '获取设备验证码'; }
    var cancel = $('#device-cancel');
    if (cancel) cancel.disabled = false;
    setDeviceStatus('');
  }

  async function startDeviceFlow() {
    if (!gh || deviceState.active) return;
    setInlineError('#device-error', '');
    var input = $('#oauth-proxy-input');
    var base = gh.normalizeProxyBase(input.value);
    if (!base) {
      setInlineError('#device-error', '请填写正确的 OAuth 代理地址（https://…；本地调试可用 http://127.0.0.1:端口）。');
      input.focus();
      return;
    }
    var saved = gh.saveConfig({ proxyBase: base });
    input.value = saved.proxyBase || base;
    var button = $('#device-start');
    button.disabled = true;
    button.textContent = '正在向小信使取验证码…';
    try {
      var device = await gh.requestDeviceCode(base);
      deviceState.active = true;
      deviceState.proxyBase = base;
      deviceState.deviceCode = device.deviceCode;
      deviceState.intervalMs = Math.max(1, device.interval) * 1000;
      deviceState.deadline = Date.now() + Math.max(60, device.expiresIn) * 1000;
      $('#device-flow').hidden = false;
      $('#device-code').textContent = device.userCode;
      $('#device-link').href = device.verificationUri || 'https://github.com/login/device';
      setDeviceStatus('等待你在 GitHub 授权… 爱莉会每 ' + Math.round(deviceState.intervalMs / 1000) + ' 秒悄悄问一次～');
      button.disabled = false;
      button.textContent = '重新获取验证码';
      scheduleDevicePoll();
    } catch (error) {
      deviceState.active = false;
      button.disabled = false;
      button.textContent = '获取设备验证码';
      setInlineError('#device-error', (error && error.message) ? error.message : '获取验证码没有成功，稍后再试试吧～');
    }
  }

  function scheduleDevicePoll() {
    stopDeviceTimer();
    deviceState.timer = window.setTimeout(pollDeviceOnce, deviceState.intervalMs);
  }

  async function pollDeviceOnce() {
    if (!deviceState.active) return;
    deviceState.timer = null;
    if (Date.now() > deviceState.deadline) {
      resetDeviceFlow();
      setInlineError('#device-error', '这串验证码已经过期啦，请重新获取一枚吧～');
      return;
    }
    var currentCode = deviceState.deviceCode;
    try {
      var result = await gh.pollAccessToken(deviceState.proxyBase, currentCode);
      if (!deviceState.active || deviceState.deviceCode !== currentCode) return;
      if (result.status === 'ok') {
        resetDeviceFlow();
        try {
          var user = await gh.verifyToken(result.accessToken);
          finishSignIn(result.accessToken, user);
          setInlineError('#device-error', '');
        } catch (error) {
          setInlineError('#device-error', error && error.status === 401 ? 'GitHub 颁发了令牌，但验证时被拒绝了……再试一次吧～' : ('登录成功却没能确认账号：' + (error.message || error)));
        }
        return;
      }
      if (result.status === 'expired') { resetDeviceFlow(); setInlineError('#device-error', '验证码过期了，重新获取一枚吧～'); return; }
      if (result.status === 'denied') { resetDeviceFlow(); setInlineError('#device-error', '你在 GitHub 上拒绝了这次授权。想再试的话，重新获取验证码就好～'); return; }
      if (result.status === 'slow_down') { deviceState.intervalMs += 5000; setDeviceStatus('GitHub 说慢一点点…爱莉会稍微等久一点再问～'); }
      else { setDeviceStatus('还在等你在 GitHub 上点下「授权」哟～'); }
      scheduleDevicePoll();
    } catch (error) {
      if (!deviceState.active) return;
      resetDeviceFlow();
      setInlineError('#device-error', (error && error.message) ? error.message : '授权时遇到了小状况，稍后再试试吧～');
    }
  }

  function cancelDeviceWait(note) {
    if (!deviceState.active) return;
    resetDeviceFlow();
    if (note) toast(note);
  }

  // ---------- Fine-grained PAT ----------
  async function connectWithPat() {
    if (!gh) return;
    setInlineError('#pat-error', '');
    var input = $('#pat-input');
    var token = String(input.value || '').trim();
    if (!token) {
      setInlineError('#pat-error', '先把 Fine-grained 令牌粘贴进来吧～');
      input.focus();
      return;
    }
    var button = $('#pat-connect');
    button.disabled = true;
    button.textContent = '正在向 GitHub 确认…';
    try {
      var user = await gh.verifyToken(token);
      input.value = '';
      finishSignIn(token, user);
    } catch (error) {
      setInlineError('#pat-error', (error && error.message) ? error.message : '这枚令牌没能通过验证，检查一下权限和有效期吧～');
    } finally {
      button.disabled = false;
      button.textContent = '用令牌连接';
    }
  }

  // ---------- 同步最新数据 ----------
  function applySnapshot(snapshot) {
    data = snapshot;
    pr = data.pr;
    comments = data.comments || [];
    reviews = data.reviews || [];
    inlineComments = data.reviewComments || [];
    myCommentReactions = {};
    commentReactionLoaded = {};
    source = data.source;
    lastSyncedAt = (source && source.live) ? source.harvestedAt : '';
    fillHero();
    renderOverview();
    updateCounts();
    renderComments();
    renderReviews();
    renderInline();
  }

  function updateCounts() {
    var countComments = $('#count-comments'); if (countComments) countComments.textContent = fmt(comments.length);
    var countReviews = $('#count-reviews'); if (countReviews) countReviews.textContent = fmt(reviews.length);
    var countInline = $('#count-inline'); if (countInline) countInline.textContent = fmt(inlineComments.length);
    var inlineFiles = $('#inline-files'); if (inlineFiles) inlineFiles.textContent = fmt(pr.changedFiles);
    var counts = reviewCounts();
    $all('#review-filters .chip-count').forEach(function (el) {
      var key = el.getAttribute('data-count');
      el.textContent = fmt(key === 'ALL' ? reviews.length : counts[key]);
    });
  }

  async function syncNow() {
    if (syncing || !gh) return;
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，爱莉才能帮你拉取最新数据哟～');
      return;
    }
    syncing = true;
    updateAuthUI();
    var status = $('#gh-status-text');
    if (status) status.textContent = '正在向 GitHub 请求最新数据…';
    var tokenAtStart = auth.token;
    try {
      var fresh = await gh.syncSnapshot(tokenAtStart, function (progress) {
        if (syncing && status) status.textContent = '正在同步' + progress.label + ' · 第 ' + fmt(progress.page) + ' / ' + fmt(progress.pages) + ' 页…';
      });
      if (auth.token !== tokenAtStart) return;
      fresh.source.live = true;
      applySnapshot(fresh);
      gh.saveCachedSnapshot(fresh);
      loadMyReactions();
      toast('已同步到最新数据 ✨ 讨论 ' + fmt(comments.length) + ' 条 · 审查 ' + fmt(reviews.length) + ' 条');
    } catch (error) {
      if (error && error.status === 401) {
        signOut(true);
        updateAuthUI();
        toast('登录信物过期了，请重新连接 GitHub～');
        openAccountModal();
        return;
      }
      toast((error && error.message) ? error.message : '同步时遇上了小状况，稍后再试试吧～');
    } finally {
      syncing = false;
      updateAuthUI();
    }
  }

  // ---------- 评论小盒子 ----------
  function updateCommentPreview() {
    var preview = $('#comment-preview');
    if (!preview) return;
    var value = $('#comment-input').value;
    preview.innerHTML = value.trim() ? md.render(value) : '<p class="preview-empty">（预览区空空的～还没有写内容呢）</p>';
  }

  function toggleCommentPreview() {
    var preview = $('#comment-preview');
    var toggle = $('#comment-preview-toggle');
    var show = preview.hidden;
    preview.hidden = !show;
    toggle.setAttribute('aria-expanded', show ? 'true' : 'false');
    toggle.textContent = show ? '收起预览' : '预览';
    if (show) updateCommentPreview();
  }

  function resetCommentBox() {
    $('#comment-input').value = '';
    var preview = $('#comment-preview');
    preview.hidden = true;
    preview.innerHTML = '';
    var toggle = $('#comment-preview-toggle');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '预览';
  }

  async function submitComment() {
    if (composing || !gh) return;
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，才能发表评论哟～');
      return;
    }
    var input = $('#comment-input');
    var value = input.value.trim();
    if (!value) {
      setComposerStatus('先写点什么再发表吧～', 'error');
      input.focus();
      return;
    }
    composing = true;
    var button = $('#comment-submit');
    button.disabled = true;
    button.textContent = '发送中…';
    setComposerStatus('正在把你的评论送给 GitHub…', '');
    try {
      var created = await gh.createComment(auth.token, value);
      comments.push(created);
      data.comments = comments;
      data.pr.comments = comments.length;
      pr.comments = comments.length;
      saveLiveSnapshot();
      resetCommentBox();
      setComposerStatus('🎉 评论发表成功！爱莉带你去最新一页看看它～', 'ok');
      var searchInput = $('#comment-search');
      if (searchInput) searchInput.value = '';
      commentsState.query = '';
      commentsState.sort = 'asc';
      var sortSelect = $('#comment-sort');
      if (sortSelect) sortSelect.value = 'asc';
      commentsState.page = Math.max(1, Math.ceil(comments.length / COMMENT_PAGE_SIZE));
      renderComments();
      renderOverview();
      updateCounts();
      toast('评论发表成功～♪ 谢谢你的声音！');
      var target = document.getElementById('issuecomment-' + created.id);
      if (target) {
        window.requestAnimationFrame(function () {
          target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
          target.classList.add('is-target');
          window.setTimeout(function () { target.classList.remove('is-target'); }, 3200);
        });
      }
    } catch (error) {
      setComposerStatus((error && error.message) ? error.message : '评论发布失败，稍后再试试吧～', 'error');
      if (error && error.status === 401) {
        signOut(true);
        updateAuthUI();
        openAccountModal();
      }
    } finally {
      composing = false;
      button.disabled = false;
      button.textContent = '发表评论';
    }
  }

  // ---------- 送出一颗 reaction，或者收回已经点亮的那一颗 ----------
  function adjustReactionCount(key, delta) {
    if (!data.reactions) data.reactions = { total_count: 0 };
    var current = Number(data.reactions[key]) || 0;
    data.reactions[key] = Math.max(0, current + delta);
    data.reactions.total_count = Math.max(0, (Number(data.reactions.total_count) || 0) + delta);
  }

  async function toggleReaction(key) {
    if (!gh || reactionBusy) return;
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，才能给 PR 送 reaction 哟～');
      return;
    }
    var meta = REACTIONS.filter(function (item) { return item[0] === key; })[0];
    if (!meta) return;
    reactionBusy = true;
    try {
      if (myReactions[key]) {
        var reactionId = typeof myReactions[key] === 'number' ? myReactions[key] : await gh.findMyReactionId(auth.token, key, auth.viewer.login);
        if (!reactionId) {
          toast('没能找到要收回的那颗小星星……可以到 GitHub 上手动取消哟～');
          return;
        }
        await gh.deleteReaction(auth.token, reactionId);
        delete myReactions[key];
        adjustReactionCount(key, -1);
        toast('已收回 ' + meta[1] + ' reaction～');
      } else {
        var created = await gh.createReaction(auth.token, key);
        var already = created.status === 200;
        if (created.reaction && created.reaction.id !== undefined) myReactions[key] = created.reaction.id;
        else myReactions[key] = true;
        if (!already) adjustReactionCount(key, 1);
        toast(already ? '这枚 ' + meta[1] + ' 你之前已经点过啦～再点一次可以收回哟' : '已送出 ' + meta[1] + ' reaction～♪');
      }
      renderReactionBoard();
      saveLiveSnapshot();
    } catch (error) {
      handleApiFailure(error);
    } finally {
      reactionBusy = false;
    }
  }

  // ---------- 给某一条评论偷偷点亮「我送过哪些 reaction」----------
  function prefetchCommentReactions(slice) {
    if (!gh || !signedIn() || commentsState.query.trim()) return;
    var login = String(auth.viewer.login).toLowerCase();
    var token = auth.token;
    var tasks = [];
    slice.forEach(function (c) {
      var key = String(c.id);
      if (commentReactionLoaded[key]) return;
      if (sumReactions(c.reactions) <= 0) { commentReactionLoaded[key] = true; return; }
      if (tasks.length >= 16) return;
      commentReactionLoaded[key] = true;
      tasks.push(c);
    });
    if (!tasks.length) return;
    var idx = 0;
    function worker() {
      if (idx >= tasks.length) return Promise.resolve();
      var c = tasks[idx++];
      var total = sumReactions(c.reactions);
      var lastPage = Math.max(1, Math.ceil(total / 100));
      return gh.listCommentReactions(token, c.id, lastPage).then(function (list) {
        if (!signedIn() || auth.token !== token) return;
        var mine = myCommentReactions[String(c.id)] || {};
        var found = false;
        (list || []).forEach(function (reaction) {
          if (reaction && reaction.user && reaction.content && String(reaction.user.login).toLowerCase() === login) {
            mine[reaction.content] = reaction.id;
            found = true;
          }
        });
        if (found) myCommentReactions[String(c.id)] = mine;
      }).catch(function () { /* 悄悄问不到也没关系；点一下时就会认识它～ */ }).then(worker);
    }
    Promise.all([worker(), worker(), worker()]).then(function () {
      if (signedIn() && auth.token === token && commentsState.query.trim() === '') renderComments();
    });
  }

  // ---------- 给一条评论送 / 收回 reaction ----------
  async function toggleCommentReaction(commentId, key) {
    if (!gh || reactionBusy) return;
    if (!signedIn()) {
      openAccountModal();
      toast('先连接 GitHub，才能给评论发表情哟～');
      return;
    }
    var c = null;
    for (var i = 0; i < comments.length; i++) { if (String(comments[i].id) === String(commentId)) { c = comments[i]; break; } }
    var meta = REACTIONS.filter(function (item) { return item[0] === key; })[0];
    if (!c || !meta) return;
    var bucketKey = String(c.id);
    var mine = myCommentReactions[bucketKey] || {};
    reactionBusy = true;
    try {
      if (mine[key]) {
        await gh.deleteCommentReaction(auth.token, c.id, mine[key]);
        delete mine[key];
        c.reactions = c.reactions || {};
        c.reactions[key] = Math.max(0, (Number(c.reactions[key]) || 1) - 1);
        if (!c.reactions[key]) delete c.reactions[key];
        toast('已收回评论上的 ' + meta[1] + ' ' + meta[2] + ' reaction～');
      } else {
        var created = await gh.createCommentReaction(auth.token, c.id, key);
        var already = created.status === 200;
        mine[key] = created.reaction && created.reaction.id !== undefined ? created.reaction.id : true;
        if (!already) { c.reactions = c.reactions || {}; c.reactions[key] = (Number(c.reactions[key]) || 0) + 1; }
        toast(already ? '这枚 ' + meta[1] + ' 你之前已经点亮过啦～再点一次可以收回哟' : '已给这条评论送出 ' + meta[1] + ' ' + meta[2] + ' reaction～♪');
      }
      myCommentReactions[bucketKey] = mine;
      saveLiveSnapshot();
      renderComments();
    } catch (error) {
      handleApiFailure(error);
    } finally {
      reactionBusy = false;
    }
  }

  function bindGitHubEvents() {
    if (!gh) return;
    $('#account-button').addEventListener('click', openAccountModal);
    $all('[data-action="open-login"]').forEach(function (btn) { btn.addEventListener('click', openAccountModal); });
    $('#sync-button').addEventListener('click', syncNow);
    var modalSync = $('#modal-sync');
    if (modalSync) modalSync.addEventListener('click', syncNow);
    var signOutButton = $('#account-signout');
    if (signOutButton) signOutButton.addEventListener('click', function () { signOut(false); });
    $all('[data-close-modal]').forEach(function (el) { el.addEventListener('click', closeAccountModal); });
    var modal = $('#account-modal');
    modal.addEventListener('keydown', keepFocusInModal);
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      closeCommentPickers();
      if (!modal.hidden) closeAccountModal();
    });
    document.addEventListener('click', function (event) {
      if (!event.target || !event.target.closest) return;
      if (event.target.closest('.react-picker') || event.target.closest('button[data-picker-toggle]')) return;
      closeCommentPickers();
    });
    $('#device-start').addEventListener('click', startDeviceFlow);
    $('#device-cancel').addEventListener('click', function () {
      if (deviceState.active) {
        resetDeviceFlow();
        toast('已取消等待授权～');
      }
    });
    $('#pat-connect').addEventListener('click', connectWithPat);
    $('#pat-input').addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); connectWithPat(); }
    });
    var savedConfig = gh.loadConfig();
    if (savedConfig.proxyBase && $('#oauth-proxy-input')) $('#oauth-proxy-input').value = savedConfig.proxyBase;

    // reactions 小格子
    $('#reaction-board').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-reaction]') : null;
      if (!btn) return;
      toggleReaction(btn.getAttribute('data-reaction'));
    });

    // 评论的小尾巴：回复、评论级 reaction、表情小口袋（事件委托，分页 / 重绘后依旧好用）
    $('#comment-list').addEventListener('click', function (event) {
      if (!event.target.closest) return;
      var replyBtn = event.target.closest('button[data-reply-to]');
      if (replyBtn) { startReply(replyBtn.getAttribute('data-reply-to')); return; }
      var pickerToggle = event.target.closest('button[data-picker-toggle]');
      if (pickerToggle) { toggleCommentPicker(pickerToggle.getAttribute('data-picker-toggle')); return; }
      var reactBtn = event.target.closest('button[data-comment-react]');
      if (reactBtn) { toggleCommentReaction(reactBtn.getAttribute('data-comment-id'), reactBtn.getAttribute('data-comment-react')); return; }
    });

    // 评论小盒子
    var commentInput = $('#comment-input');
    commentInput.addEventListener('input', function () {
      if ($('#comment-preview') && !$('#comment-preview').hidden) updateCommentPreview();
      if ($('#comment-status') && $('#comment-status').textContent) setComposerStatus('', '');
    });
    commentInput.addEventListener('keydown', function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); submitComment(); }
    });
    $('#comment-preview-toggle').addEventListener('click', toggleCommentPreview);
    $('#comment-submit').addEventListener('click', submitComment);
  }

  // ---------- 点亮舞台～ ----------
  if (gh) {
    // 上次在这个标签页里同步过最新数据的话，就让你接着看那份热腾腾的～
    var cachedSnapshot = gh.loadCachedSnapshot();
    if (cachedSnapshot) {
      data = cachedSnapshot;
      pr = data.pr;
      comments = data.comments || [];
      reviews = data.reviews || [];
      inlineComments = data.reviewComments || [];
      source = data.source;
      lastSyncedAt = (source && source.live) ? source.harvestedAt : '';
    }
  }
  fillHero();
  renderOverview();
  updateCounts();
  renderComments();
  renderReviews();
  renderInline();
  bindEvents();
  bindGitHubEvents();
  syncFromHash();
  updateAuthUI();
  initAuth();
})();
