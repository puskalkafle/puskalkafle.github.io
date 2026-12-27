// Everything that moves: people, animals, traffic, cable car, aircraft, boats, birds, flags.
import * as THREE from 'three';
import { Bag, Track, rng, smooth } from './kit.js';
import { B as ID, A as IW, rim } from './world.js';
import { POLES, cableLine, span } from './buildings.js';
import { KIDS, KITES, KORA, LOOPS, TRAILS, circuit, flat } from './routes.js';
import { CAMP, FARM, GRAZING, STAND, STROLL } from './spots.js';
import { HONEY, BULLS, CANOE, FOLK, SWING, TUIN, WHEELS, ZIP } from './sites.js';
import { gurans } from './gurans.js';
import { lakhe } from './lakhe.js';
import { SUN, built, cloth, eye, figure, night, underfoot } from './shade.js';
/* ------------------------------------------------ vehicles */
const wheels = (b, l, w, r = 0.13) => { for (const x of [-1, 1])
    for (const z of l > 1.2 ? [-0.62, -0.36, 0.68] : [-0.62, 0.62])
        b.add(new THREE.CylinderGeometry(1, 1, 1, 12).toNonIndexed(), 0x1c1a1a, x * w / 2, r, z * l / 2, r, 0.1, r, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(), 0x9a9488, x * (w / 2 + 0.03), r, z * l / 2, r * 0.45, 0.06, r * 0.45, 0, 0, Math.PI / 2); };
