// Pocket Nepal: loading, lights, camera, interface.
import * as THREE from 'three';
import { Island } from './world.js';
import { eye, maps, night, time } from './shade.js';
import { groundLight, layers, picture, unpack } from './assets.js';
import { plants } from './plants.js';
import { Movers } from './movers.js';
import { Sound } from './sound.js';
import { Pins } from './pins.js';
import { Guide } from './guide.js';
import { SPOTS } from './sites.js';
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PLACES = [
    { id: 'overview', name: 'Pocket Nepal', ne: 'सानो नेपाल', text: '', at: [0, 6.4, 0], dist: 146, yaw: 0, pitch: 19 },
    { id: 'square', name: 'Durbar Square', ne: 'दरबार क्षेत्र', text: 'Brick courtyards and tiered temples of the Kathmandu Valley. The tallest here follows Nyatapola in Bhaktapur, five roofs high and finished in 1702.', at: [-11.6, 5.4, 18.2], dist: 35, yaw: 10, pitch: 20 },
    { id: 'stupa', name: 'Great stupa', ne: 'बौद्धनाथ', text: 'Modelled on Boudhanath in Kathmandu. People walk around it clockwise, and the flags always hang in the order blue, white, red, green, yellow.', at: [-37, 6.2, 18.5], dist: 31, yaw: -14, pitch: 19 },
    { id: 'hills', name: 'Hill village', ne: 'पहाडी गाउँ', text: 'Slate roofs, terraced fields and a cable car up to a hilltop temple, as at Manakamana. A footbridge joins the village to the trail beyond the gorge.', at: [-29, 9, 0.5], dist: 42, yaw: 10, pitch: 20 },
    { id: 'lake', name: 'Phewa Lake', ne: 'फेवा ताल', text: 'Painted boats row out to the Tal Barahi temple below Machhapuchhre, while paragliders circle over Pokhara. By day, children fly kites on the far shore from a wooden reel, the lattai.', at: [25.5, 7.2, 14], dist: 56, yaw: 38, pitch: 10.5, look: { label: 'Watch the kites', at: [39.9, 5.8, 9.5], dist: 18.5, yaw: 12, pitch: 5 } },
    { id: 'jungle', name: 'Chitwan', ne: 'चितवन', text: 'Tall grass and sal forest in the lowland Terai. Chitwan, a national park since 1973, protects the greater one-horned rhinoceros.', at: [-7.4, 2.9, 33.4], dist: 19, yaw: 6, pitch: 16 },
    { id: 'everest', name: 'Everest', ne: 'सगरमाथा', text: 'The highest mountain on Earth at 8,848.86 m. Below it, small planes land uphill on the short, sloping runway at Lukla.', at: [31, 21.5, -10], dist: 64, yaw: -6, pitch: 9 },
];
const stage = $('stage');
let canvas = $('scene');
/* ------------------------------------------------ loading */
const SIZES = { 'clouds.webp': 53814, 'ground-normal.webp': 464292, 'ground.webp': 582800, 'height.png': 510195, 'layout.json': 23987, 'light.webp': 240240, 'mat-color.webp': 857786, 'mat-glow.webp': 41576, 'mat-normal.webp': 385806, 'more.png': 1259468, 'trees-light.webp': 533790, 'trees.webp': 2305248, 'world.png': 8156823 };
let got = 0, again = false;
const step = (f, text) => { if (again || !document.getElementById('trip'))
    return; document.getElementById('stuck')?.remove(); $('trip').style.setProperty('--p', String(f)); $('load-text').textContent = text; $('load-n').textContent = Math.round(f * 100) + '%'; $('trip').setAttribute('aria-valuenow', String(Math.round(f * 100))); };
