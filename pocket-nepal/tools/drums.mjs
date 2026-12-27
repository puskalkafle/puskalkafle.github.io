// The music for the Lakhe, made here because no free recording was found: two dhimay drums, a pair of heavy cymbals and the dancer's bells.
// node tools/drums.mjs out.wav   (then: ffmpeg -i out.wav -b:a 96k audio/lakhe.mp3)
import fs from 'node:fs';
import './hook.mjs';
const { rng } = await import('../js/kit.js'), RATE = 44100, BPM = 112, BEATS = 64, L = BEATS * 60 / BPM, N = Math.round(L * RATE), out = [new Float64Array(N), new Float64Array(N)], R = rng(12), TAU = Math.PI * 2;
/** Adds a sound at a beat; what rings past the end comes round to the start, so the loop has no seam. */
const put = (beat, x, pan, g) => { const o = Math.round((beat * 60 / BPM + (R() - 0.5) * 0.010) * RATE) + N, l = g * Math.cos((pan + 1) * Math.PI / 4), r = g * Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < x.length; i++) { const k = (o + i) % N; out[0][k] += x[i] * l; out[1][k] += x[i] * r; } };
const modes = (len, M, f) => { const n = Math.round(len * RATE), x = new Float64Array(n); for (const [q, a, d, p = 0] of M) { let ph = p; for (let i = 0; i < n; i++) { const t = i / RATE; ph += TAU * f(q, t) / RATE; x[i] += a * Math.exp(-t / d) * Math.sin(ph); } } return x; };
const noise = (x, a, d, lo, hi, start = 0) => { let p = 0, q = 0; const kl = 1 - Math.exp(-TAU * hi / RATE), kh = 1 - Math.exp(-TAU * lo / RATE); for (let i = 0; i < x.length; i++) { const t = i / RATE - start; if (t < 0) continue; p += (R() * 2 - 1 - p) * kl; q += (p - q) * kh; x[i] += (p - q) * a * Math.exp(-t / d) * Math.min(1, t * 2500); } return x; };
const MEMBRANE = [[1, 1, 0.30], [1.59, 0.55, 0.17], [2.14, 0.34, 0.11], [2.30, 0.26, 0.10], [2.65, 0.20, 0.08], [2.92, 0.15, 0.07], [3.50, 0.10, 0.05]];
/** The big head, struck with the flat hand: a deep note that sinks as the skin settles. */
const bass = (f, open) => noise(modes(open ? 0.95 : 0.4, MEMBRANE.map(([q, a, d]) => [q, a, d * (open ? 1.15 : 0.42)]), (q, t) => f * q * (1 + 0.16 * Math.exp(-t / 0.028))), 0.55, 0.012, 200, 2600);
/** The small head under a cane: a dry crack with the shell behind it. */
const cane = (f, hard) => noise(noise(modes(0.28, MEMBRANE.map(([q, a, d]) => [q, a * 0.55, d * 0.26]), (q, t) => f * q * (1 + 0.05 * Math.exp(-t / 0.01))), 1.5 * hard, 0.007, 1500, 9000), 0.35, 0.035, 500, 4200);
/** Two thick bronze plates: `ring` lets them sing, otherwise they are pressed together. */
const plates = (ring) => { const M = []; for (let i = 0; i < 42; i++) { const q = 410 * (1 + i * 0.41 + 0.33 * R()) * (1 + 0.012 * R()); M.push([q, 0.10 / (1 + i * 0.035) * (0.5 + R()), (ring ? 0.75 : 0.085) / (1 + i * 0.045), R() * 6]); } return noise(modes(ring ? 1.7 : 0.3, M, (q) => q), ring ? 0.75 : 0.55, ring ? 0.11 : 0.035, 2400, 11000); };
/** A handful of brass bells shaken by one step. */
const bells = () => { const x = new Float64Array(Math.round(0.42 * RATE)); for (let k = 0; k < 9; k++) { const f = 2300 + R() * 3300, o = Math.round(R() * 0.075 * RATE), d = 0.045 + R() * 0.07; for (const [q, a] of [[1, 1], [1.52, 0.5], [2.31, 0.25]]) for (let i = o; i < x.length; i++) { const t = (i - o) / RATE; x[i] += a * 0.10 * Math.exp(-t / d) * Math.sin(TAU * f * q * t); } } return x; };
const B1 = [0, 1, 2].map(() => [bass(82, true), bass(82, false)]), B2 = [0, 1, 2].map(() => [bass(93, true), bass(93, false)]), C1 = [0, 1, 2, 3].map(i => cane(292, 0.8 + i * 0.1)), C2 = [0, 1, 2, 3].map(i => cane(331, 0.8 + i * 0.1)), P1 = [0, 1, 2].map(() => plates(true)), P0 = [0, 1, 2].map(() => plates(false)), J = [0, 1, 2, 3, 4, 5].map(bells), any = (a) => a[(R() * a.length) | 0];
for (let bar = 0; bar < BEATS / 4; bar++) {
    const o = bar * 4, part = bar >> 2, last = bar % 4 === 3, loud = [0.92, 1.0, 0.74, 1.12][part];
    for (const [b, a, open] of [[0, 1, 0], [1.5, 0.62, 1], [2, 0.92, 0], [3, 0.80, 1]]) { put(o + b, any(B1)[open], -0.42, 0.62 * a * loud); put(o + b + 0.012, any(B2)[open], 0.40, 0.50 * a * loud); }
    for (const [b, a] of [[0, 1], [0.5, 0.5], [1, 0.85], [1.75, 0.5], [2, 1], [2.5, 0.55], [3, 0.85], [3.5, 0.6]]) { put(o + b, any(C1), -0.50, 0.34 * a * loud); put(o + b + 0.010, any(C2), 0.48, 0.28 * a * loud); }
    if (part === 3 || last) for (const b of [2.25, 2.75, 3.25, 3.75]) { put(o + b, any(C1), -0.50, 0.24 * loud * (0.6 + b / 8)); put(o + b, any(C2), 0.48, 0.20 * loud * (0.6 + b / 8)); }
    for (let b = 0; b < 4; b++) put(o + b, b % 2 ? any(P0) : any(P1), 0.08, (b === 0 ? 0.27 : b === 2 ? 0.19 : 0.16) * loud);
    for (let b = 0; b < 4; b += part === 1 || part === 3 ? 0.5 : 1) put(o + b + 0.03, any(J), -0.05 + 0.2 * (R() - 0.5), 0.26 * (b % 1 ? 0.55 : 1));
}
// the brick walls of the square: a few early echoes and a short tail
for (const c of [0, 1]) { const dry = Float64Array.from(out[c]), wet = new Float64Array(N); for (const [t, g] of [[0.019 + c * 0.004, 0.22], [0.037 - c * 0.005, 0.17], [0.061 + c * 0.007, 0.13], [0.094 - c * 0.006, 0.10], [0.139 + c * 0.009, 0.07], [0.205, 0.045], [0.290 + c * 0.012, 0.025]]) { const d = Math.round(t * RATE); let l = 0; for (let i = 0; i < N; i++) { l += (dry[(i - d + N) % N] - l) * 0.34; wet[i] += l * g; } } for (let i = 0; i < N; i++) out[c][i] = dry[i] + wet[i]; }
let top = 0; for (const x of out) for (let i = 0; i < N; i++) { x[i] = Math.tanh(x[i] * 0.95); top = Math.max(top, Math.abs(x[i])); }
const pre = Math.round(0.12 * RATE), M = N + pre + Math.round(0.13 * RATE), w = Buffer.alloc(44 + M * 4); w.write('RIFF', 0); w.writeUInt32LE(36 + M * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(RATE, 24); w.writeUInt32LE(RATE * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(M * 4, 40);
for (let i = 0; i < M; i++) for (const c of [0, 1]) w.writeInt16LE(Math.round(out[c][(i - pre + N) % N] / top * 0.86 * 32767), 44 + i * 4 + c * 2);
fs.writeFileSync(process.argv[2], w);
