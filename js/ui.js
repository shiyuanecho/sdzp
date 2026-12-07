/**
 * 界面：上传按钮、音乐开关、摄像头画面开关、保存图片、快捷键、状态条。
 */
import { STATE } from './config.js';
import { handleImageUpload } from './photos.js';
import { saveImage } from './capture.js';
import { isDemoMode } from './demo.js';

let statusEl = null;
let debugEl = null;

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');

    // 界面只留「添加照片」一个入口，保存图片改走键盘 P
    document.getElementById('file-input').addEventListener('change', handleImageUpload);

    initAudio();
    initCameraPreview();
    window.addEventListener('keydown', onKeyDown);
}

/* ---------- 背景音乐 ---------- */

/**
 * 默认开启、循环播放。浏览器普遍禁止「带声音的自动播放」，直接 play() 会被拦，
 * 所以先试一次；被拦就挂一次性监听，用户第一次点页面任意位置时再启动。
 * 小喇叭只控制静音，不停止播放。
 */
function initAudio() {
    const audio = document.getElementById('bgm');
    const button = document.getElementById('audio-toggle');
    if (!audio || !button) return;

    let muted = false;

    const render = () => {
        button.classList.toggle('is-muted', muted);
        button.setAttribute('aria-pressed', String(!muted));
        button.setAttribute('aria-label', muted ? '开启音乐' : '静音音乐');
        button.title = muted ? '开启音乐' : '静音音乐';
    };

    audio.muted = false;

    const tryPlay = () => {
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
            p.catch(() => {
                // 自动播放被拦：等用户第一次交互，之后就不再监听
                const start = () => {
                    audio.muted = muted;
                    audio.play().catch(() => {});
                    window.removeEventListener('pointerdown', start);
                    window.removeEventListener('keydown', start);
                };
                window.addEventListener('pointerdown', start, { once: true });
                window.addEventListener('keydown', start, { once: true });
            });
        }
    };
    tryPlay();

    button.addEventListener('click', (e) => {
        e.stopPropagation();
        muted = !muted;
        audio.muted = muted;
        render();
        if (!muted) tryPlay();
    });

    render();
}

/* ---------- 摄像头画面开关 ---------- */

/**
 * 只隐藏摄像头预览画面，不停止视频流。
 * MediaPipe 是从 video 元素读帧的，这里只给 wrapper 加一个 CSS class，
 * video 的 srcObject 和播放状态都不动，手势识别照常工作。
 */
function initCameraPreview() {
    const wrapper = document.getElementById('webcam-wrapper');
    const button = document.getElementById('camera-toggle');
    if (!wrapper || !button) return;

    let hidden = false;
    const render = () => {
        wrapper.classList.toggle('preview-hidden', hidden);
        button.classList.toggle('is-hidden', hidden);
        button.setAttribute('aria-pressed', String(!hidden));
        const label = hidden ? '开启摄像头画面' : '关闭摄像头画面';
        button.setAttribute('aria-label', label);
        button.title = label;
    };

    button.addEventListener('click', (e) => {
        e.stopPropagation();
        hidden = !hidden;
        render();
    });

    render();
}

/* ---------- 保存图片 ---------- */

/** 按钮去掉了，用 P 触发。结果写进状态条，不弹窗。 */
async function saveCurrentImage() {
    setStatus('正在生成图片…');
    try {
        const ok = await saveImage();
        setStatus(ok ? '图片已保存到下载文件夹' : '保存失败，试试换个浏览器');
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        setStatus('保存失败，试试换个浏览器');
    }
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开；
    // Cmd+H 是 macOS 的隐藏窗口，Ctrl+D 是加书签，都不该被我们截胡。
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 演示模式接管了形态切换，按键掺和进来只会打架
    if (isDemoMode()) return;

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            // 手势调试数值默认藏起来，需要调阈值时按 D 打开
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            break;
        case 'p':
            // 保存图片：原来有按钮，现在只留这个快捷键
            saveCurrentImage();
            break;
    }
}

/* ---------- 状态显示 ---------- */

/** 面向用户的一行提示。 */
export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

/** 手势原始数值，只有按过 D 才可见。 */
export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