const total = Object.values(SIZES).reduce((a, b) => a + b, 0);
const VER = new URL(import.meta.url).search;
async function fetched(n) {
    const e = window.__PN__?.[n];
    if (e) {
        const s = atob(e), b = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++)
            b[i] = s.charCodeAt(i);
        return b.buffer;
    }
    const url = new URL('../' + (n.startsWith('voice/') ? '' : n.endsWith('.mp3') ? 'audio/' : 'data/') + n, import.meta.url);
    if (VER)
        url.search = VER;
    const r = await fetch(url);
    if (!r.ok || !r.body)
        throw new Error(`${n} did not load (${r.status}).`);
    const P = [], rd = r.body.getReader();
    for (;;) {
        const { done, value } = await rd.read();
        if (done)
            break;
        P.push(value);
        if (ready)
            continue;
        got += value.length;
        step(0.7 * Math.min(1, got / total), 'Packing for the road');
    }
    return new Blob(P).arrayBuffer();
}
/** The compressed files stay in memory (about 8 MB) so the scene can be rebuilt without a new download. */
const kept = new Map();
const file = (n) => { let p = kept.get(n); if (!p) {
    p = fetched(n).catch(async () => { await new Promise(r => setTimeout(r, 800)); return fetched(n); });
    p.catch(() => kept.delete(n));
    kept.set(n, p);
} return p; };
const sound = new Sound(file);
const KEY = 'pocket-nepal-view';
const state = () => ({ v: 2, place: place.id, view: [goal.x, goal.y, goal.z, goal.yaw, goal.pitch, goal.dist], dark, paused, t: time.value, card: !$('card').hidden, at: Date.now() });
const store = () => { try {
    sessionStorage.setItem(KEY, JSON.stringify(state()));
}
catch { /* storage may be off */ } };
function saved() {
    const ok = (d) => { const s = d; return !!s && s.v === 2 && Array.isArray(s.view) && s.view.length === 6 && s.view.every(Number.isFinite) && Date.now() - s.at < 6 * 3600e3; };
    if (ok(window.claude?.hot?.data))
        return window.claude.hot.data;
    try {
        const d = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
        return ok(d) ? d : null;
    }
    catch {
        return null;
    }
}
/* ------------------------------------------------ scene */
let renderer, scene, cam, movers, pins = null, island, flora;
let paused = calm.matches, dark = false, place = PLACES[0], dirty = 3, quality = 1, ready = false, losses = 0;
const now = { x: 0, y: 6.5, z: 2, yaw: 0, pitch: 0.37, dist: 150 }, goal = { ...now }, RAD = Math.PI / 180;
async function build() {
    const names = Object.keys(SIZES), got = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await file(n)])));
    step(0.72, 'Raising the Himalaya');
    // an opaque canvas: nothing behind it can shine through leaf edges, and the browser composites it faster
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, stencil: false, depth: true, powerPreference: 'high-performance' });
    if (!gl)
        throw new Error('WebGL 2 is not available.');
    renderer = new THREE.WebGLRenderer({ canvas, context: gl });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.62;
    renderer.shadowMap.enabled = false;
    renderer.info.autoReset = true;
    renderer.debug.checkShaderErrors = location.hash === '#fps' || location.hostname === 'localhost';
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(30, 1, 1, 420);
    maps.tN.value = maps.tHigh.value = null;
    const L = JSON.parse(new TextDecoder().decode(got['layout.json'])), world = await unpack(got['world.png']), more = await unpack(got['more.png']);
    island = new Island();
    await island.load(got['height.png'], L);
    step(0.76, 'Laying brick and slate');
    const srgb = { srgb: true, aniso: 4 };
    [maps.tGround.value, maps.tGroundN.value, maps.tTree.value, maps.tTreeL.value, maps.tPuff.value] = await Promise.all([picture(got['ground.webp'], srgb), picture(got['ground-normal.webp'], { aniso: 4 }), picture(got['trees.webp'], { srgb: true, aniso: 2 }), picture(got['trees-light.webp'], { aniso: 2 }), picture(got['clouds.webp'])]);
    step(0.82, 'Cutting stone');
    maps.tMat.value = await layers(got['mat-color.webp'], got['mat-glow.webp'], true);
    maps.tNor.value = await layers(got['mat-normal.webp'], null, false);
    maps.tLight.value = await groundLight(got['light.webp']);
    step(0.88, 'Planting rhododendrons');
    await breathe();
    island.build(world, more);
    scene.add(island.group);
    flora = plants(world);
    scene.add(flora.group);
    step(0.94, 'Hanging the prayer flags');
    await breathe();
    movers = new Movers(island, world, more);
    movers.drums = () => sound.beat('lakhe');
    scene.add(movers.group);
    {
        const old = pins;
        pins = new Pins(island, () => movers.focus.glider);
        if (old)
            pins.on = old.on;
        pins.choose(guide.spot?.id ?? null);
        scene.add(pins.mesh);
    }
    size();
    light(1);
    movers.tick(time.value, 0);
    aim(1);
    for (const m of Object.values(maps))
        if (m.value) {
            renderer.initTexture(m.value);
            await breathe();
        }
    await renderer.compileAsync(scene, cam);
    draw();
    canvas.addEventListener('webglcontextlost', lost);
    ready = true;
    step(1, 'Welcome');
}
/** Graphics-card time of a frame, sampled now and then. */
const VP = new THREE.Matrix4();
let gpu = 0, beat = 0, asked = null;
function draw() {
    eye.copy(cam.position);
    flora.tick();
    const g = location.hash === '#fps' || (++beat & 7) === 0 || asked ? renderer.getContext() : null, x = g?.getExtension('EXT_disjoint_timer_query_webgl2');
    let on = false;
    if (g && x) {
        if (asked && g.getQueryParameter(asked, g.QUERY_RESULT_AVAILABLE)) {
            const ms = g.getQueryParameter(asked, g.QUERY_RESULT) / 1e6;
            gpu = gpu ? gpu * 0.9 + ms * 0.1 : ms;
            g.deleteQuery(asked);
            asked = null;
        }
        if (!asked) {
            asked = g.createQuery();
            g.beginQuery(x.TIME_ELAPSED_EXT, asked);
            on = true;
        }
    }
    renderer.render(scene, cam);
    movers?.sight.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (on)
        g.endQuery(x.TIME_ELAPSED_EXT);
}
/** A browser may take the 3D context away at any time (sleep, driver reset, many 3D tabs). Rebuild quietly and keep the view. */
async function lost(e) {
    e.preventDefault();
    if (!ready)
        return;
    ready = false;
    losses++;
    if (losses > 1)
        quality = Math.max(0.55, quality * 0.8);
    asked = null;
    store();
    $('again').hidden = false;
    again = true;
    for (let n = 0; n < 6; n++) {
        await new Promise(r => setTimeout(r, 300 + n * 1200));
        while (document.hidden)
            await new Promise(r => setTimeout(r, 500));
        try {
            const c = canvas.cloneNode();
            canvas.replaceWith(c);
            canvas = c;
            listen();
            try {
                renderer.dispose();
            }
            catch { /* already gone */ }
            await build();
            $('again').hidden = true;
            last = performance.now();
            dirty = 3;
            return;
        }
        catch (x) {
            console.warn('3D did not come back yet', x);
        }
    }
    $('again').textContent = 'The 3D view could not be brought back. Reload the page; it will open where you left off.';
}
const breathe = () => new Promise(r => setTimeout(r));
/* ------------------------------------------------ day and night */
function light(k) { night.value += ((dark ? 1 : 0) - night.value) * k; if (Math.abs((dark ? 1 : 0) - night.value) < 0.004)
    night.value = dark ? 1 : 0; stage.classList.toggle('dark', dark); }
