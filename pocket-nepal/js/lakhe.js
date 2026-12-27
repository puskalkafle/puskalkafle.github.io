// The Lakhe dance in Durbar Square: five people in one mesh, bent by bones in the vertex stage. Their shapes come from tools/troupe.mjs.
import * as THREE from 'three';
import { LAKHE } from './sites.js';
import { dancers } from './shade.js';
/** Beats a minute of the drums in audio/lakhe.mp3, and how many beats go by before the dance starts over. */
export const BPM = 112, ROUND = 64;
const BONES = 10, WHO = 5, S = 0.37, TAU = Math.PI * 2;
/** Joints of the standing figure, in metres: hips, neck, then left and right shoulder and elbow, then left and right hip and knee. */
const JOINT = [[0, 0.95, 0], [0, 1.45, 0], [0.19, 1.385, 0], [0.46, 1.385, 0], [-0.19, 1.385, 0], [-0.46, 1.385, 0], [0.10, 0.90, 0], [0.117, 0.49, 0.01], [-0.10, 0.90, 0], [-0.117, 0.49, 0.01]], PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8];
/** Where each player stands, across and back from the dancer's ground, and which way they are turned. */
const PLAYERS = [[-1.55, -2.0, 0.42], [0.10, -2.55, 0.02], [1.65, -1.95, -0.45]];
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, { sin, cos, abs, max, PI } = Math;
export function lakhe(movers, { head, data }) {
    const T = head.troupe, g = new THREE.BufferGeometry(), at = (A, o, k, n = false) => new THREE.BufferAttribute(new A(data, o, T.v * k), k, n);
    g.setAttribute('position', at(Int16Array, T.p, 4));
    g.setAttribute('normal', at(Int8Array, T.n, 4, true));
    g.setAttribute('col', at(Uint8Array, T.c, 4, true));
    g.setAttribute('skin', at(Uint8Array, T.s, 4));
    g.setIndex(new THREE.BufferAttribute(T.b ? new Uint32Array(data, T.x, T.i) : new Uint16Array(data, T.x, T.i), 1));
    const [X, Z, turn] = LAKHE, y0 = movers.I.y(X, Z), rows = Array.from({ length: WHO * BONES * 3 }, () => new THREE.Vector4()), foot = Array.from({ length: WHO }, () => new THREE.Vector3()), mesh = new THREE.Mesh(g, dancers(rows, foot));
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false; // the prop below already knows when it is out of view
    const M = Array.from({ length: BONES }, () => new THREE.Matrix4()), W = Array.from({ length: BONES }, () => new THREE.Matrix4()), E = new THREE.Euler(), V = new THREE.Vector3(), A = new THREE.Matrix4(), ct = cos(turn), st = sin(turn), slots = foot.map(() => movers.feet++);
    /** Places one figure. `p` holds x, z, yaw, hop, size and the bend of each bone; the lower foot always finds the ground. */
    const place = (who, p) => {
        let low = 9;
        for (let i = 0; i < BONES; i++) {
            const j = JOINT[i], r = p.r[i];
            M[i].makeRotationFromEuler(E.set(r[0], r[1], r[2], r[3] ?? 'XYZ'));
            V.set(-j[0], -j[1], -j[2]).applyMatrix4(M[i]);
            M[i].setPosition(V.x + j[0], V.y + j[1], V.z + j[2]);
            if (i)
                M[i].premultiply(M[PARENT[i]]);
            if (i === 7 || i === 9)
                for (const z of [-0.05, 0.13])
                    low = Math.min(low, V.set(i === 7 ? 0.12 : -0.12, 0.004, z).applyMatrix4(M[i]).y);
        }
        const k = S * (p.size ?? 1), x = X + (p.x * ct + p.z * st) * S, z = Z + (p.z * ct - p.x * st) * S, y = Math.max(y0 - 0.04, movers.I.y(x, z));
        A.makeRotationY(p.yaw + turn).scale(V.set(k, k, k)).setPosition(x, y + (p.hop - low) * k, z);
        for (let i = 0; i < BONES; i++) {
            const e = W[i].multiplyMatrices(A, M[i]).elements, q = (who * BONES + i) * 3;
            for (let n = 0; n < 3; n++)
                rows[q + n].set(e[n], e[n + 4], e[n + 8], e[n + 12]);
        }
        foot[who].set(x, y, z);
        movers.cast(x, y, z, 0.30 * (p.size ?? 1) * (p.wide ?? 1), 0.62 * (p.size ?? 1), slots[who]);
    };
    const rest = () => Array.from({ length: BONES }, () => [0, 0, 0]), pose = rest(), set = (i, x, y, z, o) => { const q = pose[i]; q[0] = x; q[1] = y; q[2] = z; q[3] = o; };
    /** Where the Lakhe is on his ground. */
    const way = (b, hunt, spin) => { const h = b * PI; return [0.62 * sin(h / 8) * (1 - 0.5 * spin) + 0.40 * hunt * sin(h / 4), 0.30 * sin(h / 4) + 0.42 * hunt]; };
    /** The dance, in beats: sixteen of swaying steps, sixteen of turning, sixteen of stalking the boy, sixteen of leaps. */
    const dance = (b) => {
        const part = (n) => { const v = ((b - n * 16) % ROUND + ROUND) % ROUND; return ease(0, 1.6, v) - ease(16, 17.6, v); }, sway = part(0), spin = part(1), hunt = part(2), leap = part(3), h = b * PI, two = sin(h), one = sin(h / 2), step = max(0, two), back = max(0, -two), hop = abs(sin(h));
        const lift = 0.55 + 0.45 * leap - 0.30 * hunt, bend = 0.42 + 0.34 * hunt + 0.10 * (1 - hop), crouch = 0.26 * hunt;
        const u = ((b % ROUND) + ROUND) % ROUND, whirl = ease(16.5, 23.5, u) * TAU - ease(24.5, 31.5, u) * TAU;
        const [x, z] = way(b, hunt, spin), yaw = 0.38 * sin(h / 8 + 0.6) + whirl + 0.45 * hunt * sin(h / 4 + 0.8);
        set(0, 0.16 + crouch - 0.10 * leap * hop, 0.20 * one, 0.13 * two * (1 - 0.4 * spin));
        set(1, -0.10 - crouch * 0.7 + 0.13 * sin(h * 2 + 0.6), 0.42 * sin(h / 2 + 0.7) * (1 - 0.6 * hunt) + 0.30 * hunt * sin(h * 2), 0.17 * sin(h + 0.5));
        // arms: out and waving like wings, high in the leaps, reaching like claws on the hunt
        const wave = 0.42 * two, up = 0.20 + 0.45 * leap - 0.30 * hunt;
        set(2, 0, -0.18 - 0.75 * hunt - 0.15 * one, up + wave * (1 - 0.6 * spin) + 0.20 * spin);
        set(3, 0, -0.35 - 0.55 * hunt - 0.18 * sin(h + 1), 0.50 + 0.38 * sin(h - 0.9) + 0.25 * leap);
        set(4, 0, 0.18 + 0.75 * hunt - 0.15 * one, -(up - wave * (1 - 0.6 * spin) + 0.20 * spin));
        set(5, 0, 0.35 + 0.55 * hunt - 0.18 * sin(h + 1), -(0.50 - 0.38 * sin(h - 0.9) + 0.25 * leap));
        // legs: knees out and bent, one foot stamped after the other
        set(6, -bend - lift * step, 0.42, 0.26 + 0.10 * step, 'YXZ');
        set(7, bend * 1.55 + 0.95 * lift * step, 0, 0);
        set(8, -bend - lift * back, -0.42, -0.26 - 0.10 * back, 'YXZ');
        set(9, bend * 1.55 + 0.95 * lift * back, 0, 0);
        return { x, z, yaw, hop: 0.13 * leap * hop, wide: 1.5, r: pose };
    };
    const stand = (nod, h, lean = 0.04) => { set(0, lean, 0.05 * sin(h / 2), 0.035 * sin(h)); set(1, 0.10 + 0.07 * nod, 0.16 * sin(h / 4), 0.03 * sin(h)); const k = 0.10 + 0.05 * abs(sin(h)); set(6, -k, 0.12, 0.05); set(7, k * 1.8, 0, 0); set(8, -k, -0.12, -0.05); set(9, k * 1.8, 0, 0); };
    /** A stroke falls on each beat in `L` (beats within a bar of four): 1 at the blow, then away. */
    const stroke = (b, L) => { let m = 0; for (const s of L) { const d = ((b - s) % 4 + 4) % 4, e = Math.min(d, 4 - d); m = max(m, 1 - e / 0.26); } return max(0, m); };
    const BASS = [0, 1.5, 2, 3], CANE = [0, 0.5, 1, 1.75, 2, 2.5, 3, 3.5], CLASH = [0, 1, 2, 3];
    const drummer = (b, i) => { const h = b * PI + i * 0.3, l = 1 - stroke(b, BASS), r = 1 - stroke(b, CANE); stand(1 - l, h, -0.03); set(2, 0, -0.23 + 0.27 * l, -0.79 + 0.22 * l); set(3, 0, -1.24 - 0.20 * l, -0.56 + 0.17 * l); set(4, 0, 0.08 - 0.41 * r, 0.16 + 0.23 * r); set(5, 0, 1.71 + 0.12 * r, 0.94 - 0.60 * r); return pose; };
    const cymbals = (b) => { const h = b * PI, o = 1 - stroke(b, CLASH); stand(1 - o, h); for (const k of [1, -1]) { const i = k > 0 ? 0 : 2; set(2 + i, 0, k * (-1.86 + 0.44 * o), k * (-1.39 - 0.04 * o)); set(3 + i, 0, k * 0.05 * (1 - o), k * (1.56 + 0.21 * o)); } return pose; };
    /** Jhyalincha darts in, pulls a face, and is gone before the claws close. */
    const boy = (b) => {
        const h = b * PI, u = ((b % ROUND) + ROUND) % ROUND, hunt = ease(31, 34, u) - ease(47, 50, u), run = 0.35 + 0.65 * hunt, a = 0.95 + 0.55 * sin(h / 8) + 0.75 * hunt * sin(h / 4 + 0.5), r = 1.85 + 0.18 * sin(h / 2) - 0.12 * hunt, x = sin(a) * r, z = cos(a) * r, s = sin(h * 2), [dx, dz] = way(b, hunt, 0);
        set(0, 0.10 + 0.12 * hunt, 0.22 * s, 0.10 * sin(h));
        set(1, -0.15, 0.22 * sin(h), 0.24 * sin(h));
        for (const k of [1, -1]) {
            const i = k > 0 ? 0 : 2, lift = max(0, k * s);
            set(2 + i, 0, -0.35 * k, 0.55 * k + 0.35 * s);
            set(3 + i, 0, -0.9 * k, 0.9 * k);
            set(6 + i, -0.25 - 0.75 * run * lift, 0.1 * k, 0.06 * k);
            set(7 + i, 0.45 + 0.8 * run * lift, 0, 0);
        }
        return { x, z, yaw: Math.atan2(dx - x, dz - z), hop: 0.05 * abs(s), size: 0.70, r: pose };
    };
    let beat = 0, was = null;
    const step = (t) => {
        const heard = movers.drums?.() ?? null;
        beat += was === null ? 0 : Math.min(0.1, max(0, t - was)) * BPM / 60;
        was = t;
        // while the drums can be heard, ease into their bar of four instead of jumping
        if (heard !== null)
            beat += (((heard - beat) % 4 + 6) % 4 - 2) * 0.06;
        place(0, dance(beat));
        PLAYERS.forEach(([x, z, yaw], i) => place(i + 1, { x, z, yaw, hop: 0, size: 0.98 + 0.03 * i, wide: 1.2, r: i === 1 ? cymbals(beat) : drummer(beat, i) }));
        place(4, boy(beat));
    };
    movers.prop(X, y0 + 0.4, Z, 1.6, 62, [mesh], 1, step);
    step(0);
}
