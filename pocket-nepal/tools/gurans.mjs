// Lali gurans, Rhododendron arboreum: a gnarled tree whose every twig ends in a rosette of leathery leaves and a truss of crimson bells.
import { rng } from '../js/kit.js';
export const PLACE = { x: -21.4, z: -5.5 };
const TAU = 6.2832, hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), H = 1.72;
/** Where the twigs end: place, the way they point, how big, how much sun. */
export function tips(sun) {
    const R = rng(8), out = [];
    for (let i = 0; i < 84; i++) {
        const t = (i + 0.5) / 84, a = i * 2.39996 + R() * 0.5, el = Math.asin(1 - 1.16 * t), lump = 0.84 + 0.24 * R() + 0.10 * Math.sin(a * 3 + 1), d = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)];
        out.push({ p: [d[0] * 0.80 * lump, 1.02 + d[1] * 0.60 * lump, d[2] * 0.74 * lump], d: [d[0], d[1] * 0.8 + 0.50, d[2]], s: 0.90 + 0.35 * R(), flower: i % 5 !== 3, sun: Math.min(1, Math.max(0.12, 0.62 + 0.75 * (d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2]))), sky: 0.45 + 0.55 * Math.max(0, 0.45 + 0.55 * d[1]), turn: R() * TAU });
    }
    return out;
}
/** Trunk and boughs, built backwards from the twigs so that nothing ends in the air. */
export function wood(b, T) {
    const tube = (P, r0, r1, n) => { for (let i = 0; i < P.length - 1; i++) { const f = (j, k) => { const A = P[Math.max(0, j - 1)], B = P[Math.min(P.length - 1, j + 1)], d = B.map((v, q) => v - A[q]), l = Math.hypot(...d) || 1, t = d.map(v => v / l), s = Math.abs(t[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]; let e = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const m = Math.hypot(...e); e = e.map(v => v / m); const g = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], q = k / n * TAU, u = j / (P.length - 1), r = (r0 + (r1 - r0) * u) * (1 + (n > 5 ? 0.14 * Math.sin(k * 2.4 + j * 1.3) : 0)); return P[j].map((v, w) => v + (e[w] * Math.cos(q) + g[w] * Math.sin(q)) * r); }; for (let k = 0; k < n; k++) b.quad(k % 2 ? 0x7a5a44 : 0x6a4c3a, f(i, k), f(i, k + 1), f(i + 1, k + 1), f(i + 1, k), 'plain'); } };
    const bend = (a, z, n, sag, w) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return a.map((v, k) => v + (z[k] - v) * t + (k === 1 ? sag : w * (k ? 1 : -1)) * Math.sin(t * Math.PI)); });
    const stems = [[[0.03, 0, 0.02], [0.34, 0.66, 0.16]], [[-0.03, 0, -0.01], [-0.32, 0.60, 0.20]], [[0, 0, -0.03], [0.02, 0.76, -0.30]]];
    tube(bend([0, -0.35, 0], [0, 0.20, 0], 3, 0, 0.01), 0.125, 0.085, 9);
    stems.forEach(([a, z], q) => {
        tube(bend([a[0], 0.10, a[2]], z, 6, -0.05, 0.035 * (q - 1)), 0.070, 0.040, 8);
        const mine = T.filter(t => stems.reduce((m, s, i) => Math.hypot(t.p[0] - s[1][0], t.p[2] - s[1][2]) < Math.hypot(t.p[0] - stems[m][1][0], t.p[2] - stems[m][1][2]) ? i : m, 0) === q).sort((m, n) => Math.atan2(m.p[2] - z[2], m.p[0] - z[0]) - Math.atan2(n.p[2] - z[2], n.p[0] - z[0]));
        for (let i = 0; i < mine.length; i += 4) { const G = mine.slice(i, i + 4), c = [0, 1, 2].map(k => G.reduce((n, t) => n + t.p[k], 0) / G.length), fork = c.map((v, k) => z[k] + (v - z[k]) * 0.56); tube(bend(z, fork, 4, -0.03, 0.02), 0.034, 0.020, 6); for (const t of G) tube(bend(fork, t.p, 4, -0.02, 0.012), 0.017, 0.008, 4); }
    });
    // fallen bells on the grass
    const R = rng(5); for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 0.25 + Math.sqrt(R()) * 0.72, s = 0.020 + R() * 0.016; b.ball([0xb8142c, 0xd42a3e, 0x8a1020][i % 3], Math.cos(a) * r, 0.018, Math.sin(a) * r, s, s * 0.45, s * 0.8, a, 5); }
}
/** One twig end in its own frame, y pointing outwards: `place`, `tone` and `ph` (how far it moves; 1 for petals, 0 for leaves). */
export function sprig(flower) {
    const p = [], c = [], k = [], tri = (A, B, C, ca, cb, cc, kind) => { p.push(...A, ...B, ...C); c.push(...ca, ...cb, ...cc); k.push(...[A, B, C].flatMap(v => [Math.min(1, Math.hypot(...v) * 4), kind])); };
    const n = flower ? 9 : 11; // long dark leaves with a pale rib, rust-silver beneath
    for (let i = 0; i < n; i++) {
        const a = i * 2.39996, up = flower ? 0.10 + 0.07 * (i % 3) : 0.85 - i * 0.085, l = 0.150 + 0.022 * (i % 3), w = 0.026, S = 4, at = (t, s) => { const o = 0.010 + l * t * Math.cos(up * (1 - t * 0.6)), y = l * t * Math.sin(up) - 0.050 * t * t, q = w * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.94)) ** 0.8 * s; return [Math.cos(a) * o - Math.sin(a) * q, y + Math.abs(s) * 0.007, Math.sin(a) * o + Math.cos(a) * q]; };
        const top = hex([0x2c4f22, 0x35602a, 0x274619][i % 3]), rib = hex(0x86a35a);
        for (let j = 0; j < S; j++) for (const s of [-1, 1]) { const A = at(j / S, 0), B = at((j + 1) / S, 0), C = at((j + 1) / S, s), D = at(j / S, s); s < 0 ? (tri(A, B, C, rib, rib, top, 0), tri(A, C, D, rib, top, top, 0)) : (tri(A, C, B, rib, top, rib, 0), tri(A, D, C, rib, top, top, 0)); }
    }
    if (flower) for (let i = 0; i < 13; i++) { // bells packed into a dome, each with five rounded lobes
        const t = (i + 0.35) / 13, el = Math.asin(1 - 0.92 * t), a = i * 2.39996 + 0.4, d = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], s = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]; let e = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]]; const m = Math.hypot(...e); e = e.map(v => v / m); const g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
        const O = [0, 0.028, 0], N = 10, ring = (q, r, h) => { const b = q / N * TAU, lobe = q % 2 ? 1 : 0.70; return O.map((v, w) => v + d[w] * (0.026 + h * (q % 2 ? 1 : 0.93)) + (e[w] * Math.cos(b) + g[w] * Math.sin(b)) * r * lobe); }, deep = hex(0x7c0a1c), body = hex(i % 3 ? 0xc4122e : 0xb00e28), lip = hex([0xe8384e, 0xdc2a42, 0xf0506a][i % 3]), throat = hex(0x4a0612), heart = O.map((v, w) => v + d[w] * 0.036);
        for (let q = 0; q < N; q++) { const C = ring(q + 1, 0.024, 0.034), D = ring(q, 0.024, 0.034), E = ring(q + 1, 0.041, 0.054), F = ring(q, 0.041, 0.054); tri(D, E, C, deep, body, deep, 1); tri(D, F, E, deep, body, body, 1); tri(heart, E, F, throat, lip, lip, 1); }
        for (let q = 0; q < 3; q++) { const b = q * 2.1, tip = heart.map((v, w) => v + d[w] * 0.034 + (e[w] * Math.cos(b) + g[w] * Math.sin(b)) * 0.012), w0 = heart.map((v, w) => v + e[w] * 0.0022), cr = hex(0xffe6c8); tri(heart, w0, tip, lip, lip, cr, 1); }
    }
    return { p, c, k, n: p.length / 3 };
}
export { mix };