/* ------------------------------------------------ camera */
/** Panels cover part of the picture, so the scene moves over to stay in the middle of what is left. */
const shift = { x: 0, y: 0, tx: 0, ty: 0 };
function room() { const w = stage.clientWidth, h = stage.clientHeight, slim = w <= 600, open = !$('spot').hidden || !$('drawer').hidden; shift.tx = open && !slim && w > 700 ? -Math.min(200, w * 0.13) : 0; shift.ty = open && slim ? h * (guide.tour ? 0.075 : 0.18) : 0; stage.classList.toggle('sheet', open); dirty = 3; }
/** The tour's flights: slower than a jump between places, rising a little on the way. */
let flight = null;
function fly(dt) { const f = flight; f.t = Math.min(1, f.t + dt / f.dur); const u = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10), up = Math.sin(u * Math.PI) * f.far; for (const k of ['x', 'y', 'z', 'yaw', 'pitch'])
    goal[k] = now[k] = f.a[k] + (f.b[k] - f.a[k]) * u; now.pitch = goal.pitch += up * 0.16; now.dist = goal.dist = Math.min(FAR(), f.a.dist * (f.b.dist / f.a.dist) ** u * (1 + up * 0.9)); if (f.t >= 1)
    flight = null; dirty = 3; }
function focus(s, slow) {
    const g = s.with && movers.focus.glider ? movers.focus.glider.position : null, turn = s.see[1] * RAD, b = { x: g ? g.x : s.x, y: g ? g.y + 0.8 : island.y(s.x, s.z) + s.up * 0.45, z: g ? g.z : s.z, yaw: now.yaw + Math.atan2(Math.sin(turn - now.yaw), Math.cos(turn - now.yaw)), pitch: s.see[2] * RAD, dist: s.see[0] * (1 + (wide() - 1) * 0.4) * (s.far && stage.clientWidth <= 600 ? 1.24 : 1) };
    flight = null;
    dirty = 3;
    $('hint').classList.add('off');
    if (calm.matches) {
        Object.assign(goal, b);
        Object.assign(now, b);
        return 400;
    }
    if (!slow) {
        Object.assign(goal, b);
        return 1200;
    }
    const l = Math.hypot(b.x - now.x, b.z - now.z), dur = Math.min(7, Math.max(3.4, 2.6 + l / 17));
    flight = { t: 0, dur, a: { ...now }, b, far: Math.min(1, l / 45) };
    return dur * 1000;
}
/** The visitor has taken the camera: whatever was flying lets go. */
const taken = () => { if (flight) {
    flight = null;
    Object.assign(goal, now);
} guide.hold(); };
function aim(k) {
    goal.pitch = Math.min(Math.max(goal.pitch, 3 * RAD), 80 * RAD);
    goal.dist = Math.min(Math.max(goal.dist, 4.5), FAR());
    goal.x = Math.min(Math.max(goal.x, -52), 52);
    goal.z = Math.min(Math.max(goal.z, -34), 40);
    goal.y = Math.min(Math.max(goal.y, 1), 34);
    let m = 0;
    for (const a of ['x', 'y']) {
        const t = a === 'x' ? shift.tx : shift.ty, d = t - shift[a];
        if (d) {
            shift[a] = Math.abs(d) < 0.5 || calm.matches ? t : shift[a] + d * k;
            m += Math.abs(d);
            offset();
        }
    }
    for (const a of ['x', 'y', 'z', 'yaw', 'pitch']) {
        const d = goal[a] - now[a];
        now[a] += d * k;
        m += Math.abs(d) * (a === 'yaw' || a === 'pitch' ? 20 : 1);
    }
    const r = goal.dist / now.dist;
    now.dist *= r ** k;
    m += Math.abs(Math.log(r)) * 20;
    const c = Math.cos(now.pitch), px = now.x + Math.sin(now.yaw) * c * now.dist, pz = now.z + Math.cos(now.yaw) * c * now.dist;
    let py = now.y + Math.sin(now.pitch) * now.dist;
    if (Math.hypot(px / 62, pz / 45) < 1)
        py = Math.max(py, island.y(px, pz) + 1.2);
    cam.position.set(px, py, pz);
    cam.lookAt(now.x, now.y, now.z);
    eye.copy(cam.position);
    cam.near = Math.max(0.35, now.dist * 0.04);
    cam.updateProjectionMatrix();
    return m > 0.01;
}
/** Upright screens need more distance to show the island from rim to rim. */
const FAR = () => Math.max(170, 146 * wide() * 1.05);
const wide = () => { const a = stage.clientWidth / stage.clientHeight; return a < 1.55 ? Math.min(1.9, 1.55 / a) : 1; };
const after = (p) => PLACES[(PLACES.indexOf(p) + 1) % PLACES.length];
function go(p) {
    flight = null;
    guide.end();
    guide.shut(false);
    guide.close(false);
    place = p;
    goal.x = p.at[0];
    goal.y = p.at[1];
    goal.z = p.at[2];
    goal.dist = p.dist * (p.id === 'overview' ? wide() : 1 + (wide() - 1) * 0.55);
    goal.yaw = now.yaw + Math.atan2(Math.sin(p.yaw * RAD - now.yaw), Math.cos(p.yaw * RAD - now.yaw));
    goal.pitch = p.pitch * RAD;
    if (calm.matches)
        Object.assign(now, goal);
    for (const b of document.querySelectorAll('#places button'))
        if (b.dataset.id === p.id)
            b.setAttribute('aria-current', 'true');
        else
            b.removeAttribute('aria-current');
    const c = $('card');
    if (!p.text && c.contains(document.activeElement))
        canvas.focus({ preventScroll: true });
    c.hidden = !p.text;
    $('card-name').textContent = p.name;
    $('card-ne').textContent = p.ne;
    $('card-text').textContent = p.text;
    c.scrollTop = 0;
    $('card-look').hidden = !p.look;
    $('card-look').lastElementChild.textContent = p.look?.label ?? '';
    const n = after(p);
    $('card-next').firstElementChild.textContent = n.text ? `Next: ${n.name}` : 'Back to the whole island';
    $('hint').classList.toggle('off', p.id !== 'overview');
    dirty = 3;
}
/** Keeps the island clear of the tabs at the bottom, and of an open panel. */
const offset = () => { const w = stage.clientWidth, h = stage.clientHeight; cam.setViewOffset(w, h, shift.x, h * 0.055 + shift.y, w, h); };
function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h || !renderer)
        return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt((w < 820 ? 2.2e6 : 3.7e6) / (w * h))) * quality);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    offset();
    cam.updateProjectionMatrix();
    room();
    if (place.id === 'overview')
        goal.dist = place.dist * wide();
    dirty = 3;
}
/* ------------------------------------------------ input */
const held = new Map();
let tap = null;
const ray = new THREE.Raycaster();
const pan = (dx, dy) => { const s = 2 * Math.tan(15 * RAD) * now.dist / stage.clientHeight, c = Math.cos(now.yaw), n = Math.sin(now.yaw); goal.x += -dx * s * c - dy * s * n * 1.3; goal.z += dx * s * n - dy * s * c * 1.3; const g = island.y(goal.x, goal.z); goal.y += (Math.max(g + 1.5, 2) - goal.y) * 0.12; };
const hit = (x, y) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam); let t = Math.max(0, now.dist - 60); const p = new THREE.Vector3(); for (let i = 0; i < 700; i++) {
    ray.ray.at(t, p);
    if (Math.hypot(p.x / 60, p.z / 43) < 1 && p.y < island.y(p.x, p.z))
        return p;
    t += 0.25;
} return null; };
/** A tap opens the card of what lies under it. The test runs only here, against the unseen balls, never on pointer moves. */
function touch(x, y) { if (!ready || !pins)
    return; const r = canvas.getBoundingClientRect(), p = hit(x, y), s = pins.under(x - r.left, y - r.top, r.width, r.height, cam, p ? p.distanceTo(cam.position) : 400); if (s) {
    guide.hold();
    void guide.open(s.id);
} }
function listen() {
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }); tap = held.size === 1 && e.button === 0 && !e.shiftKey ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; canvas.classList.add('grab'); $('hint').classList.add('off'); });
    canvas.addEventListener('pointermove', e => { const h = held.get(e.pointerId); if (!h)
        return; if (tap) {
        if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < (e.pointerType === 'touch' ? 9 : 5))
            return;
        tap = null;
    } taken(); const dx = e.clientX - h.x, dy = e.clientY - h.y; if (held.size === 2) {
        const o = [...held].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(h.x - o.x, h.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
        if (a > 8 && b > 8)
            goal.dist *= a / b;
        pan(dx / 2, dy / 2);
    }
    else if (h.pan)
        pan(dx, dy);
    else {
        goal.yaw -= dx * 0.0052;
        goal.pitch += dy * 0.004;
    } h.x = e.clientX; h.y = e.clientY; dirty = 3; });
    const up = (e) => { held.delete(e.pointerId); if (!held.size)
        canvas.classList.remove('grab'); if (e.type === 'pointerup' && tap && e.timeStamp - tap.t < 500)
        touch(e.clientX, e.clientY); tap = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); taken(); $('hint').classList.add('off'); const f = Math.exp(Math.min(Math.max(e.deltaY * (e.deltaMode ? 18 : 1), -200), 200) * (e.ctrlKey ? 0.01 : 0.0014)), b = goal.dist; goal.dist = Math.min(Math.max(b * f, 4.5), FAR()); if (f < 1) {
        const p = hit(e.clientX, e.clientY);
        if (p) {
            const k = 1 - goal.dist / b;
            goal.x += (p.x - goal.x) * k;
            goal.z += (p.z - goal.z) * k;
            goal.y += (p.y + 1 - goal.y) * k;
        }
    } dirty = 3; }, { passive: false });
    canvas.addEventListener('dblclick', e => { const p = hit(e.clientX, e.clientY); if (p) {
        Object.assign(goal, { x: p.x, y: p.y + 1, z: p.z, dist: Math.max(goal.dist * 0.45, 10) });
        dirty = 3;
    } });
    canvas.addEventListener('keydown', e => { const a = { ArrowLeft: () => { goal.yaw -= 0.15; }, ArrowRight: () => { goal.yaw += 0.15; }, ArrowUp: () => { goal.pitch += 0.08; }, ArrowDown: () => { goal.pitch -= 0.08; }, '+': () => { goal.dist *= 0.8; }, '=': () => { goal.dist *= 0.8; }, '-': () => { goal.dist *= 1.25; } }; if (a[e.key]) {
        e.preventDefault();
        taken();
        a[e.key]();
        dirty = 3;
    } });
}
listen();
const visit = (p) => go(p);
$('places').addEventListener('click', e => { const b = e.target.closest('button'), p = PLACES.find(q => q.id === b?.dataset.id); if (p)
    visit(p); });
