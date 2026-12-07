import * as THREE from 'three';

/**
 * 帧率无关的阻尼系数。
 *
 * 原来到处写的 `lerp(a, b, k * dt)` 在高刷屏上会明显更快/更慢，
 * 用 1 - e^(-k·dt) 才能保证 60Hz 和 144Hz 下的手感一致。
 */
export function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
}

/** 生成拐杖糖的红白斜条纹贴图。 */
export function createCaneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#880000';
    ctx.beginPath();
    for (let i = -128; i < 256; i += 32) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 32, 128);
        ctx.lineTo(i + 16, 128);
        ctx.lineTo(i - 16, 0);
    }
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
}

/**
 * 照片框的 12 套圣诞样式。
 *
 * 相框是一个方块，照片盖在中间，真正看得见的只有最外一圈边。
 * 所以图案铺满整张画布，角落装饰压在边上，放大后才看得出是哪一套。
 */
export const PHOTO_FRAME_STYLE_COUNT = 12;

function frameBg(ctx, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
}

function stripes(ctx, size, color, width, gap) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = -size; i < size * 2; i += gap) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
    }
    ctx.restore();
}

function dots(ctx, size, color, r, gap) {
    ctx.save();
    ctx.fillStyle = color;
    for (let y = r + 2; y < size; y += gap) {
        for (let x = r + 2; x < size; x += gap) {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function drawStar(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? r * 0.45 : r;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const x = Math.cos(a) * radius;
        const y = Math.sin(a) * radius;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawFlake(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(-r * 0.3, -r * 0.78);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(r * 0.3, -r * 0.78);
        ctx.stroke();
    }
    ctx.restore();
}

/** 在四个角上画同一个小装饰，坐标已换算成「朝框心」的方向。 */
function eachCorner(ctx, size, draw) {
    const corners = [
        [11, 11, 1, 1],
        [size - 11, 11, -1, 1],
        [11, size - 11, 1, -1],
        [size - 11, size - 11, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sx, sy);
        draw(ctx);
        ctx.restore();
    }
}

function cornerAntler(ctx) {
    ctx.strokeStyle = '#f0c75e';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2, -9, 13, -14);
    ctx.moveTo(4, -7);
    ctx.lineTo(1, -14);
    ctx.moveTo(9, -11);
    ctx.lineTo(14, -17);
    ctx.stroke();
}

function cornerHolly(ctx) {
    ctx.fillStyle = '#2e9d5a';
    for (const a of [-0.5, 0.5]) {
        ctx.beginPath();
        ctx.ellipse(a * 7, -3, 7, 3.5, a, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = '#c8101f';
    for (const x of [-3, 3]) {
        ctx.beginPath();
        ctx.arc(x, 3, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}

function cornerBell(ctx) {
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.quadraticCurveTo(-6, -10, 0, -10);
    ctx.quadraticCurveTo(6, -10, 6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 4, 3, 0, Math.PI * 2);
    ctx.fill();
}

function cornerButton(ctx) {
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a24';
    for (const [x, y] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
        ctx.beginPath();
        ctx.arc(x, y, 0.9, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * 按索引生成一张相框贴图。中间会被照片盖住，所以样式靠底色、满铺图案
 * 和四角小装饰区分；顺序固定，index 超范围就循环取。
 */
export function createPhotoFrameTexture(index = 0) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const i = ((index % PHOTO_FRAME_STYLE_COUNT) + PHOTO_FRAME_STYLE_COUNT) % PHOTO_FRAME_STYLE_COUNT;
    let inner = '#fff8f0';

    switch (i) {
        case 0: // 拐杖糖
            frameBg(ctx, size, '#b3121b');
            stripes(ctx, size, '#fff8f0', 20, 46);
            eachCorner(ctx, size, cornerAntler);
            inner = '#1f7a44';
            break;
        case 1: // 冬青红果
            frameBg(ctx, size, '#14663a');
            dots(ctx, size, 'rgba(255,248,240,0.32)', 3, 28);
            eachCorner(ctx, size, cornerHolly);
            break;
        case 2: // 金鹿角
            frameBg(ctx, size, '#42291a');
            dots(ctx, size, 'rgba(240,199,94,0.28)', 3, 26);
            eachCorner(ctx, size, cornerAntler);
            break;
        case 3: // 蓝雪花
            frameBg(ctx, size, '#123a5e');
            for (let y = 20; y < size; y += 54) {
                for (let x = 20; x < size; x += 54) drawFlake(ctx, x, y, 9, 'rgba(255,255,255,0.75)');
            }
            inner = '#bcd8ef';
            break;
        case 4: // 彩灯串
            frameBg(ctx, size, '#0d4a2b');
            for (let x = 8; x < size; x += 26) {
                ctx.fillStyle = ['#ffd257', '#e8453c', '#fff8f0', '#5aa9e6'][(x / 26) % 4 | 0];
                ctx.beginPath();
                ctx.arc(x, 7, 5, 0, Math.PI * 2);
                ctx.arc(x, size - 7, 5, 0, Math.PI * 2);
                ctx.fill();
            }
            for (let y = 8; y < size; y += 26) {
                ctx.fillStyle = ['#ffd257', '#e8453c', '#fff8f0', '#5aa9e6'][(y / 26) % 4 | 0];
                ctx.beginPath();
                ctx.arc(7, y, 5, 0, Math.PI * 2);
                ctx.arc(size - 7, y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
            break;
        case 5: // 金缎带
            frameBg(ctx, size, '#9e1620');
            stripes(ctx, size, '#d4af37', 26, 92);
            stripes(ctx, size, 'rgba(255,248,240,0.55)', 5, 92);
            break;
        case 6: // 姜饼糖霜
            frameBg(ctx, size, '#7a4a24');
            ctx.strokeStyle = '#fff3e0';
            ctx.lineWidth = 4;
            for (let y = -10; y < size; y += 30) {
                ctx.beginPath();
                for (let x = 0; x <= size; x += 8) ctx.lineTo(x, y + Math.sin(x / 14) * 5);
                ctx.stroke();
            }
            eachCorner(ctx, size, cornerButton);
            break;
        case 7: // 松枝
            frameBg(ctx, size, '#0f3d2a');
            ctx.strokeStyle = 'rgba(126, 196, 132, 0.8)';
            ctx.lineWidth = 2;
            for (let k = -size; k < size * 2; k += 34) {
                ctx.beginPath();
                ctx.moveTo(k, 0);
                ctx.lineTo(k + size, size);
                ctx.stroke();
                for (let t = 20; t < size; t += 24) {
                    const x = k + t;
                    if (x < 0 || x > size) continue;
                    ctx.beginPath();
                    ctx.moveTo(x, t);
                    ctx.lineTo(x - 9, t - 5);
                    ctx.moveTo(x, t);
                    ctx.lineTo(x + 9, t + 5);
                    ctx.stroke();
                }
            }
            break;
        case 8: // 金铃铛
            frameBg(ctx, size, '#c9a227');
            dots(ctx, size, 'rgba(255,255,255,0.24)', 3, 30);
            eachCorner(ctx, size, cornerBell);
            inner = '#fff3cf';
            break;
        case 9: // 金星
            frameBg(ctx, size, '#7d0f18');
            for (let y = 18; y < size; y += 46) {
                for (let x = 18; x < size; x += 46) drawStar(ctx, x, y, 7, '#f0c75e');
            }
            break;
        case 10: // 红绿格纹
            frameBg(ctx, size, '#b3121b');
            ctx.fillStyle = 'rgba(20,102,58,0.85)';
            for (let x = 0; x < size; x += 48) ctx.fillRect(x, 0, 18, size);
            for (let y = 0; y < size; y += 48) ctx.fillRect(0, y, size, 18);
            ctx.fillStyle = 'rgba(240,199,94,0.55)';
            for (let x = 24; x < size; x += 48) ctx.fillRect(x, 0, 3, size);
            for (let y = 24; y < size; y += 48) ctx.fillRect(0, y, size, 3);
            break;
        case 11: // 霜花
            frameBg(ctx, size, '#eef5fb');
            for (let y = 20; y < size; y += 54) {
                for (let x = 20; x < size; x += 54) drawFlake(ctx, x, y, 9, 'rgba(74,128,168,0.65)');
            }
            inner = '#9fc4de';
            break;
    }

    ctx.strokeStyle = inner;
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/** 随机取一个相框样式。 */
export function randomFrameIndex() {
    return Math.floor(Math.random() * PHOTO_FRAME_STYLE_COUNT);
}

/** 生成一个软边圆点，用作雪花贴图。 */
export function createSnowflakeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    return new THREE.CanvasTexture(canvas);
}

/**
 * 生成一张占位「照片」。
 *
 * 没有本地照片时兜底，保证树上永远挂得住东西。
 * 画面做成圣诞主题：四角鹿角 + 中间红苹果 + 「添加照片」，跟圣诞帽同色系。
 */

/** 在画好的坐标系里画一只鹿角：一根主干带两个分叉。 */
function drawAntler(ctx) {
    ctx.strokeStyle = 'rgba(240, 199, 94, 0.9)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8, -26, 34, -44);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(9, -20);
    ctx.lineTo(2, -44);
    ctx.moveTo(22, -34);
    ctx.lineTo(36, -52);
    ctx.stroke();
}

export function createPlaceholderTexture(index) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const hue = (index * 17) % 40;
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, `hsl(${350 + hue}, 48%, 22%)`);
    gradient.addColorStop(1, `hsl(${350 + hue}, 52%, 12%)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    // 内框金线
    ctx.strokeStyle = 'rgba(240, 199, 94, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    // 四角鹿角，朝内长
    const corners = [
        [30, 30, 1, -1],
        [size - 30, 30, -1, -1],
        [30, size - 30, 1, 1],
        [size - 30, size - 30, -1, 1],
    ];
    for (const [x, y, sx, sy] of corners) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sx, sy);
        drawAntler(ctx);
        ctx.restore();
    }

    // 中间的红苹果
    ctx.save();
    ctx.translate(size / 2, size / 2 - 14);

    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.bezierCurveTo(-16, -50, -62, -38, -62, 6);
    ctx.bezierCurveTo(-62, 52, -24, 66, 0, 48);
    ctx.bezierCurveTo(24, 66, 62, 52, 62, 6);
    ctx.bezierCurveTo(62, -38, 16, -50, 0, -26);
    ctx.closePath();
    const apple = ctx.createLinearGradient(-50, -40, 45, 55);
    apple.addColorStop(0, '#e5483f');
    apple.addColorStop(1, '#a81818');
    ctx.fillStyle = apple;
    ctx.fill();

    // 高光
    ctx.beginPath();
    ctx.ellipse(-24, -16, 10, 18, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();

    // 果梗
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(3, -48, 12, -56);
    ctx.strokeStyle = '#7a4a24';
    ctx.lineWidth = 6;
    ctx.stroke();

    // 叶子
    ctx.beginPath();
    ctx.ellipse(22, -50, 17, 9, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#4f9d5d';
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 240, 225, 0.92)';
    ctx.font = '500 22px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('添加照片', size / 2, size - 26);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}
