// Krishna Mandir, Patan: a stone shikhara of 1637 with arcaded galleries and 21 gilded pinnacles.
// Run by tools/bake.mjs; never loaded by the page. Local units: the square's paving is y = 0, the front faces +z.
const DARK = 0x70614f, STONE = 0x8d7b65, LIGHT = 0xa39079, DEEP = 0x4c4136, GOLD = 0xf2b83c;
export const PLACE = { x: -9.6, y: 2.2, z: 21.6, turn: 0.2 };
/** Butter lamps: they light the stone round them after dark. */
export const LAMPS = [];
export function temple(b, g) {
    const box = (c, x, y, z, w, h, d, ry = 0) => b.add(CUBE, c, x, y + h / 2, z, w, h, d, 0, ry, 0, 'plaster');
    const { CUBE, lathe } = shapes(b);
    /** A square tier: narrow foot, recessed band with carved bosses, projecting lip. */
    const tier = (y, w, h, bosses) => {
        box(STONE, 0, y, 0, w, h * 0.24, w);
        box(DARK, 0, y + h * 0.24, 0, w - 0.10, h * 0.48, w - 0.10);
        box(LIGHT, 0, y + h * 0.72, 0, w - 0.03, h * 0.10, w - 0.03);
        box(STONE, 0, y + h * 0.82, 0, w + 0.03, h * 0.18, w + 0.03);
        for (let f = 0; f < 4; f++) for (let i = 0; i < bosses; i++) {
            const a = f * Math.PI / 2, u = ((i + 0.5) / bosses - 0.5) * (w - 0.14), o = w / 2 - 0.045;
            if (f === 0 && Math.abs(u) < 0.36) continue;
            b.box(i % 2 ? LIGHT : STONE, Math.sin(a) * o + Math.cos(a) * u, y + h * 0.31, Math.cos(a) * o - Math.sin(a) * u, (w - 0.14) / bosses * 0.62, h * 0.34, 0.03, a, 'plaster');
        }
    };
    /** One octagonal pillar with foot, rings and bracket capital. */
    const pillar = (x, y, z, h, r) => {
        const small = r < 0.026;
        box(STONE, x, y, z, r * 2.7, h * 0.09, r * 2.7);
        b.add(small ? lathe([[0.95, 0], [0.95, 0.34], [0.80, 0.72], [1.25, 1]], 6) : lathe([[0.95, 0], [0.95, 0.30], [1.15, 0.34], [0.86, 0.40], [0.80, 0.74], [1.1, 0.80], [1.25, 1]], 8), STONE, x, y + h * 0.09, z, r, h * 0.80, r, 0, Math.PI / 8, 0, 'plaster');
        box(LIGHT, x, y + h * 0.89, z, r * 3.1, h * 0.11, r * 3.1);
    };
    /** The cusped arch between two pillars, `w` wide, cut from a slab. */
    const arch = (x, y, z, w, h, a, thick = 0.05) => {
        const N = w > 0.24 ? 10 : 8, c = Math.cos(a), s = Math.sin(a), P = (u, v, k) => [x + c * u + s * k, y + v, z - s * u + c * k];
        const low = (i) => { const t = i / N * 2 - 1, base = Math.sqrt(Math.max(0, 1 - t * t)) * 0.80; return h * (base - 0.10 * Math.abs(Math.sin(i / N * Math.PI * 2.5)) * (1 - 0.4 * base)); };
        for (let i = 0; i < N; i++) {
            const u0 = (i / N - 0.5) * w, u1 = ((i + 1) / N - 0.5) * w, a0 = Math.max(0, low(i)), a1 = Math.max(0, low(i + 1)), k = thick / 2;
            b.quad(STONE, P(u0, a0, k), P(u1, a1, k), P(u1, h, k), P(u0, h, k), 'plaster');
            b.quad(DARK, P(u1, a1, -k), P(u0, a0, -k), P(u0, h, -k), P(u1, h, -k), 'plaster');
            b.quad(DEEP, P(u0, a0, -k), P(u1, a1, -k), P(u1, a1, k), P(u0, a0, k), 'plaster');
        }
    };
    /** Sloping stone eave on small brackets, with a dentil course under it. */
    const eave = (x, y, z, w, d, out, h, teeth) => {
        box(LIGHT, x, y, z, w + 0.03, h * 0.34, d + 0.03);
        const o = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
        for (let i = 0; i < 4; i++) {
            const [ax, az] = o[i], [bx, bz] = o[(i + 1) % 4], E = (sx, sz, k, v) => [x + sx * (w / 2 + k), y + v, z + sz * (d / 2 + k)];
            b.quad(STONE, E(ax, az, out, h * 0.46), E(bx, bz, out, h * 0.46), E(bx, bz, 0, h), E(ax, az, 0, h), 'plaster');
            b.quad(DEEP, E(bx, bz, out, h * 0.34), E(ax, az, out, h * 0.34), E(ax, az, 0, h * 0.34), E(bx, bz, 0, h * 0.34), 'plaster');
            b.quad(LIGHT, E(ax, az, out, h * 0.32), E(bx, bz, out, h * 0.32), E(bx, bz, out, h * 0.48), E(ax, az, out, h * 0.48), 'plaster');
        }
        for (let f = 0; f < 4; f++) for (let i = 0, n = Math.round(teeth * (f % 2 ? d / w : 1)); i < n; i++) {
            const a = f * Math.PI / 2, L = f % 2 ? d : w, D = f % 2 ? w : d, u = ((i + 0.5) / n - 0.5) * L, k = D / 2 + out * 0.42;
            b.box(DARK, x + Math.sin(a) * k + Math.cos(a) * u, y + h * 0.10, z + Math.cos(a) * k - Math.sin(a) * u, L / n * 0.42, h * 0.26, out * 0.62, a, 'plaster');
        }
    };
    /** A gilded pinnacle: bell, rings, vase and spike. */
    const gajur = (x, y, z, s, seg = 10) => { g.add(lathe(seg < 8 ? [[0.66, 0], [0.38, 0.16], [0.66, 0.29], [0.34, 0.38], [0.52, 0.47], [0.26, 0.57], [0.32, 0.66], [0.12, 0.76], [0.0, 1]] : [[0.62, 0], [0.70, 0.05], [0.40, 0.14], [0.36, 0.22], [0.62, 0.27], [0.66, 0.32], [0.34, 0.38], [0.50, 0.44], [0.52, 0.50], [0.26, 0.57], [0.34, 0.63], [0.30, 0.69], [0.12, 0.76], [0.14, 0.82], [0.0, 1]], seg), GOLD, x, y, z, s * 0.42, s, s * 0.42, 0, 0, 0, 'plaster'); };
    /** Ribbed stone cupola under a pinnacle, on its own small eave. */
    const cupola = (x, y, z, w, s) => {
        box(STONE, x, y, z, w * 0.94, 0.04 * s, w * 0.94);
        b.add(ribbed(lathe([[1, 0], [1.04, 0.10], [0.98, 0.28], [0.82, 0.52], [0.56, 0.74], [0.40, 0.84], [0.46, 0.92], [0.36, 1]], 16), 8, 0.10), STONE, x, y + 0.04 * s, z, w * 0.44, 0.20 * s, w * 0.44, 0, 0, 0, 'plaster');
        gajur(x, y + 0.225 * s, z, 0.24 * s, 7);
    };
    /** A pavilion on four posts: open arches, eave, cupola. */
    const pavilion = (x, y, z, w, h, s) => {
        const o = w / 2 - 0.035;
        for (const i of [-1, 1]) for (const k of [-1, 1]) pillar(x + i * o, y, z + k * o, h, 0.024);
        for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; arch(x + Math.sin(a) * o, y + h * 0.56, z + Math.cos(a) * o, w - 0.12, h * 0.44, a, 0.035); }
        eave(x, y + h, z, w, w, 0.055, 0.075, 4);
        cupola(x, y + h + 0.075, z, w * 0.92, s);
    };
    /** Pierced parapet between two levels. */
    const parapet = (y, w, h) => { for (let f = 0; f < 4; f++) {
        const a = f * Math.PI / 2, n = Math.round(w / 0.14), o = w / 2;
        b.box(LIGHT, Math.sin(a) * o, y + h * 0.84, Math.cos(a) * o, w + 0.05, h * 0.16, 0.055, a, 'plaster').box(STONE, Math.sin(a) * o, y, Math.cos(a) * o, w + 0.03, h * 0.16, 0.05, a, 'plaster').box(DARK, Math.sin(a) * (o - 0.012), y + h * 0.16, Math.cos(a) * (o - 0.012), w, h * 0.68, 0.014, a, 'plaster');
        for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * w; b.box(STONE, Math.sin(a) * o + Math.cos(a) * u, y + h * 0.16, Math.cos(a) * o - Math.sin(a) * u, i % 3 ? 0.022 : 0.05, h * 0.68, 0.04, a, 'plaster'); }
    } };
    /** A gallery: solid shrine inside, a ring of pillars and arches outside. */
    const gallery = (y, w, h, core, n, r) => {
        b.box(DARK, 0, y, 0, core, h, core, 0, 'plaster');
        for (let f = 0; f < 4; f++) {
            const a = f * Math.PI / 2, o = w / 2, c = Math.cos(a), s = Math.sin(a);
            for (let i = 0; i < n; i++) pillar(s * o + c * (i / n - 0.5) * w, y, c * o - s * (i / n - 0.5) * w, h, r);
            for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * w; arch(s * o + c * u, y + h * 0.54, c * o - s * u, w / n - r * 1.7, h * 0.46, a); }
            // carved panels and the door of the shrine behind the pillars
            b.box(0xffffff, s * (core / 2 + 0.012), y + 0.01, c * (core / 2 + 0.012), core * 0.24, h * 0.80, 0.03, a, 'door');
            for (const k of [-1, 1]) for (const e of [0.27, 0.41]) b.box(STONE, s * (core / 2) + c * k * core * e, y + h * 0.10, c * (core / 2) - s * k * core * e, core * 0.10, h * 0.66, 0.03, a, 'plaster');
        }
        for (const i of [-1, 1]) for (const k of [-1, 1]) LAMPS.push([i * (core + w) / 4, y + 0.10, k * (core + w) / 4, 0.9]);
    };
    /* ---- the stepped plinth and its stair ---- */
    tier(0, 3.40, 0.26, 26);
    tier(0.26, 3.02, 0.20, 22);
    tier(0.46, 2.74, 0.16, 20);
    for (let i = 0; i < 6; i++) box(i % 2 ? LIGHT : STONE, 0, 0, 1.36 + (5 - i) * 0.085, 0.50, 0.103 * (i + 1), 0.10);
    for (const k of [-1, 1]) {
        box(DARK, k * 0.42, 0, 1.76, 0.26, 0.07, 0.30);
        box(STONE, k * 0.42, 0.07, 1.76, 0.21, 0.19, 0.25);
        box(LIGHT, k * 0.42, 0.26, 1.76, 0.26, 0.04, 0.30);
        lion(b, k * 0.42, 0.30, 1.755, 0.30);
    }
    /* ---- ground floor: seven bays a side ---- */
    const F0 = 0.62, H0 = 0.56;
    gallery(F0, 2.42, H0, 1.52, 7, 0.036);
    eave(0, F0 + H0, 0, 2.48, 2.48, 0.11, 0.17, 38);
    /* ---- first floor: set back, a pavilion at every corner and in the middle of every side ---- */
    const F1 = F0 + H0 + 0.17;
    box(STONE, 0, F1 - 0.05, 0, 2.44, 0.06, 2.44);
    parapet(F1, 2.40, 0.13);
    gallery(F1, 1.62, 0.52, 1.06, 5, 0.030);
    for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) if (i || k) i && k ? pavilion(i * 0.98, F1, k * 0.98, 0.42, 0.50, 1) : pavilion(i * 0.98, F1, k * 0.98, 0.36, 0.38, 0.82);
    eave(0, F1 + 0.52, 0, 1.68, 1.68, 0.08, 0.13, 26);
    /* ---- second floor ---- */
    const F2 = F1 + 0.65;
    box(STONE, 0, F2 - 0.04, 0, 1.70, 0.05, 1.70);
    parapet(F2, 1.66, 0.10);
    gallery(F2, 1.04, 0.42, 0.72, 3, 0.026);
    for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) if (i || k) i && k ? pavilion(i * 0.665, F2, k * 0.665, 0.33, 0.40, 0.86) : pavilion(i * 0.665, F2, k * 0.665, 0.28, 0.29, 0.70);
    eave(0, F2 + 0.42, 0, 1.10, 1.10, 0.06, 0.11, 18);
    /* ---- the curved tower, four small shrines at its foot ---- */
    const F3 = F2 + 0.53;
    box(DARK, 0, F3, 0, 0.98, 0.07, 0.98);
    for (let f = 0; f < 4; f++) {
        const a = f * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), o = 0.40;
        b.box(STONE, s * o, F3 + 0.07, c * o, 0.30, 0.26, 0.20, a, 'plaster').box(0xffffff, s * (o + 0.105), F3 + 0.08, c * (o + 0.105), 0.14, 0.20, 0.02, a, 'door');
        eave(s * o, F3 + 0.33, c * o, 0.30, 0.30, 0.04, 0.07, 6);
        cupola(s * o, F3 + 0.40, c * o, 0.29, 0.92);
        for (const k of [-1, 1]) lion(b, s * 0.46 + c * k * 0.36, F3 + 0.07, c * 0.46 - s * k * 0.36, 0.13, a);
    }
    tower(b, F3 + 0.07, 1.22, 0.36);
    const T = F3 + 1.29;
    b.add(lathe([[1.0, 0], [1.22, 0.10], [1.22, 0.22], [1.0, 0.30], [1.30, 0.44], [1.36, 0.52], [1.02, 0.62], [0.98, 0.80], [0.72, 1]], 24), STONE, 0, T - 0.02, 0, 0.205, 0.20, 0.205, 0, 0, 0, 'plaster');
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.box(LIGHT, Math.sin(a) * 0.265, T + 0.05, Math.cos(a) * 0.265, 0.035, 0.06, 0.08, a, 'plaster').ball(STONE, Math.sin(a) * 0.30, T + 0.125, Math.cos(a) * 0.30, 0.022, 0.030, 0.022, 0, 6); }
    b.add(ribbed(lathe([[0.7, 0], [1.1, 0.2], [1.2, 0.5], [1.1, 0.8], [0.7, 1]], 32), 16, 0.12), STONE, 0, T + 0.17, 0, 0.165, 0.09, 0.165, 0, 0, 0, 'plaster');
    g.add(ribbed(lathe([[0.7, 0], [1.05, 0.2], [1.18, 0.5], [1.05, 0.8], [0.6, 1]], 32), 16, 0.10), GOLD, 0, T + 0.255, 0, 0.135, 0.07, 0.135, 0, 0, 0, 'plaster');
    gajur(0, T + 0.32, 0, 0.44, 18);
    g.cyl(GOLD, -0.13, T + 0.10, -0.05, 0.007, 0.66, 0.006, 6).ball(GOLD, -0.13, T + 0.79, -0.05, 0.030, 0.042, 0.012, 0, 8);
    g.quad(GOLD, [-0.13, T + 0.60, -0.05], [-0.13, T + 0.60, -0.05], [-0.13, T + 0.71, -0.05], [-0.30, T + 0.66, -0.02]);
    /* ---- Garuda kneels on his column, facing the god he carries ---- */
    const Z = 2.74;
    box(STONE, 0, 0, Z, 0.36, 0.06, 0.36);
    box(LIGHT, 0, 0.06, Z, 0.25, 0.07, 0.25);
    b.add(lathe([[1, 0], [1, 0.62], [0.92, 0.64], [0.92, 1]], 8, true), STONE, 0, 0.13, Z, 0.082, 1.62, 0.082, 0, Math.PI / 8, 0, 'plaster');
    b.add(ribbed(lathe([[0.8, 0], [1.35, 0.20], [1.60, 0.34], [1.2, 0.44], [1.3, 0.56], [1.75, 0.74], [1.75, 0.88], [1.2, 1]], 24), 12, 0.07), STONE, 0, 1.75, Z, 0.085, 0.23, 0.085, 0, 0, 0, 'plaster');
    garuda(g, 0, 1.98, Z);
    for (const k of [-1, 1]) LAMPS.push([k * 0.5, 0.75, 1.42, 0.55]);
    return b;
}
/** The ribbed, bulging tower: a square with stepped faces, narrowing in a curve, laid in courses. */
function tower(b, y, h, half) {
    const F = [[-1, 0.80], [-0.80, 0.80], [-0.80, 0.90], [-0.46, 0.90], [-0.46, 1.0], [0.46, 1.0], [0.46, 0.90], [0.80, 0.90], [0.80, 0.80]], ring = [];
    for (let f = 0; f < 4; f++) { const c = Math.cos(f * Math.PI / 2), s = Math.sin(f * Math.PI / 2); for (const [u, v] of F.slice(1)) ring.push([c * u + s * v, -s * u + c * v]); }
    const N = 15, r = (t) => half * (1 - 0.10 * t - 0.36 * t ** 2.6), n = ring.length;
    for (let j = 0; j < N; j++) for (const [t0, t1, inset, c] of [[j / N, (j + 0.92) / N, 0, 0], [(j + 0.92) / N, (j + 1) / N, 0.006, 0x5a4d40]]) for (let i = 0; i < n; i++) {
        const p = ring[i], q = ring[(i + 1) % n], P = (e, t) => { const k = r(t) - inset; return [e[0] * k, y + t * h, e[1] * k]; };
        b.quad(c || [0x8d7b65, 0x7d6d59, 0x97856f, 0x857460][(i * 7 + j * 5 + (i * j) % 3) % 4], P(p, t0), P(q, t0), P(q, t1), P(p, t1), 'plaster');
    }
    b.box(0x70614f, 0, y + h - 0.01, 0, r(1) * 1.8, 0.03, r(1) * 1.8, 0, 'plaster');
}
/** A seated guardian lion. */
function lion(b, x, y, z, s, a = 0) {
    if (s < 0.2) { b.ball(0x927f69, x, y + s * 0.45, z, s * 0.24, s * 0.45, s * 0.26, a, 6).ball(0x927f69, x + Math.sin(a) * s * 0.16, y + s * 0.92, z + Math.cos(a) * s * 0.16, s * 0.19, s * 0.2, s * 0.22, a, 6); return; }
    const c = Math.cos(a), n = Math.sin(a), P = (u, v, w) => [x + (c * u + n * w) * s, y + v * s, z + (c * w - n * u) * s], C = 0x927f69;
    const e = (u, v, w, rx, ry, rz, seg = 8) => b.ball(C, ...P(u, v, w), rx * s, ry * s, rz * s, a, seg);
    e(0, 0.24, -0.12, 0.24, 0.26, 0.30); e(0, 0.50, 0.04, 0.21, 0.34, 0.20, 10); e(0, 0.74, 0.04, 0.26, 0.24, 0.20, 10); e(0, 0.90, 0.10, 0.19, 0.18, 0.18, 10); e(0, 0.84, 0.26, 0.11, 0.09, 0.09); e(0, 1.04, 0.02, 0.09, 0.10, 0.08, 6);
    for (const k of [-1, 1]) { e(k * 0.13, 0.22, 0.20, 0.065, 0.24, 0.07, 7); e(k * 0.13, 0.04, 0.27, 0.075, 0.05, 0.10, 6); e(k * 0.22, 0.14, -0.05, 0.09, 0.15, 0.20, 7); e(k * 0.15, 1.03, 0.08, 0.05, 0.06, 0.03, 6); }
}
function garuda(g, x, y, z) {
    const e = (u, v, w, rx, ry, rz, seg = 10) => g.ball(GOLD, x + u, y + v, z - w, rx, ry, rz, 0, seg);
    e(0, 0.05, 0, 0.085, 0.05, 0.10); e(0, 0.15, 0, 0.058, 0.09, 0.048); e(0, 0.27, 0.008, 0.040, 0.046, 0.040); e(0, 0.262, 0.05, 0.010, 0.012, 0.022, 6);
    g.cyl(GOLD, x, y + 0.295, z, 0.036, 0.055, 0.008, 8);
    for (const k of [-1, 1]) {
        e(k * 0.055, 0.17, 0.03, 0.018, 0.045, 0.018, 7); e(k * 0.028, 0.165, 0.062, 0.028, 0.013, 0.013, 7); e(k * 0.05, 0.035, 0.07, 0.026, 0.028, 0.055, 7);
        for (let i = 0; i < 5; i++) { const w = i / 4, X = x + k * (0.045 + w * 0.085), top = y + 0.24 - w * 0.035, low = y + 0.05 + w * 0.030; g.quad(i % 2 ? 0xe0a030 : GOLD, [X, low, z + 0.045 + w * 0.02], [X + k * 0.032, low + 0.012, z + 0.045 + w * 0.02], [X + k * 0.024, top, z + 0.022], [X, top + 0.01, z + 0.022]); }
    }
}
let THREE = null, CUBE = null;
export const use = (t) => { THREE = t; };
function shapes() { return { CUBE: (CUBE ??= new THREE.BoxGeometry(1, 1, 1).toNonIndexed()), lathe }; }
const kept = new Map();
/** A turned shape from [radius, height] pairs; `flat` keeps hard facets. */
function lathe(P, seg, flat = false) {
    const key = JSON.stringify([P, seg, flat]);
    if (!kept.has(key)) { let q = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1])), seg).toNonIndexed(); if (flat || seg <= 8) { q.deleteAttribute('normal'); q.computeVertexNormals(); } kept.set(key, q); }
    return kept.get(key);
}
/** Presses ribs into a turned shape. */
function ribbed(q, n, k) { const c = q.clone(), p = c.attributes.position, m = c.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), f = 1 - k * (0.5 - 0.5 * Math.cos(a * n)), t = 0.5 * k * n * Math.sin(a * n); p.setX(i, x * f); p.setZ(i, z * f); m.setX(i, m.getX(i) + Math.cos(a) * t); m.setZ(i, m.getZ(i) - Math.sin(a) * t); } return c; }
