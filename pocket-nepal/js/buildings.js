// Everything people built: squares, stupa, village, lakeside, base camp, airstrip.
import * as THREE from 'three';
import { Bag, Track, rng, smooth } from './kit.js';
const BRICK = 0xffffff, WOOD = 0x6a4024, GOLD = 0xf2b83c, STONE = 0xc9c0b0, WHITE = 0xfaf6ee;
import { corridors } from './routes.js';
export const POLES = [[-8.4, 26.4, 7.4, 1.8]];
/** Durbar Square's houses: x, z, turn, width, floors. */
export const HOUSES = [[-19.3, 16.4, 1.5, 2.4, 2], [-16.3, 8.7, 0.05, 2.4, 3], [-12.9, 8.7, 0.0, 2.8, 3], [-6.9, 11.9, -0.15, 2.6, 2], [-2.9, 13.0, -0.8, 2.6, 4], [-1.2, 16.7, -1.45, 2.5, 3], [-2.75, 22.65, -1.75, 2.8, 3], [-2.8, 23.6, -2.1, 2.5, 2], [-25.4, 18.4, 1.55, 2.6, 3], [-25.6, 22.0, 1.55, 2.6, 2]];
let ground = () => 0;
/** A stone footing down to the lowest ground under a building, so that nothing hangs in the air on a slope. */
export function footing(b, x, z, y, ry, w, d) { let lo = 1e9; const c = Math.cos(ry), s = Math.sin(ry); for (const i of [-0.5, -0.25, 0, 0.25, 0.5])
    for (const k of [-0.5, -0.25, 0, 0.25, 0.5])
        lo = Math.min(lo, ground(x + c * i * w + s * k * d, z - s * i * w + c * k * d)); if (lo < y - 0.02) {
    b.at(x, y, z, ry);
    b.box(0xa79c8a, 0, lo - y - 0.25, 0, w, y - lo + 0.27, d, 0, 'stone');
} }
/** Plots that the terrain keeps level: x, z, turn, width, depth, and the height if it is fixed. Read by tools/bake.py. */
export const PLOTS = [];
const plot = (x, z, ry, w, d, y = -99) => { PLOTS.push([x, z, ry, w, d, y]); };
/** The footbridge deck and the cable-car line, shared by the fixed structures and by what travels on them. */
export const span = () => Array.from({ length: 61 }, (_, i) => { const t = i / 60; return [-9.4 + 27.8 * t, 9.62 - Math.sin(t * Math.PI) * 1.75, 0.3]; });
export function cableLine(y) {
    const A = [-26.4, y(-26.4, 11.6) + 2.7, 11.6], Z = [-44.4, y(-44.4, -3.2) + 1.9, -3.2], tw = [0.385, 0.66].map(t => { const x = A[0] + (Z[0] - A[0]) * t, z = A[2] + (Z[2] - A[2]) * t; return [x, y(x, z) + 4.2, z]; });
    return { A, Z, tw, a: Math.atan2(Z[0] - A[0], Z[2] - A[2]) };
}
/** A many-roofed Newar temple on a stepped plinth. */
export function pagoda(b, g, L, x, z, y, ry, tiers, w, steps, s = 1) {
    const W = w + 1.5 + steps * 1.05;
    footing(b, x, z, y, ry, W * s, W * s);
    b.at(x, y, z, ry, s);
    g.at(x, y, z, ry, s);
    let h = 0;
    for (let i = 0; i < steps; i++) {
        const q = W - i * 1.05;
        b.box(BRICK, 0, h, 0, q, 0.5, q, 0, 'brick').box(STONE, 0, h + 0.5, 0, q + 0.1, 0.09, q + 0.1);
        h += 0.59;
    }
    if (steps > 2) {
        const n = steps * 3, d = W / 2;
        for (let i = 0; i < n; i++)
            b.box(STONE, 0, i * h / n, d - (i + 0.5) * (steps * 0.525 / n) + 0.55 - i * 0.0, 1.25, h / n, 0.62 + (n - i) * 0.02);
        for (let i = 0; i < steps; i++)
            for (const k of [-1, 1]) {
                const Y = (i + 1) * 0.59, Z = d - i * 0.525 - 0.2;
                b.box(STONE, k * 0.98, Y, Z, 0.34, 0.16, 0.34).box(0xb9ad98, k * 0.98, Y + 0.16, Z, 0.2, 0.3, 0.2).ball(0xb9ad98, k * 0.98, Y + 0.56, Z, 0.12, 0.13, 0.12);
            }
    }
    let q = w;
    const H = [1.5, 0.95, 0.85, 0.75, 0.65];
    for (let i = 0; i < tiers; i++) {
        const bh = H[i] * (tiers < 3 ? 1.05 : 1), over = q * (1.95 - i * 0.02) + 0.5, rh = 0.78 + q * 0.15;
        b.box(BRICK, 0, h, 0, q, bh + 0.35, q, 0, 'brick');
        for (let f = 0; f < 4; f++) {
            const a = f * Math.PI / 2, c = Math.cos(a), s2 = Math.sin(a), o = q / 2 + 0.03;
            if (i === 0) {
                b.box(0xffffff, s2 * o, h, c * o, q * 0.36, bh * 0.86, 0.06, a, 'door');
                if (q > 2)
                    for (const k of [-1, 1])
                        b.box(0xffffff, s2 * o + c * k * q * 0.33, h + 0.35, c * o - s2 * k * q * 0.33, q * 0.2, bh * 0.5, 0.05, a, 'window');
            }
            else
                b.box(0xffffff, s2 * o, h + bh * 0.26, c * o, q * 0.42, bh * 0.6, 0.05, a, 'window');
            const n = Math.max(3, Math.round(q * 1.5));
            for (let k = 0; k <= n; k++) {
                const t = (k / n - 0.5) * q;
                b.box(k % 2 ? 0xa3542b : 0x3f7a4c, s2 * (o + over * 0.1) + c * t, h + bh * 0.62, c * (o + over * 0.1) - s2 * t, 0.07, bh * 0.75, 0.07, a, 'plain', 0, 0);
            }
        }
        b.box(WOOD, 0, h + bh, 0, q * 1.2, 0.09, q * 1.2, 0, 'carved');
        b.hip(0xffffff, h + bh + 0.05, over, over, rh, (q * 0.72) / over, 'clay', 0.05, i === tiers - 1 ? GOLD : 0xc98a3a);
        if (i === tiers - 1) {
            const Y = h + bh + rh;
            b.hip(0xffffff, Y - 0.02, q * 0.74, q * 0.74, 0.4, 0.12, 'clay', 0);
            g.cyl(GOLD, 0, Y + 0.3, 0, 0.2, 0.12).ball(GOLD, 0, Y + 0.55, 0, 0.17, 0.2, 0.17).cyl(GOLD, 0, Y + 0.7, 0, 0.07, 0.42, 0.01);
        }
        L.push([x, y + (h + bh * 0.5) * s, z]);
        h += bh + rh * 0.62;
        q *= 0.79;
    }
    return h;
}
/** Brick town house with carved windows and a tiled roof. */
function townhouse(b, x, y, z, ry, w, d, fl, R, shop = true) {
    footing(b, x, z, y - 0.4, ry, w + 0.14, d + 0.14);
    b.at(x, y, z, ry);
    const h = 1.02, tone = [0xffffff, 0xffe6d8, 0xf0d6c8, 0xfff0dc][(R() * 4) | 0];
    b.box(0x8d8578, 0, -0.5, 0, w + 0.14, 0.62, d + 0.14, 0, 'stone');
    for (let i = 0; i < fl; i++) {
        b.box(tone, 0, 0.1 + i * h, 0, w, h, d, 0, 'brick');
        b.box(WOOD, 0, 0.1 + (i + 1) * h - 0.05, 0, w + 0.1, 0.08, d + 0.1, 0, 'carved');
    }
    for (const k of [1, -1])
        for (let i = 0; i < fl; i++) {
            const n = Math.max(2, Math.round(w / 0.95));
            if (i === 0 && k === 1 && shop) {
                b.box(0xffffff, 0, 0.12, d / 2 + 0.03, w * 0.92, h * 0.86, 0.06, 0, 'shop');
                continue;
            }
            for (let j = 0; j < n; j++)
                b.box(0xffffff, (j + 0.5 - n / 2) * w / n, 0.1 + i * h + 0.2, (d / 2 + 0.03) * k, 0.52, 0.62, 0.07, k < 0 ? Math.PI : 0, 'window');
        }
    for (const k of [1, -1])
        for (let i = 1; i < fl; i++)
            b.box(0xffffff, (w / 2 + 0.02) * k, 0.1 + i * h + 0.2, 0, 0.5, 0.6, 0.06, k * Math.PI / 2, 'window');
    const H = 0.1 + fl * h;
    b.gable(0xffffff, H, w + 0.75, d + 0.95, 0.95, 'clay', 0xb0563c);
    if (shop && R() < 0.75) {
        const c = [0xd8442e, 0x2e7fb8, 0xf0b22e, 0x2f9a5c][(R() * 4) | 0];
        for (let i = 0; i < 6; i++)
            b.quad(i % 2 ? c : 0xfff6e4, [(i / 6 - 0.5) * w * 0.9, 0.78, d / 2 + 0.85], [((i + 1) / 6 - 0.5) * w * 0.9, 0.78, d / 2 + 0.85], [((i + 1) / 6 - 0.5) * w * 0.9, 1.08, d / 2 + 0.06], [(i / 6 - 0.5) * w * 0.9, 1.08, d / 2 + 0.06]);
    }
    if (R() < 0.4)
        b.box(0xdfe4e8, w * 0.2, H + 0.75, 0, 0.32, 0.4, 0.32);
}
export const umbrella = (b, x, y, z, c) => { b.at(x, y, z); b.cyl(0x7a5a3a, 0, 0, 0, 0.025, 1.05).cyl(c, 0, 0.92, 0, 0.62, 0.24, 0.02, 8); };
const stall = (b, x, y, z, ry, R) => { b.at(x, y, z, ry); b.box(0x8a5b36, 0, 0, 0, 0.9, 0.36, 0.5); for (let i = 0; i < 10; i++)
    b.ball([0xe5532e, 0xf2b52e, 0x5da83c, 0xc92f3f, 0xf08c2e][(R() * 5) | 0], (R() - 0.5) * 0.75, 0.42, (R() - 0.5) * 0.36, 0.075, 0.075, 0.075, 0, 6); };
