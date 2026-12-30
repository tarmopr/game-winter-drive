import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
};
const THREE_BUILD = path.join(import.meta.dirname, 'node_modules/three/build');
const GPU = process.platform === 'darwin' ? ['--use-angle=metal'] : [];

export const GAME = path.resolve(process.env.GAME ?? path.join(import.meta.dirname, '..'));
export const OUT = path.join(import.meta.dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

export function serve(root, { port = 0, headers = {}, change = (body) => body } = {}) {
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent(request.url.split('?')[0]).replace(/\/$/, '/index.html');
    const file = url.startsWith('/three/') ? path.join(THREE_BUILD, path.basename(url)) : path.join(root, url);
    fs.readFile(file, (error, body) => {
      if (error) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', ...headers });
      response.end(change(body, file));
    });
  }).listen(port);
  return { server, url: `http://localhost:${server.address().port}/` };
}

export const launch = () => chromium.launch({ channel: 'chrome', args: [...GPU, '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const NO_FONT = { body: '', contentType: 'text/css' };

// Three.js comes from node_modules and the font may fail to come, so no check depends on the network.
export async function needNoNetwork(page) {
  await page.route('**/three@*/build/*', (route) => route.fulfill({ path: path.join(THREE_BUILD, path.basename(route.request().url())), contentType: 'text/javascript' }));
  await page.route(FONT_HOSTS, async (route) => {
    const response = await route.fetch({ timeout: 5000 }).catch(() => null);
    // The page may be gone by now.
    await route.fulfill(response ? { response } : NO_FONT).catch(() => {});
  });
}

export const isReady = (page) => page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 40000 });
