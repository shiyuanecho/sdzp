@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 圣诞快乐 · 3D 照片树

echo.
echo   圣诞快乐 · 3D 照片树
echo   ==========================================
echo.

rem ---- 优先 Node ----
where node >nul 2>nul
if %errorlevel%==0 (
    echo   正在启动，浏览器马上会打开...
    echo.
    node "bin\xmas.mjs"
    goto done
)

rem ---- 退回 Python ----
set "PY="
where python >nul 2>nul && set "PY=python"
if not defined PY (
    where py >nul 2>nul && set "PY=py"
)

if defined PY (
    echo   没找到 Node，改用 Python 启动...
    echo.
    %PY% serve.py
    goto done
)

rem ---- 两个都没有：引导安装 ----
echo   这台电脑上还没装 Node，也没有 Python。
echo   装一下 Node 就能跑起来，仓库里已经带好了安装包，不需要联网。
echo.
set "HAS_MSI="
if exist "installer\node-setup-x64.msi" set "HAS_MSI=1"

if defined HAS_MSI (
    echo   [1] 安装 Node（用仓库自带的安装包，推荐）
) else (
    echo   [1] 自动安装 Node（联网）
)
echo   [2] 打开 Node 下载页面，自己装
echo   [3] 退出
echo.
set /p choice=输入 1 或 2 或 3，然后按回车：

if "%choice%"=="1" goto install
if "%choice%"=="2" goto download
goto done

:install
if defined HAS_MSI (
    echo.
    echo   正在安装 Node，可能会弹一次 Windows 的确认窗口...
    echo.
    msiexec /i "installer\node-setup-x64.msi" /qb
    echo.
    echo   装完了。请关掉这个窗口，重新双击一次 启动.bat。
    pause
    goto done
)

echo.
echo   正在通过 winget 安装 Node.js，请稍等...
echo.
winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
    echo.
    echo   自动安装没有成功，改用 [2] 手动下载吧。
    pause
    goto done
)
echo.
echo   装好了。请关掉这个窗口，重新双击一次 启动.bat。
pause
goto done

:download
start "" "https://nodejs.org/zh-cn/download"
echo.
echo   装完后关掉这个窗口，重新双击一次 启动.bat。
pause
goto done

:done
echo.
echo   提示：这个窗口关掉，圣诞树就停了。
pause >nul
