/* 爱莉的 GitHub 小管家～♪
 *
 * 负责吃瓜专页里与 GitHub 打交道的那一半：
 *   · Device Flow 登录（经舰长自己的 Cloudflare Worker 小信使转发）与 Fine-grained PAT；
 *   · 读取 /user 确认登录者；
 *   · 用 GitHub REST API 拉取 PR #27 的最新快照并按 data.js 的形状整理；
 *   · 发评论、送 / 收回 reaction。
 *
 * 小心事：
 *   · access token 只存在这个标签页的 sessionStorage（或内存）里，绝不写进 console、URL 或页面文字；
 *   · 除了 api.github.com 与舰长填写的 OAuth 代理，别的域一个都不碰；
 *   · 这里不发送任何请求，直到用户亲手点下按钮。
 */
(function (global) {
  'use strict';

  var API_ROOT = 'https://api.github.com';
  var OWNER = 'anthropics';
  var REPO = 'rattle';
  var NUMBER = 27;
  var TOKEN_KEY = 'rattle.github.token.v1';
  var CONFIG_KEY = 'rattle.github.config.v1';
  var SNAPSHOT_KEY = 'rattle.liveSnapshot.v1';
  var REACTION_KEYS = ['+1', '-1', 'laugh', 'hooray', 'confused', 'heart', 'rocket', 'eyes'];
  var GQL_TO_KEY = { THUMBS_UP: '+1', THUMBS_DOWN: '-1', LAUGH: 'laugh', HOORAY: 'hooray', CONFUSED: 'confused', HEART: 'heart', ROCKET: 'rocket', EYES: 'eyes' };
  // 这是吃瓜专页已经部署好的 OAuth 小信使（Cloudflare Worker）；访客的浏览器会默认连它。
  // 如果舰长以后换了 Worker 或想用自己的，只需在「连接 GitHub」里改代理地址，或改这一行～
  var DEFAULT_PROXY_BASE = 'https://rattle-oauth-envoy.yslf2009.workers.dev';

  // 当浏览器连 sessionStorage 都不给用（比如某些 file:// 场景），就退到内存里，至少本次页面还能用～
  var memory = { token: '', config: null, snapshot: null };

  function ghError(code, message, status) {
    var error = new Error(message);
    error.code = code;
    error.status = status || 0;
    return error;
  }

  function storageArea(name) {
    try {
      var area = global[name];
      if (!area) return null;
      var probe = '__rattle_probe__' + Math.random();
      area.setItem(probe, '1');
      area.removeItem(probe);
      return area;
    } catch (error) {
      return null;
    }
  }

  // ---------- 会话信物（token）：只放进 sessionStorage ----------
  function loadToken() {
    var area = storageArea('sessionStorage');
    if (area) {
      try { var stored = area.getItem(TOKEN_KEY); if (stored) return stored; } catch (error) { /* 放回内存里找找 */ }
    }
    return memory.token || '';
  }

  function saveToken(token) {
    memory.token = token || '';
    var area = storageArea('sessionStorage');
    if (area) {
      try {
        if (token) area.setItem(TOKEN_KEY, token);
        else area.removeItem(TOKEN_KEY);
      } catch (error) { /* 内存里已经收好了 */ }
    }
  }

  function clearToken() { saveToken(''); }

  // ---------- 小配置（OAuth 代理地址，不是秘密）放 localStorage ----------
  function normalizeProxyBase(value) {
    var text = String(value === null || value === undefined ? '' : value).trim();
    if (!text) return '';
    if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
    try {
      var parsed = new URL(text);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      // 明文 http 只允许本机调试用；线上请用 https 的 workers.dev 或自定义域～
      if (parsed.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(parsed.hostname)) return '';
      return parsed.origin;
    } catch (error) {
      return '';
    }
  }

  function loadConfig() {
    var config = { proxyBase: DEFAULT_PROXY_BASE };
    var area = storageArea('localStorage');
    var storedBase = '';
    if (area) {
      try {
        var raw = area.getItem(CONFIG_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed.proxyBase === 'string') storedBase = normalizeProxyBase(parsed.proxyBase);
        }
      } catch (error) { /* 忽略坏掉的小纸条 */ }
    }
    // 没有存过 / 存的本址不可用时，先听内存里的，再退回已经部署好的默认小信使～
    if (storedBase) config.proxyBase = storedBase;
    else if (memory.config && memory.config.proxyBase) config.proxyBase = normalizeProxyBase(memory.config.proxyBase) || DEFAULT_PROXY_BASE;
    return config;
  }

  function saveConfig(config) {
    var clean = { proxyBase: normalizeProxyBase(config && config.proxyBase) };
    memory.config = clean;
    var area = storageArea('localStorage');
    if (area) {
      try { area.setItem(CONFIG_KEY, JSON.stringify(clean)); } catch (error) { /* 内存里也记住了 */ }
    }
    return clean;
  }

  // ---------- 上次同步到的公开快照：只在本次标签页里做个温柔的小缓存 ----------
  function loadCachedSnapshot() {
    var area = storageArea('sessionStorage');
    if (area) {
      try {
        var raw = area.getItem(SNAPSHOT_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.pr && Array.isArray(parsed.comments) && parsed.source) return parsed;
        }
      } catch (error) { /* 缓存坏了就当没有吧 */ }
    }
    return memory.snapshot || null;
  }

  function saveCachedSnapshot(snapshot) {
    if (!snapshot) return;
    memory.snapshot = snapshot;
    var area = storageArea('sessionStorage');
    if (area) {
      try { area.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot)); } catch (error) { /* 存不下也没关系，内存里留着 */ }
    }
  }

  function clearCachedSnapshot() {
    memory.snapshot = null;
    var area = storageArea('sessionStorage');
    if (area) {
      try { area.removeItem(SNAPSHOT_KEY); } catch (error) { /* 没关系 */ }
    }
  }

  // ---------- 网络小帮手 ----------
  async function safeFetch(url, options) {
    if (!global.fetch) throw ghError('network', '这个浏览器好像没有 fetch 呢，换一个现代一点的浏览器试试吧～');
    try {
      return await global.fetch(url, options);
    } catch (error) {
      throw ghError('network', '网络没能碰到 GitHub / 代理小信使……检查一下连接，或者稍后再试吧～', 0);
    }
  }

  async function readJsonSafe(response) {
    try {
      var text = await response.text();
      if (!text) return null;
      return JSON.parse(text);
    } catch (error) {
      return null;
    }
  }

  function getHeader(headers, name) {
    if (!headers) return '';
    try {
      if (typeof headers.get === 'function') {
        var value = headers.get(name);
        if (value !== null && value !== undefined) return String(value);
      }
    } catch (error) { /* 换一种读法 */ }
    var lower = name.toLowerCase();
    if (typeof headers === 'object') {
      for (var key in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, key) && key.toLowerCase() === lower) return String(headers[key]);
      }
    }
    return '';
  }

  function apiError(response, data) {
    var status = response.status || 0;
    var serverMessage = '';
    if (data) serverMessage = String(data.message || data.error_description || data.error || '');
    if (status === 401) return ghError('unauthorized', 'GitHub 说这枚登录信物已经过期或失效了，请重新连接一下吧～', status);
    if (status === 403 && /rate limit/i.test(serverMessage)) return ghError('rate_limit', 'GitHub 的请求限额到啦，稍等一会儿再试吧～', status);
    if (status === 403) return ghError('forbidden', 'GitHub 没答应这次操作：' + (serverMessage || '权限不足（需要 public_repo 或 Issues 读写权限）'), status);
    if (status === 404) return ghError('not_found', 'GitHub 说找不到它……可能令牌没有 public_repo / Issues 权限，或者内容被隐藏了呢～', status);
    if (status === 410) return ghError('gone', '这个内容已经被删掉或隐藏了，不能再操作啦～', status);
    if (status === 422) return ghError('unprocessable', 'GitHub 觉得这份内容有点不合规矩：' + (serverMessage || '校验未通过'), status);
    return ghError('api_error', serverMessage || ('GitHub 回了 HTTP ' + status), status);
  }

  async function apiRequest(token, method, pathOrUrl, body) {
    var url = /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : API_ROOT + pathOrUrl;
    var headers = {
      authorization: 'Bearer ' + token,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28'
    };
    var options = { method: method, headers: headers };
    if (body !== undefined && body !== null) {
      headers['content-type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    var response = await safeFetch(url, options);
    var text = '';
    try { text = await response.text(); } catch (error) { text = ''; }
    var data = null;
    if (text) { try { data = JSON.parse(text); } catch (error) { data = null; } }
    if (!response.ok) throw apiError(response, data);
    return { data: data, headers: response.headers, status: response.status };
  }

  // ---------- 确认“我是谁” ----------
  function viewerFromUser(user) {
    return {
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url || '',
      htmlUrl: user.html_url || ('https://github.com/' + user.login)
    };
  }

  async function verifyToken(token) {
    var out = await apiRequest(token, 'GET', '/user');
    return out.data;
  }

  // ---------- OAuth Device Flow（经过舰长的 Worker 小信使） ----------
  async function requestDeviceCode(proxyBase) {
    var base = normalizeProxyBase(proxyBase);
    if (!base) throw ghError('oauth_config', '请先填一个有效的 OAuth 代理地址（https://…，本地调试可用 http://127.0.0.1:端口）哟～');
    var response = await safeFetch(base + '/login/device/code', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ scope: 'public_repo' })
    });
    var data = await readJsonSafe(response);
    if (!response.ok || !data || !data.device_code || !data.user_code) {
      var reason = data && (data.error_description || data.error) ? String(data.error_description || data.error) : ('HTTP ' + response.status);
      throw ghError('oauth_config', '小信使没能拿到验证码：' + reason + '（检查一下代理地址和 Worker 的配置吧～）', response.status);
    }
    return {
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUri: data.verification_uri || 'https://github.com/login/device',
      expiresIn: Number(data.expires_in) || 900,
      interval: Number(data.interval) || 5
    };
  }

  async function pollAccessToken(proxyBase, deviceCode) {
    var base = normalizeProxyBase(proxyBase);
    if (!base) throw ghError('oauth_config', 'OAuth 代理地址不太对劲呢～');
    var response = await safeFetch(base + '/login/oauth/access_token', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ device_code: deviceCode })
    });
    var data = await readJsonSafe(response);
    if (data && data.access_token) return { status: 'ok', accessToken: data.access_token, scope: data.scope || '' };
    var code = data && data.error ? String(data.error) : '';
    if (code === 'authorization_pending') return { status: 'pending' };
    if (code === 'slow_down') return { status: 'slow_down' };
    if (code === 'expired_token') return { status: 'expired' };
    if (code === 'access_denied') return { status: 'denied' };
    var reason = data && (data.error_description || data.error) ? String(data.error_description || data.error) : ('HTTP ' + response.status);
    throw ghError('oauth_failed', 'GitHub 没有完成授权：' + reason + '（Worker 的 Client ID 与 Device Flow 设置正确吗？）', response.status);
  }

  // ---------- 把 GitHub API 的原始数据整理成 data.js 的形状 ----------
  function text(value) { return typeof value === 'string' ? value : ''; }

  function packReactions(source) {
    var packed = {};
    REACTION_KEYS.forEach(function (key) {
      var value = source ? source[key] : 0;
      if (typeof value === 'number' && value > 0) packed[key] = value;
    });
    return packed;
  }

  function packSummary(source) {
    var summary = { total_count: Number(source && source.total_count) || 0 };
    REACTION_KEYS.forEach(function (key) { summary[key] = Number(source && source[key]) || 0; });
    return summary;
  }

  function normalizeComment(c) {
    var item = {
      id: c.id,
      author: c.user ? c.user.login : 'ghost',
      authorType: (c.user && c.user.type) || 'User',
      avatarUrl: (c.user && c.user.avatar_url) || '',
      createdAt: c.created_at,
      body: text(c.body),
      reactions: packReactions(c.reactions)
    };
    if (c.updated_at && c.updated_at !== c.created_at) item.updatedAt = c.updated_at;
    if (c.performed_via_github_app) item.viaApp = c.performed_via_github_app.name || '';
    return item;
  }

  function normalizeReview(r) {
    return { id: r.id, author: r.user.login, avatarUrl: (r.user && r.user.avatar_url) || '', state: r.state, submittedAt: r.submitted_at, body: text(r.body) };
  }

  function normalizeReviewComment(c) {
    var line = c.line !== undefined && c.line !== null ? c.line : (c.original_line !== undefined ? c.original_line : null);
    return {
      id: c.id,
      author: c.user.login,
      avatarUrl: (c.user && c.user.avatar_url) || '',
      createdAt: c.created_at,
      path: c.path || '',
      line: line,
      startLine: c.start_line !== undefined ? c.start_line : null,
      side: c.side || null,
      body: text(c.body),
      reactions: packReactions(c.reactions),
      diffHunk: text(c.diff_hunk),
      reviewId: c.pull_request_review_id !== undefined ? c.pull_request_review_id : null
    };
  }

  function normalizeCommit(c) {
    return {
      sha: c.sha,
      shortSha: String(c.sha || '').slice(0, 7),
      message: c.commit ? c.commit.message : '',
      author: c.commit && c.commit.author ? c.commit.author.name : '',
      date: c.commit && c.commit.author ? c.commit.author.date : '',
      htmlUrl: c.html_url || ''
    };
  }

  function normalizeSnapshot(payload) {
    var pr = payload.pr;
    var issue = payload.issue || {};
    return {
      source: {
        repo: OWNER + '/' + REPO,
        number: NUMBER,
        url: pr.html_url,
        api: API_ROOT + '/repos/' + OWNER + '/' + REPO + '/pulls/' + NUMBER,
        harvestedAt: new Date().toISOString(),
        harvestedWith: 'GitHub REST API 2022-11-28（已认证，实时同步）',
        live: true
      },
      pr: {
        number: pr.number,
        title: pr.title,
        state: pr.state,
        merged: !!pr.merged,
        draft: !!pr.draft,
        locked: !!issue.locked,
        author: pr.user.login,
        authorAvatar: pr.user.avatar_url || '',
        createdAt: pr.created_at,
        updatedAt: pr.updated_at,
        closedAt: pr.closed_at || null,
        mergedAt: pr.merged_at || null,
        baseLabel: pr.base.label,
        baseRef: pr.base.ref,
        baseSha: pr.base.sha,
        headLabel: pr.head.label,
        headRef: pr.head.ref,
        headSha: pr.head.sha,
        commits: pr.commits,
        changedFiles: pr.changed_files,
        additions: pr.additions,
        deletions: pr.deletions,
        comments: pr.comments,
        reviewComments: pr.review_comments,
        body: text(pr.body),
        htmlUrl: pr.html_url,
        diffUrl: pr.diff_url || '',
        patchUrl: pr.patch_url || ''
      },
      reactions: packSummary(issue.reactions || payload.reactions),
      commits: (payload.commits || []).map(normalizeCommit),
      comments: (payload.comments || []).map(normalizeComment),
      reviews: (payload.reviews || []).map(normalizeReview),
      reviewComments: (payload.reviewComments || []).map(normalizeReviewComment)
    };
  }

  // ---------- 同步最新数据 ----------
  function parseLastPage(linkHeader) {
    if (!linkHeader) return 0;
    var match = /<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(linkHeader);
    return match ? Number(match[1]) : 0;
  }

  async function getAllPages(token, path, label, report) {
    var items = [];
    var page = 1;
    for (;;) {
      var out = await apiRequest(token, 'GET', path + (path.indexOf('?') === -1 ? '?' : '&') + 'per_page=100&page=' + page);
      var batch = out.data;
      if (!Array.isArray(batch)) throw ghError('shape', '同步' + label + '时收到了意料之外的数据格式……');
      items = items.concat(batch);
      var last = parseLastPage(getHeader(out.headers, 'link'));
      var totalPages = last || (batch.length < 100 ? page : page + 1);
      report({ label: label, page: page, pages: totalPages });
      if (batch.length < 100) break;
      page += 1;
      if (page > 150) break; // 温柔的保险丝
    }
    return items;
  }

  async function syncSnapshot(token, onProgress) {
    var report = typeof onProgress === 'function' ? onProgress : function () {};
    var repoPath = '/repos/' + OWNER + '/' + REPO;
    report({ label: 'PR 概况', page: 1, pages: 1 });
    var pr = (await apiRequest(token, 'GET', repoPath + '/pulls/' + NUMBER)).data;
    var issue = (await apiRequest(token, 'GET', repoPath + '/issues/' + NUMBER)).data;
    var comments = await getAllPages(token, repoPath + '/issues/' + NUMBER + '/comments', '讨论', report);
    var reviews = await getAllPages(token, repoPath + '/pulls/' + NUMBER + '/reviews', '审查', report);
    var reviewComments = await getAllPages(token, repoPath + '/pulls/' + NUMBER + '/comments', '行内批注', report);
    var commits = await getAllPages(token, repoPath + '/pulls/' + NUMBER + '/commits', '提交', report);
    return normalizeSnapshot({ pr: pr, issue: issue, comments: comments, reviews: reviews, reviewComments: reviewComments, commits: commits });
  }

  // ---------- 发评论 ----------
  async function createComment(token, body) {
    var content = String(body === null || body === undefined ? '' : body).trim();
    if (!content) throw ghError('empty', '评论还是空白呢，先写点什么再发表吧～');
    var out = await apiRequest(token, 'POST', '/repos/' + OWNER + '/' + REPO + '/issues/' + NUMBER + '/comments', { body: content });
    if (!out.data || !out.data.id) throw ghError('shape', 'GitHub 没有返回新评论的内容……稍后刷新确认一下吧～');
    return normalizeComment(out.data);
  }

  // ---------- reactions ----------
  async function createReaction(token, content) {
    var out = await apiRequest(token, 'POST', '/repos/' + OWNER + '/' + REPO + '/issues/' + NUMBER + '/reactions', { content: content });
    return { status: out.status, reaction: out.data };
  }

  async function deleteReaction(token, reactionId) {
    await apiRequest(token, 'DELETE', '/repos/' + OWNER + '/' + REPO + '/issues/' + NUMBER + '/reactions/' + encodeURIComponent(String(reactionId)));
  }

  // ---------- 评论级 reaction：给某一条 issue comment 送 / 收回表情 ----------
  async function createCommentReaction(token, commentId, content) {
    var out = await apiRequest(token, 'POST', '/repos/' + OWNER + '/' + REPO + '/issues/comments/' + encodeURIComponent(String(commentId)) + '/reactions', { content: content });
    return { status: out.status, reaction: out.data };
  }

  async function deleteCommentReaction(token, commentId, reactionId) {
    await apiRequest(token, 'DELETE', '/repos/' + OWNER + '/' + REPO + '/issues/comments/' + encodeURIComponent(String(commentId)) + '/reactions/' + encodeURIComponent(String(reactionId)));
  }

  async function listCommentReactions(token, commentId, page) {
    var out = await apiRequest(token, 'GET', '/repos/' + OWNER + '/' + REPO + '/issues/comments/' + encodeURIComponent(String(commentId)) + '/reactions?per_page=100&page=' + encodeURIComponent(String(page || 1)));
    return Array.isArray(out.data) ? out.data : [];
  }

  /* 用 GraphQL 问一问：当前登录者已经给这个 PR 点亮了哪些 reaction？顺便把小账本也更新成最新的。
     拿不到（比如令牌没有 GraphQL 权限）就轻轻返回 null，不影响其它功能～ */
  async function fetchViewerReactions(token) {
    var query = 'query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reactionGroups{content viewerHasReacted reactors{totalCount}}}}}';
    try {
      var out = await apiRequest(token, 'POST', '/graphql', { query: query, variables: { owner: OWNER, name: REPO, number: NUMBER } });
      var payload = out.data;
      if (!payload || payload.errors) return null;
      var groups = payload.data && payload.data.repository && payload.data.repository.pullRequest && payload.data.repository.pullRequest.reactionGroups;
      if (!Array.isArray(groups)) return null;
      var mine = {};
      var counts = {};
      REACTION_KEYS.forEach(function (key) { counts[key] = 0; });
      groups.forEach(function (group) {
        var key = GQL_TO_KEY[group.content];
        if (!key) return;
        counts[key] = group.reactors && typeof group.reactors.totalCount === 'number' ? group.reactors.totalCount : 0;
        if (group.viewerHasReacted) mine[key] = true;
      });
      var total = 0;
      REACTION_KEYS.forEach(function (key) { total += counts[key]; });
      return { mine: mine, counts: counts, total_count: total };
    } catch (error) {
      return null;
    }
  }

  /* 想收回一颗已经点亮的小星星时，REST 需要 reaction 的 id。reaction 列表按时间升序，
     自己的那一枚通常在最末尾的几页里，从后往前翻找就好～ */
  async function findMyReactionId(token, content, login) {
    try {
      var issueOut = await apiRequest(token, 'GET', '/repos/' + OWNER + '/' + REPO + '/issues/' + NUMBER);
      var summary = issueOut.data && issueOut.data.reactions ? Number(issueOut.data.reactions[content]) || 0 : 0;
      var lastPage = Math.max(1, Math.ceil(summary / 100));
      var wanted = String(login || '').toLowerCase();
      for (var page = lastPage; page >= 1 && page >= lastPage - 24; page--) {
        var out = await apiRequest(token, 'GET', '/repos/' + OWNER + '/' + REPO + '/issues/' + NUMBER + '/reactions?content=' + encodeURIComponent(content) + '&per_page=100&page=' + page);
        var list = Array.isArray(out.data) ? out.data : [];
        for (var i = list.length - 1; i >= 0; i--) {
          if (list[i] && list[i].user && String(list[i].user.login || '').toLowerCase() === wanted) return list[i].id;
        }
        if (list.length < 100) break;
      }
    } catch (error) {
      /* 找不到就回去告诉小主人～ */
    }
    return null;
  }

  global.RattleGitHub = {
    OWNER: OWNER,
    REPO: REPO,
    NUMBER: NUMBER,
    REACTION_KEYS: REACTION_KEYS,
    loadToken: loadToken,
    saveToken: saveToken,
    clearToken: clearToken,
    normalizeProxyBase: normalizeProxyBase,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    loadCachedSnapshot: loadCachedSnapshot,
    saveCachedSnapshot: saveCachedSnapshot,
    clearCachedSnapshot: clearCachedSnapshot,
    DEFAULT_PROXY_BASE: DEFAULT_PROXY_BASE,
    viewerFromUser: viewerFromUser,
    verifyToken: verifyToken,
    requestDeviceCode: requestDeviceCode,
    pollAccessToken: pollAccessToken,
    normalizeSnapshot: normalizeSnapshot,
    syncSnapshot: syncSnapshot,
    createComment: createComment,
    createReaction: createReaction,
    deleteReaction: deleteReaction,
    createCommentReaction: createCommentReaction,
    deleteCommentReaction: deleteCommentReaction,
    listCommentReactions: listCommentReactions,
    fetchViewerReactions: fetchViewerReactions,
    findMyReactionId: findMyReactionId
  };
})(typeof window !== 'undefined' ? window : globalThis);
