// The Lakhe, two dhimay drummers, a cymbal player and Jhyalincha, the boy who teases him.
// Sculpted in metres, standing with arms straight out, facing +z. js/lakhe.js bends them.
const hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), len = Math.hypot, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BONES = 10;
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8], near = (a, b) => PARENT[a] === b || PARENT[b] === a;
const noise = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
/* ---- solid shapes ---- */
const ball = (x, y, z, rx, ry, rz) => (p) => { const a = (p[0] - x) / rx, b = (p[1] - y) / ry, c = (p[2] - z) / rz, k0 = len(a, b, c), k1 = len(a / rx, b / ry, c / rz); return k0 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const limb = (a, b, r1, r2) => { const d = b.map((v, i) => v - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (p) => { const t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L); return len(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) - (r1 + (r2 - r1) * t); }; };
/** Collects corners: place, normal, colour with the shade of its folds, and the bones that carry it. */
class Figure {
    constructor(who) { this.who = who; this.p = []; this.n = []; this.c = []; this.s = []; this.x = []; }
    get count() { return this.p.length / 3; }
    add(p, n, c, ao, a, b = a, w = 0, flow = 0) { const l = len(...n) || 1; this.p.push(...p); this.n.push(...n.map(v => v / l)); this.c.push(...c.map(v => clamp(Math.round(v), 0, 255)), Math.round(255 * (0.18 + 0.48 * clamp(ao)))); this.s.push(this.who * BONES + a, this.who * BONES + b, Math.round(clamp(w) * 255), Math.round(clamp(flow) * 255)); return this.count - 1; }
    /** Joined solids become one skin: each corner of the grid that the surface crosses gives one point. `S` holds [shape, colour, bone]. */
    skin(S, cell, k = 0.03) {
        const dist = (p) => { let d = 1e9; for (const s of S) { const e = s[0](p); const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
        const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const s of S) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], s[3][i]); hi[i] = Math.max(hi[i], s[3][i + 3]); }
        const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 3), O = lo.map(v => v - cell * 1.2), id = (i, j, l) => (l * N[1] + j) * N[0] + i, F = new Float32Array(N[0] * N[1] * N[2]), V = new Int32Array(F.length).fill(-1);
        for (let l = 0; l < N[2]; l++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[id(i, j, l)] = dist([O[0] + i * cell, O[1] + j * cell, O[2] + l * cell]);
        const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
        for (let l = 0; l < N[2] - 1; l++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
            const f = [0, 1, 2, 3, 4, 5, 6, 7].map(q => F[id(i + (q & 1), j + ((q >> 1) & 1), l + (q >> 2))]); if (f.every(v => v > 0) || f.every(v => v <= 0)) continue;
            let q = [0, 0, 0], m = 0; for (const [a, b] of E) if ((f[a] > 0) !== (f[b] > 0)) { const t = f[a] / (f[a] - f[b]); for (let e = 0; e < 3; e++) { const A = (a >> e) & 1, B = (b >> e) & 1; q[e] += A + (B - A) * t; } m++; }
            const p = q.map((v, e) => O[e] + ([i, j, l][e] + v / m) * cell), h = 0.004, n = [0, 1, 2].map(e => { const a = [...p], b = [...p]; a[e] += h; b[e] -= h; return dist(a) - dist(b); }), L = len(...n) || 1, u = n.map(v => v / L);
            const each = S.map(s => [s[0](p), s]).sort((a, b) => a[0] - b[0]), one = each[0][1], two = each.find(e => e[1][2] !== one[2] && near(e[1][2], one[2])), w = two ? 0.5 * clamp(1 - (two[0] - each[0][0]) / 0.07) : 0;
            const ao = clamp((dist(p.map((v, e) => v + u[e] * 0.05)) / 0.05 + dist(p.map((v, e) => v + u[e] * 0.13)) / 0.13) / 2), col = typeof one[1] === 'function' ? one[1](p, u) : hex(one[1]);
            V[id(i, j, l)] = this.add(p, u, col, ao, one[2], two ? two[1][2] : one[2], w);
        }
        const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; flip ? this.x.push(a, c, b, a, d, c) : this.x.push(a, b, c, a, c, d); };
        for (let l = 1; l < N[2] - 1; l++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
            const f = F[id(i, j, l)] > 0;
            if (f !== F[id(i + 1, j, l)] > 0) quad(V[id(i, j - 1, l - 1)], V[id(i, j, l - 1)], V[id(i, j, l)], V[id(i, j - 1, l)], f);
            if (f !== F[id(i, j + 1, l)] > 0) quad(V[id(i - 1, j, l - 1)], V[id(i - 1, j, l)], V[id(i, j, l)], V[id(i, j, l - 1)], f);
            if (f !== F[id(i, j, l + 1)] > 0) quad(V[id(i - 1, j - 1, l)], V[id(i, j - 1, l)], V[id(i, j, l)], V[id(i - 1, j, l)], f);
        }
    }
    /** A sheet of nu by nv corners from a function that gives { p, c, ao, a, b, w, flow }. */
    sheet(nu, nv, f, round = false) {
        const first = this.count, G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(f(i / nu, j / nv));
        const at = (i, j) => G[clamp(j, 0, nv) * (nu + 1) + (round ? (i + nu) % nu : clamp(i, 0, nu))].p;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = G[j * (nu + 1) + i], a = at(i + 1, j).map((v, k) => v - at(i - 1, j)[k]), b = at(i, j + 1).map((v, k) => v - at(i, j - 1)[k]); this.add(q.p, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], q.c, q.ao ?? 1, q.a, q.b ?? q.a, q.w ?? 0, q.flow ?? 0); }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = first + j * (nu + 1) + i; this.x.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    }
    /** A small sphere, or a disc when one radius is thin. */
    bead(x, y, z, rx, ry, rz, c, bone, seg = 6) { const C = hex(c); this.sheet(seg, Math.max(3, seg >> 1), (u, v) => { const a = u * 6.2832, b = v * Math.PI; return { p: [x + Math.sin(a) * Math.sin(b) * rx, y - Math.cos(b) * ry, z + Math.cos(a) * Math.sin(b) * rz], c: C, a: bone, ao: 0.6 + 0.4 * v }; }, true); }
    /** A tapering tube through points. */
    tube(P, r, c, bone, seg = 5, flow = 0) { this.sheet(seg, P.length - 1, (u, v) => { const j = Math.round(v * (P.length - 1)), a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], d = b.map((q, i) => q - a[i]), l = len(...d) || 1, t = d.map(q => q / l), s = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let e = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const m = len(...e); e = e.map(q => q / m); const g = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], q = -u * 6.2832, R = typeof r === 'function' ? r(v) : r; return { p: P[j].map((o, i) => o + (e[i] * Math.cos(q) + g[i] * Math.sin(q)) * R), c: typeof c === 'function' ? c(v, u) : hex(c), a: bone, flow: flow * v, ao: 0.55 + 0.45 * v }; }, true); }
}
const box = (...v) => v, seg = (a, b, r) => [0, 1, 2].map(i => Math.min(a[i], b[i]) - r).concat([0, 1, 2].map(i => Math.max(a[i], b[i]) + r)), L = (a, b, r1, r2, c, bone) => [limb(a, b, r1, r2), c, bone, seg(a, b, Math.max(r1, r2))], B = (x, y, z, rx, ry, rz, c, bone) => [ball(x, y, z, rx, ry, rz), c, bone, box(x - rx, y - ry, z - rz, x + rx, y + ry, z + rz)];
const SKIN = 0x8a5a3c, both = (f) => [1, -1].flatMap(f);
/** Bare or trousered legs and arms, the same bones for everybody. */
const legs = (thigh, shin, foot, r = 1) => both(k => { const q = k > 0 ? 6 : 8; return [L([k * 0.10, 0.90, 0], [k * 0.115, 0.50, 0.01], 0.088 * r, 0.062 * r, thigh, q), L([k * 0.115, 0.48, 0.01], [k * 0.12, 0.10, -0.01], 0.058 * r, 0.040 * r, shin, q + 1), L([k * 0.12, 0.045, -0.035], [k * 0.135, 0.030, 0.13], 0.042, 0.032, foot, q + 1)]; });
const arms = (up, low, hand) => both(k => { const q = k > 0 ? 2 : 4; return [L([k * 0.19, 1.385, 0], [k * 0.45, 1.385, 0], 0.056, 0.044, up, q), L([k * 0.47, 1.385, 0], [k * 0.70, 1.385, 0], 0.043, 0.031, low, q + 1), B(k * 0.765, 1.385, 0.004, 0.066, 0.020, 0.040, hand, q + 1), L([k * 0.735, 1.385, 0.03], [k * 0.785, 1.39, 0.062], 0.014, 0.011, hand, q + 1)]; });
/* ---- the mask: papier-mache, painted ---- */
const RED = hex(0xc8141c), RIM = hex(0x7a0a12), GOLDEN = hex(0xf6a21c), BLACK = hex(0x120c10), WHITE = hex(0xfaf4e8), PINK = hex(0xf08aa0), BLUE = hex(0x1c3f8c), LEMON = hex(0xffe08a);
function paint(x, y) { // x and y run from -1 to 1 over the face, y upwards
    const ax = Math.abs(x); let c = mix(RED, RIM, smooth(0.86, 1, len(x, y * 0.98)) * 0.8);
    const on = (d, col, soft = 0.022) => { c = mix(c, col, 1 - smooth(-soft, soft, d)); }, ell = (cx, cy, rx, ry, px = ax) => (len((px - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry), flame = (cx, cy, rx, ry, n, d) => { const a = Math.atan2((y - cy) / ry, (ax - cx) / rx); return ell(cx, cy, rx * (1 + d * Math.abs(Math.sin(a * n))), ry * (1 + d * Math.abs(Math.sin(a * n)))); };
    on(Math.abs(len(x * 1.06, y * 1.0) - 0.88) - 0.014, LEMON);
    on(flame(0.52, -0.20, 0.20, 0.17, 4, 0.45), GOLDEN); on(ell(0.52, -0.20, 0.10, 0.09), RED);
    on(flame(0, -0.84, 0.18, 0.10, 4, 0.6), GOLDEN);
    const brow = y - (0.42 + 0.20 * smooth(0.08, 0.6, ax) - 0.22 * smooth(0.6, 0.9, ax)); // brows of flame over a dark line
    if (ax > 0.10 && ax < 0.84) { on(Math.max(Math.abs(brow - 0.075) - 0.075 - 0.045 * Math.abs(Math.sin(ax * 26)), 0.10 - ax), GOLDEN); on(Math.abs(brow + 0.018) - 0.026, BLUE); on(Math.abs(brow + 0.055) - 0.012, WHITE); }
    on(ell(0, 0.62, 0.155, 0.185), LEMON); on(ell(0, 0.62, 0.130, 0.160), RED); on(flame(0, 0.62, 0.060, 0.075, 3, 0.55), GOLDEN); on(ell(0, 0.62, 0.032, 0.040), RIM); // the third eye
    const ey = (y - 0.17 - 0.05 * ax) / 0.135, ex = (ax - 0.37) / 0.255, eye = (len(ex, ey) - 1 + 0.16 * Math.abs(ex) ** 3) * 0.135;
    on(eye - 0.040, LEMON); on(eye - 0.022, BLACK); on(eye, WHITE, 0.015); on(ell(0.345, 0.175, 0.092, 0.098), hex(0x8a1a14), 0.012); on(ell(0.345, 0.175, 0.068, 0.074), BLACK, 0.012); on(ell(0.320, 0.205, 0.018, 0.020), WHITE, 0.010);
    on(ell(0, -0.07, 0.105, 0.115), GOLDEN); on(ell(0.05, -0.115, 0.026, 0.020), BLACK, 0.012);
    const m = y + 0.46 - 0.16 * ax * ax; on(len(x / 0.52, m / 0.165) * 0.165 - 0.165, PINK); on(len(x / 0.52, m / 0.165) * 0.165 - 0.172 > 0 ? Math.abs(len(x / 0.52, m / 0.165) * 0.165 - 0.180) - 0.010 : 1, BLACK); on(len(x / 0.40, m / 0.085) * 0.085 - 0.085, BLACK);
    if (ax < 0.33) { on(Math.abs(m - 0.038) - 0.034, WHITE, 0.01); on(Math.abs(m + 0.040) - 0.028, WHITE, 0.01); on(Math.min(Math.abs((ax + 0.035) % 0.075 - 0.0375) - 0.004, 1) + (Math.abs(m) > 0.075 ? 1 : 0), BLACK, 0.006); }
    return c;
}
function mask(f) {
    const Y = 1.655, W = 0.150, H = 0.185, g = (cx, cy, s, x, y) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (s * s));
    const z = (x, y) => { const ax = Math.abs(x), r = Math.min(1, len(x, y)); return 0.055 + 0.125 * Math.sqrt(1 - r * r * 0.94) + 0.030 * g(0.37, 0.17, 0.20, ax, y) + 0.048 * g(0, -0.08, 0.13, ax, y) + 0.020 * g(0.42, 0.52, 0.24, ax, y) + 0.020 * g(0.55, -0.20, 0.22, ax, y) + 0.018 * g(0, -0.80, 0.20, ax, y) + 0.020 * g(0.25, -0.40, 0.22, ax, y) - 0.010 * g(0, -0.46, 0.13, ax, y); };
    f.sheet(46, 54, (u, v) => { let x = u * 2 - 1, y = v * 2 - 1; const r = Math.max(Math.abs(x), Math.abs(y)), l = len(x, y) || 1; x *= r / l; y *= r / l; return { p: [x * W, Y + y * H, z(x, y)], c: paint(x, y), a: 1, ao: 0.72 + 0.28 * smooth(-1, 0.4, y) }; });
    for (const k of [-1, 1]) { // fangs, ears, ear-rings
        f.tube([0, 1, 2, 3, 4].map(i => [k * (0.050 + i * 0.006), Y - 0.080 - i * 0.017, 0.178 + 0.018 * Math.sin(i * 0.8)]), v => 0.0105 * (1 - v * 0.9), 0xfffbea, 1, 6);
        f.bead(k * 0.158, Y + 0.015, 0.045, 0.018, 0.052, 0.030, 0xc8141c, 1, 8); f.bead(k * 0.168, Y - 0.062, 0.055, 0.010, 0.024, 0.024, 0xf2b83c, 1, 8); f.bead(k * 0.176, Y - 0.062, 0.057, 0.006, 0.014, 0.014, 0x1f7a4a, 1, 6);
    }
}
/** Yak-tail hair, dyed red: a rough cap with locks falling over it. */
function mane(f) {
    f.skin([B(0, 1.72, -0.05, 0.165, 0.185, 0.165, 0x8a0e10, 1), B(0, 1.55, -0.13, 0.17, 0.20, 0.10, 0x7a0a0e, 1)], 0.036, 0.06);
    for (let i = 0; i < 150; i++) {
        const a = i * 2.39996, t = (i + 0.5) / 150, el = 1.45 - 1.75 * t, R = noise(i, 1, 2), Q = noise(i, 5, 3); let dx = Math.sin(a) * Math.cos(el), dz = Math.cos(a) * Math.cos(el), dy = Math.sin(el);
        if (dz > 0.40 && dy < 0.62) continue;
        const L = 0.20 + 0.16 * R + 0.10 * Math.max(0, -dz), P = []; for (let k = 0; k < 6; k++) { const s = k / 5, out = 0.13 + L * 0.62 * Math.sin(s * 1.7) * (0.85 + 0.4 * Q); P.push([dx * out + Math.sin(i + s * 5) * 0.018 * s, 1.725 + dy * (0.15 + 0.08 * s) - L * 1.05 * s * s + 0.055 * Math.sin(s * 3.1), -0.055 + dz * out + Math.cos(i * 2 + s * 4) * 0.018 * s]); }
        const c0 = mix(hex(0xa30d10), hex(0xe0261c), R), c1 = mix(c0, hex(0xf04a2c), 0.45 * Q); f.tube(P, v => 0.030 * (1 - v * 0.82) * (0.8 + 0.5 * Q), v => mix(mix(c0, hex(0x5a060a), 0.35 * (1 - v)), c1, v), 1, 4, 0.9);
    }
}
/** Gold brocade with a small woven flower. */
const brocade = (p) => { const u = Math.atan2(p[0], p[2]) * 6, v = p[1] * 15, s = Math.sin(u + Math.floor(v) * 1.57) * Math.sin(v * 3.1416); return mix(hex(0xc98f32), hex(s > 0.35 ? 0xfbe6a4 : s < -0.45 ? 0xa04a22 : 0xdcab4a), 0.85); };
const DYE = [0x2f9a4c, 0xf6f1e4, 0xc82424, 0xf6f1e4, 0x1c9ab0, 0xf08a1c, 0xf6f1e4, 0xf4c02a, 0xc82424, 0x1c9ab0].map(hex);
export function lakhe(who) {
    const f = new Figure(who), gold = (p) => brocade(p);
    f.skin([B(0, 1.02, 0, 0.165, 0.13, 0.125, 0xb01820, 0), B(0, 1.24, 0.005, 0.20, 0.20, 0.140, gold, 0), L([-0.17, 1.37, 0], [0.17, 1.37, 0], 0.085, 0.085, gold, 0), L([0, 1.40, 0], [0, 1.56, 0.01], 0.065, 0.06, 0xf4efe4, 1), ...both(k => [L([k * 0.18, 1.385, 0], [k * 0.31, 1.385, 0], 0.092, 0.080, gold, k > 0 ? 2 : 4)]), ...arms(SKIN, SKIN, SKIN), ...legs(SKIN, SKIN, SKIN)], 0.0225);
    // the pleated skirt, carried half by the hips and half by the thighs
    f.sheet(84, 13, (u, v) => { const a = u * 6.2832, x = Math.sin(a), z = Math.cos(a), r = 0.165 + 0.20 * v ** 0.8 + 0.022 * v * Math.sin(a * 13), side = x > 0 ? 6 : 8, p = [x * r, 1.0 - 0.46 * v, z * r * 0.90]; return { p, c: v > 0.93 ? hex(0xb01820) : v > 0.80 ? hex(0xe8c060) : brocade([x, p[1] * 1.0, z]), a: 0, b: side, w: 0.62 * v * smooth(0.02, 0.35, Math.abs(x)), flow: v * 0.45, ao: 0.62 + 0.38 * Math.sin(a * 13) }; }, true);
    f.sheet(24, 2, (u, v) => { const a = u * 6.2832; return { p: [Math.sin(a) * (0.182 + 0.012 * Math.sin(v * 3.14)), 1.055 - 0.085 * v, Math.cos(a) * (0.148 + 0.012 * Math.sin(v * 3.14))], c: hex(0xc01c26), a: 0 }; }, true);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; f.bead(Math.sin(a) * 0.205, 0.965, Math.cos(a) * 0.172, 0.028, 0.030, 0.028, i % 2 ? 0xc79a3a : 0xe0b850, 0, 7); }
    for (const k of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; f.bead(k * 0.119 + Math.sin(a) * 0.052, 0.135, -0.008 + Math.cos(a) * 0.052, 0.014, 0.016, 0.014, 0xe0b850, k > 0 ? 7 : 9, 5); }
    // marigolds
    for (let i = 0; i < 27; i++) { const t = i / 26 * 2 - 1; f.bead(0.125 * t * (1 + 0.15 * (1 - t * t)), 1.415 - 0.255 * Math.sqrt(1 - t * t * 0.98), 0.085 + 0.078 * Math.sqrt(1 - t * t), 0.021, 0.021, 0.018, i === 13 ? 0xc02a90 : i % 3 ? 0xf5820c : 0xf9a51a, 0, 6); }
    // tie-dyed cloth from wrist to waist, opening like a wing when an arm is raised
    for (const k of [-1, 1]) f.sheet(20, 14, (u, v) => { const s = 0.20 + 0.545 * u, fold = Math.sin(u * 26) * 0.020 * Math.sin(v * 2.6), hip = [k * (0.185 + 0.05 * u), 1.02 - 0.10 * u, -0.03 - 0.05 * u], arm = [k * s, 1.355, -0.018], g = v ** 0.9, belly = Math.sin(v * Math.PI) * u, p = arm.map((q, i) => q + (hip[i] - q) * g); p[0] += k * belly * 0.10; p[1] -= belly * 0.17; p[2] += fold - belly * 0.05; const r = len(p[0] * k - 0.16, p[1] - 1.15) * 13.5; const i = Math.floor(r), e = smooth(0.62, 1, r - i); return { p, c: mix(mix(DYE[i % 10], DYE[(i + 1) % 10], e), hex(0xffffff), 0.05), a: u > 0.49 ? (k > 0 ? 3 : 5) : (k > 0 ? 2 : 4), b: 0, w: g, flow: belly * 0.9, ao: 0.8 + 0.2 * Math.sin(u * 26) }; });
    for (const k of [-1, 1]) f.sheet(4, 8, (u, v) => ({ p: [k * (0.13 + u * 0.075), 1.0 - v * 0.62, -0.11 - 0.07 * v + 0.012 * Math.sin(v * 9)], c: DYE[Math.floor(v * 9.9)], a: 0, flow: v * 0.8 })); // sash ends
    mane(f); mask(f);
    return f;
}
/** Skin, hair, brows and eyes of a plain face. */
const face = (hair) => (p, n) => { const y = p[1] - 1.60, ax = Math.abs(p[0]); if (n[2] < 0.15 && y > -0.03 || y > 0.075) return hex(hair); if (p[2] > 0.05) { if (Math.abs(y - 0.022) < 0.007 && Math.abs(ax - 0.034) < 0.017) return hex(hair); if (len((ax - 0.034) / 0.013, (y - 0.004) / 0.008) < 1) return hex(0x1a1210); if (Math.abs(y + 0.052) < 0.006 && ax < 0.024) return hex(0x7a3a34); } return hex(0x9a6846); };
export function player(who, kind, coat, vest) {
    const f = new Figure(who), cell = 0.031, white = 0xf1ece0, head = [B(0, 1.60, 0.005, 0.078, 0.108, 0.092, face(0x17110f), 1), B(0, 1.590, 0.096, 0.014, 0.024, 0.016, 0x9a6846, 1), ...both(k => [B(k * 0.080, 1.595, 0, 0.012, 0.026, 0.018, 0x9a6846, 1)])];
    f.skin([B(0, 1.02, 0, 0.155, 0.14, 0.115, coat, 0), B(0, 1.24, 0, 0.180, 0.20, 0.120, (p) => hex(Math.abs(p[0]) < 0.045 + 0.10 * (p[1] - 1.12) && p[2] > 0.04 ? coat : vest), 0), L([-0.155, 1.37, 0], [0.155, 1.37, 0], 0.068, 0.068, vest, 0), L([0, 0.98, 0], [0, 0.72, 0], 0.150, 0.165, coat, 0), L([0, 1.40, 0], [0, 1.53, 0.005], 0.052, 0.048, 0x9a6846, 1), ...arms(coat, coat, 0x9a6846), ...legs(white, white, 0x1c1a1c, 1.06)], cell);
    f.skin(head, 0.0165, 0.016);
    // the black Newar cap
    f.sheet(18, 4, (u, v) => { const a = u * 6.2832, r = v > 0.8 ? 0.001 : 1; return { p: [Math.sin(a) * 0.092 * r * (1 - 0.10 * v), 1.655 + Math.min(v, 0.76) / 0.76 * 0.070 + (v > 0.8 ? 0.012 : 0), -0.004 + Math.cos(a) * 0.104 * r * (1 - 0.10 * v)], c: hex(kind === 'boy' ? 0xc8303a : 0x18161a), a: 1 }; }, true);
    if (kind === 'drum') {
        const Y = 0.99, Z = 0.265, R = 0.185, W = 0.235;
        f.sheet(22, 10, (u, v) => { const a = -u * 6.2832, x = v * 2 - 1, r = R * (1 - 0.16 * x * x), zig = Math.abs(((u * 11 + (x + 1) * 1.0) % 1) - 0.5) < 0.075 || Math.abs(((u * 11 - (x + 1) * 1.0 + 20) % 1) - 0.5) < 0.075, e = Math.abs(x); return { p: [x * W, Y + Math.sin(a) * r, Z + Math.cos(a) * r], c: hex(e > 0.93 ? 0x3a2418 : zig ? 0xe8dcbc : 0x8a4a26), a: 0, ao: 0.6 + 0.4 * Math.max(0, Math.sin(a)) }; }, true);
        for (const k of [-1, 1]) f.sheet(18, 3, (u, v) => { const a = k * u * 6.2832, r = R * 0.84 * (1 - v); return { p: [k * (W + 0.004 - 0.004 * v), Y + Math.sin(a) * r, Z + Math.cos(a) * r], c: hex(v > 0.62 ? (k > 0 ? 0x4a3a30 : 0xcbb88e) : 0xe6d8b4), a: 0 }; }, true);
        f.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * 2 - 1; return [t * 0.185, 1.13 + 0.305 * (1 - Math.abs(t) ** 2.4), 0.215 - 0.27 * (1 - t * t) + 0.16 * (1 - Math.abs(t)) * (i > 6 ? 0 : 0)]; }), 0.015, 0xb02028, 0, 5);
        f.tube([0, 1, 2, 3, 4, 5].map(i => [-0.765 - i * 0.045, 1.372 - Math.sin(i * 0.5) * 0.012, 0.012 + (i > 3 ? (i - 3) * 0.02 : 0)]), 0.0085, 0xd8b878, 5, 5); // the cane stick
    }
    if (kind === 'cymbal') for (const k of [-1, 1]) { f.sheet(22, 4, (u, v) => { const a = u * 6.2832, r = 0.128 * (1 - v); return { p: [k * 0.775 + Math.sin(a) * r, 1.385 + Math.cos(a) * r, 0.055 - (v > 0.6 ? 0.026 * (v - 0.6) / 0.4 : 0)], c: hex(v > 0.6 ? 0xc89a34 : v > 0.2 && v < 0.35 ? 0xd8aa40 : 0xf0cc62), a: k > 0 ? 3 : 5 }; }, true); }
    return f;
}
export const troupe = () => [lakhe(0), player(1, 'drum', 0xf1ece0, 0x26262c), player(2, 'drum', 0xf1ece0, 0x5a1c24), player(3, 'cymbal', 0xf1ece0, 0x26262c), player(4, 'boy', 0xf4c23a, 0x2f7fb8)];
