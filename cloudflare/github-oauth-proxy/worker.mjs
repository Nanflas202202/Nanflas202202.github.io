/* 爱莉的 OAuth 小信使 · Cloudflare Worker 版～♪
 *
 * GitHub 的 OAuth 端点（github.com/login/...）不发放 CORS 通行证，浏览器里的静态页面
 * 没法直接敲门。这个小信使只做一件事：替页面把 Device Flow 的两封短信送到 GitHub，
 * 再把 JSON 回信原样带回来，并给白名单里的站点来源补上 CORS 头。
 *
 * 它
 *   · 只认 POST /login/device/code 与 POST /login/oauth/access_token 两条路；
 *   · 只申请最小权限 public_repo，不接受页面递来的其它 scope；
 *   · 不保存、不记录、不打印任何 token 或 device_code；
 *   · 不需要 client_secret（Device Flow 的特点）；GITHUB_CLIENT_ID 只是公开的标识。
 *
 * 环境变量（在 wrangler.toml 的 [vars] 或 Cloudflare Dashboard 配置）：
 *   GITHUB_CLIENT_ID   你的 GitHub OAuth App 的 Client ID
 *   ALLOWED_ORIGINS    允许的来源，以英文逗号分隔，例如 https://proxy.yusulif.xyz,http://127.0.0.1:43127
 */

const DEVICE_CODE_ENDPOINT = 'https://github.com/login/device/code';
const ACCESS_TOKEN_ENDPOINT = 'https://github.com/login/oauth/access_token';
const DEVICE_GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:device_code';
const SAFE_SCOPE = 'public_repo';
const MAX_BODY_CHARS = 2048;

function allowedOrigins(env) {
  return new Set(
    String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
}

function corsFor(origin, allowed) {
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && allowed.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...cors,
    },
  });
}

function fail(error, description, status, cors) {
  return jsonResponse({ error, error_description: description }, status, cors);
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return { error: '请求头 Content-Type 需要是 application/json 哟～' };
  let raw;
  try {
    raw = await request.text();
  } catch (error) {
    return { error: '读不到请求体呢～' };
  }
  if (raw.length > MAX_BODY_CHARS) return { error: '请求体有点太大啦～' };
  if (!raw.trim()) return { value: {} };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: '请求体需要是一个 JSON 对象哟～' };
    return { value };
  } catch (error) {
    return { error: '请求体不是合法的 JSON 哟～' };
  }
}

export default {
  async fetch(request, env) {
    env = env || {};
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const allowed = allowedOrigins(env);
    const originOk = !origin || allowed.has(origin);
    const cors = corsFor(origin, allowed);

    // CORS 预检小握手
    if (request.method === 'OPTIONS') {
      if (!originOk) return new Response(null, { status: 403, headers: { Vary: 'Origin' } });
      return new Response(null, { status: 204, headers: cors });
    }

    // 部署后可以用它确认变量有没有填好～（不透露 Client ID 本身）
    if (url.pathname === '/healthz' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'rattle-oauth-envoy', configured: Boolean(env.GITHUB_CLIENT_ID) }, 200, cors);
    }

    if (request.method !== 'POST') return fail('method_not_allowed', '小信使只走 POST 的小径哟～', 405, { ...cors, Allow: 'POST, OPTIONS' });

    // 不是白名单里的网页来源，就不替它办事
    if (!originOk) return fail('origin_not_allowed', '这个来源不在小信使的 CORS 白名单里呢～', 403, { Vary: 'Origin' });

    let route = '';
    if (url.pathname === '/login/device/code') route = 'device';
    else if (url.pathname === '/login/oauth/access_token') route = 'token';
    if (!route) return fail('not_found', '小信使只认识 /login/device/code 和 /login/oauth/access_token 两条路哟～', 404, cors);

    if (!env.GITHUB_CLIENT_ID) return fail('server_not_configured', 'Worker 还没填上 GITHUB_CLIENT_ID 呢～', 500, cors);

    const parsed = await readJson(request);
    if (parsed.error) return fail('bad_request', parsed.error, 400, cors);

    const form = new URLSearchParams();
    form.set('client_id', env.GITHUB_CLIENT_ID);
    let endpoint;
    if (route === 'device') {
      // 不管页面递来什么 scope，这里只肯要最小权限的 public_repo～
      form.set('scope', SAFE_SCOPE);
      endpoint = DEVICE_CODE_ENDPOINT;
    } else {
      const deviceCode = typeof parsed.value.device_code === 'string' ? parsed.value.device_code.trim() : '';
      if (!deviceCode || deviceCode.length > 256) return fail('bad_request', '缺少有效的 device_code 哟～', 400, cors);
      form.set('device_code', deviceCode);
      form.set('grant_type', DEVICE_GRANT_TYPE);
      endpoint = ACCESS_TOKEN_ENDPOINT;
    }

    let upstreamResponse;
    try {
      upstreamResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/x-www-form-urlencoded',
          'user-agent': 'rattle-oauth-envoy/1.0',
        },
        body: form.toString(),
      });
    } catch (error) {
      return fail('upstream_unreachable', '小信使暂时没连上 GitHub 的 OAuth 小屋，请稍后再试～', 502, cors);
    }

    let data = null;
    try {
      data = await upstreamResponse.json();
    } catch (error) {
      data = null;
    }
    if (!data || typeof data !== 'object') return fail('upstream_bad_response', 'GitHub 的 OAuth 小屋回了看不懂的东西…', 502, cors);

    // 只把 GitHub 的 JSON 原样带回；不转发 Set-Cookie 之类的额外响应头，也不在任何地方记录它～
    return jsonResponse(data, upstreamResponse.status, cors);
  },
};