$('card-next').onclick = () => visit(after(place));
$('card-look').onclick = () => { const l = place.look; if (!l)
    return; const slim = stage.clientWidth < 700; if (slim) {
    $('card').hidden = true;
    canvas.focus({ preventScroll: true });
} Object.assign(goal, { x: l.at[0] + (slim ? 2.4 : 0), y: l.at[1], z: l.at[2], dist: l.dist * (1 + (wide() - 1) * 0.4), pitch: l.pitch * RAD, yaw: now.yaw + Math.atan2(Math.sin(l.yaw * RAD - now.yaw), Math.cos(l.yaw * RAD - now.yaw)) }); if (calm.matches)
    Object.assign(now, goal); dirty = 3; };
$('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to turn, pinch to zoom' : 'Drag to turn, scroll to zoom';
$('in').onclick = () => { taken(); goal.dist *= 0.72; dirty = 3; };
$('out').onclick = () => { taken(); goal.dist *= 1.39; dirty = 3; };
$('home').onclick = $('brand').onclick = () => go(PLACES[0]);
$('card-x').onclick = () => { $('card').hidden = true; canvas.focus({ preventScroll: true }); };
const press = (id, on, label) => { $(id).setAttribute('aria-pressed', String(on)); $(id).setAttribute('aria-label', label); if (id === 'b-sound')
    $(id).dataset.tip = `${label} (${KEYS[id]})`;
else
    $(id).querySelector('span').textContent = label; };
const KEYS = { 'b-sound': 'M', 'b-pause': 'Space', 'b-night': 'N' };
let muted = false;
try {
    muted = localStorage.getItem('pn-muted') === '1';
}
catch { /* no storage here */ }
const loud = async (v) => { sound.hear(goal.x, goal.z, goal.yaw, goal.dist); const on = await sound.toggle(v); press('b-sound', on, on ? 'Turn sound off' : 'Turn sound on'); $('tools').classList.add('heard'); guide.quiet(on); if (on)
    $('say').hidden = true; store(); };
$('b-sound').onclick = () => { muted = sound.on; try {
    localStorage.setItem('pn-muted', muted ? '1' : '0');
}
catch { /* no storage here */ } void loud(); };
// Respect the saved choice: on by default unless muted. Auto-start when the browser allows it, otherwise start once on the first 3D scene click.
const rouse = () => { if (!muted && !sound.on)
    void loud(true); };
canvas.addEventListener('click', rouse, { once: true });
if (!muted)
    try {
        const c = new AudioContext();
        const tryAuto = () => { if (c.state === 'running') {
            canvas.removeEventListener('click', rouse);
            rouse();
        } void c.close(); };
        if (c.state === 'running')
            tryAuto();
        else
            setTimeout(tryAuto, 400);
    }
    catch { /* no sound here */ }
$('b-pause').onclick = () => { paused = !paused; if (paused)
    guide.hold(); press('b-pause', paused, paused ? 'Play' : 'Pause'); };
$('b-night').onclick = () => { dark = !dark; sound.dark = dark; press('b-night', dark, dark ? 'Switch to day' : 'Switch to night'); dirty = 3; };
const about = $('about'), info = () => { if (about.open)
    about.close();
else {
    about.showModal();
    $('about-body').scrollTop = 0;
} };
$('b-about').onclick = $('mark').onclick = info;
$('about-x').onclick = () => about.close();
about.addEventListener('click', e => { if (e.target === about)
    about.close(); });
if (!document.fullscreenEnabled)
    $('b-full').hidden = true;
$('b-full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => say('Full screen is not available here.')); };
/* one menu for everything that is not needed all the time */
function menu(open) { const m = $('menu'), was = !m.hidden, inside = m.contains(document.activeElement); m.hidden = !open; $('b-more').setAttribute('aria-expanded', String(open)); if (was && !open && inside)
    $('b-more').focus({ preventScroll: true }); return was; }
$('b-more').onclick = () => { if (!menu(false)) {
    guide.close(false);
    menu(true);
} };
for (const id of ['b-photo', 'b-full', 'b-about', 'b-hide', 'home'])
    $(id).addEventListener('click', () => menu(false));
addEventListener('pointerdown', e => { if (!e.target.closest?.('#menu, #b-more'))
    menu(false); }, true);
/* the menus step aside while the visitor only watches, and come back at the first move, tap or key */
let woke = performance.now(), firm = false, used = false;
function rest(on) { if (stage.classList.contains('rest') === on)
    return; stage.classList.toggle('rest', on); if (pins)
    pins.rest = on; dirty = 3; }
const wake = (hard = false) => { woke = performance.now(); if (firm && !hard)
    return; firm = false; rest(false); };
const engaged = () => !ready || !$('menu').hidden || !$('spot').hidden || !$('drawer').hidden || !!document.querySelector('dialog[open], #tools:hover, #places:hover, #tools :focus-visible, #places :focus-visible');
setInterval(() => { if (engaged()) {
    if (!firm)
        wake();
}
else if (performance.now() - woke > (used ? 6000 : 14000))
    rest(true); }, 500);
addEventListener('pointermove', e => { if (!held.size && e.pointerType !== 'touch' && Math.abs(e.movementX) + Math.abs(e.movementY) > 1)
    wake();
else if (held.size)
    woke = performance.now(); }, { passive: true });
let from = [0, 0];
addEventListener('pointerdown', e => { used = true; from = [e.clientX, e.clientY]; woke = performance.now(); }, true);
addEventListener('click', e => { if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9 && e.detail)
    return; if (e.target.id !== 'b-hide' && !e.target.closest?.('#b-hide'))
    wake(true); }, true);
addEventListener('keydown', e => { used = true; if (e.key.toLowerCase() !== 'h' && !e.ctrlKey && !e.metaKey && !e.altKey)
    wake(e.key === 'Escape' || e.key === 'Tab'); }, true);
addEventListener('focusin', e => { if (e.target.closest?.('#tools, #places'))
    wake(true); });
$('b-hide').onclick = () => { if (firm) {
    wake(true);
    return;
} guide.end(); guide.shut(false); guide.close(false); $('card').hidden = true; canvas.focus({ preventScroll: true }); firm = true; rest(true); say(matchMedia('(pointer: coarse)').matches ? 'Tap to bring the menus back.' : 'Click or press H to bring the menus back.'); };
let sayT = 0;
function say(t, act) { const s = $('say'); s.replaceChildren(t); if (act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = act.label;
    b.onclick = () => { s.hidden = true; act.do(); };
    s.append(b);
} s.hidden = false; clearTimeout(sayT); sayT = window.setTimeout(() => (s.hidden = true), act ? 12000 : 4000); }
addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || about.open && e.key.toLowerCase() !== 'i' || $('postcard').open || /INPUT|TEXTAREA/.test(e.target?.tagName ?? '') && e.key === ' ')
        return;
    const k = e.key.toLowerCase(), on = e.target?.closest?.('button'), p = PLACES[+k - 1];
    const a = { m: 'b-sound', n: 'b-night', p: 'b-photo', f: 'b-full', i: 'b-about', e: 'b-explore', t: 'b-tour', h: 'b-hide' };
    if (p)
        visit(p);
    else if (k === 'j')
        guide.drawer('trip');
    else if (a[k])
        $(a[k]).click();
    else if (k === ' ' && !on)
        $('b-pause').click();
    else if (k === 'escape') {
        if (!menu(false) && !guide.end() && !guide.shut() && !guide.close() && !$('card').hidden)
            $('card').hidden = true;
    }
    else
        return;
    e.preventDefault();
});
/** One picture of the present view at any size, without the pins. */
function shot(W, H, plain = true) {
    const pr = renderer.getPixelRatio(), v = pins.mesh.visible, w = stage.clientWidth, h = stage.clientHeight;
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    if (plain) {
        cam.aspect = W / H;
        cam.clearViewOffset();
        cam.updateProjectionMatrix();
    }
    pins.mesh.visible = false;
    draw();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    c.getContext('2d').drawImage(canvas, 0, 0);
    pins.mesh.visible = v;
    renderer.setPixelRatio(pr);
    cam.aspect = w / h;
    size();
    draw();
    return c;
}
/** Hands a file to the visitor. */
async function save(filename, b) {
    try {
        const d = await Promise.race([window.claude?.use?.('downloads') ?? Promise.resolve(null), new Promise(r => setTimeout(() => r(null), 5000))]);
        if (d) {
            await d.save({ filename, data: b });
            return true;
        }
        if (window.__PN__ || !window.claude) {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(b);
            a.download = filename;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            return true;
        }
        say('Saving files is not available here.');
    }
    catch {
        say('The file was not saved.');
    }
    return false;
}
$('b-photo').onclick = async () => {
    if (!ready)
        return;
    const W = Math.min(3840, renderer.capabilities.maxTextureSize), c = shot(W, Math.round(W * stage.clientHeight / stage.clientWidth), false), b = await new Promise(r => c.toBlob(r, 'image/png'));
    if (!b)
        return say('The picture could not be made.');
    await save('pocket-nepal.png', b);
};
const guide = new Guide({ file, listen: async () => { if (!sound.on && !muted)
        await loud(true); }, say, save, sound, focus, leave: () => room(), halt: () => { if (flight) {
        flight = null;
        Object.assign(goal, now);
    } }, canvas: () => canvas, still: () => paused, play: () => { if (paused && !calm.matches)
        $('b-pause').click(); }, pin: id => { pins?.choose(id); dirty = 3; }, filter: c => { pins?.filter(c); dirty = 3; }, pins: on => { if (pins && on !== undefined) {
        pins.on = on;
        dirty = 3;
    } return pins?.on ?? true; },
    shot: async (w, h) => shot(w, h) });
