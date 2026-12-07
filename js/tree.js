/**
 * 树身：经典圣诞挂件（礼物盒 / 袜子 / 鹿角 / 气球 / 糖果 / 雪橇）、
 * 顶端的圣诞帽、悬浮金尘。
 *
 * 挂件和金尘全部走 InstancedMesh：同一种「几何体 + 材质」的组合只提交一次
 * draw call。这是中低端设备能跑满帧的关键。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture } from './utils.js';

let hat = null;
let hatGlow = null;
/** 树尖那颗挂件。帽子钉在它上面，跟它走同一条动画路径。 */
let hatAnchor = null;
let hatTopY = 0;

/** 把 2D 轮廓挤出成有厚度的挂件，并居中。 */
function extrudeShape(shape, depth = 0.22) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
        curveSegments: 8,
    });
    geometry.center();
    return geometry;
}

/** 圣诞袜：靴筒 + 弯过来的袜头。 */
function sockShape() {
    const s = new THREE.Shape();
    s.moveTo(-0.32, 0.45);
    s.lineTo(0.16, 0.45);
    s.lineTo(0.16, -0.08);
    s.quadraticCurveTo(0.52, -0.12, 0.52, -0.34);
    s.quadraticCurveTo(0.52, -0.5, 0.28, -0.5);
    s.lineTo(-0.32, -0.5);
    s.closePath();
    return s;
}

/** 鹿角：一根主干带两个分叉。 */
function antlerShape() {
    const s = new THREE.Shape();
    s.moveTo(-0.06, -0.5);
    s.lineTo(0.06, -0.5);
    s.lineTo(0.1, -0.02);
    s.lineTo(0.42, 0.28);
    s.lineTo(0.32, 0.4);
    s.lineTo(0.05, 0.16);
    s.lineTo(0.14, 0.52);
    s.lineTo(0.0, 0.58);
    s.lineTo(-0.02, 0.12);
    s.closePath();
    return s;
}

/** 气球：椭圆球体，下面带一个小结。 */
function balloonShape() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.55);
    s.lineTo(0.09, -0.38);
    s.bezierCurveTo(0.46, -0.16, 0.46, 0.56, 0, 0.56);
    s.bezierCurveTo(-0.46, 0.56, -0.46, -0.16, -0.09, -0.38);
    s.closePath();
    return s;
}

/** 雪橇：滑板 + 弯曲的前翘和座椅。 */
function sleighShape() {
    const s = new THREE.Shape();
    s.moveTo(-0.5, -0.26);
    s.quadraticCurveTo(-0.56, -0.46, -0.3, -0.46);
    s.lineTo(0.34, -0.46);
    s.quadraticCurveTo(0.52, -0.46, 0.48, -0.26);
    s.lineTo(0.42, -0.22);
    s.lineTo(0.26, 0.08);
    s.lineTo(-0.16, 0.08);
    s.lineTo(-0.3, -0.22);
    s.closePath();
    return s;
}

/** ExtrudeGeometry 的 uv 直接用 xy，先把 -0.5~0.5 挪到 0~1，贴图才对得上。 */
function normalizeUV(geometry) {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5);
    }
    uv.needsUpdate = true;
}

/** 整只红袜，只有袜口是蓬松的白毛边。 */
function makeSockTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#c42a2a';
    ctx.fillRect(0, 0, size, size);

    // 白色袜口：一条白带 + 下沿一排小绒球，做出毛茸茸的边
    ctx.fillStyle = '#fff8ee';
    ctx.fillRect(0, 0, size, 13);
    for (let x = 0; x <= size + 8; x += 7) {
        const r = 5 + Math.random() * 3;
        ctx.beginPath();
        ctx.arc(x, 13, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // 几处浅色小点，像绒毛的纹理
    ctx.fillStyle = 'rgba(255, 248, 238, 0.25)';
    for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.arc(Math.random() * size, 20 + Math.random() * 40, 1 + Math.random() * 1.5, 0, Math.PI * 2);
        ctx.fill();
    }

    return new THREE.CanvasTexture(canvas);
}

