const http = require('http');
const { parse } = require('url');
const next = require('next');
require('@next/env').loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');
const { createLiveServer } = require('./live-server');
const { startScheduler } = require('./scheduler');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const app = next({ dev: process.env.NODE_ENV !== 'production', hostname: HOST, port: PORT });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const live = createLiveServer({ port: PORT });
  const nextUpgrade = typeof app.getUpgradeHandler === 'function' ? app.getUpgradeHandler() : null;
  // Stops Next.js from adding its own upgrade listener, which would close /api/live.
  app.didWebSocketSetup = true;
  const server = http.createServer((req, res) => handle(req, res, parse(req.url || '/', true)));
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    const url = parse(req.url || '/', true);
    if (url.pathname === '/api/live') return live.handleUpgrade(req, socket, head, url.query || {});
    if (nextUpgrade && url.pathname?.startsWith('/_next/webpack-hmr')) return Promise.resolve(nextUpgrade(req, socket, head)).catch(() => socket.destroy());
    socket.destroy();
  });
  server.listen(PORT, HOST, () => {
    console.log(`> NceiJARVIS ready on http://${HOST}:${PORT}`);
    if (process.env.ENABLE_SCHEDULER === '1') startScheduler({ port: PORT });
  });
  const stop = () => { live.shutdown(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}).catch(err => { console.error('Failed to start server:', err); process.exit(1); });
