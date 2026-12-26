// Fetches the prepared world and hands it to the graphics card.
import * as THREE from 'three';
/** The world travels as a grey PNG holding plain bytes: a length, a JSON index, then the arrays. */
export async function unpack(file) {
    const v = new DataView(file), parts = [];
    let p = 8, w = 0, h = 0;
    while (p < file.byteLength) {
        const n = v.getUint32(p), t = v.getUint32(p + 4);
        if (t === 0x49484452) {
            w = v.getUint32(p + 8);
            h = v.getUint32(p + 12);
        }
        else if (t === 0x49444154)
            parts.push(new Uint8Array(file, p + 8, n));
        p += n + 12;
    }
    const rows = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), raw = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
        raw.set(rows.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), y * w);
    const n = new DataView(raw.buffer).getUint32(0, true);
    return { head: JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), data: raw.buffer.slice(4 + n) };
}
const bitmap = (b, flip = false) => createImageBitmap(new Blob([b], { type: 'image/webp' }), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const pause = () => new Promise(r => setTimeout(r));
/** After the upload the copy in main memory is no longer needed. */
const free = (t) => { t.onUpdate = () => { const i = t.image; if (i?.close)
    i.close();
else if (i)
    i.data = null; t.onUpdate = null; }; return t; };
export async function picture(b, o = {}) {
    const t = new THREE.Texture(await bitmap(b));
    t.flipY = false;
    t.premultiplyAlpha = false;
    if (o.srgb)
        t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = o.aniso ?? 4;
    if (o.repeat)
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return free(t);
}
function pixels(m, x, y, w, h, c, up = false) { c.canvas.width = w; c.canvas.height = h; if (up)
    c.setTransform(1, 0, 0, -1, 0, h); c.drawImage(m, x, y, w, h, 0, 0, w, h); return c.getImageData(0, 0, w, h).data; }
const canvas = () => document.createElement('canvas').getContext('2d', { willReadFrequently: true });
/** Tall strips of square tiles become one layered texture; `extra` fills the fourth channel. Rows are stored bottom first, as the corners of a panel expect. */
export async function layers(a, extra, srgb) {
    const [A, B] = await Promise.all([bitmap(a), extra ? bitmap(extra) : null]), n = A.width, k = A.height / n, d = new Uint8Array(n * n * 4 * k), c = canvas();
    for (let i = 0; i < k; i++) {
        const p = pixels(A, 0, i * n, n, n, c, true);
        if (B) {
            const q = pixels(B, 0, i * n, n, n, c, true);
            for (let j = 3; j < p.length; j += 4)
                p[j] = q[j - 3];
        }
        d.set(p, i * n * n * 4);
        if (i % 6 === 5)
            await pause();
    }
    A.close();
    B?.close();
    const t = new THREE.DataArrayTexture(d, n, n, k);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    if (srgb)
        t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 2;
    t.needsUpdate = true;
    return free(t);
}
/** Three grey pictures, one above the other: sun, open sky, lamp light. */
export async function groundLight(b) {
    const A = await bitmap(b), w = A.width, h = A.height / 3, c = canvas(), d = new Uint8Array(w * h * 4);
    for (let k = 0; k < 3; k++) {
        const p = pixels(A, 0, k * h, w, h, c);
        for (let i = 0; i < w * h; i++)
            d[i * 4 + k] = p[i * 4];
        await pause();
    }
    A.close();
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return free(t);
}