/** 彩色斜条纹糖果，颜色更多更亮。 */
function makeCandyTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    const colors = [
        '#ff3b30', '#ff7b00', '#ffcc00', '#5ac85a', '#00c2c7',
        '#2f80ff', '#8a5cf6', '#ff4fa3', '#fff1e0',
    ];
    const band = 10;

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-0.5);
    ctx.translate(-size, -size);
    for (let i = -4; i < 28; i++) {
        ctx.fillStyle = colors[((i % colors.length) + colors.length) % colors.length];
        ctx.fillRect(i * band, 0, band + 1, size * 3);
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
}

export function createTree() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.5, 32, 32),
        box: new THREE.BoxGeometry(0.55, 0.55, 0.55),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
        candy: new THREE.CylinderGeometry(0.24, 0.24, 0.5, 16),
        sock: extrudeShape(sockShape()),
        antler: extrudeShape(antlerShape(), 0.16),
        balloon: extrudeShape(balloonShape(), 0.3),
        sleigh: extrudeShape(sleighShape(), 0.2),
    };

    const mat = {
        gold: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.champagneGold,
            metalness: 1.0, roughness: 0.1,
            envMapIntensity: 2.0,
            emissive: 0x443300, emissiveIntensity: 0.3,
        }),
        green: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.deepGreen,
            metalness: 0.2, roughness: 0.8,
            emissive: 0x002200, emissiveIntensity: 0.2,
        }),
        red: new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.accentRed,
            metalness: 0.3, roughness: 0.2, clearcoat: 1.0,
            emissive: 0x330000,
        }),
        brown: new THREE.MeshStandardMaterial({
            color: 0x8b5a2b, metalness: 0.15, roughness: 0.75,
        }),
        cane: new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.4 }),
        sock: new THREE.MeshStandardMaterial({ map: makeSockTexture(), roughness: 0.65 }),
        candyColor: new THREE.MeshStandardMaterial({
            map: makeCandyTexture(), roughness: 0.3, metalness: 0.1,
            emissive: 0x222222, emissiveIntensity: 0.35,
        }),
        sleigh: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.champagneGold, metalness: 0.8, roughness: 0.25,
        }),
    };

    // 每种挂件的出现权重，加起来是 1。绿盒 + 礼物盒是底子，其余是节日元素。
    const kinds = [
        { type: 'BOX',        geo: geo.box,        mat: mat.green,      weight: 0.16 },
        { type: 'GIFT',       geo: geo.box,        mat: mat.green,      weight: 0.10 },
        { type: 'GOLD_BOX',   geo: geo.box,        mat: mat.gold,       weight: 0.08 },
        { type: 'GOLD_SPHERE',geo: geo.sphere,     mat: mat.gold,       weight: 0.08 },
        { type: 'SOCK',       geo: geo.sock,       mat: mat.sock,       weight: 0.13 },
        { type: 'ANTLER',     geo: geo.antler,     mat: mat.brown,      weight: 0.11 },
        { type: 'BALLOON',    geo: geo.balloon,    mat: mat.red,        weight: 0.09 },
        { type: 'CANE',       geo: geo.cane,       mat: mat.cane,       weight: 0.08 },
        { type: 'CANDY',      geo: geo.candy,      mat: mat.cane,       weight: 0.06 },
        { type: 'CANDY_COLOR',geo: geo.candyColor, mat: mat.candyColor, weight: 0.09 },
        { type: 'SLEIGH',     geo: geo.sleigh,     mat: mat.sleigh,     weight: 0.02 },
    ];

    // InstancedMesh 的容量必须提前确定，所以先掷骰子决定每种各有几个
    const assignments = rollKinds(kinds, CONFIG.particles.count);

    kinds.forEach((kind, k) => {
        const total = assignments[k];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.55 + Math.random() * 0.55);
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            particleSystem.push(new Particle(holder, kind.type, false, { mesh: instanced, index: i }));
        }
    });

    // 找出树尖当锚点。不能只取最高的那一颗——它常常偏在边上、视觉上不显眼，
    // 帽子照着它放就会悬空。改成取最高一批粒子的均值，贴合实际看到的树尖。
    const trunk = particleSystem.filter((p) => p.type !== 'PHOTO' && !p.isDust);
    trunk.sort((a, b) => b.posTree.y - a.posTree.y);
    const topCount = Math.max(3, Math.floor(trunk.length * 0.03));
    const tops = trunk.slice(0, topCount);
    const topY = tops.reduce((sum, p) => sum + p.posTree.y, 0) / tops.length;

    // 锚点仍取这批里最高的那颗，帽子跟着它一起动画
    hatAnchor = tops[0];
    hatTopY = topY;

    hat = createHat();
    hat.scale.setScalar(1.25);
    mainGroup.add(hat);
}

