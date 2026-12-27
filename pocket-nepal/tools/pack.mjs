// The grey-PNG container that js/assets.js unpacks: a length, a JSON index, then the arrays.
import fs from 'node:fs';
import zlib from 'node:zlib';
const chunks = (b) => { const out = []; for (let p = 8; p < b.length;) { const n = b.readUInt32BE(p); out.push([b.toString('latin1', p + 4, p + 8), b.subarray(p + 8, p + 8 + n)]); p += n + 12; } return out; };
export function read(file) {
    const C = chunks(fs.readFileSync(file)), w = C[0][1].readUInt32BE(0), h = C[0][1].readUInt32BE(4), r = zlib.inflateSync(Buffer.concat(C.filter(c => c[0] === 'IDAT').map(c => c[1]))), raw = Buffer.alloc(w * h);
    for (let y = 0; y < h; y++) r.copy(raw, y * w, y * (w + 1) + 1, (y + 1) * (w + 1));
    const n = raw.readUInt32LE(0), d = raw.subarray(4 + n);
    return { head: JSON.parse(raw.toString('utf8', 4, 4 + n)), data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length) };
}
/** Collects arrays, each on a four-byte boundary, and writes them out. */
export class Pack {
    parts = []; size = 0;
    put(a) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = this.size, pad = (4 - b.length % 4) % 4; this.parts.push(b, Buffer.alloc(pad)); this.size += b.length + pad; return at; }
    save(file, head) {
        let j = Buffer.from(JSON.stringify(head)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]);
        const l = Buffer.alloc(4); l.writeUInt32LE(j.length);
        const raw = Buffer.concat([l, j, ...this.parts]), w = 1024, h = Math.ceil(raw.length / w), rows = Buffer.alloc(h * (w + 1));
        for (let y = 0; y < h; y++) raw.copy(rows, y * (w + 1) + 1, y * w, Math.min(raw.length, (y + 1) * w));
        const chunk = (t, d) => { const o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(zlib.crc32(o.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return o; }, ih = Buffer.alloc(13);
        ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = 8;
        const out = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
        fs.writeFileSync(file, out);
        return out.length;
    }
}
/** Height of the ground, from the 16-bit picture that js/world.js reads. */
export function ground(file) {
    const C = chunks(fs.readFileSync(file)), w = C[0][1].readUInt32BE(0), h = C[0][1].readUInt32BE(4), r = zlib.inflateSync(Buffer.concat(C.filter(c => c[0] === 'IDAT').map(c => c[1]))), n = w * 2, o = new Uint8Array(n * h);
    for (let y = 0, s = 0; y < h; y++) { const f = r[s++], k = y * n; for (let i = 0; i < n; i++) { const a = i > 1 ? o[k + i - 2] : 0, b = y ? o[k - n + i] : 0, c = i > 1 && y ? o[k - n + i - 2] : 0, t = a + b - c, A = Math.abs(t - a), B = Math.abs(t - b), D = Math.abs(t - c); o[k + i] = r[s++] + [0, a, b, (a + b) >> 1, A <= B && A <= D ? a : B <= D ? b : c][f]; } }
    const z = (i, j) => ((o[(j * w + i) * 2] << 8) | o[(j * w + i) * 2 + 1]) / 1000 - 8;
    return (x, y) => { const u = (x + 66) / 132 * (w - 1), v = (y + 48) / 96 * (h - 1), i = u | 0, j = v | 0, a = u - i, b = v - j; return (z(i, j) * (1 - a) + z(i + 1, j) * a) * (1 - b) + (z(i, j + 1) * (1 - a) + z(i + 1, j + 1) * a) * b; };
}
