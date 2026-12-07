/**
 * 全局配置与运行时状态。
 * 想调效果基本只改这一个文件就够了。
 */

/**
 * 主题。地址栏加 ?theme=red 或 ?theme=snow 切换，不写就是默认的 midnight。
 * 想再加一套配色，只需要在 THEMES 里加一项。
 *
 * snow 白的不是纯白：纯白背景上金色粒子会发灰，辉光也会糊成一片，
 * 所以底色用带蓝的冷白，同时把曝光压下来、辉光几乎关掉。
 */
const THEMES = {
    midnight: {
        bg: 0x050d1a, fog: 0x050d1a,
        gold: 0xffd966, green: 0x03180a, red: 0x990000,
        snow: 0xffffff, star: 0xffdd88, dust: 0xffeebb,
        exposure: 2.2, bloom: 0.5, bloomThreshold: 0.65, fogDensity: 0.015, transparentBg: false, noToneMapping: false,
    },
    red: {
        bg: 0x2a0508, fog: 0x2a0508,
        gold: 0xf5c95a, green: 0x1f7a44, red: 0xc42a2a,
        snow: 0xfff2e0, star: 0xffd76a, dust: 0xffc978,
        exposure: 2.15, bloom: 0.5, bloomThreshold: 0.66, fogDensity: 0.013, transparentBg: false, noToneMapping: false,
    },
    snow: {
        bg: 0xf6fafd, fog: 0xf6fafd,
        gold: 0x8f6412, green: 0x0d3a26, red: 0x96291d,
        snow: 0x5f83a0, star: 0xa87a12, dust: 0xb98f3d,
        exposure: 1.0, bloom: 0.12, bloomThreshold: 0.95, fogDensity: 0.002, transparentBg: false, noToneMapping: true,
    },
};

// 从地址栏取主题，取不到或写错就回到默认
const themeParam = new URLSearchParams(location.search).get('theme');
const THEME = Object.prototype.hasOwnProperty.call(THEMES, themeParam) ? themeParam : 'red';
const T = THEMES[THEME];

export const CONFIG = {
    theme: THEME,

    colors: {
        bg: T.bg,                // 背景与雾
        fog: T.fog,
        champagneGold: T.gold,   // 树身装饰球、照片金框
        deepGreen: T.green,      // 树身暗部
        accentRed: T.red,        // 点缀
        snow: T.snow,            // 雪花
        star: T.star,            // 顶端星星
        dust: T.dust,            // 金尘
    },

    /**
     * 粒子数量按设备能力分档。
     * 全部装饰物 + 金尘都走 InstancedMesh，所以数量再大也只有个位数 draw call，
     * 真正的瓶颈是每帧要在 JS 里合成多少个矩阵 —— 手机上降档就是降这个。
     */
    quality: {
        high:   { count: 1500, dustCount: 2000, snowCount: 1000, pixelRatio: 2 },
        medium: { count: 1000, dustCount: 1200, snowCount: 600,  pixelRatio: 1.5 },
        low:    { count: 700,  dustCount: 700,  snowCount: 400,  pixelRatio: 1 },
    },

    particles: {
        // count / dustCount / snowCount 由 applyQuality() 在启动时按设备填入
        treeHeight: 24,
        treeRadius: 8,
    },

    render: {
        // pixelRatio 由 applyQuality() 填入；曝光与辉光跟着主题走
        exposure: T.exposure,
        bloom: T.bloom,
        bloomThreshold: T.bloomThreshold,
        fogDensity: T.fogDensity,
        transparentBg: T.transparentBg,
        noToneMapping: T.noToneMapping,
    },

    camera: {
        z: 43,
        minDistance: 15,
        maxDistance: 120,
    },

    photos: {
        maxCount: 120,           // 上限，防止选中一个上千张的文件夹后显存爆掉
        loops: 3,                // 照片沿树身螺旋绕几圈
        placeholderCount: 5,     // 一张照片都加载不到时挂几张占位图
    },

    preload: {
        /**
         * 照片放进项目根目录的「照片」文件夹即可，不需要手工维护清单：
         * 启动脚本会扫描该文件夹并生成 manifest.json。
         */
        manifest: './照片/manifest.json',
        photoDir: './照片/',

        // 没有本地照片时的兜底。留空表示离线优先：一张都没有就挂程序化占位图。
        fallbackImages: [],
    },

    gestures: {
        fistExtensionRatio: 1.5,   // 低于此值判定为握拳
        openExtensionRatio: 1.7,   // 高于此值判定为张开
        okPinchRatio: 0.45,        // 拇指食指成圈：指尖距离 / 手长低于此值
        okOtherExtensionRatio: 1.4,// 其余三指要伸直：平均指尖距离 / 手长高于此值
        minHandSize: 0.02,         // 手太小（太远）时忽略，避免抖动
    },
};

/** 运行时状态，模块之间共享读写。 */
export const STATE = {
    mode: 'TREE',                  // TREE | SCATTER | FOCUS
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,  // 鼠标拖拽期间暂停自转
};

/**
 * 按设备能力挑一档画质，并把结果写回 CONFIG.particles。
 *
 * 判断依据有意保守：手机上跑满 1500 个装饰物 + 2000 粒金尘 + Bloom 会直接掉到
 * 十几帧，宁可少一点也要保证顺滑 —— 卡顿比粒子少更劝退。
 * 想强制某一档可以加 URL 参数：?quality=high|medium|low
 */
export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    // 必须用 hasOwnProperty：CONFIG.quality 是普通对象字面量，?quality=toString
    // 之类会顺着原型链取到函数，通过真值判断后解构出一堆 undefined，
    // 最终 setPixelRatio(NaN) 把画布尺寸变成 0，用户看到的是一片空白。
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const { count, dustCount, snowCount, pixelRatio } = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, { count, dustCount, snowCount });
    Object.assign(CONFIG.render, { pixelRatio });
    CONFIG.activeQuality = tier;

    return tier;
}

function detectTier() {
    // 粗略指针 = 触摸屏，基本等同于手机 / 平板
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 500;

    if (isTouch && (narrow || cores <= 4)) return 'low';
    if (isTouch || cores <= 4) return 'medium';
    return 'high';
}
