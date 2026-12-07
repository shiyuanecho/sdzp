/**
 * 飘雪：三层不同大小的雪花，挂在 scene 而非 mainGroup 上，树旋转时雪不跟着转。
 *
 * 原来所有雪都是同一尺寸的圆点贴图，远看就是一片均匀的白点。
 * 这里拆成小雪点 / 中雪花 / 大雪花三层，各用各的六角贴图和下落速度，
 * 大雪花飘得慢、摆得开，才有远近层次。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene, clock } from './scene.js';
import { createSnowflakeTexture } from './utils.js';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

const LAYERS = [
    // ratio 占雪花总数的比例；fall / sway 是每片的速度与摆动范围
    { ratio: 0.45, size: 0.26, fall: [8, 16], sway: [0.05, 0.28], texture: 'dot', opacity: 0.7 },
    { ratio: 0.38, size: 0.6, fall: [5, 11], sway: [0.12, 0.5], texture: 'flake', opacity: 0.85 },
    { ratio: 0.17, size: 1.15, fall: [3, 7], sway: [0.2, 0.8], texture: 'detail', opacity: 0.9 },
];

let snowLayers = [];

/** 画六角雪花：主干 + 若干组分叉，detail 越大分叉越多。 */
function makeFlakeTexture(detail) {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = detail === 2 ? 3 : 4;
    ctx.translate(size / 2, size / 2);

    const radius = size * 0.4;
    const branches = detail === 2 ? 3 : detail === 1 ? 2 : 0;

    for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -radius);
        ctx.stroke();

        for (let j = 1; j <= branches; j++) {
            const y = -radius * (j / (branches + 1));
            const len = radius * (0.34 - j * 0.05);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(-len, y - len * 0.8);
            ctx.moveTo(0, y);
            ctx.lineTo(len, y - len * 0.8);
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
}

export function createSnow() {
    const total = CONFIG.particles.snowCount;
    const isSnowTheme = CONFIG.theme === 'snow';
    const textures = {
        dot: createSnowflakeTexture(),
        flake: makeFlakeTexture(1),
        detail: makeFlakeTexture(2),
    };

    snowLayers = LAYERS.map((layer) => {
        const count = Math.max(1, Math.round(total * layer.ratio));
        const positions = new Float32Array(count * 3);
        const fallSpeeds = new Float32Array(count);
        const swayAmounts = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
            fallSpeeds[i] = THREE.MathUtils.randFloat(layer.fall[0], layer.fall[1]);
            swayAmounts[i] = THREE.MathUtils.randFloat(layer.sway[0], layer.sway[1]);
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            color: CONFIG.colors.snow,
            size: layer.size,
            map: textures[layer.texture],
            transparent: true,
            // 白底上用普通混合才看得见；深色底上用加法混合才发光
            opacity: isSnowTheme ? layer.opacity * 0.95 : layer.opacity,
            blending: isSnowTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });

        const points = new THREE.Points(geometry, material);
        points.frustumCulled = false;
        scene.add(points);

        return { points, positions, fallSpeeds, swayAmounts, count };
    });
}

export function updateSnow(dt) {
    if (!snowLayers.length) return;

    const t = clock.elapsedTime;
    for (const layer of snowLayers) {
        const { positions, fallSpeeds, swayAmounts, count, points } = layer;

        for (let i = 0; i < count; i++) {
            // 乘 dt：原实现每帧固定位移，144Hz 屏幕上雪会下得比 60Hz 快一倍多
            positions[i * 3 + 1] -= fallSpeeds[i] * dt;
            positions[i * 3] += Math.sin(t * 1.6 + i * 0.7) * swayAmounts[i] * dt;

            if (positions[i * 3 + 1] < RESET_BELOW) {
                positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
                positions[i * 3 + 1] = RESET_TO;
                positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
            }
        }

        points.geometry.attributes.position.needsUpdate = true;
    }
}
