// 爱莉的 OAuth 小信使 · 本地小考场～♪
// 不需要 Cloudflare 账号、不联网：把上游 fetch 换成小木偶，逐条检查 Worker 的礼貌与原则。
// 运行：node cloudflare/github-oauth-proxy/worker.test.mjs
import worker from './worker.mjs';

const ORIGIN = 'http://127.0.0.1:43127';
const env = {
  GITHUB_CLIENT_ID: 'Iv1.test-client-id',
  ALLOWED_ORIGINS: 'https://proxy.yusulif.xyz, http://127.0.0.1:43127',
};

let passed = 0;
const failures = [];
function check(name, condition, detail) {
  if (condition) { passed++; return; }
  failures.push(name + (detail ? ' → ' + detail : ''));
  console.log('  ✗ ' + name + (detail ? ' → ' + detail : ''));
}

const realFetch = globalThis.fetch;
let upstreamCalls = [];
let upstreamBehaviour = null;

globalThis.fetch = async (url, options) => {
  upstreamCalls.push({ url: String(url), options });
  if (upstreamBehaviour) return upstreamBehaviour(String(url), options);
  return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
};

function setFetch(handler) { upstreamBehaviour = handler; }

function post(path, body, headers = {}) {
  return new Request('https://envoy.example' + path, {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function reset(calls = true) { if (calls) upstreamCalls = []; upstreamBehaviour = null; }

try {
  // 1) CORS 预检
  reset();
  let res = await worker.fetch(new Request('https://envoy.example/login/device/code', {
    method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type, accept' },
  }), env);
  check('预检：204', res.status === 204, String(res.status));
  check('预检：放行白名单来源', res.headers.get('access-control-allow-origin') === ORIGIN, res.headers.get('access-control-allow-origin') || '(none)');
  check('预检：允许 POST 与 Content-Type', /POST/.test(res.headers.get('access-control-allow-methods') || '') && /Content-Type/i.test(res.headers.get('access-control-allow-headers') || ''));
  check('预检：不惊动上游', upstreamCalls.length === 0);

  // 2) 申请设备码：scope 永远只肯 public_repo
  reset();
  setFetch(async () => new Response(JSON.stringify({ device_code: 'dev-secret', user_code: 'WDJB-MJHT', verification_uri: 'https://github.com/login/device', expires_in: 900, interval: 5 }), { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'evil=1' } }));
  res = await worker.fetch(post('/login/device/code', { scope: 'repo admin:org delete_repo' }), env);
  let data = await res.json();
  check('设备码：原样返回 user_code / device_code', res.status === 200 && data.user_code === 'WDJB-MJHT' && data.device_code === 'dev-secret');
  check('设备码：响应带 CORS 来源', res.headers.get('access-control-allow-origin') === ORIGIN);
  check('设备码：不缓存', res.headers.get('cache-control') === 'no-store');
  check('设备码：不转发上游 Set-Cookie', !res.headers.get('set-cookie'));
  let call = upstreamCalls[0];
  let form = new URLSearchParams(call?.options?.body || '');
  check('设备码：请求 GitHub 的 /login/device/code（POST）', call && call.url === 'https://github.com/login/device/code' && call.options.method === 'POST');
  check('设备码：带上 Client ID', form.get('client_id') === 'Iv1.test-client-id');
  check('设备码：scope 被钉死在 public_repo', form.get('scope') === 'public_repo', form.get('scope') || '(missing)');
  check('设备码：上游收到 JSON 回执的请求头', /application\/json/.test(call.options.headers.accept || ''));

  // 3) 轮询令牌：pending 时原样带回 GitHub 的错误 JSON
  reset();
  setFetch(async () => new Response(JSON.stringify({ error: 'authorization_pending', error_description: 'The authorization request is still pending.' }), { status: 200, headers: { 'content-type': 'application/json' } }));
  res = await worker.fetch(post('/login/oauth/access_token', { device_code: 'dev-secret' }), env);
  data = await res.json();
  check('轮询：authorization_pending 原样返回', res.status === 200 && data.error === 'authorization_pending');
  call = upstreamCalls[0];
  form = new URLSearchParams(call?.options?.body || '');
  check('轮询：请求 GitHub 的 /login/oauth/access_token', call && call.url === 'https://github.com/login/oauth/access_token');
  check('轮询：grant_type 正确', form.get('grant_type') === 'urn:ietf:params:oauth:grant-type:device_code');
  check('轮询：带上 device_code 与 client_id', form.get('device_code') === 'dev-secret' && form.get('client_id') === 'Iv1.test-client-id');
  check('轮询：绝不需要 client_secret', !form.has('client_secret'));

  // 4) 授权成功：access_token 原样带回，但 Worker 不落盘（这里只测响应）
  reset();
  setFetch(async () => new Response(JSON.stringify({ access_token: 'gho_fake_token_for_tests', token_type: 'bearer', scope: 'public_repo' }), { status: 200, headers: { 'content-type': 'application/json' } }));
  res = await worker.fetch(post('/login/oauth/access_token', { device_code: 'dev-secret' }), env);
  data = await res.json();
  check('轮询：成功后把 access_token 交给页面', data.access_token === 'gho_fake_token_for_tests' && res.headers.get('access-control-allow-origin') === ORIGIN);

  // 5) 非白名单来源被婉拒
  reset();
  res = await worker.fetch(post('/login/device/code', {}, { origin: 'https://evil.example' }), env);
  check('陌生来源：403 且不放行', res.status === 403 && !res.headers.get('access-control-allow-origin'));
  check('陌生来源：不惊动上游', upstreamCalls.length === 0);
  res = await worker.fetch(new Request('https://envoy.example/login/device/code', { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } }), env);
  check('陌生来源的预检：403', res.status === 403);

  // 6) 只认两条路
  reset();
  res = await worker.fetch(post('/api/repos/anthropics/rattle/issues/27/comments', { body: 'hi' }), env);
  check('别的 POST 路径：404', res.status === 404 && (await res.json()).error === 'not_found');
  check('别的路径不惊动上游', upstreamCalls.length === 0);
  res = await worker.fetch(new Request('https://envoy.example/login/device/code', { headers: { origin: ORIGIN } }), env);
  check('GET 登录端点：405', res.status === 405);
  check('405 也带 CORS 头', res.headers.get('access-control-allow-origin') === ORIGIN);

  // 7) 请求体的小规矩
  reset();
  res = await worker.fetch(post('/login/device/code', 'not-json'), env);
  check('坏 JSON：400', res.status === 400);
  res = await worker.fetch(new Request('https://envoy.example/login/device/code', { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'text/plain' }, body: '{}' }), env);
  check('非 JSON Content-Type：400', res.status === 400);
  res = await worker.fetch(post('/login/oauth/access_token', {}), env);
  check('轮询缺 device_code：400', res.status === 400);
  check('坏请求都不惊动上游', upstreamCalls.length === 0);
  res = await worker.fetch(post('/login/device/code', { pad: 'x'.repeat(5000) }), env);
  check('过大的请求体：400', res.status === 400);

  // 8) 配置缺失与上游小脾气
  reset();
  res = await worker.fetch(post('/login/device/code', {}), { ALLOWED_ORIGINS: ORIGIN });
  check('没配 Client ID：500 server_not_configured', res.status === 500 && (await res.json()).error === 'server_not_configured');
  reset();
  setFetch(async () => { throw new Error('offline'); });
  res = await worker.fetch(post('/login/device/code', {}), env);
  check('上游掉线：502 upstream_unreachable', res.status === 502 && (await res.json()).error === 'upstream_unreachable' && res.headers.get('access-control-allow-origin') === ORIGIN);
  reset();
  setFetch(async () => new Response('<html>oops</html>', { status: 500 }));
  res = await worker.fetch(post('/login/device/code', {}), env);
  check('上游回了 HTML：502 upstream_bad_response', res.status === 502 && (await res.json()).error === 'upstream_bad_response');

  // 9) healthz 与无 Origin 的命令行
  reset();
  res = await worker.fetch(new Request('https://envoy.example/healthz', { headers: { origin: ORIGIN } }), env);
  check('healthz：ok 且 configured', res.status === 200 && (await res.json()).configured === true && res.headers.get('access-control-allow-origin') === ORIGIN);
  reset();
  setFetch(async () => new Response(JSON.stringify({ device_code: 'd', user_code: 'U' }), { status: 200 }));
  res = await worker.fetch(new Request('https://envoy.example/login/device/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), env);
  check('没有 Origin 的命令行请求也能用（但不带 ACAO）', res.status === 200 && !res.headers.get('access-control-allow-origin'));
} finally {
  globalThis.fetch = realFetch;
}

console.log('OAuth Worker 测试：' + passed + ' 项通过' + (failures.length ? '，' + failures.length + ' 项失败' : '，零失败 ✨'));
process.exit(failures.length ? 1 : 0);