/** 按权重把 total 个名额分配给各种挂件。 */
function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);

    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }

    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // 挂件散开后会远超初始包围球，交给 GPU 画就好，不值得每帧重算
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 圣诞帽贴着树尖锚点走。
 * 锚点是树尖那颗挂件，帽子和它共用同一条动画路径，所以树聚拢时帽子一起长出来，
 * 散开时一起飞出去，不会出现「树出来了、帽子浮在上面」的拼接感。
 */
export function updateStar() {
    if (hat && hatAnchor) {
        // 帽檐局部 y=-0.51，放大后底边压在树尖上
        const factor = hat.scale.x / 1.25;
        if (STATE.mode === 'TREE') {
            // 每帧量实际渲染出来的最高挂件，不依赖理论坐标：
            // 粒子还没完全聚拢时，理论高度和眼睛看到的树尖能差好几个单位。
            let topY = -Infinity;
            for (const p of particleSystem) {
                if (p.type === 'PHOTO' || p.isDust) continue;
                if (p.mesh.position.y > topY) topY = p.mesh.position.y;
            }
            // 树形状态下锁在树的中轴上，帽尖正对树尖，不会歪到一边
            hat.position.set(0, topY + 0.64 * factor, 0);
        } else {
            hat.position.copy(hatAnchor.mesh.position);
            hat.position.y += 0.64 * factor;
        }

        // 跟着形态收放：聚树最大，散开收一点，看照片时退到背景
        const target = STATE.mode === 'FOCUS' ? 0.45 : STATE.mode === 'SCATTER' ? 0.8 : 1.25;
        hat.scale.setScalar(target);
    }
    if (!hatGlow) return;
    hatGlow.emissiveIntensity = 0.3 + 0.18 * Math.sin(clock.elapsedTime * 1.6);
}

/** 红帽身 + 白帽檐 + 白绒球，三件拼一棵树顶帽子。 */
function createHat() {
    const group = new THREE.Group();

    const red = new THREE.MeshStandardMaterial({
        color: 0xd42a2a, roughness: 0.72, metalness: 0.05,
        emissive: 0x5a0c0c, emissiveIntensity: 0.3,
    });
    hatGlow = red;

    const white = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.9 });

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.9, 28), red);
    cone.position.y = 0.55;

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.3, 28), white);
    brim.position.y = -0.36;

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 18), white);
    pom.position.set(0, 1.46, 0);

    group.add(cone, brim, pom);
    // 挂件实际聚成的树尖比 treeHeight 的理论顶端低，按实测比例放帽子才戴得住
    group.position.set(0, CONFIG.particles.treeHeight * 0.23, 0);
    return group;
}

/** 悬浮的金色尘埃，只在「散开」状态下可见。 */
export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.08, 0);
    const material = new THREE.MeshBasicMaterial({ color: CONFIG.colors.dust, transparent: true, opacity: 0.8 });
    const instanced = makeInstancedMesh(geometry, material, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}
