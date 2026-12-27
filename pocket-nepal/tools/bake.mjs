// Models what the first world file does not hold and lights it once, here, so that the page only has to draw it.
// node tools/bake.mjs  ->  data/more.png
import './hook.mjs';
import { ground, read, Pack } from './pack.mjs';
import { DOME, Rays } from './rays.mjs';
const THREE = await import('three'), { Bag } = await import('../js/kit.js'), { SUN } = await import('../js/shade.js');
const T = await import('./temple.mjs'), at = (f) => new URL('../' + f, import.meta.url);
T.use(THREE);
const world = read(at('data/world.png')), pack = new Pack(), head = {};
const sun = [SUN.x, SUN.y, SUN.z];
/* ---- the old stone temple is taken out of the world: which triangles go, as runs of [first, how many] ---- */
const P = T.PLACE, near = [], runs = [];
{
    const id = world.head.meshes.findIndex(q => q.lo[0] < P.x && q.hi[0] > P.x && q.lo[2] < P.z && q.hi[2] > P.z && q.hi[1] > 6), q = world.head.meshes[id], V = new Uint16Array(world.data, q.p, q.v * 4), X = q.b ? new Uint32Array(world.data, q.x, q.i) : new Uint16Array(world.data, q.x, q.i), v = (k, j) => V[k * 4 + j] * world.head.st + world.head.lo[j], c = Math.cos(P.turn), s = Math.sin(P.turn);
    for (let t = 0; t < q.i / 3; t++) {
        const A = [0, 1, 2].map(k => [0, 1, 2].map(j => v(X[t * 3 + k], j))), go = A.every(a => { const dx = a[0] - P.x, dz = a[2] - P.z; return Math.abs(dx * c - dz * s) < 1.78 && Math.abs(dx * s + dz * c) < 1.78 && a[1] > 1.2 && a[1] < 8; });
        if (go) { const l = runs[runs.length - 1]; if (l && l[0] + l[1] === t) l[1]++; else runs.push([t, 1]); }
        else if (A.some(a => Math.hypot(a[0] - P.x, a[2] - P.z) < 11)) near.push(...A.flat());
    }
    head.cut = [{ mesh: id, runs }];
    console.log('old temple:', runs.reduce((n, r) => n + r[1], 0), 'triangles in', runs.length, 'runs; neighbours', near.length / 9);
}
/** Lights one thing that stands still and packs it as js/world.js reads it. `shade`: other triangles that keep the sun off it. */
function stand(name, P, make, lights = [], shade = near) {
    const b = new Bag().at(P.x, P.y, P.z, P.turn), g = new Bag().at(P.x, P.y, P.z, P.turn);
    make(b, g);
    const V = { p: [], n: [], c: [], u: [], l: [] };
    const push = (k, q, r, s) => V[k].push(q, r, s);
    // large faces are cut up so that shade can fall across them
    const split = (B, gold, a, d) => {
        const e = [0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(k => a[i].p[k] - a[(i + 1) % 3].p[k]))), m = e.indexOf(Math.max(...e));
        if (Math.min(...e) < 1e-5) return;
        if (e[m] > 0.5 && Math.min(...e) > 0.09 && d < 8) { const i = a[m], j = a[(m + 1) % 3], k = a[(m + 2) % 3], h = {}; for (const f of ['p', 'n', 'c', 'u']) h[f] = i[f].map((x, y) => (x + j[f][y]) / 2); split(B, gold, [i, h, k], d + 1); split(B, gold, [h, j, k], d + 1); return; }
        for (const q of a) { V.p.push(...q.p); V.n.push(...q.n); V.c.push(...q.c); V.u.push(...q.u); V.l.push(gold ? 24 : B); }
    };
    for (const [B, gold] of [[b, false], [g, true]]) for (let t = 0; t < B.l.length; t += 3) split(B.l[t], gold, [0, 1, 2].map(k => { const i = t + k; return { p: B.p.slice(i * 3, i * 3 + 3), n: B.n.slice(i * 3, i * 3 + 3), c: B.c.slice(i * 3, i * 3 + 3), u: B.u.slice(i * 2, i * 2 + 2) }; }), 0);
    const n = V.l.length, tri = Float32Array.from([...V.p, ...shade]), R = new Rays(tri), D = DOME(40), seen = new Map(), lit = new Uint8Array(n * 4), cs = Math.cos(P.turn), sn = Math.sin(P.turn), lamps = lights.map(([x, y, z, k]) => [P.x + x * cs + z * sn, P.y + y, P.z - x * sn + z * cs, k]);
    const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), N = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
        const [x, y, z] = V.p.slice(i * 3, i * 3 + 3), nn = V.n.slice(i * 3, i * 3 + 3), key = [x, y, z].map(v => Math.round(v * 500)).join() + nn.map(v => Math.round(v * 12)).join();
        let l = seen.get(key);
        if (!l) {
            // start a little off the surface and towards the middle of its triangle, clear of the corner
            const f = i - i % 3, m = [0, 1, 2].map(k => (V.p[f * 3 + k] + V.p[f * 3 + 3 + k] + V.p[f * 3 + 6 + k]) / 3), o = [x, y, z].map((v, k) => v + (m[k] - v) * 0.06 + nn[k] * 0.006);
            let su = 0, sk = 0, la = 0;
            for (let k = 0; k < 6; k++) { const a = k * 1.047, d = [sun[0] + Math.cos(a) * 0.022, sun[1], sun[2] + Math.sin(a) * 0.022]; if (!R.blocked(...o, ...d)) su++; }
            N.set(...nn).normalize(); up.set(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0); t1.crossVectors(up, N).normalize(); t2.crossVectors(N, t1);
            for (const d of D) if (!R.blocked(...o, ...[0, 1, 2].map(k => t1.getComponent(k) * d[0] + N.getComponent(k) * d[1] + t2.getComponent(k) * d[2]), 2.6)) sk++;
            for (const p of lamps) { const d = [0, 1, 2].map(k => p[k] - o[k]), r = Math.hypot(...d); if (r > 1.8) continue; const c = Math.max(0.12, (d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]) / r); if (!R.blocked(...o, ...d.map(v => v / r), r - 0.03)) la += p[3] * c * 0.075 / (r * r + 0.05); }
            l = [su / 6, sk / D.length, Math.min(1, Math.sqrt((la + 0.012) / 3)), 1]; seen.set(key, l);
        }
        for (let k = 0; k < 4; k++) lit[i * 4 + k] = Math.round(l[k] * 255);
    }
    // corners that agree in everything become one
    const lo = [0, 1, 2].map(k => { let m = 1e9; for (let i = k; i < V.p.length; i += 3) m = Math.min(m, V.p[i]); return m - 0.01; }), hi = [0, 1, 2].map(k => { let m = -1e9; for (let i = k; i < V.p.length; i += 3) m = Math.max(m, V.p[i]); return m; }), st = Math.max(...hi.map((h, k) => h - lo[k])) / 65000;
    const map = new Map(), idx = [], pp = [], pn = [], pc = [], pu = [], pl = [];
    for (let t = 0; t < n; t += 3) {
        if ([0, 1, 2].every(k => !lit[(t + k) * 4] && lit[(t + k) * 4 + 1] < 5)) continue; // shut in on every side: never seen
        const du = [0, 1].map(k => Math.round((V.u[t * 2 + k] + V.u[t * 2 + 2 + k] + V.u[t * 2 + 4 + k]) / 3)), whole = V.l[t] < 16 || V.l[t] === 24;
        for (let i = t; i < t + 3; i++) {
            const a = [0, 1, 2].map(k => Math.round((V.p[i * 3 + k] - lo[k]) / st)), b4 = [0, 1, 2].map(k => Math.round(V.n[i * 3 + k] * 127)), c = [0, 1, 2].map(k => Math.min(255, Math.round(Math.sqrt(V.c[i * 3 + k]) * 255))), u = [0, 1].map(k => Math.max(-32768, Math.min(32767, Math.round((V.u[i * 2 + k] - (whole ? du[k] : 0)) * 2048)))), l = [...lit.subarray(i * 4, i * 4 + 4)], key = [...a, ...b4, ...c, V.l[i], ...u, ...l].join();
            let at = map.get(key);
            if (at === undefined) { at = map.size; map.set(key, at); pp.push(...a, 0); pn.push(...b4, 0); pc.push(...c, V.l[i]); pu.push(...u); pl.push(...l); }
            idx.push(at);
        }
    }
    const big = map.size > 65535, M = { v: map.size, i: idx.length, b: big ? 1 : 0, p: pack.put(Uint16Array.from(pp)), n: pack.put(Int8Array.from(pn)), c: pack.put(Uint8Array.from(pc)), u: pack.put(Int16Array.from(pu)), l: pack.put(Uint8Array.from(pl)), x: pack.put(big ? Uint32Array.from(idx) : Uint16Array.from(idx)), lo, hi };
    (head.meshes ??= []).push({ ...M, from: lo, st });
    console.log(name + ':', idx.length / 3, 'triangles,', map.size, 'corners, top', (hi[1] - P.y).toFixed(2));
}
stand('temple', P, T.temple, T.LAMPS);
/* ---- the rhododendron ---- */
{
    const G = await import('./gurans.mjs'), H = ground(at('data/height.png')), y = Math.min(...[0, 1, 2, 3].map(i => H(G.PLACE.x + Math.cos(i * 1.57) * 0.12, G.PLACE.z + Math.sin(i * 1.57) * 0.12))), tips = G.tips(sun), leaves = [];
    for (const t of tips) for (let k = 0; k < 3; k++) { const a = k * 2.1 + t.turn, r = 0.13; leaves.push(...[0, 2.1, 4.2].flatMap(e => [G.PLACE.x + t.p[0] + Math.cos(a) * 0.05 + Math.cos(a + e) * r, y + t.p[1] + 0.03, G.PLACE.z + t.p[2] + Math.sin(a) * 0.05 + Math.sin(a + e) * r])); }
    stand('rhododendron wood', { ...G.PLACE, y, turn: 0 }, b => G.wood(b, tips), [], leaves);
    head.gurans = { at: [G.PLACE.x, y, G.PLACE.z], tips: tips.map(t => [...t.p, ...t.d, t.s, t.sun, t.sky, t.turn, t.flower ? 1 : 0].map(v => +v.toFixed(3))), kinds: [true, false].map(f => { const s = G.sprig(f); return { n: s.n, p: pack.put(Float32Array.from(s.p)), c: pack.put(Uint8Array.from(s.c)), k: pack.put(Uint8Array.from(s.k.map(v => Math.round(v * 255)))) }; }) };
    console.log('sprigs:', head.gurans.kinds.map(k => k.n / 3).join(' and '), 'triangles');
}
/* ---- the dancers ---- */
{
    const F = (await import('./troupe.mjs')).troupe(), n = F.reduce((s, f) => s + f.count, 0), all = (k) => F.flatMap(f => f[k]); let o = 0; const x = F.flatMap(f => { const l = f.x.map(i => i + o); o += f.count; return l; });
    head.troupe = { v: n, i: x.length, b: n > 65535 ? 1 : 0, p: pack.put(Int16Array.from(all('p').flatMap((v, i) => i % 3 === 2 ? [Math.round(v * 8000), 0] : [Math.round(v * 8000)]))), n: pack.put(Int8Array.from(all('n').flatMap((v, i) => i % 3 === 2 ? [Math.round(v * 127), 0] : [Math.round(v * 127)]))), c: pack.put(Uint8Array.from(all('c'))), s: pack.put(Uint8Array.from(all('s'))), x: pack.put(n > 65535 ? Uint32Array.from(x) : Uint16Array.from(x)) };
    console.log('dancers:', F.map(f => f.count).join(' '), 'corners,', x.length / 3, 'triangles');
}
console.log('data/more.png', pack.save(at('data/more.png'), head), 'bytes');
