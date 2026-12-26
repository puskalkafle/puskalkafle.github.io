// Small modelling kit: shapes are merged into one mesh whose corners say which photographed material they use.
import * as THREE from 'three';
/** Layers of the material sheets, in order. The first sixteen repeat; the rest are single panels. */
export const LAYERS = ['plain', 'brick', 'clay', 'wood', 'stone', 'slate', 'straw', 'tin', 'plaster', 'rock', 'rock2', 'grass', 'snow', 'soil', 'gravel', 'ochre', 'window', 'door', 'eyes', 'truck', 'bus', 'shop', 'gompa', 'mud'];
/** World size of one repeat. */
const REPEAT = { plain: 1.6, brick: 0.95, clay: 0.95, wood: 0.8, carved: 0.55, stone: 1.1, slate: 1.0, straw: 1.1, tin: 0.8, plaster: 2.2, rock: 1.8, rock2: 1.6, ochre: 1.6 };
const TIMBER = new Set([0x6a4024, 0x8a5b36, 0x7a5a3a, 0x7a5636, 0x8f6740, 0x6d4426, 0xa87b4f, 0x946a42, 0x6d4c30, 0x4a2a1a, 0x5a4030, 0x6d5038]);
const CUT = new Set([0xc9c0b0, 0xb7ad9c, 0xa99d8b, 0xb9ad98, 0xb7a48f, 0xae9c87, 0xc4b29b, 0xc2b39f, 0xb5aa98, 0xb7aa9a]);
const L = (n) => LAYERS.indexOf((n === 'carved' ? 'wood' : n));
const cache = new Map();
const geo = (k, f) => { let g = cache.get(k); if (!g) {
    g = f();
    if (g.index)
        g = g.toNonIndexed();
    cache.set(k, g);
} return g; };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), NM = new THREE.Matrix3(), C = new THREE.Color(), D = new THREE.Color(), N = new THREE.Vector3(), W = new THREE.Vector3();
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
/** Collects shapes into one geometry. Shapes are placed in the local frame set with `at`. */
export class Bag {
    p = [];
    n = [];
    c = [];
    u = [];
    l = [];
    base = new THREE.Matrix4();
    count = 0;
    at(x, y, z, ry = 0, s = 1) { this.base.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, s, s)); return this; }
    add(g, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, tile = 'plain', shade = 1, round = 0) {
        M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base);
        NM.getNormalMatrix(M);
        const panel = L(tile) >= 16, big = Math.max(sx, sy, sz);
        if (tile === 'plain') {
            if (TIMBER.has(color))
                tile = 'wood';
            else if (CUT.has(color) || (big > 0.3 && Math.min((color >> 16) & 255, (color >> 8) & 255, color & 255) > 200))
                tile = 'plaster';
        }
        // a photograph already carries its own colour, so the tint only leans it one way; plain paint keeps its hue, slightly faded
        C.setHex(color);
        if (tile === 'plain' || tile === 'tin' || tile === 'plaster' || panel) {
            const q = (C.r + C.g + C.b) / 3;
            if (!panel)
                C.lerp(D.setRGB(q, q, q), 0.14).multiplyScalar(0.94);
        }
        else {
            const q = Math.max(C.r, C.g, C.b, 1e-3);
            C.multiplyScalar((0.72 + 0.28 * q) / q);
            const g = (C.r + C.g + C.b) / 3;
            C.lerp(D.setRGB(g, g, g), 0.5);
        }
        const k0 = this.count++, h = Math.sin(k0 * 12.9898 + x * 7.1 + z * 3.3) * 43758.5453, r = h - Math.floor(h);
        C.multiplyScalar(shade * (panel ? 1 : 0.93 + 0.1 * r));
        const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, R = REPEAT[tile] ?? 1, edge = tile === 'window' || tile === 'door' || tile === 'shop' ? 'wood' : 'plaster';
        for (let k = 0; k < p.count; k++) {
            V.fromBufferAttribute(p, k);
            O.copy(V).multiply(S.set(sx, sy, sz));
            N.fromBufferAttribute(n, k);
            V.applyMatrix4(M);
            this.p.push(V.x, V.y, V.z);
            W.copy(N).applyMatrix3(NM).normalize();
            this.n.push(W.x, W.y, W.z);
            this.c.push(C.r, C.g, C.b);
            if (panel) {
                const f = (k / 3) | 0;
                T1.fromBufferAttribute(n, f * 3);
                const show = edge === 'wood' ? T1.z > 0.5 : Math.abs(T1.y) < 0.5;
                if (show) {
                    const e = 0.004;
                    this.u.push(e + (1 - 2 * e) * uv.getX(k), e + (1 - 2 * e) * uv.getY(k));
                    this.l.push(L(tile));
                    continue;
                }
            }
            const m = panel ? edge : tile, q = panel ? REPEAT[edge] : R;
            if (round) {
                this.u.push(uv.getX(k) * Math.max(1, Math.round(6.283 * round / q)), O.y / q + r);
                this.l.push(L(m));
                continue;
            }
            N.divide(S).normalize();
            if (Math.abs(N.y) > 0.98)
                T1.set(1, 0, 0);
            else
                T1.crossVectors(UP, N).normalize();
            T2.crossVectors(N, T1);
            this.u.push(O.dot(T1) / q + r, O.dot(T2) / q + r * 1.7);
            this.l.push(L(m));
        }
        return this;
    }
    box(color, x, y, z, w, h, d, ry = 0, tile = 'plain', rx = 0, rz = 0) { return this.add(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), color, x, y + h / 2, z, w, h, d, rx, ry, rz, tile); }
    cyl(color, x, y, z, r, h, r2 = r, seg = 10, tile = 'plain', rx = 0, rz = 0) { const k = Math.max(r, r2, 1e-4); return this.add(geo(`c${(r2 / k).toFixed(3)}|${(r / k).toFixed(3)}|${seg}`, () => new THREE.CylinderGeometry(r2 / k, r / k, 1, seg)), color, x, y + h / 2, z, k, h, k, rx, 0, rz, tile, 1, k); }
    ball(color, x, y, z, rx, ry = rx, rz = rx, a = 0, seg = 10) { return this.add(geo('s' + seg, () => new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7))), color, x, y, z, rx, ry, rz, 0, a, 0); }
    blob(color, x, y, z, rx, ry = rx, rz = rx, a = 0) { return this.add(geo('i', () => new THREE.IcosahedronGeometry(1, 1)), color, x, y, z, rx, ry, rz, a, a * 2.1, 0); }
    /** Four corners, counter-clockwise from the lower left. */
    quad(color, a, b, c, d, tile = 'plain') {
        const g = new THREE.BufferGeometry(), A = [a, b, c, a, c, d];
        g.setAttribute('position', new THREE.Float32BufferAttribute(A.flat(), 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
        g.computeVertexNormals();
        return this.add(g, color, 0, 0, 0, 1, 1, 1, 0, 0, 0, tile);
    }
    /** Square hipped roof ring: wide eaves, narrow top, lifted corners. */
    hip(color, y, w, d, h, top, tile = 'clay', lift = 0.12, trim) {
        const o = [[-1, 1], [1, 1], [1, -1], [-1, -1]], L = (i) => [o[i][0] * w / 2, y + lift, o[i][1] * d / 2], U = (i) => [o[i][0] * top * w / 2, y + h, o[i][1] * top * d / 2];
        for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4, a = L(i), b = L(j), m = [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2], t = U(i), v = U(j), q = [(t[0] + v[0]) / 2, y + h, (t[2] + v[2]) / 2];
            this.quad(color, a, m, q, t, tile).quad(color, m, b, v, q, tile);
            {
                const e = [m[0], y - 0.015, m[2]], n = [0, y + h * 0.35, 0], A = [a[0], a[1] - 0.015, a[2]], B = [b[0], b[1] - 0.015, b[2]];
                this.quad(0x4a2a1a, e, A, n, n).quad(0x4a2a1a, B, e, n, n);
            } // underside
            if (trim !== undefined)
                for (const [e, f] of [[a, m], [m, b]])
                    this.quad(trim, [e[0], e[1] - 0.07, e[2]], [f[0], f[1] - 0.07, f[2]], [f[0], f[1] + 0.02, f[2]], [e[0], e[1] + 0.02, e[2]]);
        }
        return this;
    }
    /** Gable roof with its ridge along x. */
    gable(color, y, w, d, h, tile = 'slate', wall) {
        const x = w / 2, z = d / 2, t = 0.09;
        for (const k of [1, -1]) {
            this.quad(color, [-x * k, y, z * k], [x * k, y, z * k], [x * k, y + h, 0], [-x * k, y + h, 0], tile);
            this.quad(0x5a4030, [x * k, y - t, z * k], [-x * k, y - t, z * k], [-x * k, y + h - t, 0], [x * k, y + h - t, 0]);
            this.quad(0x6d5038, [-x * k, y - t, z * k], [x * k, y - t, z * k], [x * k, y, z * k], [-x * k, y, z * k]);
        }
        if (wall !== undefined)
            for (const k of [1, -1]) {
                const X = (x - 0.14) * k, W = z * 0.84;
                this.quad(wall, [X, y - 0.02, W * k], [X, y - 0.02, -W * k], [X, y + h * 0.84, 0], [X, y + h * 0.84, 0]);
            }
        return this;
    }
    /** Attributes in the compact form the shaders read: colour is stored as its square root, `l` is the material layer. */
    geometry() {
        const g = new THREE.BufferGeometry(), n = this.l.length, c = new Uint8Array(n * 4), nn = new Int8Array(n * 4);
        for (let i = 0; i < n; i++) {
            for (let k = 0; k < 3; k++) {
                c[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(this.c[i * 3 + k]) * 255));
                nn[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127);
            }
            c[i * 4 + 3] = this.l[i];
        }
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
        g.setAttribute('tint', new THREE.BufferAttribute(c, 4));
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
        g.computeBoundingSphere();
        return g;
    }
}
export function rng(seed) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A path travelled at even speed. */
export class Track {
    pts;
    loop;
    d = [0];
    length;
    constructor(pts, loop = false) {
        this.pts = pts;
        this.loop = loop;
        const P = loop ? [...pts, pts[0]] : pts;
        this.pts = P;
        for (let i = 1; i < P.length; i++)
            this.d.push(this.d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
        this.length = this.d[P.length - 1];
    }
    at(s, out) {
        const L = this.length;
        s = this.loop ? ((s % L) + L) % L : Math.min(Math.max(s, 0), L);
        let a = 0, b = this.d.length - 1;
        while (b - a > 1) {
            const m = (a + b) >> 1;
            if (this.d[m] <= s)
                a = m;
            else
                b = m;
        }
        const t = (s - this.d[a]) / (this.d[b] - this.d[a] || 1), p = this.pts[a], q = this.pts[b];
        return out.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
    }
}
/** Smooth curve through points. */
export function smooth(p, n = 12, closed = false) { return new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v)), closed, 'centripetal').getPoints(p.length * n).map(v => [v.x, v.y, v.z]); }