const rides = {
    truck(b) { b.at(0, 0, 0); wheels(b, 1.8, 0.62); b.box(0x2c2622, 0, 0.16, 0, 0.6, 0.08, 1.8); b.box(0xffffff, 0, 0.22, -0.28, 0.68, 0.62, 1.2, 0, 'truck'); b.box(0xb98a4a, 0, 0.84, -0.28, 0.6, 0.16, 1.1, 0, 'straw'); b.box(0xb8502e, 0, 0.22, 0.62, 0.66, 0.48, 0.5).box(0xc79a34, 0, 0.7, 0.55, 0.7, 0.3, 0.62).box(0x22323c, 0, 0.44, 0.875, 0.56, 0.2, 0.03).box(0xf6f0e0, 0, 0.24, 0.875, 0.5, 0.1, 0.04).box(0x2f5f92, 0, 0.98, 0.72, 0.6, 0.12, 0.05); for (const k of [-1, 1])
        b.ball(0xfff6c8, k * 0.24, 0.32, 0.89, 0.045, 0.045, 0.02, 0, 7).box(0x22323c, k * 0.335, 0.46, 0.64, 0.02, 0.18, 0.26).cyl(k > 0 ? 0xe2362c : 0x2f7a4c, k * 0.36, 0.9, 0.86, 0.02, 0.3, 0.05, 5); },
    bus(b) { b.at(0, 0, 0); wheels(b, 2.0, 0.64); b.box(0xffffff, 0, 0.18, 0, 0.7, 0.72, 2.0, 0, 'bus').box(0xf4efe2, 0, 0.9, 0, 0.66, 0.06, 1.94).box(0x22323c, 0, 0.5, 1.005, 0.6, 0.32, 0.02); const R = rng(6); for (let i = 0; i < 9; i++)
        b.box([0xc8402c, 0x2f7fc0, 0xd8a02c, 0x5c8a3a, 0x8a5b36][i % 5], (R() - 0.5) * 0.4, 0.95, (R() - 0.6) * 1.3, 0.2, 0.1 + R() * 0.1, 0.22, R()); for (const k of [-1, 1])
        b.ball(0xfff6c8, k * 0.25, 0.32, 1.01, 0.045, 0.045, 0.02, 0, 7); },
    taxi(b) { b.at(0, 0, 0); wheels(b, 0.95, 0.42, 0.09); b.box(0xf6f4ee, 0, 0.1, 0, 0.46, 0.17, 1.0).box(0x2a3a44, 0, 0.27, -0.05, 0.42, 0.15, 0.56).box(0xf6f4ee, 0, 0.42, -0.05, 0.42, 0.03, 0.54).box(0x20242a, 0, 0.45, 0, 0.16, 0.05, 0.08).box(0x20242a, 0, 0.17, 0, 0.47, 0.03, 1.0); },
    tempo(b) { b.at(0, 0, 0); wheels(b, 0.8, 0.4, 0.09); b.box(0x2f7a4c, 0, 0.12, -0.08, 0.46, 0.2, 0.68).box(0xf3efe4, 0, 0.32, -0.08, 0.44, 0.24, 0.64).box(0x2a3a44, 0, 0.36, -0.08, 0.45, 0.14, 0.5).box(0x2f7a4c, 0, 0.12, 0.34, 0.3, 0.3, 0.2).box(0x2a3a44, 0, 0.32, 0.37, 0.28, 0.12, 0.18); },
};
export class Movers {
    I;
    world;
    group = new THREE.Group();
    ticks = [];
    focus = {};
    o = new THREE.Object3D();
    p = new THREE.Vector3();
    q = new THREE.Vector3();
    solid = built(false);
    fig = figure();
    shade;
    feet = 0;
    /** Where the drums are in their loop, in beats, while they can be heard. */
    drums = null;
    constructor(I, world, more) {
        this.I = I;
        this.world = world;
        const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        this.shade = new THREE.InstancedMesh(g, underfoot(), 460);
        this.shade.frustumCulled = false;
        this.shade.renderOrder = 0.6;
        this.group.add(this.shade);
        this.people();
        this.wild();
        this.traffic();
        this.bridge();
        this.cable();
        this.air();
        this.boats();
        this.stories();
        lakhe(this, more);
        gurans(this, more);
        this.prayer(I.layout.flags);
        this.national();
        this.shade.count = this.feet;
        for (const o of this.group.children)
            if (o.isInstancedMesh || o.isLineSegments || o.isLine)
                o.matrixAutoUpdate = false;
    }
    tick(t, dt) { for (const f of this.ticks)
        f(t, dt); this.shade.instanceMatrix.needsUpdate = true; this.beat++; for (let i = 0; i < this.props.length; i++) {
        const p = this.props[i], on = eye.distanceToSquared(p.c.center) < p.reach * p.reach;
        if (on !== p.on) {
            p.on = on;
            for (const o of p.parts)
                o.visible = on;
        }
        if (on && p.tick && (this.beat + i) % p.every === 0 && this.sight.intersectsSphere(p.c))
            p.tick(t);
    } }
    /** Small scenes that only matter close by. Beyond `reach` they are neither drawn nor moved; within it they move every second or third frame, and only while in view. */
    props = [];
    beat = 0;
    sight = new THREE.Frustum();
    prop(x, y, z, r, reach, parts, every = 2, tick) { for (const o of parts)
        if (!o.parent)
            this.group.add(o); this.props.push({ c: new THREE.Sphere(new THREE.Vector3(x, y, z), r), reach, parts, every, tick }); }
    /** A sculpted person or animal from the prepared world. */
    body(k) {
        const { head, data } = this.world, [o, n, m] = head.figures[k], b = head.fig + o, g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data, b, n * 3), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, b + n * 12, n * 4), 4, true));
        g.setAttribute('col', new THREE.BufferAttribute(new Uint8Array(data, b + n * 16, n * 4), 4, true));
        g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(data, b + n * 20, n * 3), 3));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, b + n * 32, m), 1));
        return g;
    }
    ground(P, closed = true, lift = 0) { return new Track(P.map(p => [p[0], this.I.y(p[0], p[2]) + lift, p[2]]), closed); }
    /** A path walked out and back on the left. */
    path(P, half, turn = half * 1.5) { return this.ground(circuit(smooth(flat(P), 10), half, turn)); }
    loop(P) { const l = smooth(flat(P), 8, true); l.pop(); return this.ground(l); }
    /** Something that stays where it is, standing on the ground there. */
    at(x, z, yaw, size = 1) { return { t: this.ground([[x, 0, z], [x + Math.sin(yaw) * 0.5, 0, z + Math.cos(yaw) * 0.5]], false), s: 0, v: 0, yaw, size }; }
    /** Many copies of one shape, each travelling its own track, with a soft shadow falling away from the sun. */
    crowd(g, list, foot, leg = 0, swing = 0.5, base = 0) {
        const n = list.length, live = leg > 0, m = new THREE.InstancedMesh(g, live ? this.fig : this.solid, n);
        m.frustumCulled = false;
        this.group.add(m);
        const { o, p, q, I, shade } = this, W = new Float32Array(n * 4), wa = new THREE.InstancedBufferAttribute(W, 4), first = this.feet;
        this.feet += n;
        const sx = -SUN.x / Math.hypot(SUN.x, SUN.z), sz = -SUN.z / Math.hypot(SUN.x, SUN.z), stretch = Math.hypot(SUN.x, SUN.z) / SUN.y, M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), still = new Uint8Array(n);
        if (live) {
            g.setAttribute('walk', wa);
            list.forEach((e, i) => { const h = Math.sin(i * 91.7 + n) * 43758.5; W[i * 4 + 2] = h - Math.floor(h); W[i * 4 + 3] = n > 6 ? 0.42 : 0.12; W[i * 4 + 1] = e.v ? swing : 0.04; });
        }
        this.ticks.push(t => {
            let moved = false;
            for (let i = 0; i < n; i++) {
                const e = list[i];
                if (!e.v && still[i])
                    continue;
                still[i] = 1;
                moved = true;
                const d = e.s + e.v * t, k = e.size ?? 1, h = Math.max(base * k, 0.06);
                let a;
                // placed by its front and back feet or wheels, so that it follows bends and slopes instead of cutting into them
                if (e.v) {
                    e.t.at(d + h, q);
                    e.t.at(d - h, p);
                    a = Math.atan2(q.x - p.x, q.z - p.z);
                }
                else {
                    e.t.at(d, p);
                    a = e.yaw;
                    const x = Math.sin(a) * h, z = Math.cos(a) * h, b = p.y;
                    q.set(p.x + x, base ? I.y(p.x + x, p.z + z) : b, p.z + z);
                    p.set(p.x - x, base ? I.y(p.x - x, p.z - z) : b, p.z - z);
                }
                const ph = live ? d * 6.283 / (4 * leg * k * Math.sin(swing)) : 0, slope = base ? Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)) : 0;
                if (live)
                    W[i * 4] = ph;
                o.position.addVectors(p, q).multiplyScalar(0.5);
                if (live && e.v)
                    o.position.y += (Math.abs(Math.cos(ph)) - 1) * leg * k * 0.10;
                o.rotation.set(-slope, a, 0, 'YXZ');
                o.scale.setScalar(k);
                o.updateMatrix();
                m.setMatrixAt(i, o.matrix);
                if (e.lift) {
                    M.makeScale(0, 0, 0);
                    shade.setMatrixAt(first + i, M);
                    continue;
                }
                const l = foot[1] * k * stretch, c = o.position, back = foot[0] * k * 0.45, x0 = c.x - sx * back, z0 = c.z - sz * back, x1 = c.x + sx * l, z1 = c.z + sz * l, up = c.y - I.y(c.x, c.z) > 0.3, y0 = up ? c.y - 0.03 : Math.max(I.y(x0, z0), c.y - 0.3), y1 = up ? y0 : I.y(x1, z1);
                Z.set(x1 - x0, Math.max(-0.5 * l, Math.min(0.5 * l, y1 - y0)), z1 - z0);
                X.set(-sz, 0, sx).multiplyScalar(-foot[0] * k);
                Y.crossVectors(Z, X).normalize();
                M.makeBasis(X, Y, Z).setPosition(x0 + Z.x / 2, y0 + Z.y / 2 + 0.025, z0 + Z.z / 2);
                shade.setMatrixAt(first + i, M);
            }
            if (moved) {
                m.instanceMatrix.needsUpdate = true;
                if (live)
                    wa.needsUpdate = true;
            }
        });
        return m;
    }
    people() {
        const R = rng(55), lists = Array.from({ length: 9 }, () => []);
        // walking the kora: clockwise round the stupa, each ring at its own pace
        let c = 0;
        KORA.forEach(([r, v, n], k) => { const t = this.ground(Array.from({ length: 90 }, (_, i) => { const a = -i / 90 * 6.283; return [-37 + Math.sin(a) * r, 0, 19 + Math.cos(a) * r]; })); for (let i = 0; i < n; i++)
            lists[[6, 3, 4, 6, 5, 0, 7, 6][c++ % 8]].push({ t, s: (i + k * 0.37 + R() * 0.6) / n * t.length, v }); });
        // strolling and standing in the square
        STROLL.forEach(([x, z, a, b, w], i) => { const t = this.loop(Array.from({ length: 12 }, (_, k) => { const q = k / 12 * 6.283, X = Math.cos(q) * a, Z = Math.sin(q) * b; return [x + X * Math.cos(w) - Z * Math.sin(w), z + X * Math.sin(w) + Z * Math.cos(w)]; })), n = Math.max(1, Math.round(t.length / 2.6)), v = (i % 2 ? -1 : 1) * (0.24 + R() * 0.14); if (v < 0)
            t.pts.reverse(); for (let k = 0; k < n; k++)
            lists[[3, 4, 5, 7, 4, 1, 3][(i * 3 + k) % 7]].push({ t: v < 0 ? new Track(t.pts.slice(0, -1), true) : t, s: (k + R() * 0.4) / n * t.length, v: Math.abs(v) }); });
        STAND.forEach(([x, z, a], i) => lists[[3, 4, 5, 7, 4, 1, 3][i % 7]].push(this.at(x, z, a)));
        for (const [k, T] of Object.entries(TRAILS)) {
            const t = this.path(T.p, T.half, T.half > 0.4 ? 0.62 : undefined), from = k === 'camp' ? 9.2 : 0, room = t.length - from - (from ? 1.6 : 0);
            for (let i = 0; i < T.n; i++)
                lists[T.who[i % T.who.length]].push({ t, s: from + (i + R() * 0.45) / T.n * room, v: T.v });
            if (k === 'camp')
                this.convoy = t;
        }
        CAMP.forEach(([x, z, a]) => lists[8].push(this.at(x, z, a)));
        // farmers bent over the terraces
        FARM.forEach(([x, z, a], i) => lists[i % 2 ? 4 : 5].push({ t: this.path([[x, z], [x + Math.sin(a) * 0.4, z + Math.cos(a) * 0.4]], 0.12), s: i * 0.7, v: 0.03, size: 0.95 }));
        // the bridge
        this.deck = new Track(span());
        {
            const t = new Track(circuit(this.deck.pts, 0.16, 0.18), true);
            for (let i = 0; i < 6; i++)
                lists[[2, 0, 2, 1, 5, 2][i]].push({ t, s: (i + R() * 0.4) / 6 * t.length, v: 0.36, lift: true });
        }
        lists.forEach((l, i) => l.length && this.crowd(this.body('person' + i), l.map((e, k) => ({ ...e, size: (e.size ?? 1) * (0.94 + (k * 0.37 % 1) * 0.12) })), [0.24, 0.62], 0.33, i >= 4 && i <= 6 ? 0.28 : 0.46));
    }
    deck;
    convoy;
    wires = [];
    wire(p) { const m = new THREE.LineBasicMaterial(p), c = m.color.clone().multiplyScalar(1.6); if (!this.wires.length)
        this.ticks.push(() => { for (const w of this.wires)
            w.m.color.copy(w.c).multiplyScalar(1 - night.value * 0.93); }); this.wires.push({ m, c }); return m; }
    wild() {
        const big = (e) => ({ ...e, size: (e.size ?? 1) * 1.2 }), at = (k) => GRAZING[k].map(a => this.at(...a));
        const N = this.loop(LOOPS.rhino);
        this.crowd(this.body('rhino'), [{ t: N, s: 2.6, v: 0.16, size: 1.05 }, { t: N, s: 0, v: 0.16, size: 0.55 }, ...at('rhino')].map(big), [0.62, 0.72], 0.34, 0.3, 0.42);
        const E = this.loop(LOOPS.elephant);
        this.crowd(this.body('elephant'), [{ t: E, s: 3.4, v: 0.26, size: 1.12 }], [0.85, 1.2], 0.6, 0.28, 0.5);
        this.crowd(this.body('calf'), [{ t: E, s: 0.6, v: 0.26, size: 0.62 }], [0.8, 1.1], 0.6, 0.32, 0.5);
        this.crowd(this.body('deer'), at('deer').map(big), [0.24, 0.45], 0.2, 0.5, 0.2);
        this.crowd(this.body('gharial'), at('gharial').map(big), [0.5, 0.12], 0.1, 0.5, 0.4);
        this.crowd(this.body('cow'), [...at('cow').map(big), ...BULLS.map(b => this.at(...b))], [0.32, 0.5], 0.26, 0.5, 0.28);
        this.crowd(this.body('goat'), at('goat'), [0.18, 0.28], 0.14, 0.5, 0.16);
        this.crowd(this.body('yak'), [...[0, 2.2, 4.4, 6.6].map(s => ({ t: this.convoy, s, v: 0.2, size: 0.92 })), ...at('yak')].map(big), [0.42, 0.65], 0.3, 0.35, 0.36);
    }
    traffic() {
        // one lane out and one lane back, both on the left, everybody at the same speed: nothing overtakes and nothing meets head on
        const I = this.I, C = smooth(I.layout.road, 6), over = [I.layout.brook, I.layout.river].map((P, k) => C.filter(p => P.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < (k ? 2.9 : 2.0)))).flat();
        const cut = (P, d) => { let s = 0, i = P.length - 1; for (; i > 1 && s < d; i--)
            s += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); return P.slice(0, i + 1); }, deck = (x, z) => { let m = 1.1, y = -9; for (const p of over) {
            const d = Math.hypot(p[0] - x, p[2] - z);
            if (d < m) {
                m = d;
                y = p[1];
            }
        } return y; };
        const t = new Track(circuit(cut(C, 1.9), 0.45, 0.72).map(p => [p[0], Math.max(deck(p[0], p[2]), I.y(p[0], p[2])) + 0.03, p[2]]), true), L = t.length, mk = (k, at, base, foot) => { const b = new Bag(); rides[k](b); this.crowd(b.geometry(), at.map(u => ({ t, s: u * L, v: 1.15, size: 0.8 })), foot, 0, 0.5, base); };
        mk('truck', [0.05, 0.43, 0.74], 0.55, [0.95, 0.85]);
        mk('bus', [0.255, 0.635], 0.62, [0.95, 0.85]);
        mk('taxi', [0.13, 0.34, 0.85], 0.28, [0.62, 0.42]);
        mk('tempo', [0.53, 0.94], 0.26, [0.62, 0.42]);
    }
    bridge() {
        const P = this.deck.pts, cable = [];
        const g2 = new THREE.BufferGeometry();
        for (const k of [-1, 1]) {
            const T = (i) => { const t = i / 60; return [P[i][0], 11.35 - Math.sin(t * Math.PI) * 2.75, 0.3 + k * 0.44]; };
            for (let i = 0; i < 60; i++) {
                cable.push(...T(i), ...T(i + 1), P[i][0], P[i][1], 0.3 + k * 0.38, P[i + 1][0], P[i + 1][1], 0.3 + k * 0.38);
                cable.push(...T(i), P[i][0], P[i][1], 0.3 + k * 0.38);
                cable.push(...T(i), P[i + 1][0], P[i + 1][1], 0.3 + k * 0.38);
            }
        }
        g2.setAttribute('position', new THREE.Float32BufferAttribute(cable, 3));
        this.group.add(new THREE.LineSegments(g2, this.wire({ color: 0x4c5257 })));
        for (const k of [-1, 1])
            this.strings.push({ a: [-9.4, 11.3, 0.3 + k * 0.46], b: [18.4, 11.3, 0.3 + k * 0.46], sag: 2.72 });
    }
    strings = [];
    cable() {
        const { A, Z, tw } = cableLine((x, z) => this.I.y(x, z)), d = Math.hypot(Z[0] - A[0], Z[2] - A[2]), nx = -(Z[2] - A[2]) / d * 0.5, nz = (Z[0] - A[0]) / d * 0.5, lev = (p, to) => { const l = Math.hypot(to[0] - p[0], to[2] - p[2]); return [p[0] + (to[0] - p[0]) / l * 1.75, p[1], p[2] + (to[2] - p[2]) / l * 1.75]; }, K = [A, lev(A, tw[0]), ...tw, lev(Z, tw[1]), Z], line = [], up = [];
        for (let i = 0; i < 5; i++)
            for (let k = 0; k < 14; k++) {
                const t = k / 14, a = K[i], b = K[i + 1];
                up.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * (i % 4 ? 0.35 : 0), a[2] + (b[2] - a[2]) * t]);
            }
        up.push(Z);
        const loop = [...up.map(p => [p[0] + nx, p[1], p[2] + nz]), ...[...up].reverse().map(p => [p[0] - nx, p[1], p[2] - nz])];
        for (let i = 0; i < loop.length; i++)
            line.push(...loop[i], ...loop[(i + 1) % loop.length]);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
        this.group.add(new THREE.LineSegments(lg, this.wire({ color: 0x33383c })));
        const t = new Track(loop, true), g = new Bag().at(0, 0, 0);
        g.cyl(0x55595c, 0, -0.38, 0, 0.018, 0.42).box(0xe8e6e0, 0, -0.95, 0, 0.44, 0.1, 0.52).box(0x2a3a44, 0, -0.85, 0, 0.45, 0.28, 0.53).box(0xa83028, 0, -0.57, 0, 0.44, 0.17, 0.52);
        const n = 9;
        this.crowd(g.geometry(), Array.from({ length: n }, (_, i) => ({ t, s: i / n * t.length, v: 0.8, lift: true })), [0.4, 0.4]);
    }
    /** Follows a loop with banking; `speed` can change along the way. */
    fly(o, t, speed, bank = 1, hold = 0, pitch = true) {
        let s = 0, wait = 0;
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        this.group.add(o);
        o.rotation.order = 'YXZ';
        this.ticks.push((_t, dt) => { if (wait > 0)
            wait -= dt;
        else {
            const p = s;
            s += speed((s % t.length) / t.length) * dt;
            if (hold && Math.floor(s / t.length) > Math.floor(p / t.length)) {
                s = Math.floor(s / t.length) * t.length;
                wait = hold;
            }
        } t.at(s, a); t.at(s + 0.6, b); t.at(s + 2.4, c); o.position.copy(a); const y0 = Math.atan2(b.x - a.x, b.z - a.z), y1 = Math.atan2(c.x - b.x, c.z - b.z); let d = y1 - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.set(pitch ? -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) * 0.9 : 0.06, o.rotation.y + Math.atan2(Math.sin(y0 - o.rotation.y), Math.cos(y0 - o.rotation.y)) * Math.min(1, dt * 5), -Math.max(-0.6, Math.min(0.6, d * 2.2 * bank)) * (a.y > 15.4 ? 1 : 0)); });
    }
    /** Two kites over the lake, and the children who fly them. The thread runs from the kite to a hand, and on to a wooden reel, the lattai. */
    kites() {
        const S = 0.36 * 1.12, yaw = (k) => Math.atan2(KITES[k.kite][0] - k.at[0], KITES[k.kite][2] - k.at[1]), hide = [], b = (c, d, e) => {
            const g = new Bag().at(0, 0, 0), T = [0, 0.5, 0], L = [-0.46, 0.04, -0.05], R = [0.46, 0.04, -0.05], B = [0, -0.46, 0], O = [0, 0.04, 0], q = (k, P) => { g.quad(k, P[0], P[1], P[2], P[3]); g.quad(k, P[3], P[2], P[1], P[0]); };
            q(c, [T, L, O, T]);
            q(c, [T, O, R, T]);
            q(d, [L, B, O, L]);
            q(d, [O, B, R, O]);
            q(e, [[0, -0.40, 0.004], [-0.13, -0.62, 0], [0.13, -0.62, 0], [0, -0.40, 0.004]]);
            g.box(0x8a6236, 0, -0.46, 0.012, 0.022, 0.96, 0.012);
            for (const k of [-1, 1])
                g.box(0x8a6236, k * 0.23, 0.03, -0.012, 0.47, 0.02, 0.012, k * 0.11);
            return g;
        };
        const hand = (k, x, y, z) => { const a = yaw(k), c = Math.cos(a), n = Math.sin(a); return new THREE.Vector3(k.at[0] + (x * c + z * n) * S, this.I.y(k.at[0], k.at[1]) + y * S, k.at[1] + (z * c - x * n) * S); };
        for (const k of KIDS)
            hide.push(this.crowd(this.body('kid' + k.pose), [this.at(k.at[0], k.at[1], yaw(k), 1.12)], [0.2, 0.46], 0.2, 0.4));
        KITES.forEach((home, i) => {
            const m = new THREE.Mesh([b(0xc4141c, 0xf6f1e4, 0xc4141c), b(0xf09a08, 0x0f4a9c, 0xf09a08)][i].geometry(), this.solid);
            m.scale.setScalar(0.52);
            const flyer = KIDS.find(k => k.kite === i && (k.pose === 0 || k.pose === 2)), holder = KIDS.find(k => k.kite === i && k.pose === 1) ?? flyer, own = holder === flyer, H = hand(flyer, -0.075, 1.09, 0.28), at = hand(holder, own ? 0.01 : 0, own ? 0.69 : 0.72, own ? 0.25 : 0.26);
            // the reel: a drum of thread between two wooden discs, on a turned handle
            const w = new Bag().at(0, 0, 0), wood = 0x9a6a38, cyl = (c, x, r, h, n = 14) => w.add(new THREE.CylinderGeometry(1, 1, 1, n).toNonIndexed(), c, x * S, 0, 0, r * S, h * S, r * S, 0, 0, Math.PI / 2);
            cyl(0xb98a50, 0, 0.018, 0.46, 8);
            cyl([0xf3e9d8, 0xe88aa4][i], 0, 0.082, 0.20);
            for (const k of [-1, 1]) {
                cyl(wood, k * 0.11, 0.125, 0.026, 16);
                cyl(0x6f4a26, k * 0.125, 0.045, 0.02, 10);
            }
            for (let k = 0; k < 4; k++) {
                const a = k * 1.571;
                for (const e of [-1, 1])
                    w.box(0x5f3f20, e * 0.126 * S, Math.sin(a) * 0.085 * S - 0.01 * S, Math.cos(a) * 0.085 * S, 0.01 * S, 0.02 * S, 0.02 * S);
            }
            const reel = new THREE.Mesh(w.geometry(), this.solid), turn = new THREE.Group();
            turn.position.copy(at);
            turn.rotation.y = yaw(holder);
            turn.add(reel);
            const N = 22, arr = new Float32Array(N * 3), lg = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(arr, 3);
            pa.setUsage(THREE.DynamicDrawUsage);
            lg.setAttribute('position', pa);
            const ln = new THREE.Line(lg, this.wire({ color: 0xffffff, transparent: true, opacity: 0.7 }));
            ln.frustumCulled = false;
            this.group.add(m, turn, ln);
            hide.push(m, turn, ln);
            const P = m.position, V = new THREE.Vector3();
            this.ticks.push(t => {
                const q = t + i * 11, tug = Math.max(0, Math.sin(q * 0.42)) ** 10;
                V.copy(P);
                P.set(home[0] + Math.sin(q * 0.37) * 1.1 + Math.sin(q * 1.15) * 0.3, home[1] + Math.sin(q * 0.61 + 1) * 0.6 + Math.sin(q * 1.7) * 0.14 - tug * 0.7, home[2] + Math.cos(q * 0.29) * 1.0);
                m.lookAt(H.x, H.y + 3, H.z);
                m.rotateZ(Math.cos(q * 0.37) * -0.30 + Math.sin(q * 2.1) * 0.07 + tug * 0.5);
                const len = P.distanceTo(H);
                reel.rotation.x = len * 5;
                let n = 0;
                for (let k = 0; k < 4; k++) {
                    const u = k / 4;
                    arr[n++] = at.x + (H.x - at.x) * u;
                    arr[n++] = at.y + 0.082 * S * (1 - u) + (H.y - at.y) * u - Math.sin(u * Math.PI) * (own ? 0.01 : 0.05);
                    arr[n++] = at.z + (H.z - at.z) * u;
                }
                for (let k = 0; k < N - 4; k++) {
                    const u = k / (N - 5);
                    arr[n++] = H.x + (P.x - H.x) * u;
                    arr[n++] = H.y + (P.y - H.y) * u - Math.sin(u * Math.PI) * len * (0.045 + tug * 0.03);
                    arr[n++] = H.z + (P.z - H.z) * u;
                }
                pa.needsUpdate = true;
            });
        });
        // after dark they have gone home
        this.ticks.push(() => { const day = night.value < 0.5; for (const o of hide)
            o.visible = day; });
    }
    mesh(b) { return new THREE.Mesh(b.geometry(), this.solid); }
    air() {
        // Twin-engined STOL aircraft working Lukla: lands uphill, takes off downhill
        const { a, b } = this.I.layout.runway, up = 0.42, w = new Bag().at(0, 0, 0);
        w.add(new THREE.CapsuleGeometry(0.24, 1.5, 4, 12).toNonIndexed(), 0xfafaf6, 0, 0, 0, 1, 1, 1, Math.PI / 2).box(0xa83028, 0, -0.03, 0, 0.5, 0.06, 1.7).box(0x1d4f9e, 0, -0.1, 0, 0.49, 0.05, 1.6).box(0xfafaf6, 0, 0.22, 0.12, 3.5, 0.05, 0.42).box(0xa83028, 1.62, 0.225, 0.12, 0.3, 0.052, 0.425).box(0xa83028, -1.62, 0.225, 0.12, 0.3, 0.052, 0.425).box(0xfafaf6, 0, 0.5, -0.98, 1.2, 0.04, 0.26).box(0xa83028, 0, 0.1, -0.98, 0.05, 0.62, 0.36).box(0x22323c, 0, 0.06, 0.78, 0.36, 0.13, 0.2);
        for (let i = 0; i < 6; i++)
            for (const k of [-1, 1])
                w.box(0x22323c, k * 0.235, 0.02, 0.42 - i * 0.2, 0.02, 0.1, 0.1);
        for (const k of [-1, 1])
            w.add(new THREE.CapsuleGeometry(0.09, 0.42, 3, 8).toNonIndexed(), 0xfafaf6, k * 0.72, 0.2, 0.3, 1, 1, 1, Math.PI / 2).ball(0x1c1a1a, k * 0.22, -0.32, 0, 0.05, 0.08, 0.08, 0, 7);
        w.ball(0x1c1a1a, 0, -0.32, 0.72, 0.04, 0.07, 0.07, 0, 7).cyl(0x888, 0, -0.32, 0.72, 0.015, 0.2);
        const plane = new THREE.Group();
        plane.add(this.mesh(w));
        const props = [];
        for (const k of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: 0x30363a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
            p.position.set(k * 0.72, 0.2, 0.62);
            plane.add(p);
            props.push(p);
        }
        const A = [a[0] + 1.2, a[1] - 0.16 + up, a[2] + 0.8], E = [b[0], b[1] + up, b[2]], pt = [A, [a[0] * 0.5 + b[0] * 0.5, (a[1] + b[1]) / 2 + up, (a[2] + b[2]) / 2], E, [53, 13.8, 6], [61, 16.5, 14], [66, 19, 28], [54, 21, 45], [26, 23, 57], [-8, 25, 59], [-42, 27, 50], [-70, 30, 22], [-74, 36, -14], [-48, 42, -48], [0, 46, -60], [48, 42, -52], [80, 33, -20], [80, 24, 6], [67, 17.6, 15], [57, 14.6, 8.4], [50, 13.35, 3.4], [b[0] - 1.2, b[1] + up + 0.12, b[2] - 0.8], [a[0] * 0.55 + b[0] * 0.45, a[1] * 0.55 + b[1] * 0.45 + up, a[2] * 0.55 + b[2] * 0.45]];
        const t = new Track(smooth(pt, 14, true), true);
        plane.scale.setScalar(0.95);
        this.fly(plane, t, u => u < 0.045 ? 1.0 + u * 160 : u > 0.985 ? 1.6 : u > 0.94 ? 4.5 : 8.5, 1, 6);
        this.focus.plane = plane;
        // rescue helicopter near Everest
        const h = new Bag().at(0, 0, 0);
        h.ball(0xa83028, 0, 0, 0, 0.27, 0.28, 0.45, 0, 12).ball(0x2a3a44, 0, 0.03, 0.2, 0.235, 0.22, 0.3, 0, 10).cyl(0xa83028, 0, -0.05, -0.75, 0.09, 1.0, 0.04, 7, 'plain', 1.57).box(0xf6f4ee, 0, 0, -1.2, 0.04, 0.34, 0.2).cyl(0x55595c, 0, 0.25, 0, 0.025, 0.16);
        for (const k of [-1, 1])
            h.box(0x33383c, k * 0.22, -0.4, 0.05, 0.03, 0.03, 0.9).cyl(0x33383c, k * 0.2, -0.38, 0.15, 0.012, 0.2).cyl(0x33383c, k * 0.2, -0.38, -0.15, 0.012, 0.2);
        const he = new THREE.Group(), ro = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.015, 0.07), new THREE.MeshBasicMaterial({ color: 0x2a2f33 })), ds = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28).rotateX(-1.571), new THREE.MeshBasicMaterial({ color: 0x40484c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
        ro.position.y = ds.position.y = 0.42;
        he.add(this.mesh(h), ro, ds);
        this.ticks.push(t => { ro.rotation.y = t * 26; });
        this.fly(he, new Track(smooth([[27, 16.6, -4], [33, 19, 3], [42, 22, -1], [44, 25, -9], [31, 23, -7], [23, 19, -4]], 12, true), true), () => 2.4, 0.5, 0, false);
        // paragliders over Phewa Lake
        for (let i = 0; i < 4; i++) {
            const c = [0xf0b22e, 0xe0452f, 0x2f8fc0, 0xe2679a][i], g = new Bag().at(0, 0, 0);
            for (let k = 0; k < 11; k++) {
                const a = (k - 5) * 0.2;
                g.box(k % 3 === 1 ? 0xffffff : c, Math.sin(a) * 1.15, Math.cos(a) * 1.15 + 0.25, 0, 0.25, 0.05, 0.52, 0, 'plain', 0, -a);
            }
            g.ball(0x2c3e5a, 0, -0.08, 0, 0.07, 0.12, 0.13, 0, 7).ball(0xf2c62e, 0, 0.09, 0.02, 0.06, 0.06, 0.06, 0, 7).ball(0xb9794f, 0, -0.02, 0.1, 0.05, 0.05, 0.08, 0, 6);
            const o = new THREE.Group();
            o.add(this.mesh(g));
            const l = [];
            for (let k = 0; k < 11; k += 2) {
                const a = (k - 5) * 0.2;
                l.push(0, 0.05, 0, Math.sin(a) * 1.15, Math.cos(a) * 1.15 + 0.25, 0);
            }
            const lg = new THREE.BufferGeometry();
            lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
            o.add(new THREE.LineSegments(lg, this.wire({ color: 0x55595c })));
            const q = i * 1.57, cx = 31 + Math.cos(q) * 7, cz = 19 + Math.sin(q) * 5;
            o.scale.setScalar(1.4);
            this.fly(o, new Track(smooth(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 6.283 + q; return [cx + Math.cos(a) * (6 + i), 11.7 + i * 3.3 + Math.sin(a * 2) * 1.3, cz + Math.sin(a) * (5 + i * 0.6)]; }), 6, true), true), () => 1.5 + i * 0.12, 0.8, 0, false);
            if (!i)
                this.focus.glider = o;
        }
        // hot-air balloon
        {
            const g = new Bag().at(0, 0, 0), n = 16;
            for (let i = 0; i < n; i++) {
                const c = [0xc8302a, 0xf6f0df, 0x1d4f9e, 0xf6f0df][i % 4], A = (k) => k / n * 6.283, P = (p, k) => { const r = 1.5 * Math.sin(p) * (p > 1.9 ? 1 - (p - 1.9) * 0.18 : 1); return [Math.sin(A(k)) * r, 1.9 + 1.65 * Math.cos(p), Math.cos(A(k)) * r]; };
                for (let k = 0; k < 9; k++) {
                    const p = k * 0.31, e = p + 0.31;
                    g.quad(c, P(e, i), P(e, i + 1), P(p, i + 1), P(p, i));
                }
            }
            g.box(0x9a6a3c, 0, -0.75, 0, 0.42, 0.32, 0.42, 0, 'straw');
            for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
                g.cyl(0x55595c, i * 0.2, -0.45, k * 0.2, 0.012, 1.0);
            const o = this.mesh(g);
            this.group.add(o);
            this.ticks.push(t => o.position.set(15 + Math.sin(t * 0.03) * 7, 25 + Math.sin(t * 0.21) * 0.9, 9 + Math.cos(t * 0.024) * 5));
        }
        // eagles over the ridges, pigeons over the stupa
        const wing = (c, s) => { const o = new THREE.Group(), mk = (k) => { const w = new Bag().at(0, 0, 0); w.quad(c, [0, 0, 0.16], [0, 0, -0.12], [k * 0.5, 0.03, -0.14], [k * 0.55, 0.04, 0.1]).quad(c, [k * 0.5, 0.03, -0.14], [k * 1.05, 0, -0.1], [k * 1.0, 0, -0.06], [k * 0.55, 0.04, 0.1]); return this.mesh(w); }, l = mk(-1), r = mk(1), b = new Bag().at(0, 0, 0); b.ball(c, 0, 0, 0, 0.08, 0.08, 0.26, 0, 7); o.add(l, r, this.mesh(b)); o.scale.setScalar(s); return { o, l, r }; };
        const R = rng(91);
        for (let i = 0; i < 6; i++) {
            const w = wing(0x4a3524, 0.8), cx = -22 + i * 11, cz = -5 + (i % 2) * 7;
            this.fly(w.o, new Track(smooth(Array.from({ length: 10 }, (_, k) => { const a = k / 10 * 6.283 * (i % 2 ? 1 : -1); return [cx + Math.cos(a) * (6 + i % 3 * 2), 22 + (i % 3) * 2.6 + Math.sin(a * 2), cz + Math.sin(a) * 5]; }), 6, true), true), () => 2.2, 0.7);
            this.ticks.push(t => { const f = Math.max(0, Math.sin(t * 0.35 + i * 2)) * Math.sin(t * 5 + i) * 0.45 + 0.12; w.l.rotation.z = -f; w.r.rotation.z = f; });
        }
        for (let i = 0; i < 22; i++) {
            const w = wing(i % 3 ? 0xd9dde2 : 0x7d858e, 0.24), r = 5.9 + (i % 4) * 0.75 + R() * 0.4, h = 7.2 + (i * 7 % 11) * 0.34, q = i * 0.13 + R() * 0.05, v = 0.44;
            this.group.add(w.o);
            this.ticks.push(t => { const a = t * v + q; w.o.position.set(-37 + Math.cos(a) * r, h + Math.sin(a * 3 + q) * 0.7, 19 + Math.sin(a) * r); w.o.rotation.y = -a; const f = Math.sin(t * 13 + q * 5) * 0.7; w.l.rotation.z = -f; w.r.rotation.z = f; });
        }
        this.kites();
    }
    boats() {
        const lv = this.I.layout.lake, R = rng(19);
        const mk = (c, inner, row) => { const b = new Bag().at(0, 0, 0), S = (u) => [0.3 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) + 0.02, 0.2 + 0.18 * u * u]; for (let i = 0; i < 12; i++) {
            const u = i / 6 - 1, v = (i + 1) / 6 - 1, [w0, h0] = S(u), [w1, h1] = S(v), z0 = u * 1.15, z1 = v * 1.15;
            for (const k of [-1, 1]) {
                b.quad(c, [k * w0 * 0.6, -0.08, z0 * 0.9], [k * w1 * 0.6, -0.08, z1 * 0.9], [k * w1, h1, z1], [k * w0, h0, z0]).quad(inner, [k * w1 * 0.55, 0, z1 * 0.9], [k * w0 * 0.55, 0, z0 * 0.9], [k * w0 * 0.96, h0, z0], [k * w1 * 0.96, h1, z1]);
            }
            b.quad(inner, [-w0 * 0.6, 0.0, z0 * 0.9], [-w1 * 0.6, 0.0, z1 * 0.9], [w1 * 0.6, 0.0, z1 * 0.9], [w0 * 0.6, 0.0, z0 * 0.9]);
        } for (const z of [-0.5, 0.05, 0.55])
            b.box(0x8a5b36, 0, 0.12, z, 0.5, 0.04, 0.16); if (row) {
            for (const [z, t] of [[-0.5, 0xc2264a], [0.1, 0xf0efe8], [0.55, 0x2f8fc0]])
                b.cyl(t, 0, 0.14, z, 0.08, 0.26, 0.06, 7).ball(0xb9794f, 0, 0.47, z, 0.06, 0.07, 0.06, 0, 7).ball(0x1d1512, 0, 0.5, z - 0.01, 0.062, 0.055, 0.06, 0, 7);
            b.cyl(0x7a5a3a, 0.3, 0.05, 0.62, 0.014, 0.8, 0.014, 4, 'plain', 0.6, -0.6);
        } return b.geometry(); };
        const C = [[0x2f7fc0, 0xf0b22e], [0xe0452f, 0x7fc4e0], [0xf0b22e, 0x2f7a4c], [0x2f7a4c, 0xe06a2c], [0xe2679a, 0x7fd0c0]];
        for (let i = 0; i < 5; i++) {
            const o = new THREE.Mesh(mk(C[i][0], C[i][1], true), this.solid);
            this.group.add(o);
            const q = i * 1.3, cx = i ? 31.3 + i * 1.05 : 31.0, cz = i ? 20.9 + i * 0.15 : 20.7, rx = i ? 4.2 + i * 2.4 - (i > 3 ? 0.6 : 0) : 4.2, rz = i ? 4.4 + i * 1.55 : 4.2;
            this.ticks.push(t => { const a = t * (0.035 - i * 0.003) * (i % 2 ? -1 : 1) + q, d = i % 2 ? -1 : 1; o.position.set(cx + Math.cos(a) * rx, lv - 0.02 + Math.sin(t * 1.3 + i) * 0.03, cz + Math.sin(a) * rz); o.rotation.set(Math.sin(t * 1.1 + i) * 0.03, Math.atan2(-Math.sin(a) * rx * d, Math.cos(a) * rz * d), Math.sin(t * 0.9 + i) * 0.04); });
            if (!i)
                this.focus.boat = o;
        }
        for (let i = 0; i < 12; i++) {
            const o = new THREE.Mesh(mk(C[(i + 2) % 5][0], C[(i + 2) % 5][1], false), this.solid);
            const [dx, dz, da, along] = i < 6 ? [16.6, 22.8, 1.45, 2.3 + (i >> 1) * 0.86] : [17.6, 28.6, 1.1, 0.95 + (i - 6) * 0.82], sd = i > 5 || i % 2 ? 1 : -1, x = dx + Math.sin(da) * along + Math.cos(da) * 1.86 * sd, z = dz + Math.cos(da) * along - Math.sin(da) * 1.86 * sd;
            if (i > 9) {
                o.position.set(i > 10 ? 32.8 : 29.2, lv, 22.86);
                o.rotation.y = Math.PI / 2 + (i > 10 ? 0.05 : -0.06);
            }
            else {
                o.position.set(x, lv, z);
                o.rotation.y = da + Math.PI / 2 + (R() - 0.5) * 0.08;
            }
            this.group.add(o);
            this.ticks.push(t => { o.position.y = lv - 0.02 + Math.sin(t * 1.2 + i * 1.7) * 0.025; o.rotation.z = Math.sin(t + i) * 0.03; });
        }
        // fish by the cut edge of the lake
        const f = new Bag().at(0, 0, 0);
        f.ball(0xf08a3c, 0, 0, 0, 0.05, 0.1, 0.2, 0, 8).quad(0xf8b46a, [0, 0, -0.17], [0, -0.09, -0.32], [0, 0.09, -0.32], [0, 0, -0.17]);
        const g = f.geometry(), m = new THREE.InstancedMesh(g, this.solid, 14);
        m.frustumCulled = false;
        this.group.add(m);
        const S = Array.from({ length: 14 }, () => ({ a: 0.42 + R() * 0.42, d: 0.5 + R() * 1.7, v: (R() - 0.5) * 0.04, q: R() * 6 }));
        const o = this.o;
        this.ticks.push(t => { S.forEach((s, i) => { const a = s.a + Math.sin(t * s.v * 3 + s.q) * 0.12, r = rim(a) * 0.992, dir = Math.cos(t * s.v * 3 + s.q) * s.v > 0 ? 1 : -1; const x = Math.cos(a) * r * IW, z = Math.sin(a) * r * ID, by = this.I.y(x * 0.99, z * 0.99); o.position.set(x, Math.max(lv - s.d - 0.15, by + 0.2), z); o.rotation.set(0, Math.atan2(-Math.sin(a) * IW * dir, Math.cos(a) * ID * dir) + Math.sin(t * 6 + i) * 0.2, 0); o.scale.setScalar(by < lv - 0.8 ? 1.1 : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
    }
    /** One soft shadow, for something that never moves or, with a slot of its own, for something that does. */
    cast(x, y, z, w, tall, slot = this.feet++) { const h = Math.hypot(SUN.x, SUN.z), sx = -SUN.x / h, sz = -SUN.z / h, l = tall * h / SUN.y, b = w * 0.45, x0 = x - sx * b, z0 = z - sz * b, Z = new THREE.Vector3(sx * (l + b), Math.max(-0.5 * l, Math.min(0.5 * l, this.I.y(x + sx * l, z + sz * l) - y)), sz * (l + b)), X = new THREE.Vector3(-sz, 0, sx).multiplyScalar(-w), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); this.shade.setMatrixAt(slot, new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x0 + Z.x / 2, y + Z.y / 2 + 0.025, z0 + Z.z / 2)); }
    solo = figure('solo');
    one(k) { const o = new THREE.Mesh(this.body(k), this.solo); o.geometry.computeBoundingSphere(); return o; }
    /** Stories told by figures that keep still, and by small things that move only while someone is near enough to see them. */
    stories() {
        const I = this.I, still = figure('still'), rot = new THREE.Euler(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), N = new THREE.Vector3(), one = new THREE.Vector3(), o = this.o;
        // everybody of one region in a single mesh: one draw, culled as a whole
        for (const list of Object.values(FOLK)) {
            const G = list.map(([k]) => this.body(k)), nv = G.reduce((n, g) => n + g.attributes.position.count, 0), ni = G.reduce((n, g) => n + g.index.count, 0), pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), foot = new Float32Array(nv * 3), idx = new Uint32Array(ni);
            let v = 0, e = 0;
            list.forEach(([k, x, z, yaw, size, lift = 0, sunny = 0, floor], j) => {
                const g = G[j], y = floor ?? I.y(x, z) + lift, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.col.array, X = g.index;
                q.setFromEuler(rot.set(0, yaw, 0));
                M.compose(P.set(x, y, z), q, one.setScalar(size));
                g.computeBoundingBox();
                const b = g.boundingBox;
                this.cast(x, y, z, Math.min(b.max.x - b.min.x, 0.5) * size * 0.8, b.max.y * size);
                for (let i = 0; i < p.count; i++) {
                    P.fromBufferAttribute(p, i).applyMatrix4(M).toArray(pos, (v + i) * 3);
                    N.fromBufferAttribute(n, i).applyQuaternion(q);
                    nor[(v + i) * 4] = N.x * 127;
                    nor[(v + i) * 4 + 1] = N.y * 127;
                    nor[(v + i) * 4 + 2] = N.z * 127;
                    foot[(v + i) * 3] = x;
                    foot[(v + i) * 3 + 1] = y + sunny;
                    foot[(v + i) * 3 + 2] = z;
                }
                col.set(c, v * 4);
                for (let i = 0; i < X.count; i++)
                    idx[e++] = X.getX(i) + v;
                v += p.count;
                void k;
            });
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
            g.setAttribute('col', new THREE.BufferAttribute(col, 4, true));
            g.setAttribute('foot', new THREE.BufferAttribute(foot, 3));
            g.setIndex(new THREE.BufferAttribute(idx, 1));
            g.computeBoundingSphere();
            const m = new THREE.Mesh(g, still), s = g.boundingSphere;
            m.matrixAutoUpdate = false;
            this.prop(s.center.x, s.center.y, s.center.z, s.radius, 72 + s.radius, [m]);
        }
        const sag = (a, b, d, u, out) => { out.lerpVectors(a, b, u); out.y -= Math.sin(u * Math.PI) * d; return out; }, end = (p) => new THREE.Vector3(p[0], I.y(p[0], p[2]) + p[1], p[2]), ropes = [], rope = (a, b, d) => { for (let i = 0; i < 24; i++)
            ropes.push(...sag(a, b, d, i / 24, P).toArray(), ...sag(a, b, d, (i + 1) / 24, N).toArray()); };
        const za = end(ZIP.a), zb = end(ZIP.b), ta = end(TUIN.a), tb = end(TUIN.b);
        za.y += 0.02;
        rope(za, zb, 0.55);
        rope(ta, tb, 0.28);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3));
        const lines = new THREE.LineSegments(lg, this.wire({ color: 0x3c4146 }));
        lines.matrixAutoUpdate = false;
        this.group.add(lines);
        // the zip line: a ride down, a rest, and the next one starts at the top
        const straps = new Bag().at(0, 0, 0);
        straps.box(0x2c3034, 0, -0.03, 0, 0.05, 0.07, 0.16).cyl(0xd8442e, 0.03, -0.42, 0, 0.008, 0.4).cyl(0xd8442e, -0.03, -0.42, 0, 0.008, 0.4);
        const sg = straps.geometry(), hang = (k) => { const r = new THREE.Group(), f = this.one(k); f.position.y = -0.66; r.add(f, new THREE.Mesh(sg, this.solid)); return r; };
        const flyer = hang('rider'), Y0 = Math.atan2(zb.x - za.x, zb.z - za.z);
        this.focus.zip = flyer;
        flyer.name = 'zip';
        this.prop((za.x + zb.x) / 2, (za.y + zb.y) / 2, (za.z + zb.z) / 2, 13, 78, [flyer], 1, t => { const c = (t + 3) % 17, u = Math.min(1, Math.max(0, (c - 1.5) / 9.5)), s = u < 1 ? u * u * (1.55 - 0.55 * u) : 1; sag(za, zb, 0.55, 0.035 + s * 0.925, flyer.position); flyer.rotation.set(0, Y0 + Math.sin(t * 0.7) * 0.18, Math.sin(t * 1.9) * 0.06); });
        // the tuin: a sling under a pulley, hauled across and back
        const sling = hang('rider');
        sling.name = 'tuin';
        const Y1 = Math.atan2(tb.x - ta.x, tb.z - ta.z);
        this.prop(4.4, 6, -3, 6, 62, [sling], 2, t => { const c = (t % 36) / 36, out = c < 0.5, k = out ? c * 2 : 2 - c * 2, u = Math.min(1, Math.max(0, (k - 0.12) / 0.76)), s = u * u * (3 - 2 * u); sag(ta, tb, 0.28, 0.07 + s * 0.86, sling.position); sling.rotation.set(Math.sin(t * 2.3) * 0.05 * (u > 0 && u < 1 ? 1 : 0.3), Y1 + (out ? 0 : Math.PI), 0); });
        // the honey hunter: he works on a rope ladder that turns and sways, cuts at the comb with a long bamboo pole, and the basket goes down to the men at the fire and comes back
        {
            const [x, y, z] = HONEY.top, b = new Bag().at(0, 0, 0), swing = new THREE.Group(), L = HONEY.long, F = HONEY.face, ang = (d) => (F - Math.PI) * Math.exp(-(((d - HONEY.man + 0.35) / 1.25) ** 2)), S = (d, k) => { const a = ang(d), w = k * 0.088; return [Math.cos(a) * w + Math.sin(d * 1.3) * 0.02, -d, -Math.sin(a) * w + Math.sin(d * 0.9) * 0.02]; }, U = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), E = new THREE.Euler(), bar = (c, p, q, r) => { D.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const l = D.length(); E.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(U, D.normalize())); b.add(new THREE.CylinderGeometry(1, 1, 1, 5).toNonIndexed(), c, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, r, l, r, E.x, E.y, E.z); };
            const step = 0.1, N = Math.round(L / step);
            for (let i = 0; i < N; i++)
                for (const k of [-1, 1])
                    bar(0xb79a66, S(i * step, k), S((i + 1) * step, k), 0.0125);
            for (let d = 0.16; d < L; d += 0.13) {
                const p = S(d, -1.25), q = S(d, 1.25);
                bar(0x8a6236, p, q, 0.0125);
            }
            const man = this.one('honeyman'), n = [Math.sin(F), 0, Math.cos(F)], pole = new Bag().at(0, 0, 0);
            man.position.set(-n[0] * 0.082, -HONEY.man - 0.30, -n[2] * 0.082);
            man.rotation.y = F;
            swing.add(new THREE.Mesh(b.geometry(), this.solid), man);
            const s = 0.36, hand = new THREE.Vector3(0.25 * s, 1.42 * s, 0.40 * s).applyAxisAngle(U, F).add(man.position), aim = new THREE.Vector3(HONEY.comb[0] - x + 0.05, HONEY.comb[1] - y - 0.20, HONEY.comb[2] - z + 0.10).sub(hand), reach = aim.length();
            pole.cyl(0xc9a85c, 0, -0.42, 0, 0.0125, reach + 0.42, 0.009, 6);
            for (let i = 0; i < 9; i++)
                pole.cyl(0x8f7434, 0, -0.36 + i * 0.16, 0, 0.0150, 0.012, 0.0150, 6);
            pole.box(0x8b9298, 0.012, reach - 0.02, 0, 0.018, 0.075, 0.006, 0, 'plain', 0, -0.35).box(0xa9b0b5, 0.040, reach + 0.040, 0, 0.014, 0.060, 0.005, 0, 'plain', 0, -1.05);
            const rod = new THREE.Mesh(pole.geometry(), this.solid);
            rod.position.copy(hand);
            const base = new THREE.Quaternion().setFromUnitVectors(U, aim.clone().normalize()), turn = new THREE.Quaternion(), side = new THREE.Vector3().crossVectors(aim, U).normalize();
            swing.add(rod);
            swing.position.set(x, y, z);
            swing.name = 'honey';
            const bk = new Bag().at(0, 0, 0);
            bk.cyl(0xb08850, 0, -0.30, 0, 0.105, 0.24, 0.150, 14, 'straw').cyl(0x8f6a38, 0, -0.075, 0, 0.158, 0.03, 0.158, 14).ball(0x4f7a34, 0, -0.07, 0, 0.145, 0.05, 0.145, 0, 10);
            for (let i = 0; i < 5; i++)
                bk.ball([0xe6b64c, 0xdca63c, 0xf0d58a][i % 3], Math.sin(i * 2.5) * 0.07, -0.035, Math.cos(i * 2.5) * 0.07, 0.055, 0.035, 0.05, i, 7);
            for (const k of [-1, 1])
                bk.cyl(0xb79a66, k * 0.07, -0.07, 0, 0.007, 0.16, 0.007, 4, 'plain', 0, k * 0.95);
            const basket = new THREE.Mesh(bk.geometry(), this.solid), line = new Bag().at(0, 0, 0);
            line.cyl(0xb79a66, 0, -1, 0, 0.008, 1, 0.008, 4);
            const rope = new THREE.Mesh(line.geometry(), this.solid), R0 = new THREE.Vector3(...HONEY.reel), low = I.y(20.05, 5.0) + 0.42, V = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0);
            rope.position.copy(R0);
            this.prop(19.6, 6.4, 4.4, 3.4, 58, [swing, basket, rope], 1, t => {
                const day = night.value < 0.5;
                man.visible = rod.visible = day;
                swing.rotation.set(Math.sin(t * 0.83) * 0.010, 0, Math.sin(t * 0.61 + 1) * 0.013);
                man.rotation.set(Math.sin(t * 1.1) * 0.03, F + Math.sin(t * 0.7) * 0.05, 0);
                const c = (t % 34) / 34, work = c < 0.46 || c > 0.94 ? 1 : 0.25, e = Math.sin(t * 5.2) * 0.055 * work + Math.sin(t * 0.9) * 0.05;
                turn.setFromAxisAngle(side, e);
                rod.quaternion.multiplyQuaternions(turn, base);
                rod.position.copy(hand).addScaledVector(aim, Math.sin(t * 5.2 + 0.8) * 0.030 * work);
                const f = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); }, d = f((c - 0.46) / 0.18) - f((c - 0.76) / 0.18);
                V.set(HONEY.reel[0] + 0.06 * d + Math.sin(t * 1.3) * 0.02, HONEY.reel[1] - 1.15 + (low - HONEY.reel[1] + 1.15) * d, HONEY.reel[2] + 0.62 * d + Math.sin(t * 1.0 + 1) * 0.02);
                basket.position.copy(V);
                basket.rotation.y = Math.sin(t * 0.5) * 0.6;
                V.sub(R0);
                const l = V.length();
                rope.scale.set(1, l, 1);
                rope.quaternion.setFromUnitVectors(DN, V.multiplyScalar(1 / l));
            });
        }
        // the Dashain swing
        {
            const [x, z, a] = SWING, H = 3.12, L = 2.62, y = I.y(x, z), b = new Bag().at(0, 0, 0);
            for (const k of [-1, 1])
                b.cyl(0xc9b48a, k * 0.075, -L, 0, 0.011, L, 0.011, 5);
            b.box(0x8f6740, 0, -L - 0.02, 0.02, 0.26, 0.025, 0.12);
            const s = new THREE.Group(), girl = this.one('swinger');
            girl.position.set(0, -L - 0.13, -0.03);
            s.add(girl, new THREE.Mesh(b.geometry(), this.solid));
            s.name = 'swing';
            s.position.set(x, y + H, z);
            s.rotation.order = 'YXZ';
            this.prop(x, y + 1.6, z, 2.4, 62, [s], 1, t => { const day = night.value < 0.5; girl.visible = day; s.rotation.set(day ? Math.sin(t * 1.75) * (0.42 + 0.14 * Math.sin(t * 0.13)) : 0, a, 0); });
        }
        // prayer wheels, turning clockwise as people pass
        {
            const [x, z, a, n] = WHEELS, y = I.y(x, z), b = new Bag().at(0, 0, 0), c = Math.cos(a), s = Math.sin(a);
            b.cyl(0xb87a3a, 0, 0, 0, 0.125, 0.42, 0.125, 12);
            for (const h of [0, 0.38])
                b.cyl(0xf0c860, 0, h, 0, 0.133, 0.04, 0.133, 12);
            for (let i = 0; i < 6; i++) {
                const q = i * 1.047;
                b.box(0xf4d27a, Math.sin(q) * 0.125, 0.13, Math.cos(q) * 0.125, 0.06, 0.15, 0.012, q).box(0x8a1d28, Math.sin(q) * 0.13, 0.16, Math.cos(q) * 0.13, 0.016, 0.09, 0.012, q);
            }
            const m = new THREE.InstancedMesh(b.geometry(), this.solid, n), turn = (t) => { for (let i = 0; i < n; i++) {
                const e = (i + 0.5 - n / 2) * 0.33;
                o.position.set(x + c * e, y + 0.33, z - s * e);
                o.rotation.set(0, -t * (0.55 + 0.5 * Math.max(0, Math.sin(t * 0.21 - i * 0.55))) - i, 0);
                o.scale.setScalar(1);
                o.updateMatrix();
                m.setMatrixAt(i, o.matrix);
            } m.instanceMatrix.needsUpdate = true; };
            turn(0);
            m.computeBoundingSphere();
            m.matrixAutoUpdate = false;
            this.prop(x, y + 0.5, z, 1.6, 44, [m], 3, turn);
        }
        // a dugout canoe on the jungle stream, its boatman leaning on a pole
        {
            const [x, z, a, far] = CANOE, B = smooth(I.layout.brook, 6), near = B.reduce((m, p) => Math.hypot(p[0] - x, p[2] - z) < Math.hypot(m[0] - x, m[2] - z) ? p : m), lv = near[1] + 0.0, b = new Bag().at(0, 0, 0), w = (u) => 0.155 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)) + 0.02;
            for (let i = 0; i < 10; i++) {
                const u = i / 5 - 1, v = (i + 1) / 5 - 1, h = (e) => 0.11 + 0.05 * e * e;
                for (const k of [-1, 1])
                    b.quad(0x6b4a2e, [k * w(u) * 0.55, -0.06, u * 0.95], [k * w(v) * 0.55, -0.06, v * 0.95], [k * w(v), h(v), v], [k * w(u), h(u), u], 'wood').quad(0x4a3020, [k * w(v) * 0.8, h(v), v], [k * w(u) * 0.8, h(u), u], [k * w(u) * 0.4, 0.0, u * 0.92], [k * w(v) * 0.4, 0.0, v * 0.92], 'wood').quad(0x7a5636, [k * w(u), h(u), u], [k * w(v), h(v), v], [k * w(v) * 0.8, h(v), v], [k * w(u) * 0.8, h(u), u], 'wood');
                b.quad(0x4a3020, [-w(u) * 0.4, 0, u * 0.92], [-w(v) * 0.4, 0, v * 0.92], [w(v) * 0.4, 0, v * 0.92], [w(u) * 0.4, 0, u * 0.92], 'wood');
            }
            b.box(0x7a5636, 0, 0.09, 0.35, 0.26, 0.02, 0.09);
            b.cyl(0xb99a55, 0.115, -0.3, -0.42, 0.012, 1.15, 0.012, 5, 'plain', 0.10, -0.04);
            const s = new THREE.Group(), man = this.one('person7');
            man.position.set(0, 0.0, -0.5);
            man.scale.setScalar(0.95);
            s.add(man, new THREE.Mesh(b.geometry(), this.solid));
            s.name = 'canoe';
            s.position.set(x, lv, z);
            s.rotation.order = 'YXZ';
            this.prop(x, lv + 0.3, z, 1.6, 48, [s], 2, t => { const d = Math.sin(t * 0.11) * far; s.position.set(near[0] + Math.sin(a) * d, lv + Math.sin(t * 1.1) * 0.012, near[2] + Math.cos(a) * d); s.rotation.set(0, a + Math.sin(t * 0.3) * 0.05, Math.sin(t * 0.9) * 0.03); });
        }
        // white water: an inflatable raft with a guide and four paddlers comes down the rapids, rests in the pool above the road, and starts again at the top
        {
            const b = new Bag().at(0, 0, 0), tube = 0xe0452f, R0 = 0.095;
            for (const k of [-1, 1]) {
                b.add(new THREE.CapsuleGeometry(R0, 0.86, 3, 9).toNonIndexed(), tube, k * 0.26, 0.10, 0, 1, 1, 1, Math.PI / 2);
                for (const e of [-1, 1])
                    b.add(new THREE.CapsuleGeometry(R0, 0.24, 3, 9).toNonIndexed(), tube, k * 0.155, 0.13, e * 0.54, 1, 1, 1, 0, k * e * 0.75, Math.PI / 2);
            }
            for (const e of [-0.24, 0.12])
                b.add(new THREE.CapsuleGeometry(0.06, 0.34, 3, 8).toNonIndexed(), 0xf2c62e, 0, 0.12, e, 1, 1, 1, 0, 0, Math.PI / 2);
            b.box(0x33383c, 0, 0.03, 0, 0.44, 0.03, 0.92);
            for (const [x, z, h, v] of [[-0.24, 0.26, 0xf2c62e, 0x2f6fc0], [0.24, 0.26, 0xf4efe4, 0x2f6fc0], [-0.24, -0.10, 0xe0452f, 0x2f6fc0], [0.24, -0.10, 0x2f8fc0, 0x2f6fc0], [0.02, -0.52, 0x1c2340, 0xe08a1c]]) {
                const s = x > 0 ? 1 : -1;
                b.cyl(v, x, 0.17, z, 0.068, 0.17, 0.076, 8).ball(0xb9794f, x, 0.405, z + 0.012, 0.043, 0.05, 0.045, 0, 8).ball(h, x, 0.43, z, 0.053, 0.042, 0.058, 0, 9);
                b.add(new THREE.CapsuleGeometry(0.024, 0.13, 2, 6).toNonIndexed(), 0xb9794f, x + s * 0.06, 0.28, z + 0.07, 1, 1, 1, 0.9, 0, s * 0.5).add(new THREE.CapsuleGeometry(0.030, 0.12, 2, 6).toNonIndexed(), 0x2c3e5a, x - s * 0.02, 0.17, z + 0.10, 1, 1, 1, Math.PI / 2, 0, 0);
                b.cyl(0xe8e4d6, x + s * 0.11, -0.02, z + 0.12, 0.010, 0.42, 0.010, 5, 'plain', 0.25, s * 0.45).box(0xf2c62e, x + s * 0.20, -0.06, z + 0.07, 0.065, 0.12, 0.012, 0, 'plain', 0.25, s * 0.45);
            }
            const raft = new THREE.Mesh(b.geometry(), this.solid), riv = smooth(I.layout.river, 8).filter(p => p[2] > -1.6 && p[2] < 9.9), T = new Track(riv), A = new THREE.Vector3(), B = new THREE.Vector3(), LAP = 22;
            raft.rotation.order = 'YXZ';
            this.focus.raft = raft;
            raft.name = 'raft';
            this.prop(5, 4, 1.5, 11, 78, [raft], 1, t => { const c = t % LAP, u = Math.min(1, c / 13.5), d = (u * 0.86 + 0.14 * u * u * (3 - 2 * u)) * (T.length - 0.8), k = Math.min(1, c / 0.8, (LAP - c) / 0.8), w = u < 1 ? 1 : 0.35; T.at(d, A); T.at(d + 0.7, B); raft.scale.setScalar(Math.max(0.001, k * k * (3 - 2 * k))); raft.position.set((A.x + B.x) / 2 + Math.sin(c * 0.9) * 0.22, (A.y + B.y) / 2 - 0.03 + Math.sin(c * 3.1) * 0.035 * w, (A.z + B.z) / 2); raft.rotation.set(Math.atan2(A.y - B.y, Math.hypot(B.x - A.x, B.z - A.z)) + Math.sin(c * 2.7) * 0.10 * w, Math.atan2(B.x - A.x, B.z - A.z) + Math.sin(c * 0.8) * 0.16, Math.sin(c * 2.2) * 0.09 * w); });
        }
    }
    /** Strings of prayer flags in the fixed order blue, white, red, green, yellow. */
    prayer(list) {
        const pos = [], col = [], ph = [], line = [], C = [0x1f63c0, 0xf8f6ee, 0xa83028, 0x2a9a50, 0xf4c02a].map(c => new THREE.Color(c));
        let n = 0;
        for (const f of [...list, ...this.strings]) {
            const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]), N = Math.max(4, Math.round(L / 0.33)), P = (t) => [f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t - Math.sin(t * Math.PI) * f.sag, f.a[2] + (f.b[2] - f.a[2]) * t];
            for (let i = 0; i < N; i++) {
                const p = P(i / N), e = P((i + 1) / N), q = P((i + 0.86) / N), c = C[i % 5], h = 0.25;
                line.push(...p, ...e);
                const v = [p, q, [q[0], q[1] - h, q[2]], [p[0], p[1] - h, p[2]]];
                for (const k of [0, 3, 1, 1, 3, 2]) {
                    pos.push(...v[k]);
                    col.push(c.r, c.g, c.b);
                    ph.push(k > 1 ? 1 : 0, n * 0.7 + (k === 1 || k === 2 ? 0.7 : 0));
                }
                n++;
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 2));
        g.setAttribute('tone', g.attributes.color);
        g.deleteAttribute('color');
        g.deleteAttribute('normal');
        const m = cloth();
        const o = new THREE.Mesh(g, m);
        this.group.add(o);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
        this.group.add(new THREE.LineSegments(lg, this.wire({ color: 0x8a8578 })));
    }
    /** Nepal's flag: two joined pennants, crimson with a blue border, moon above sun. */
    national() {
        const c = document.createElement('canvas');
        c.width = 420;
        c.height = 512;
        const x = c.getContext('2d'), P = (k) => { x.beginPath(); x.moveTo(14 + k, 14 + k * 1.9); x.lineTo(404 - k * 2.7, 262 - k); x.lineTo(168 - k * 0.2 + k * 0.9, 262 - k); x.lineTo(404 - k * 2.5, 498 - k); x.lineTo(14 + k, 498 - k); x.closePath(); };
        P(0);
        x.fillStyle = '#003893';
        x.fill();
        P(17);
        x.fillStyle = '#dc143c';
        x.fill();
        x.fillStyle = '#fff';
        const star = (cx, cy, r, q, n, half = false) => { x.beginPath(); for (let i = 0; i <= n * 2; i++) {
            const a = (half ? Math.PI : 0) + i / (n * 2) * Math.PI * (half ? 1 : 2), e = i % 2 ? r : q;
            x.lineTo(cx + Math.cos(a) * e, cy + Math.sin(a) * e);
        } x.fill(); };
        star(112, 392, 62, 38, 12);
        x.beginPath();
        x.arc(112, 172, 48, 0, Math.PI);
        x.arc(112, 158, 50, Math.PI * 0.93, Math.PI * 0.07, true);
        x.fill();
        star(112, 182, 36, 22, 8, true);
        x.fillRect(90, 180, 44, 12);
        const tx = new THREE.CanvasTexture(c);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = 4;
        const m = cloth(tx);
        for (const [px, pz, h, s] of POLES) {
            const y = this.I.y(px, pz);
            const g = new THREE.PlaneGeometry(0.82 * s, s, 12, 4).translate(0.41 * s, 0, 0), f = new THREE.Mesh(g, m);
            f.position.set(px + 0.05, y + h - s * 0.55, pz);
            f.rotation.y = -0.35;
            this.group.add(f);
        }
    }
}
