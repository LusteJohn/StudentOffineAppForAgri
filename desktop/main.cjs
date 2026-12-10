'use strict';

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

let server;

function resolveStaticFile(root, pathname) {
  const relativePath = pathname.replace(/^\/+/, '');
  const candidate = path.resolve(root, relativePath);
  const relative = path.relative(root, candidate);

  if (
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return null;
  }

  return candidate;
}

function findStaticFile(root, pathname) {
  if (pathname === '/staff' || pathname === '/staff/') {
    pathname = '/staff/index.html';
  }

  let candidate = resolveStaticFile(root, pathname);
  if (!candidate) return null;

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, 'index.html');
  } else if (!fs.existsSync(candidate) && !path.extname(candidate)) {
    const htmlCandidate = `${candidate}.html`;
    if (fs.existsSync(htmlCandidate)) candidate = htmlCandidate;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  if (path.extname(pathname)) return null;

  const fallback = path.join(root, 'index.html');
  return fs.existsSync(fallback) ? fallback : null;
}

function serveRequest(root, request, response) {
  response.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    response.end('Invalid request path');
    return;
  }

  const filePath = findStaticFile(root, pathname);
  if (!filePath) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  response.setHeader(
    'Content-Type',
    mimeTypes[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
  );

  if (request.method === 'HEAD') {
    response.writeHead(200);
    response.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', (error) => {
    console.error(`Unable to serve ${filePath}:`, error);
    if (!response.headersSent) response.writeHead(500);
    response.end();
  });

  stream.pipe(response);
}

async function startDesktopApp() {
  const staticRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'dist')
    : path.resolve(path.dirname(require.resolve('./main.cjs')), '..', 'dist');

  if (!fs.existsSync(path.join(staticRoot, 'index.html'))) {
    throw new Error(`Web build not found at ${staticRoot}. Run the web build first.`);
  }

  server = http.createServer((request, response) => {
    serveRequest(staticRoot, request, response);
  });

  const port = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });

  const window = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  await window.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady()
  .then(startDesktopApp)
  .catch((error) => {
    console.error('Unable to start the Windows desktop app:', error);
    app.quit();
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (server?.listening) server.close();
});
