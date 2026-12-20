import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// 本地预览小星轨：直接把干净的 dist 当成 Pages，不参与任何构建。
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.exe': 'application/octet-stream' };
if (!existsSync(join(dist, 'index.html'))) { console.error('还没有 dist，请先运行 pnpm build 呀～'); process.exit(1); }
const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const target = normalize(join(dist, pathname));
    if (target !== dist && !target.startsWith(dist + sep)) { res.writeHead(403); res.end('Forbidden'); return; }
    let file = target;
    if (!existsSync(file) || !statSync(file).isFile()) file = join(dist, '404.html');
    const code = file === join(dist, '404.html') && target !== join(dist, '404.html') ? 404 : 200;
    const body = readFileSync(file);
    res.writeHead(code, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch (error) { res.writeHead(500); res.end('预览时遇到了一点小星尘：' + error.message); }
});
server.listen(port, host, () => console.log('预览地址：http://' + host + ':' + port + '/  （Ctrl+C 结束）'));
