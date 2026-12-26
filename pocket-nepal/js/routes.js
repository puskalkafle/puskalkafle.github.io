// Where everything walks and drives. Shared by the page and by the offline tools, which keep trees, stones and tents off these lines.
import { smooth } from './kit.js';
export const TRAILS = {
    jungle: { p: [[-13.4, 31.4], [-11.4, 33.6], [-10.6, 36.0], [-7.6, 37.4], [-4.6, 37.6]], who: [4, 7, 3, 5], n: 6, v: 0.3, half: 0.2 },
    village: { p: [[-10.6, -0.4], [-12.4, -3.0], [-16.4, -3.0], [-20.6, -2.6], [-24.6, -4.4], [-29.4, -4.6], [-31.6, -5.6], [-35.4, -6.2]], who: [0, 2, 5, 1, 2], n: 13, v: 0.32, half: 0.2 },
    camp: { p: [[20.6, -0.9], [18.6, -2.3], [16.9, -4.3], [17.9, -6.3], [19.6, -7.3], [21.0, -7.8]], who: [0, 1, 2, 2], n: 5, v: 0.2, half: 0.42 },
    temple: { p: [[-35.8, -1.15], [-37.0, -0.6], [-38.8, -0.2], [-40.7, -0.9], [-41.9, -3.1], [-42.8, -5.2], [-44.6, -5.7]], who: [4, 3, 5], n: 9, v: 0.28, half: 0.2 },
    lakeside: { p: [[15.3, 29.2], [15.1, 26.6], [14.8, 23.4], [15.2, 20.2], [16.2, 17.6]], who: [0, 1, 7, 4], n: 9, v: 0.28, half: 0.2 },
    lukla: { p: [[33.9, -4.7], [34.1, -5.6], [34.3, -6.6], [35.6, -8.3], [37.4, -8.8], [39.2, -8.6]], who: [0, 8, 2, 1], n: 7, v: 0.24, half: 0.2 },
    stupa: { p: [[-30.8, 27.4], [-30.6, 29.6], [-30.4, 31.9], [-29.5, 34.0], [-27.8, 35.6], [-26.5, 36.3]], who: [5, 7], n: 5, v: 0.3, half: 0.2 },
    mustang: { p: [[-23.5, -5.5], [-22.7, -6.9], [-22.9, -9.1], [-24.6, -11.3], [-25.9, -13.5], [-26.4, -16.2], [-26.2, -19.0], [-25.2, -21.8], [-23.6, -24.2], [-21.7, -25.5], [-20.0, -25.6]], who: [1, 2, 5, 0], n: 10, v: 0.3, half: 0.2 },
    climb: { p: [[24.6, -11.2], [26.4, -13.4], [28.0, -16.2], [28.6, -18.6]], who: [8], n: 9, v: 0.09, half: 0.17 },
};
const ring = (x, z, a, b, n = 12) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * a, z + Math.sin(i / n * 6.283) * b]);
/** Animals that graze or rest: roughly where each belongs. tools/spots.ts settles each on the nearest open, level ground. */
export const GRAZE = {
    rhino: { r: 0.75, at: [[-0.6, 38.9, 2.3, 0.95]] }, deer: { r: 0.3, at: [[0.2, 34.2, 0.8, 1], [1.3, 35.5, 2.0, 0.85], [-0.9, 36.2, -0.6, 1], [-12.6, 40.2, 1.2, 1], [-1.6, 31.6, 2.8, 0.9], [10.6, 34.8, -1.0, 1], [11.8, 36.2, 0.4, 0.85]] },
    gharial: { r: 0.55, at: [[5.2, 31.6, 2.6, 0.9], [9.4, 37.2, -0.4, 1]] }, cow: { r: 0.45, at: [[0.4, 30.5, 1.1, 1], [-27, 27.4, 0.4, 1], [-24.8, 25.6, 2.2, 1], [-47.6, 20.6, 0.9, 1], [9.4, 26.4, 1.7, 1], [8.6, 28.4, -0.5, 1], [24, 9.8, 0.3, 1]] },
    goat: { r: 0.36, at: Array.from({ length: 7 }, (_, i) => [-6.6 + (i % 3) * 0.9, 2.2 + Math.floor(i / 3) * 0.9, i * 1.3, 1.1]) }, yak: { r: 0.55, at: [[25.5, -7.5, 1.2, 1], [23.4, -5.9, 2.4, 1]] },
};
/** Children flying kites on the open shore of the lake: where each stands, and where the kites play. */
export const KIDS = [{ pose: 0, at: [40.9, 8.6], kite: 0 }, { pose: 1, at: [41.55, 7.75], kite: 0 }, { pose: 2, at: [44.1, 8.3], kite: 1 }, { pose: 3, at: [42.7, 7.3], kite: 1 }];
export const KITES = [[38.2, 7.9, 13.0], [43.0, 7.1, 13.6]];
/** Animals on the move, each on a closed loop. */
export const LOOPS = { elephant: ring(-17.0, 36.2, 3.6, 2.5), rhino: ring(-6.4, 33.9, 2.7, 1.5) };
/** The walk round the stupa: distance from the centre and pace of each ring of walkers. */
export const KORA = [[7.56, 0.34, 9], [7.90, 0.42, 11], [8.23, 0.37, 12]];
const dense = (P, step, closed = false) => { const out = [], Q = closed ? [...P, P[0]] : P; let left = 0; for (let i = 1; i < Q.length; i++) {
    const a = Q[i - 1], b = Q[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    let s = left;
    for (; s < l; s += step) {
        const t = s / l;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
    left = s - l;
} if (!closed)
    out.push(P[P.length - 1]); return out; };
/** Turns a line into a loop that goes out on the left and comes back on the left, as traffic does in Nepal, with a turning loop at each end. */
export function circuit(line, half, turn) {
    const P = dense(line, 0.12), n = P.length, T = P.map((_, i) => { const a = P[Math.max(i - 2, 0)], b = P[Math.min(i + 2, n - 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; });
    const lane = (k) => P.map((p, i) => [p[0] + T[i][1] * half * k, p[1], p[2] - T[i][0] * half * k]).filter((q, i) => { for (let j = Math.max(0, i - 40); j < Math.min(n, i + 40); j++)
        if ((P[j][0] - q[0]) ** 2 + (P[j][2] - q[2]) ** 2 < (half * 0.97) ** 2)
            return false; return true; });
    const cap = (e, k) => { const p = P[e], dx = T[e][0] * k, dz = T[e][1] * k; return [[1, 0.9], [0.8, 1.75], [0, 2.1], [-0.8, 1.75], [-1, 0.9]].map(([a, f]) => { const w = a * turn, g = f * turn; return [p[0] + dx * g + dz * w, p[1], p[2] + dz * g - dx * w]; }); };
    const near = lane(1), far = lane(-1).reverse(), thin = (L) => L.filter((_, i) => i % 4 === 0 || i === L.length - 1), loop = smooth([...thin(near), ...cap(n - 1, 1), ...thin(far), ...cap(0, -1)], 4, true);
    loop.pop();
    return dense(loop, 0.1, true);
}
export const flat = (P) => P.map(p => [p[0], 0, p[1]]);
/** Every walking line as plain points, for keeping things clear of it: x, z, half width. */
export function corridors() {
    const out = [];
    for (const t of Object.values(TRAILS))
        for (const p of dense(smooth(flat(t.p), 10), 0.3))
            out.push([p[0], p[2], t.half + (t.half > 0.4 ? 0.45 : 0.2)]);
    for (const t of Object.values(TRAILS))
        for (const [e, d] of [[t.p[0], t.p[1]], [t.p[t.p.length - 1], t.p[t.p.length - 2]]]) {
            const l = Math.hypot(e[0] - d[0], e[1] - d[1]), w = t.half > 0.4 ? 0.62 : t.half * 1.5;
            out.push([e[0] + (e[0] - d[0]) / l * w * 1.2, e[1] + (e[1] - d[1]) / l * w * 1.2, t.half > 0.4 ? 1.35 : w + 0.4]);
        }
    for (const [k, w] of [['elephant', 0.75], ['rhino', 0.6]])
        for (const p of dense(smooth(flat(LOOPS[k]), 6, true), 0.3))
            out.push([p[0], p[2], w]);
    return out;
}
