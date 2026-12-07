#!/bin/bash
# 双击这个文件就能打开圣诞树。关掉终端窗口即停止。
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
    echo "这台电脑还没有 python3。"
    echo "在终端里运行一次 xcode-select --install，装完再双击本文件。"
    read -r -n 1 -p "按任意键关闭…"
    exit 1
fi

exec python3 serve.py
