/** Is anything in the way? A box tree over loose triangles (nine numbers each). */
export class Rays {
    constructor(T) {
        this.T = T; const n = T.length / 9, id = this.id = Uint32Array.from({ length: n }, (_, i) => i), C = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) C[i * 3 + k] = (T[i * 9 + k] + T[i * 9 + 3 + k] + T[i * 9 + 6 + k]) / 3;
        this.B = []; this.N = [];
        const make = (a, b) => {
            const me = this.N.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; this.N.push(null);
            for (let i = a; i < b; i++) for (let v = 0; v < 9; v++) { const q = T[id[i] * 9 + v], k = v % 3; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
            this.B.push(...lo, ...hi);
            if (b - a <= 4) { this.N[me] = [a, b, 0]; return me; }
            const k = [0, 1, 2].sort((p, q) => (hi[q] - lo[q]) - (hi[p] - lo[p]))[0], s = id.subarray(a, b).slice().sort((p, q) => C[p * 3 + k] - C[q * 3 + k]); id.set(s, a);
            const m = (a + b) >> 1; make(a, m); const r = make(m, b); this.N[me] = [-1, 0, r]; return me;
        };
        make(0, n); this.B = Float32Array.from(this.B); this.N = Int32Array.from(this.N.flat());
    }
    blocked(ox, oy, oz, dx, dy, dz, far = 1e9) {
        const { B, N, T, id } = this, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), st = [0];
        while (st.length) {
            const n = st.pop(), b = n * 6, x0 = (B[b] - ox) * ix, x1 = (B[b + 3] - ox) * ix, y0 = (B[b + 1] - oy) * iy, y1 = (B[b + 4] - oy) * iy, z0 = (B[b + 2] - oz) * iz, z1 = (B[b + 5] - oz) * iz;
            const a = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), e = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), far);
            if (a > e) continue;
            if (N[n * 3] < 0) { st.push(n + 1, N[n * 3 + 2]); continue; }
            for (let i = N[n * 3]; i < N[n * 3 + 1]; i++) {
                const t = id[i] * 9, ax = T[t], ay = T[t + 1], az = T[t + 2], ux = T[t + 3] - ax, uy = T[t + 4] - ay, uz = T[t + 5] - az, vx = T[t + 6] - ax, vy = T[t + 7] - ay, vz = T[t + 8] - az;
                const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue;
                const q = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue;
                const rx = ty * uz - tz * uy, ry = tz * ux - tx * uz, rz = tx * uy - ty * ux, v = (dx * rx + dy * ry + dz * rz) * q; if (v < 0 || u + v > 1) continue;
                const w = (vx * rx + vy * ry + vz * rz) * q; if (w > 1e-4 && w < far) return true;
            }
        }
        return false;
    }
}
/** Even directions over the half sphere round +y, weighted by height. */
export const DOME = (n) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996; return [Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r]; });
