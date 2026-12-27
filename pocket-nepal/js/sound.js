/** Length of each seamless loop in seconds; every file has a quarter second of margin at both ends. */
const LOOPS = { village: 38, lake: 40, court: 44, pigeons: 38.5, monastery: 42, forest: 46, insects: 28, wind: 38, flags: 34, goats: 26, dusk: 38, lakhe: 34.2857, gurans: 34 };
/** Beats in the loop of drums. */
const BEATS = { lakhe: 64 };
const AT = { square: [-11, 18, 10], stupa: [-37, 19, 10], hills: [-34, 0, 13], lake: [30, 20, 15], jungle: [-9, 36, 12], everest: [31, -9, 14], dance: [-8.2, 17.9, 5.5], grove: [-21.4, -5.5, 5] };
/** How loud each recording is in each place: by day, after dark. */
const MIX = [
    ['court', 'square', 0.07, 0.02], ['pigeons', 'square', 0.15, 0], ['monastery', 'stupa', 0.62, 0.42], ['flags', 'stupa', 0.22, 0.22], ['village', 'hills', 0.9, 0.12], ['goats', 'hills', 0.36, 0.08], ['lake', 'lake', 1, 0.7], ['village', 'lake', 0.14, 0],
    ['forest', 'jungle', 0.85, 0.05], ['insects', 'jungle', 0.24, 0.5], ['wind', 'everest', 1.1, 1.2], ['flags', 'everest', 0.45, 0.45], ['wind', 'sky', 0.34, 0.34], ['village', 'sky', 0.16, 0], ['dusk', 'square', 0, 0.2], ['dusk', 'stupa', 0, 0.35], ['dusk', 'hills', 0, 0.75], ['dusk', 'lake', 0, 0.6], ['dusk', 'jungle', 0, 0.6], ['dusk', 'sky', 0, 0.3],
    ['lakhe', 'dance', 0.42, 0.38], ['gurans', 'grove', 0.9, 0.06]
];
export class Sound {
    file;
    c = null;
    out;
    hall;
    bus = new Map();
    beds = new Map();
    shots = new Map();
    song = null;
    inside = false;
    wasDark = false;
    timer = 0;
    due = {};
    on = false;
    dark = false;
    view = { x: 0, z: 0, yaw: 0, dist: 146 };
    constructor(file) {
        this.file = file;
    }
    /** Where the camera looks, from which side, and how far away it is. */
    hear(x, z, yaw, dist) { this.view = { x, z, yaw, dist }; }
    start() {
        const c = this.c = new AudioContext(), press = c.createDynamicsCompressor();
        press.threshold.value = -16;
        press.ratio.value = 3;
        this.out = c.createGain();
        this.out.gain.value = 0;
        this.out.connect(press).connect(c.destination);
        const n = Math.round(c.sampleRate * 3), ir = c.createBuffer(2, n, c.sampleRate);
        for (let k = 0; k < 2; k++) {
            const d = ir.getChannelData(k);
            let l = 0;
            for (let i = 0; i < n; i++) {
                l += ((Math.random() * 2 - 1) - l) * 0.35;
                d[i] = l * Math.exp(-i / c.sampleRate / 0.75);
            }
        }
        this.hall = c.createConvolver();
        this.hall.buffer = ir;
        const wet = c.createGain();
        wet.gain.value = 0.4;
        this.hall.connect(wet).connect(this.out);
        for (const z of [...Object.keys(AT), 'sky']) {
            const g = c.createGain(), t = c.createBiquadFilter(), p = c.createStereoPanner();
            g.gain.value = 0;
            t.type = 'lowpass';
            t.frequency.value = 3000;
            g.connect(t).connect(p).connect(this.out);
            this.bus.set(z, { in: g, tone: t, pan: p, w: 0 });
        }
    }
    async bed(n) {
        const e = { b: null, g: new Map() };
        this.beds.set(n, e);
        try {
            e.b = await this.c.decodeAudioData((await this.file(`${n}.mp3`)).slice(0));
        }
        catch (x) {
            console.warn('sound', n, x);
            setTimeout(() => this.beds.delete(n), 15000);
            return;
        }
        const c = this.c, s = c.createBufferSource();
        s.buffer = e.b;
        s.loop = true;
        s.loopStart = 0.12;
        s.loopEnd = 0.12 + LOOPS[n];
        for (const [b, z] of MIX)
            if (b === n) {
                const g = c.createGain();
                g.gain.value = 0;
                s.connect(g).connect(this.bus.get(z).in);
                e.g.set(z, g);
            }
        const from = Math.random() * LOOPS[n] * 0.9;
        e.t0 = c.currentTime - from;
        s.start(0, 0.12 + from);
        this.mix();
    }
    /** Sets every level from the view. Called a few times a second. */
    mix() {
        const c = this.c;
        if (!c || !this.on)
            return;
        const { x, z, yaw, dist } = this.view, near = Math.min(1, Math.max(0.10, 1.18 - (dist - 8) / 112)), t = c.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.55);
        // close to the drums the hymns step back, and the village does so for the birds in the grove
        const quiet = { dance: this.bus.get('dance').w, grove: this.bus.get('grove').w };
        for (const [n, b] of this.bus) {
            if (n === 'sky') {
                b.w = Math.min(1, 0.08 + dist / 140);
                set(b.in.gain, b.w);
                continue;
            }
            const [ax, az, r] = AT[n], dx = ax - x, dz = az - z, w = Math.exp(-(((dx * dx + dz * dz) / (r * r)) * (0.35 + 0.65 * near))) * near;
            b.w = w;
            set(b.in.gain, w * (n === 'square' ? 1 - 0.8 * quiet.dance : n === 'hills' ? 1 - 0.5 * quiet.grove : 1));
            set(b.tone.frequency, 700 + 15000 * near * near);
            set(b.pan.pan, Math.max(-0.75, Math.min(0.75, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (dist * 0.35 + 8))));
        }
        for (const [n, zone, day, dark] of MIX) {
            const v = this.dark ? dark : day, e = this.beds.get(n);
            if (!e) {
                if (v * this.bus.get(zone).w > 0.02)
                    void this.bed(n);
            }
            else {
                const g = e.g.get(zone);
                if (g)
                    set(g.gain, v);
            }
        }
    }
    /** Which beat of a rhythm is being heard now, or null while it is silent. */
    beat(n) { const e = this.beds.get(n), c = this.c; if (!this.on || !e?.t0 || c.state !== 'running')
        return null; return (c.currentTime - (c.outputLatency || 0) - e.t0) / LOOPS[n] * BEATS[n]; }
    /** Struck metal: a set of partials that fade at their own pace. */
    bell(zone, f, v, len, hall = 0.6, parts = [[0.5, 0.35], [1, 1], [1.19, 0.5], [1.56, 0.35], [2, 0.42], [2.66, 0.25], [3.76, 0.14]]) {
        const c = this.c, b = this.bus.get(zone), t = c.currentTime + 0.02, m = c.createGain(), h = c.createGain();
        m.connect(b.in);
        h.gain.value = hall * b.w;
        m.connect(h).connect(this.hall);
        let end = 0;
        for (const [r, a] of parts)
            for (const q of [-1, 1]) {
                const o = c.createOscillator(), g = c.createGain(), l = len / Math.sqrt(r);
                o.frequency.value = f * r * (1 + q * 0.0011);
                g.gain.setValueAtTime(0, t);
                g.gain.linearRampToValueAtTime(v * a * 0.5, t + 0.004);
                g.gain.exponentialRampToValueAtTime(1e-4, t + l);
                o.connect(g).connect(m);
                o.start(t);
                o.stop(t + l + 0.05);
                end = Math.max(end, l);
            }
        setTimeout(() => { m.disconnect(); h.disconnect(); }, (end + 0.4) * 1000);
    }
    /** A recording played once. */
    shot(n) { let p = this.shots.get(n); if (!p) {
        p = this.file(`${n}.mp3`).then(b => this.c.decodeAudioData(b.slice(0))).catch(() => { setTimeout(() => this.shots.delete(n), 15000); return null; });
        this.shots.set(n, p);
        if (n.startsWith('voice/')) {
            const V = [...this.shots.keys()].filter(k => k.startsWith('voice/'));
            for (const k of V.slice(0, -2))
                this.shots.delete(k);
        }
    } return p; }
    async cue(n, zone, v, o = {}) {
        const b = await this.shot(n), c = this.c;
        if (!b || !this.on)
            return null;
        const s = c.createBufferSource(), g = c.createGain(), h = c.createGain(), z = this.bus.get(zone);
        s.buffer = b;
        s.playbackRate.value = o.rate ?? 1;
        g.gain.value = v;
        h.gain.value = (o.hall ?? 0.25) * z.w;
        s.connect(g).connect(z.in);
        g.connect(h).connect(this.hall);
        s.onended = () => { g.disconnect(); h.disconnect(); if (this.song?.s === s)
            this.song = null; };
        s.start(c.currentTime + (o.after ?? 0), o.from ?? 0);
        return { n, g, s };
    }
    /** A stroke on a temple bell: the same bell at every size, larger when lower. */
    ring(zone, v, rate, hall = 0.5) { void this.cue('ghanta', zone, v * (0.75 + Math.random() * 0.4), { rate: rate * (1 + (Math.random() - 0.5) * 0.02), hall }); }
    /** Durbar Square. By day women sing, stop, and sing again; in between a bell tolls. After dark a conch opens the evening puja. */
    worship() {
        const c = this.c, w = this.bus.get('square').w, t = c.currentTime, here = w > 0.4;
        if (this.dark !== this.wasDark) {
            this.wasDark = this.dark;
            this.due.song = t + 2;
            if (this.song) {
                this.song.g.gain.setTargetAtTime(0, t, 0.7);
                this.song.s.stop(t + 4);
                this.song = null;
            }
        }
        if (here && !this.inside && !this.song)
            this.due.song = Math.min(this.due.song ?? 1e9, t + 1.2);
        if (here)
            this.inside = true;
        else if (w < 0.15)
            this.inside = false;
        if (!here || this.song || t < (this.due.song ?? 0))
            return;
        this.due.song = t + 1e6;
        const dark = this.dark, turn = (this.turn = (this.turn + 1) % 3), keep = (p, len, rest) => void p.then(x => { if (x)
            this.song = x; this.due.song = c.currentTime + (x ? len + rest * (0.8 + Math.random() * 0.4) : 6); });
        if (dark) {
            void this.cue('conch', 'square', 0.24, { hall: 0.3 });
            keep(this.cue('puja', 'square', 0.72, { after: 6.2, hall: 0.03 }), 48, 34);
        }
        else if (turn === 2)
            keep(this.cue('puja', 'square', 0.38, { from: 27.3, hall: 0.06 }), 15, 9);
        else
            keep(this.cue('bhajan', 'square', 0.78, { hall: 0.05 }), 47, 14);
    }
    turn = -1;
    every(k, zone, a, b, f) { const t = this.c.currentTime; if (this.due[k] === undefined)
        this.due[k] = t + a * 0.35 * Math.random() + 1; if (t < this.due[k])
        return; this.due[k] = t + a + (b - a) * Math.random(); if (this.bus.get(zone).w > 0.12)
        f(); }
    happen() {
        const R = Math.random;
        this.worship();
        this.every('temple', 'square', 9, 20, () => { this.ring('square', 0.13, 0.96 + R() * 0.16); if (R() < 0.4)
            setTimeout(() => this.on && this.ring('square', 0.13, 1), 900); });
        this.every('stupa', 'stupa', 14, 26, () => this.ring('stupa', 0.34, 0.56, 0.8));
        this.every('wheel', 'stupa', 2.6, 6, () => this.bell('stupa', 1480 + R() * 160, 0.028, 1.3, 0.5, [[1, 1], [2.76, 0.4], [5.4, 0.15]]));
        this.every('barahi', 'lake', 16, 30, () => this.ring('lake', 0.10, 1.12, 0.9));
        this.every('yak', 'everest', 3, 8, () => { const f = 410 + R() * 130; for (let i = 0; i < 2 + R() * 3; i++)
            setTimeout(() => this.on && this.bell('everest', f, 0.05 + R() * 0.03, 0.55, 0.3, [[1, 1], [1.52, 0.6], [2.31, 0.5], [3.4, 0.25]]), i * (330 + R() * 120)); });
        if (!this.dark)
            this.every('flute', 'sky', 62, 100, () => void this.play());
        this.every('hamlet', 'hills', 20, 45, () => this.ring('hills', 0.09, 1.3, 0.7));
    }
    async play() { const c = this.c, b = await this.shot('flute'); if (!b)
        return; const calm = Math.max(this.bus.get('hills').w, 0.35 * this.bus.get('sky').w, 0.5 * this.bus.get('lake').w) * (1 - 0.9 * this.bus.get('stupa').w) * (1 - 0.9 * this.bus.get('everest').w) * (this.song ? 0 : 1); if (calm < 0.1)
        return; const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.42 * Math.min(1, calm * 1.3); s.buffer = b; s.connect(g).connect(this.out); s.start(); }
    async toggle(on = !this.on) {
        if (on === this.on)
            return on;
        if (!this.c) {
            try {
                this.start();
            }
            catch {
                return false;
            }
        }
        this.on = on;
        const c = this.c;
        clearInterval(this.timer);
        if (on)
            await c.resume();
        const g = this.out.gain, t = c.currentTime;
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(on ? 1.65 : 0, t + (on ? 1.2 : 0.35));
        if (on) {
            this.mix();
            this.timer = window.setInterval(() => { if (document.hidden)
                return; this.mix(); this.happen(); }, 250);
        }
        else
            setTimeout(() => { if (!this.on && !this.talk)
                void c.suspend(); }, 450);
        return on;
    }
    /** Steps back while the narrator is speaking. */
    duck(d) { const c = this.c; if (c && this.on) {
        this.out.gain.cancelScheduledValues(c.currentTime);
        this.out.gain.setTargetAtTime(d ? 0.42 : 1.65, c.currentTime, d ? 0.25 : 0.7);
    } }
    talk = null;
    /** The narrator: one recording at a time, on its own path to the speakers, so the places behind it can be turned down. True when it was heard to the end, false when it could not be played. */
    async tell(n, begun) {
        this.still();
        if (!this.c) {
            try {
                this.start();
            }
            catch {
                return false;
            }
        }
        const c = this.c;
        void c.resume();
        let end;
        const p = new Promise(r => { end = r; }), me = this.talk = { s: null, end };
        const b = await this.shot('voice/' + n);
        if (this.talk !== me)
            return p;
        if (!b) {
            this.talk = null;
            return false;
        }
        const s = me.s = c.createBufferSource(), g = c.createGain();
        g.gain.value = 1.25;
        s.buffer = b;
        s.connect(g).connect(c.destination);
        s.onended = () => { if (this.talk !== me)
            return; this.talk = null; if (!this.on)
            void c.suspend(); end(true); };
        s.start(c.currentTime + 0.05);
        begun();
        return p;
    }
    /** Stops the narrator at once. */
    still() { const t = this.talk; if (!t)
        return; this.talk = null; try {
        t.s?.stop();
    }
    catch { /* not started yet */ } if (this.c && !this.on)
        void this.c.suspend(); }
    /** Fetches a recording ahead of time. */
    ready(n) { if (this.c)
        void this.shot('voice/' + n); }
    /** Silent while the page is out of sight. */
    hush(h) { if (this.c && (this.on || this.talk))
        void (h ? this.c.suspend() : this.c.resume()); }
    get report() { return { state: this.c?.state ?? 'off', loaded: [...this.beds].filter(([, e]) => e.b).map(([n]) => n), song: this.song?.n ?? '', near: Object.fromEntries([...this.bus].map(([n, b]) => [n, +b.w.toFixed(2)])) }; }
    /** For checks: the loudness going out, 0 to 1. */
    get meter() { const c = this.c; if (!c)
        return null; const a = c.createAnalyser(); a.fftSize = 8192; this.out.connect(a); return a; }
}
