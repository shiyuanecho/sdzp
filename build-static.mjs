/**
 * 生成可部署的静态目录 dist-static/，供 Cloudflare Pages 之类的静态托管使用。
 *
 * 只挑页面跑起来真正需要的文件：
 *   - installer/ 是 Windows 的 Node 安装包，35MB，超过 Pages 单文件 25MB 的上限
 *   - 照片/ 里是用户自己的图片，不该公开
 *   - 各种 .md、.bat、.command 是本地用的，网页版不需要
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'dist-static');

/** 原样复制的内容 */
const ENTRIES = [
    'index.html',
    'css',
    'js',
    'vendor',
    'assets',
    '圣诞音乐.MP3',
];

function rmrf(target) {
    fs.rmSync(target, { recursive: true, force: true });
}

function copy(src, dest) {
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        for (const name of fs.readdirSync(src)) {
            copy(path.join(src, name), path.join(dest, name));
        }
    } else {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
    }
}

rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });

for (const entry of ENTRIES) {
    const src = path.join(ROOT, entry);
    if (!fs.existsSync(src)) {
        console.warn(`[build] 跳过不存在的条目：${entry}`);
        continue;
    }
    copy(src, path.join(OUT, entry));
}

// 照片目录放一个空的 manifest，页面就不会因为 404 反复重试；
// 用户上传的照片只存在当前页面内存里，不落到服务器。
fs.mkdirSync(path.join(OUT, '照片'), { recursive: true });
fs.writeFileSync(
    path.join(OUT, '照片', 'manifest.json'),
    JSON.stringify([], null, 2) + '\n',
    'utf-8'
);

// 静态托管下的缓存与压缩策略
fs.writeFileSync(
    path.join(OUT, '_headers'),
    [
        '/*',
        '  X-Content-Type-Options: nosniff',
        '',
        '/vendor/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
        '/assets/*',
        '  Cache-Control: public, max-age=604800',
        '',
    ].join('\n'),
    'utf-8'
);

let total = 0;
let files = 0;
(function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
        const p = path.join(dir, name);
        const st = fs.statSync(p);
        if (st.isDirectory()) walk(p);
        else {
            total += st.size;
            files++;
        }
    }
})(OUT);

console.log(`[build] dist-static/ 已生成：${files} 个文件，${(total / 1024 / 1024).toFixed(1)} MB`);
