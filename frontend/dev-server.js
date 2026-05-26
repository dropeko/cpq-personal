import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const FRONTEND_ROOT = __dirname;
const SHARED_ROOT = path.resolve(__dirname, '../shared');
const FALLBACK = process.env.FALLBACK || '/public/dashboard.html';

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function resolveStaticPath(requestUrl) {
  const url = new URL(requestUrl, 'http://localhost');
  const decodedPath = decodeURIComponent(url.pathname);
  const isShared = decodedPath === '/shared' || decodedPath.startsWith('/shared/');
  const root = isShared ? SHARED_ROOT : FRONTEND_ROOT;
  const relativePath = isShared ? decodedPath.replace(/^\/shared\/?/, '') : decodedPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(root, relativePath || 'public/login.html');

  if (!resolvedPath.startsWith(root)) return null;
  return resolvedPath;
}

function sendFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500);
      res.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }

    const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405);
    res.end('Method not allowed');
    return;
  }

  const staticPath = resolveStaticPath(req.url);
  if (!staticPath) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(staticPath, (error, stats) => {
    if (!error && stats.isDirectory()) {
      sendFile(res, path.join(staticPath, 'index.html'));
      return;
    }

    if (!error && stats.isFile()) {
      if (req.method === 'HEAD') {
        res.writeHead(200);
        res.end();
        return;
      }
      sendFile(res, staticPath);
      return;
    }

    sendFile(res, path.join(FRONTEND_ROOT, FALLBACK));
  });
});

server.listen(PORT, HOST, () => {
  const hostToShow = HOST === '0.0.0.0' ? '127.0.0.1' : HOST;
  console.log(`dev-server running at http://${hostToShow}:${PORT}`);
  console.log(`Fallback for unresolved requests: ${FALLBACK}`);
  console.log(`Abra manualmente: http://${hostToShow}:${PORT}/public/login.html`);
});