new ResizeObserver(size).observe(stage);
/* ------------------------------------------------ frame loop */
let last = 0, frame = 0, slow = 16, lag = 0, seen = performance.now(), wrote = 0, cost = 0;
for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
    addEventListener(n, () => { seen = performance.now(); }, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { sound.hush(document.hidden); if (document.hidden)
    store();
else {
    last = performance.now();
    frame = 0;
} });
addEventListener('pagehide', store);
function loop(t) {
    requestAnimationFrame(loop);
    if (!ready || document.hidden) {
        last = t;
        return;
    }
    // after half a minute without input, or a few seconds when you are busy elsewhere, half the frames are enough and the machine stays cool
    const gap = t - last, resting = t - seen > (document.hasFocus() ? 30000 : 7000);
    if (resting && gap < 30)
        return;
    last = t;
    const dt = Math.min(Math.max(gap, 0), 60) / 1000;
    if (flight)
        fly(dt);
    const busy = aim(1 - Math.exp(-dt * 4.2)), turning = night.value !== (dark ? 1 : 0);
    sound.hear(now.x, now.z, now.yaw, now.dist);
    if (turning)
        light(1 - Math.exp(-dt * 3));
    if (t - wrote > 4000) {
        wrote = t;
        store();
    }
    if (paused && !busy && !turning && dirty <= 0)
        return;
    dirty--;
    frame++;
    const c0 = performance.now();
    if (pins.tick(renderer.getPixelRatio(), dt))
        dirty = 2;
    if (!paused) {
        time.value += dt;
        movers.tick(time.value, dt);
    }
    draw();
    cost += (performance.now() - c0 - cost) * 0.05;
    if (location.hash === '#fps' && frame % 30 === 0)
        say(`${(1000 / slow).toFixed(0)} frames a second, ${cost.toFixed(1)} ms code, ${gpu ? gpu.toFixed(1) + ' ms graphics, ' : ''}${renderer.info.render.calls} draws, ${(renderer.info.render.triangles / 1e6).toFixed(2)} M triangles, ${canvas.width} x ${canvas.height}, up ${(t / 60000).toFixed(1)} min, ${losses} losses`);
    // lower the resolution a little if this machine cannot keep up, and raise it again when it can
    if (gap < 200 && !resting) {
        slow += (gap - slow) * 0.04;
        lag = slow > 22 ? lag + gap : Math.max(0, lag - gap * 2);
        if (lag > 2500 && quality > 0.55 && (!gpu || gpu > 11.5)) {
            quality *= 0.87;
            slow = 17;
            lag = 0;
            frame = 0;
            size();
        }
        else if (frame > 500 && (slow < 17.5 || (gpu > 0 && gpu < 8)) && (!gpu || gpu < 10.5) && quality < 1 && losses < 2) {
            quality = Math.min(1, quality * 1.08);
            frame = -200;
            size();
        }
    }
}
/** Some previews put a fresh copy of the page's markup in place after the script has started. Then the live stage goes back where its copy stands. */
const mine = (window.pnRun = (window.pnRun ?? 0) + 1), current = () => window.pnRun === mine;
setInterval(() => {
    if (!current()) {
        ready = false;
        return;
    }
    let moved = false;
    for (const copy of document.querySelectorAll('#stage'))
        if (copy !== stage) {
            if (stage.isConnected)
                copy.remove();
            else
                copy.replaceWith(stage);
            moved = true;
        }
    if (!stage.isConnected && document.body) {
        document.body.prepend(stage);
        moved = true;
    }
    if (ready && $('load') && moved)
        for (const l of document.querySelectorAll('#load'))
            l.remove();
    if (moved && ready) {
        size();
        dirty = 3;
    }
}, 250);
async function main() {
    try {
        await build();
    }
    catch (e) {
        console.error(e);
        $('load').classList.add('failed');
        $('load-text').textContent = /WebGL|context/i.test(String(e)) ? 'This browser could not start 3D graphics (WebGL). Turn on hardware acceleration, or try another browser.' : `Pocket Nepal did not load. ${e instanceof Error ? e.message : ''} Reload the page to try again.`;
        return;
    }
    const back = saved();
    if (back) {
        dark = back.dark;
        sound.dark = dark;
        paused = back.paused;
        time.value = back.t;
        go(PLACES.find(p => p.id === back.place) ?? PLACES[0]);
        const [x, y, z, yaw, pitch, dist] = back.view;
        Object.assign(goal, { x, y, z, yaw, pitch, dist });
        Object.assign(now, goal);
        if (!back.card)
            $('card').hidden = true;
        light(1);
        press('b-night', dark, dark ? 'Switch to day' : 'Switch to night');
        $('hint').classList.add('off');
    }
    else {
        Object.assign(now, { yaw: calm.matches ? 0 : -0.5, pitch: 0.5, dist: PLACES[0].dist * wide() * (calm.matches ? 1 : 1.25) });
        go(PLACES[0]);
        const p = PLACES.find(q => '#' + q.id === location.hash);
        if (p)
            go(p);
    }
    press('b-pause', paused, paused ? 'Play' : 'Pause');
    window.claude?.hot?.snapshot(state);
    Object.assign(window, { pn: { go: (id) => go(PLACES.find(p => p.id === id)), now, goal, get scene() { return scene; }, get cam() { return cam; }, get renderer() { return renderer; }, get movers() { return movers; }, get pins() { return pins; }, spots: SPOTS, guide, sound, night: (v) => { dark = v; light(1); }, draw() { aim(1); pins.tick(renderer.getPixelRatio(), 1); movers.tick(time.value, 0); draw(); }, stop: () => { ready = false; }, time, get island() { return island; }, get info() { return { ...renderer.info.render, ...renderer.info.memory, quality, slow, losses, ready }; } } });
    requestAnimationFrame(loop);
    setTimeout(() => { document.getElementById('load')?.classList.add('gone'); stage.classList.add('on'); setTimeout(() => { for (const l of document.querySelectorAll('#load'))
        l.remove(); }, back ? 300 : 900); }, back ? 0 : 250);
}
void main();
