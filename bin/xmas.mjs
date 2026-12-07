#!/usr/bin/env node
/**
 * 本地启动器（Node 版）。
 *
 * 用法：
 *   node bin/xmas.mjs
 *   npx -y xmas-tree-local
 *
 * 只监听 127.0.0.1（属于安全上下文，摄像头可用），自动打开浏览器。
 * 照片目录跟着启动时所在目录走：<当前目录>/照片
 */

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHOTO_DIR_NAME = '照片';
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif']);
const START_PORT = 8000;

// npx 会把包解到缓存目录，用户往那里放照片找不到，所以锚在启动目录。
let photoDir = path.join(process.cwd(), PHOTO_DIR_NAME);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.task': 'application/octet-stream',
};

function listPhotos(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => IMAGE_EXTS.has(path.extname(name).toLowerCase()))
    .sort();
}

function sendLocal(res, req, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
      return;
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

function serve(req, res, urlPath) {
  if (urlPath.startsWith(`/${PHOTO_DIR_NAME}/`)) {
    sendLocal(res, req, path.join(photoDir, path.basename(urlPath)));
    return;
  }
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.join(ROOT, rel);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  sendLocal(res, req, filePath);
}

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }

  if (urlPath.replace(/\/+$/, '') === `/${PHOTO_DIR_NAME}/manifest.json`) {
    const body = JSON.stringify(listPhotos(photoDir));
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
    return;
  }

  serve(req, res, urlPath);
});

function openBrowser(url) {
  const cmd =
    process.platform === 'darwin'
      ? `open "${url}"`
      : process.platform === 'win32'
        ? `start "" "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

function onReady(port) {
  try {
    if (!fs.existsSync(photoDir)) fs.mkdirSync(photoDir, { recursive: true });
  } catch {
    photoDir = path.join(os.homedir(), PHOTO_DIR_NAME);
    fs.mkdirSync(photoDir, { recursive: true });
  }

  const url = `http://127.0.0.1:${port}/`;
  console.log('='.repeat(56));
  console.log('  3D 圣诞树 · 本地模式（不联网）');
  console.log('='.repeat(56));
  console.log(`  地址：${url}`);
  console.log(`  照片文件夹：${photoDir}`);
  console.log(`  当前照片：${listPhotos(photoDir).length} 张`);
  console.log('');
  console.log('  换照片：把图片拖进上面的文件夹，回浏览器按 F5。');
  console.log('  支持 jpg / png / webp / gif / bmp / avif，HEIC 读不了。');
  console.log('');
  console.log('  按 Ctrl+C 结束。');
  console.log('='.repeat(56));

  if (!process.argv.includes('--no-open')) openBrowser(url);
}

function listen(port, attempt = 0) {
  if (attempt > 49) {
    console.error('8000–8049 端口都被占用了，先关掉别的本地服务再试。');
    process.exit(1);
  }
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE') listen(port + 1, attempt + 1);
    else throw err;
  });
  server.listen(port, '127.0.0.1', () => onReady(port));
}

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('没找到 index.html，请在项目根目录运行。');
  process.exit(1);
}

const portFlag = process.argv.indexOf('--port');
const startPort = portFlag > -1 ? Number(process.argv[portFlag + 1]) : START_PORT;
listen(Number.isFinite(startPort) && startPort > 0 ? startPort : START_PORT);
