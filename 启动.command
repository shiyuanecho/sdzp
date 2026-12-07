#!/bin/bash
# 双击这个文件就能打开圣诞树。关掉终端窗口即停止。
cd "$(dirname "$0")" || exit 1

if command -v node >/dev/null 2>&1; then
    exec node bin/xmas.mjs
fi

if command -v python3 >/dev/null 2>&1; then
    exec python3 serve.py
fi

echo "这台电脑上还没找到 Node 或 Python，需要先装一个。"
echo ""
echo "  1) 安装 Xcode 命令行工具（自带 python3，约 1 分钟）"
echo "  2) 打开 Node.js 下载页，自己装"
echo ""
read -r -n 1 -p "输入 1 或 2 回车：" ans
echo ""

case "$ans" in
    1)
        xcode-select --install
        echo "装完再双击一次本文件。"
        ;;
    2)
        open "https://nodejs.org/zh-cn/download"
        echo "装完再双击一次本文件。"
        ;;
    *)
        echo "已取消。"
        ;;
esac
read -r -n 1 -p "按任意键关闭…"
