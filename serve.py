#!/usr/bin/env python3
"""
本地启动器：不联网也能跑。

做三件事：
1. 起一个只监听 127.0.0.1 的本地服务器（127.0.0.1 属于安全上下文，摄像头可用）
2. 动态响应 照片/manifest.json —— 每次都现扫文件夹，加了照片刷新页面就行
3. 自动打开浏览器

照片目录固定为项目根目录下的「照片」。没有这个目录时会自动建。
"""

import json
import os
import socket
import socketserver
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler
from urllib.parse import unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PHOTO_DIR_NAME = "照片"
PHOTO_DIR = os.path.join(ROOT, PHOTO_DIR_NAME)
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif"}
START_PORT = 8000


def list_photos():
    if not os.path.isdir(PHOTO_DIR):
        return []
    names = []
    for name in os.listdir(PHOTO_DIR):
        if name.startswith("."):
            continue
        if os.path.splitext(name)[1].lower() in IMAGE_EXTS:
            names.append(name)
    return sorted(names)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path.rstrip("/") == f"/{PHOTO_DIR_NAME}/manifest.json":
            self.send_manifest()
            return
        super().do_GET()

    def do_HEAD(self):
        path = unquote(urlparse(self.path).path)
        if path.rstrip("/") == f"/{PHOTO_DIR_NAME}/manifest.json":
            self.send_manifest(head_only=True)
            return
        super().do_HEAD()

    def send_manifest(self, head_only=False):
        body = json.dumps(list_photos(), ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass


def pick_port(start):
    for port in range(start, start + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return 0


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    os.makedirs(PHOTO_DIR, exist_ok=True)

    if not os.path.exists(os.path.join(ROOT, "index.html")):
        print("没找到 index.html，这个脚本要放在项目根目录里运行。")
        sys.exit(1)

    photos = list_photos()
    port = pick_port(START_PORT)
    if not port:
        print("8000–8049 端口都被占用了，先关掉别的本地服务器再试。")
        sys.exit(1)

    url = f"http://127.0.0.1:{port}/"

    print("=" * 56)
    print("  3D 圣诞树 · 本地模式（不联网）")
    print("=" * 56)
    print(f"  地址：{url}")
    print(f"  照片文件夹：{PHOTO_DIR}")
    print(f"  当前照片：{len(photos)} 张")
    print()
    print("  要换照片：把图片拖进上面的文件夹，回浏览器按 F5 刷新。")
    print("  格式支持 jpg / png / webp / gif / bmp / avif，HEIC 浏览器读不了。")
    print()
    print("  关掉这个窗口就结束。")
    print("=" * 56)

    threading.Timer(1.0, lambda: webbrowser.open(url)).start()

    with Server(("127.0.0.1", port), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n已停止。")


if __name__ == "__main__":
    main()