export function stupa(t, x, z, y, s, poles = 10) {
    const b = t.solid.at(x, y, z, 0, s), g = t.metal.at(x, y, z, 0, s);
    let h = 0;
    for (const [w, k] of [[14.4, 0.62], [11.8, 0.6], [9.4, 0.55]]) {
        for (const [a, c] of [[w, w * 0.62], [w * 0.62, w], [w * 0.82, w * 0.82]])
            b.box(WHITE, 0, h, 0, a, k, c).box(0xf0d9a4, 0, h + k, 0, a + 0.12, 0.08, c + 0.12);
        h += k + 0.06;
    }
    for (let i = 0; i < 44; i++) {
        const a = i / 44 * 6.283;
        b.box(0xc9552e, Math.sin(a) * 4.55, h - 0.02, Math.cos(a) * 4.55, 0.36, 0.42, 0.12, a);
        g.cyl(GOLD, Math.sin(a) * 4.64, h + 0.03, Math.cos(a) * 4.64, 0.085, 0.3, 0.085, 6);
    }
    b.cyl(WHITE, 0, h, 0, 4.45, 0.55, 4.4, 40);
    b.add(dome(), WHITE, 0, h + 0.5, 0, 4.3, 3.35, 4.3, 0, 0, 0, 'plaster', 1, 4.3);
    for (let i = 0; i < 0; i++) {
        const a = i / 16 * 6.283;
        for (let k = 0; k < 5; k++) {
            const p = 0.95 - k * 0.055, r = Math.cos(1.5708 - p * 1.35) * 0;
            void r;
            const e = 0.98 - k * 0.12;
            b.ball(0xe9a52c, Math.sin(a) * 4.33 * Math.cos(e), h + 0.5 + 3.37 * Math.sin(e), Math.cos(a) * 4.33 * Math.cos(e), 0.30 - k * 0.035, 0.05, 0.30 - k * 0.035, 0, 8);
        }
    }
    for (const [p, c] of [[0.42, 0xe9a52c], [0.5, 0xd9822c]])
        for (let i = 0; i < 48; i++) {
            const a = i / 48 * 6.283, q = p + 0.05 * Math.abs(Math.sin(i * Math.PI / 6));
            b.ball(c, Math.sin(a) * 4.31 * Math.cos(q), h + 0.5 + 3.36 * Math.sin(q), Math.cos(a) * 4.31 * Math.cos(q), 0.27, 0.045, 0.05, a, 6);
        }
    h += 3.78;
    b.box(0xffffff, 0, h, 0, 1.75, 1.5, 1.75, 0, 'eyes');
    g.box(GOLD, 0, h + 1.5, 0, 2.1, 0.14, 2.1);
    h += 1.64;
    for (let i = 0; i < 13; i++) {
        const w = 1.6 - i * 0.105;
        g.box(i % 2 ? 0xe0a030 : GOLD, 0, h, 0, w, 0.165, w);
        h += 0.165;
    }
    g.cyl(GOLD, 0, h, 0, 0.1, 0.35).cyl(GOLD, 0, h + 0.3, 0, 0.72, 0.1, 0.6, 14).cyl(0xc8442c, 0, h + 0.12, 0, 0.62, 0.2, 0.66, 14).ball(GOLD, 0, h + 0.56, 0, 0.17).cyl(GOLD, 0, h + 0.65, 0, 0.08, 0.5, 0.01);
    for (let i = 0; i < poles; i++) {
        const a = (i + 0.5) / poles * 6.283, r = 7.6 * s;
        t.flags.push({ a: [x, y + (h + 0.2) * s, z], b: [x + Math.sin(a) * r, y + 1.35 * s, z + Math.cos(a) * r], sag: 0.8 });
    }
}
let DOME = null;
const dome = () => (DOME ??= new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed());
export function buildTown(I) {
    const t = { solid: new Bag(), metal: new Bag(), flags: [], lamps: [], smoke: [] }, b = t.solid, g = t.metal, R = rng(42), Y = (x, z) => I.y(x, z);
    ground = Y;
    /* ---- Durbar Square ---- */
    const q = 2.2;
    pagoda(b, g, t.lamps, -13.3, 15.1, q, 0.05, 5, 2.7, 5, 0.8);
    pagoda(b, g, t.lamps, -17.0, 23.2, q, 0.2, 3, 1.5, 3, 0.72);
    b.at(-9.6, q, 21.6, 0.2);
    for (let i = 0; i < 3; i++)
        b.box(0xb7aa9a, 0, i * 0.32, 0, 3.4 - i * 0.55, 0.32, 3.4 - i * 0.55, 0, 'stone'); // stone shikhara temple
    for (let f = 0; f < 4; f++)
        for (const k of [-1, 1]) {
            const a = f * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
            b.cyl(0xc2b39f, s * 0.95 + c * k * 0.45, 0.96, c * 0.95 - s * k * 0.45, 0.07, 0.8, 0.07, 6).box(0xb7a48f, s * 0.95, 1.76, c * 0.95, 1.15, 0.1, 0.36, a).cyl(0xb7a48f, s * 0.95, 1.86, c * 0.95, 0.26, 0.5, 0.02, 6);
        }
    b.box(0xb7a48f, 0, 0.96, 0, 1.35, 1.1, 1.35, 0, 'stone');
    for (let i = 0; i < 9; i++) {
        const w = 1.3 * (1 - (i / 9) ** 1.9 * 0.86);
        b.box(i % 2 ? 0xc4b29b : 0xae9c87, 0, 2.06 + i * 0.28, 0, w, 0.28, w).box(0xae9c87, 0, 2.06 + i * 0.28, 0, w * 0.6, 0.26, w * 1.14).box(0xae9c87, 0, 2.06 + i * 0.28, 0, w * 1.14, 0.26, w * 0.6);
    }
    g.at(-9.6, q, 21.6);
    g.ball(GOLD, 0, 4.72, 0, 0.14, 0.18, 0.14).cyl(GOLD, 0, 4.85, 0, 0.05, 0.35, 0.01);
    b.at(-12.9, q, 21.4);
    g.at(-12.9, q, 21.4);
    b.box(STONE, 0, 0, 0, 0.9, 0.25, 0.9).cyl(0xa99d8b, 0, 0.25, 0, 0.17, 3.1, 0.14, 8);
    g.ball(GOLD, 0, 3.4, 0, 0.42, 0.1, 0.42).box(GOLD, 0, 3.45, 0, 0.26, 0.42, 0.24).ball(GOLD, 0, 4, 0, 0.13).add(new THREE.ConeGeometry(0.4, 0.5, 8).toNonIndexed(), GOLD, 0, 4.32, 0, 1, -0.35, 1); // king on a pillar
    b.at(-12.6, q, 26.4, 0.1);
    b.box(STONE, 0, 0, 0, 1.5, 0.35, 1.2);
    for (const k of [-1, 1])
        b.box(0x8d7f6c, k * 0.55, 0.35, 0, 0.16, 1.5, 0.2);
    b.box(WOOD, 0, 1.75, 0, 1.5, 0.14, 0.4, 0, 'carved');
    b.hip(0xffffff, 1.85, 2.1, 1.1, 0.5, 0.1, 'clay', 0.05);
    g.at(-12.6, q, 26.4, 0.1);
    g.cyl(0xb98a35, 0, 0.8, 0, 0.42, 0.72, 0.24, 14).ball(0xb98a35, 0, 1.55, 0, 0.22, 0.14, 0.22); // great bell
    HOUSES.forEach(([x, z, a, w, f], i) => ![4, 5, 7].includes(i) && (plot(x, z, a, w + 0.3, 2.3, 2.3), townhouse(b, x, Math.min(Y(x, z), 2.5), z, a, w, 2.0, f, R, i !== 1 && i !== 6)));
    for (const [x, z, c] of [[-6.3, 25.6, 0xf0b22e], [-5.4, 21.4, 0xe2679a], [-6.0, 23.4, 0x2f9a5c]]) {
        umbrella(b, x, q, z, c);
        stall(b, x, q, z, R() * 3, R);
    }
    /* ---- Great stupa ---- */
    stupa(t, -37, 19, 2.5, 0.86);
    for (let i = 0; i < 9; i++) {
        if (i === 3)
            continue;
        const a = 2.02 + i * 0.32 + (i > 4 ? 0.05 : 0), x0 = Math.sin(a), r = 9.45 + Math.max(0, Math.abs(x0) - 0.5) * 1.6, x = -37 + x0 * r, z = 19 + Math.cos(a) * r;
        if (Math.hypot(x / 60, z / 43) > 0.9)
            continue;
        plot(x, z, a + Math.PI, 2.75, 1.9, 2.55);
        gompa(b, x, Math.min(Y(x, z), 3.4), z, a + Math.PI, 2.35, 1.5, 2 + (i % 2), [0xffffff, 0xffe2a8, 0xffd0c0, 0xcfe6f2, 0xffffff][i % 5]);
    }
    for (const a of [0.35, -0.35]) {
        b.at(-37 + Math.sin(a) * 9, 2.5, 19 + Math.cos(a) * 9);
        b.box(WHITE, 0, 0, 0, 0.9, 0.5, 0.9).ball(WHITE, 0, 0.7, 0, 0.4, 0.42, 0.4).box(GOLD, 0, 1.02, 0, 0.26, 0.2, 0.26).cyl(GOLD, 0, 1.2, 0, 0.12, 0.45, 0.01, 6);
    }
    /* ---- Hill village and Manakamana ---- */
    const VIL = [[-39.1, -7.3, 0.6, 2.0], [-35.7, -8.6, 0.1, 2.1], [-32.3, -8.3, -0.15, 1.9], [-29.7, -6.6, -0.45, 2.0], [-37.6, -3.2, 1.35, 1.9], [-31.4, 0.4, 0.05, 1.8], [-26.6, -6.0, -0.2, 1.7], [-24.0, 5.4, 0.2, 1.6], [-29.6, 5.6, 0.1, 1.5], [-46.0, -0.5, -0.6, 1.7], [-19.4, 0.4, 0.3, 1.7]];
    for (const [x, z, a, w] of VIL)
        cottage(b, t, x, Y(x, z), z, a, w, R);
    for (const [x, z] of [[-33.7, -4.35], [-35.5, -4.5]]) {
        b.at(x, Y(x, z), z);
        b.cyl(0xb7ad9c, 0, -0.2, 0, 0.9, 0.52, 0.86, 12, 'stone');
    } // chautari
    for (const [x, z] of [[-36.9, -5.4], [-30.6, -3.75], [-39.2, -1.6]]) {
        b.at(x, Y(x, z), z);
        b.cyl(0x7a5a3a, 0, 0, 0, 0.04, 1.5);
        for (let i = 0; i < 5; i++)
            b.cyl(0xe6a92c, 0, 0.35 + i * 0.22, 0, 0.32 - i * 0.03, 0.2, 0.26 - i * 0.03, 8);
    } // maize drying on poles
    pagoda(b, g, t.lamps, -47.4, -7.4, Y(-47.4, -7.4), 0.5, 2, 1.5, 2, 0.72);
    /* ---- Lakeside ---- */
    for (const [x, z, a, c] of [[12.9, 26.9, 1.2, 0xffe2a8], [12.6, 23.6, 1.45, 0xcfe6f2], [13.0, 30.8, 1.0, 0xffd0c0]])
        plot(x, z, a, 2.7, 2.1), gompa(b, x, Y(x, z), z, a, 2.4, 1.8, 2, c, true);
    for (const [x, z, c] of [[15.95, 27.4, 0xe2679a], [16.6, 25.0, 0xf0b22e], [16.9, 30.6, 0x2f9a5c]]) {
        umbrella(b, x, Y(x, z) - 0.04, z, c);
        b.box(0x8a5b36, 0, 0, 0, 0.5, 0.3, 0.5);
    }
    const dock = (x, z, a, n) => { b.at(x, 0, z, a); for (let i = 0; i < n; i++) {
        b.box(i % 2 ? 0xa87b4f : 0x946a42, 0, 0.98, i * 0.34, 1.1, 0.07, 0.3);
        if (i % 3 === 0)
            for (const k of [-1, 1])
                b.cyl(0x6d4c30, k * 0.5, -3.2, i * 0.34, 0.06, 4.5);
    } };
    dock(16.6, 22.8, 1.45, 13);
    dock(17.6, 28.6, 1.1, 10);
    dock(31.0, 22.18, 0, 4);
    {
        const s = { ...t, flags: [] };
        footing(b, 49.6, 6.6, Y(49.6, 6.6) - 0.05, 0, 3.6, 3.6);
        stupa(s, 49.6, 6.6, Y(49.6, 6.6) - 0.1, 0.24, 0);
    } // World Peace Pagoda on its hill
    /* ---- Lukla ---- */
    const F = [[33.7, -8.9, 0.55, 0x3f8f63, 2.4], [32.0, -6.6, 0.9, 0x2d6fae, 2.0], [42.2, -7.7, 0.35, 0x2d6fae, 2.4], [40.6, -9.6, 0.6, 0xb8402e, 1.9]];
    for (const [x, z, a, c, w] of F)
        lodge(b, x, Y(x, z), z, a, w, c);
    plot(35.95, -2.65, 0.59, 1.0, 1.0);
    footing(b, 35.95, -2.65, Y(35.95, -2.65) + 0.05, 0.59, 0.8, 0.8);
    b.at(35.95, Y(35.95, -2.65) + 0.05, -2.65, 0.59);
    b.box(0xf4efe4, 0, 0, 0, 0.8, 2.0, 0.8).box(0x24384a, 0, 2.0, 0, 1.0, 0.5, 1.0).box(0x2d6fae, 0, 2.5, 0, 1.2, 0.12, 1.2); // tower
    /* ---- Everest Base Camp ---- */
    const E = 14.2, T = [0xf2b21e, 0xf0761e, 0xf2c62e, 0xd8402a, 0x2f7fc0];
    const TN = [], WAY = corridors();
    for (let q = 0; q < 900 && TN.length < 15; q++) {
        const a = R() * 6.283, r = 1.5 + Math.sqrt(R()) * 2.2, x = 23.5 + Math.cos(a) * r, z = -8.5 + Math.sin(a) * r, k = 0.38 + R() * 0.16;
        if (Math.abs(Y(x, z) - E) > 0.06 || Math.abs(Y(x + 0.6, z) - E) > 0.2 || Math.abs(Y(x - 0.6, z) - E) > 0.2 || Math.abs(Y(x, z + 0.6) - E) > 0.2 || Math.abs(Y(x, z - 0.6) - E) > 0.2 || WAY.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + k * 2.0) || TN.some(o => Math.hypot(o[0] - x, o[1] - z) < 1.65 * (o[2] + k) + 0.1) || [[-0.95, 0], [0.95, 0], [0, 0.95], [0, -0.95]].some(o => Math.abs(Y(x + o[0], z + o[1]) - E) > 0.12) || Math.hypot(25.5 - x, -7.5 - z) < 1.6 || Math.hypot(23.4 - x, -5.9 - z) < 1.6 || Math.hypot(21.4 - x, -5.8 - z) < 1.5 || Math.hypot(25.4 - x, -5.6 - z) < 1.5 || POLES.some(o => Math.hypot(o[0] - x, o[1] - z) < 0.9))
            continue;
        TN.push([x, z, k]);
        tent(b, x, Y(x, z) - 0.02, z, R() * 6, T[(R() * 5) | 0], k);
    }
    b.at(23.3, E, -8.2);
    for (let i = 0; i < 5; i++)
        b.box(0xb2a99b, 0, i * 0.18, 0, 0.85 - i * 0.1, 0.18, 0.85 - i * 0.1, 0, 'stone');
    b.cyl(0x7a5a3a, 0, 0.9, 0, 0.03, 1.9);
    for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) / 4 * 6.283, x = 23.3 + Math.cos(a) * 3.6, z = -8.2 + Math.sin(a) * 3.4;
        t.flags.push({ a: [23.3, E + 2.7, -8.2], b: [x, Math.max(Y(x, z), E - 0.4) + 0.3, z], sag: 0.35 });
    }
    /* ---- Bridge ends, mani walls, chortens, Chitwan ---- */
    for (const [x, z] of [[-9.6, 0.3], [18.6, 0.3]]) {
        b.at(x, 9.35, z);
        for (const k of [-1, 1])
            b.box(0xb7ad9c, 0, 0, k * 0.62, 0.55, 1.9, 0.4, 0, 'stone');
        b.box(0xb7ad9c, 0, 1.75, 0, 0.55, 0.3, 1.64, 0, 'stone');
    }
    for (const [x, z, s] of [[21.6, -2.2, 0.8], [-13, -1.8, 0.8], [25.4, -5.6, 0.7], [21.4, -5.8, 0.7]]) {
        footing(b, x, z, Y(x, z) - 0.1, 0.3, 1.3 * s, 1.3 * s);
        b.at(x, Y(x, z), z, 0.3, s);
        b.box(WHITE, 0, -0.2, 0, 1.3, 0.55, 1.3).box(WHITE, 0, 0.35, 0, 0.95, 0.25, 0.95).ball(WHITE, 0, 0.85, 0, 0.48, 0.45, 0.48).box(0xffffff, 0, 1.2, 0, 0.34, 0.3, 0.34, 0, 'eyes').cyl(GOLD, 0, 1.5, 0, 0.16, 0.6, 0.01, 8);
    }
    for (const [x, z, a] of [[-25.4, 33.8, 0.6], [-22.8, 36.4, 0.1], [-28.0, 31.4, 0.9]]) {
        const y = Y(x, z);
        footing(b, x, z, y, a, 2.3, 1.4);
        b.at(x, y, z, a);
        b.box(0xd9a878, 0, 0, 0, 2.3, 1.0, 1.4).box(0x6d4426, 0, 0, 0.71, 0.45, 0.75, 0.04);
        for (const k of [-1, 1]) {
            b.ball(0xf6ecd8, k * 0.72, 0.52, 0.71, 0.2, 0.2, 0.02).ball(0xb8402e, k * 0.72, 0.52, 0.73, 0.1, 0.1, 0.02);
        }
        b.gable(0xffffff, 0.95, 3.0, 2.3, 0.95, 'straw', 0xd9a878);
    }
    b.at(6.0 - 8.6, Y(-2.6, 37.2), 37.2, 0.3);
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.cyl(0x7a5636, i * 0.55, 0, k * 0.55, 0.07, 3.0, 0.06, 6);
    b.box(0x8f6740, 0, 2.6, 0, 1.6, 0.1, 1.6);
    for (const k of [-1, 1])
        b.box(0x8f6740, k * 0.76, 2.7, 0, 0.05, 0.4, 1.6).box(0x8f6740, 0, 2.7, k * 0.76, 1.6, 0.4, 0.05);
    b.at(-2.6, Y(-2.6, 37.2) + 2.7, 37.2, 0.3);
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.cyl(0x7a5636, i * 0.6, 0, k * 0.6, 0.04, 1.0);
    b.hip(0xffffff, 1.0, 2.2, 2.2, 0.8, 0.06, 'straw', 0); // watch tower
    // where the road crosses water: a deck that carries the asphalt on, with parapets and piers
    const RP = smooth(I.layout.road, 6), wet = (P, w) => RP.filter(p => P.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < w));
    for (const c of [wet(I.layout.brook, 1.5), wet(I.layout.river, 2.35)]) {
        const roadbridge = () => {
            for (let i = 1; i < c.length; i++) {
                const A = c[i - 1], Z = c[i], dx = Z[0] - A[0], dz = Z[2] - A[2], l = Math.hypot(dx, dz), y = (A[1] + Z[1]) / 2;
                if (l > 1.5)
                    continue;
                b.at((A[0] + Z[0]) / 2, y, (A[2] + Z[2]) / 2, Math.atan2(dx, dz));
                b.box(0x77736f, 0, -0.10, 0, 1.76, 0.11, l + 0.12).box(0xb5aa98, 0, -0.30, 0, 1.95, 0.22, l + 0.12);
                for (const k of [-1, 1])
                    b.box(0xe8e2d4, k * 0.93, -0.08, 0, 0.12, 0.40, l + 0.14);
            }
            for (const p of [c[Math.round(c.length * 0.25)], c[Math.round(c.length * 0.72)]]) {
                b.at(p[0], p[1], p[2], 0);
                b.cyl(0xa99d8b, 0, -1.9, 0, 0.34, 1.65, 0.3, 10, 'stone');
            }
        };
        if (c.length > 1)
            roadbridge();
    }
    /* ---- Footbridge deck, cable-car stations and towers, flag poles, street lamps ---- */
    const T3 = new Track(span()), v = new THREE.Vector3();
    b.at(0, 0, 0);
    for (let i = 0; i <= 116; i++) {
        T3.at(i / 116 * T3.length, v);
        b.box(i % 2 ? 0x9aa0a4 : 0x868c90, v.x, v.y - 0.05, 0.3, 0.2, 0.04, 0.72);
    }
    const cl = cableLine(Y);
    for (const p of cl.tw) {
        b.at(p[0], Y(p[0], p[2]), p[2], cl.a);
        b.cyl(0xb9bdc0, 0, -0.6, 0, 0.12, 5.0, 0.08, 10).box(0x2d6fae, 0, 4.47, 0, 1.3, 0.12, 0.2);
    }
    for (const p of [cl.A, cl.Z]) {
        footing(b, p[0], p[2], p[1] - 1.9, cl.a, 2.2, 2.4);
        b.at(p[0], p[1] - 1.9, p[2], cl.a);
        b.box(0xb7ad9c, 0, -0.8, 0, 2.2, 1.1, 2.4, 0, 'stone').box(0xf4efe4, 0, 0.3, 0, 2.0, 0.5, 2.2).box(0xa8443a, 0, 2.35, 0, 2.5, 0.12, 2.8, 0, 'tin');
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
            b.cyl(0xb9bdc0, i * 0.95, 1, j * 1.05, 0.06, 1.4);
    }
    for (const [x, z, h] of POLES) {
        b.at(x, Y(x, z), z);
        b.cyl(0xe9e4d8, 0, 0, 0, 0.045, h, 0.035, 8).ball(GOLD, 0, h + 0.05, 0, 0.07, 0.07, 0.07, 0, 7);
    }
    const rd = new Track(smooth(I.layout.road, 6));
    for (let s = 3; s < rd.length; s += 5.6) {
        rd.at(s, v);
        if (s < I.layout.paved[0] + 1 || s > I.layout.paved[1] - 1)
            continue;
        const x = v.x, z = v.z;
        rd.at(s + 0.3, v);
        const dx = v.x - x, dz = v.z - z, l = Math.hypot(dx, dz) || 1, px = x + dz / l * 1.12, pz = z - dx / l * 1.12, y = Y(px, pz);
        if (RP.some(p => Math.hypot(p[0] - px, p[2] - pz) < 1.04 || s > rd.length - 5.5) || Math.min(...[I.layout.brook, I.layout.river].map(P => Math.min(...P.map(p => Math.hypot(p[0] - px, p[2] - pz))))) < 2.2)
            continue;
        b.at(px, y, pz, Math.atan2(-dz, dx) + Math.PI / 2);
        b.cyl(0x5c6266, 0, -0.45, 0, 0.026, 2.1, 0.018, 7).box(0x5c6266, 0, 1.6, 0.14, 0.03, 0.03, 0.32).box(0xe8e4d6, 0, 1.57, 0.28, 0.06, 0.03, 0.12);
        t.lamps.push([px - dz / l * 0.28, y + 1.5, pz + dx / l * 0.28]);
    }
    return t;
}
function gompa(b, x, y, z, ry, w, d, fl, tint, cafe = false) {
    footing(b, x, z, y - 0.5, ry, w + 0.1, d + 0.1);
    b.at(x, y, z, ry);
    b.box(0x8d8578, 0, -0.6, 0, w + 0.1, 0.65, d + 0.1, 0, 'stone');
    for (let i = 0; i < fl; i++)
        b.box(tint, 0, i * 1.15, 0, w, 1.15, d, 0, i === 0 && cafe ? 'shop' : 'gompa').box(0x7a1d18, 0, (i + 1) * 1.15 - 0.06, 0, w + 0.12, 0.1, d + 0.12);
    const H = fl * 1.15;
    for (const k of [-1, 1])
        b.box(tint, 0, H, k * (d / 2 - 0.05), w, 0.26, 0.1).box(tint, k * (w / 2 - 0.05), H, 0, 0.1, 0.26, d);
    b.box(0x9a6a48, 0, H, 0, w - 0.2, 0.05, d - 0.2);
    b.cyl(0x22252a, w * 0.26, H, -d * 0.2, 0.2, 0.42, 0.19, 10);
    for (let i = 0; i < 6; i++)
        b.cyl(0xb5562e, -w * 0.42 + i * 0.22, H + 0.05, d * 0.36, 0.06, 0.1, 0.07, 6).ball([0xf08a1c, 0xe0344a, 0x5a9a3a][i % 3], -w * 0.42 + i * 0.22, H + 0.22, d * 0.36, 0.09, 0.09, 0.09, 0, 5);
}
function cottage(b, t, x, y, z, ry, w, R) {
    const d = w * 0.68, hay = R() < 0.6, side = hay ? w * 0.36 : 0;
    plot(x + Math.cos(ry) * side, z - Math.sin(ry) * side, ry, w + 0.7 + side * 2, d + 0.95);
    footing(b, x, z, y - 0.6, ry, w + 0.5, d + 0.7);
    b.at(x, y, z, ry);
    b.box(0x9a9184, 0, -0.7, 0, w + 0.5, 0.78, d + 0.7, 0, 'stone').box(0xffffff, 0, 0.08, 0, w, 1.35, d, 0, 'mud');
    b.gable(0xffffff, 1.4, w + 0.65, d + 0.9, 0.85, 'slate', 0xf3ece0);
    b.box(0x8a5b36, 0, 0.72, d / 2 + 0.22, w * 0.9, 0.05, 0.36);
    for (const k of [-1, 0, 1])
        b.cyl(0x7a5636, k * w * 0.42, 0.08, d / 2 + 0.36, 0.035, 1.35);
    if (hay) {
        b.cyl(0xc9a65a, w * 0.78, 0, -0.2, 0.42, 0.7, 0.36, 9, 'straw').cyl(0xc9a65a, w * 0.78, 0.7, -0.2, 0.46, 0.5, 0.03, 9, 'straw');
    }
    if (R() < 0.55)
        t.smoke.push([x, y + 2.3, z]);
}
function lodge(b, x, y, z, ry, w, roof) { const d = w * 0.62; plot(x, z, ry, w + 0.4, d + 0.5); footing(b, x, z, y - 0.8, ry, w, d); b.at(x, y, z, ry); b.box(0xffffff, 0, -0.9, 0, w, 1.0, d, 0, 'stone').box(0xffffff, 0, 0.1, 0, w, 1.2, d, 0, 'gompa'); b.gable(roof, 1.3, w + 0.35, d + 0.45, 0.62, 'tin', 0xf3ece0); }
function tent(b, x, y, z, ry, c, s) { b.at(x, y, z, ry, s); b.add(half(), c, 0, 0, 0, 1.0, 0.85, 1.25).add(half(), 0x2b2b30, 0, 0.0, 0.62, 0.42, 0.5, 0.72); }
let HALF = null;
const half = () => (HALF ??= new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed());
