// The island: ground, cut-away earth, lake, rivers, waterfall, clouds.
import * as THREE from 'three';
import { rng, smooth } from './kit.js';
import { basic, built, maps, night, time } from './shade.js';
import { HONEY } from './sites.js';
export { night, time };
const { mat, END } = basic;
export const A = 60, B = 43; // half-width and half-depth of the island
const HX = 66, HZ = 48;
/** Several meshes of the same kind as one, so that they cost one draw. */
function merge(G) {
    const g = new THREE.BufferGeometry(), idx = [];
    let o = 0;
    for (const q of G) {
        for (let i = 0; i < q.index.count; i++)
            idx.push(q.index.getX(i) + o);
        o += q.attributes.position.count;
    }
    for (const k of ['position', 'normal', 'uv'])
        g.setAttribute(k, new THREE.Float32BufferAttribute(G.flatMap(q => Array.from(q.attributes[k].array)), G[0].attributes[k].itemSize));
    g.setIndex(idx);
    return g;
}
/** 16-bit grey PNG, read without a 2D canvas (which would keep only 8 bits). */
async function heights(buf) {
    const v = new DataView(buf);
    let p = 8, w = 0, h = 0;
    const parts = [];
    while (p < buf.byteLength) {
        const n = v.getUint32(p), t = v.getUint32(p + 4);
        if (t === 0x49484452) {
            w = v.getUint32(p + 8);
            h = v.getUint32(p + 12);
        }
        else if (t === 0x49444154)
            parts.push(new Uint8Array(buf, p + 8, n));
        p += n + 12;
    }
    const raw = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), row = w * 2, o = new Uint8Array(row * h);
    for (let y = 0, s = 0; y < h; y++) {
        const f = raw[s++], k = y * row, u = k - row;
        for (let i = 0; i < row; i++) {
            const a = i > 1 ? o[k + i - 2] : 0, b = y ? o[u + i] : 0, c = i > 1 && y ? o[u + i - 2] : 0;
            let q = 0;
            if (f === 1)
                q = a;
            else if (f === 2)
                q = b;
            else if (f === 3)
                q = (a + b) >> 1;
            else if (f === 4) {
                const t = a + b - c, x = Math.abs(t - a), m = Math.abs(t - b), n = Math.abs(t - c);
                q = x <= m && x <= n ? a : m <= n ? b : c;
            }
            o[k + i] = raw[s++] + q;
        }
    }
    const z = new Float32Array(w * h);
    for (let i = 0; i < z.length; i++)
        z[i] = ((o[2 * i] << 8) | o[2 * i + 1]) / 1000 - 8;
    return { w, h, z };
}
/** Outline of the island: an ellipse with a hand-broken edge. */
export function rim(a) { return 1 - 0.018 + 0.022 * Math.sin(a * 5 + 1.3) + 0.014 * Math.sin(a * 11 + 0.4) + 0.008 * Math.sin(a * 23 + 2) + 0.004 * Math.sin(a * 57); }
export const inside = (x, z, pad = 0) => { const a = Math.atan2(z / B, x / A); return Math.hypot(x / A, z / B) < rim(a) - pad / B; };
/** The triangles of a mesh that stay when the given runs, [first, how many], have been rebuilt elsewhere. */
function without(x, runs) {
    const out = new x.constructor(x.length - runs.reduce((n, r) => n + r[1] * 3, 0));
    let from = 0, o = 0;
    for (const [a, n] of [...runs, [x.length / 3, 0]]) {
        out.set(x.subarray(from, a * 3), o);
        o += a * 3 - from;
        from = (a + n) * 3;
    }
    return out;
}
export class Island {
    stone;
    H;
    layout;
    group = new THREE.Group();
    async load(png, layout) { this.H = await heights(png); this.layout = layout; }
    y(x, z) {
        const { w, h, z: d } = this.H, u = Math.min(Math.max((x + HX) / (2 * HX) * (w - 1), 0), w - 1.001), v = Math.min(Math.max((z + HZ) / (2 * HZ) * (h - 1), 0), h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i;
        return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + w] * (1 - a) + d[k + w + 1] * a) * b;
    }
    slope(x, z) { const e = 0.35; return Math.hypot(this.y(x + e, z) - this.y(x - e, z), this.y(x, z + e) - this.y(x, z - e)) / (2 * e); }
    build(world, more) { this.textures(); this.top(); this.cut(); this.water(); this.town(world, more.head.cut); this.town(more); this.clouds(); this.sky(); }
    textures() {
        const R = rng(3), n = 256, px = new Uint8Array(n * n * 4), f = new Float32Array(n * n);
        for (let c = 8; c <= 128; c *= 2) {
            const g = Float32Array.from({ length: c * c }, R);
            for (let y = 0; y < n; y++)
                for (let x = 0; x < n; x++) {
                    const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), G = (p, q) => g[(q % c) * c + p % c];
                    f[y * n + x] += ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b) * (c < 32 ? 0.24 : 0.17);
                }
        }
        for (let i = 0; i < n * n; i++)
            px.fill(Math.min(f[i] * 255, 255), i * 4, i * 4 + 4);
        const t = new THREE.DataTexture(px, n, n);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.magFilter = THREE.LinearFilter;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.generateMipmaps = true;
        t.anisotropy = 4;
        t.needsUpdate = true;
        maps.tN.value = t;
        const { w, h, z } = this.H, a = w >> 1, b = h >> 1, q = new Uint16Array(a * b);
        for (let y = 0; y < b; y++)
            for (let x = 0; x < a; x++)
                q[y * a + x] = THREE.DataUtils.toHalfFloat(z[Math.min(h - 1, Math.round(y / (b - 1) * (h - 1))) * w + Math.min(w - 1, Math.round(x / (a - 1) * (w - 1)))]);
        const g = new THREE.DataTexture(q, a, b, THREE.RedFormat, THREE.HalfFloatType);
        g.magFilter = g.minFilter = THREE.LinearFilter;
        g.needsUpdate = true;
        maps.tHigh.value = g;
    }
    /** The ground, in tiles so that only those in view are drawn. */
    top() {
        const U = 560, V = 408, pos = new Float32Array((U + 1) * (V + 1) * 3), nx = 8, nz = 6;
        for (let j = 0, k = 0; j <= V; j++)
            for (let i = 0; i <= U; i++, k += 3) {
                const u = i / U * 2 - 1, v = j / V * 2 - 1, a = u * Math.sqrt(1 - v * v / 2), b = v * Math.sqrt(1 - u * u / 2), r = rim(Math.atan2(b, a)), x = a * r * A, z = b * r * B;
                pos[k] = x;
                pos[k + 1] = this.y(x, z);
                pos[k + 2] = z;
            }
        const P = new THREE.BufferAttribute(pos, 3), m = mat({
            v: `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
            f: /* glsl */ `uniform sampler2DArray tMat, tNor; uniform sampler2D tGround, tGroundN, tN; varying vec3 vW;
      // each photograph divided by its own average colour, so it only adds detail
      vec3 rel9(vec2 u){ return texture(tMat,vec3(u,9.)).rgb/vec3(0.2153,0.1954,0.1744); } vec3 rel10(vec2 u){ return texture(tMat,vec3(u,10.)).rgb/vec3(0.2299,0.1951,0.1554); }
      vec3 rel(float k, vec2 u){ return texture(tMat,vec3(u,k)).rgb/(k<11.5?vec3(0.1271,0.1617,0.0487):k<12.5?vec3(0.8448,0.8724,0.9178):vec3(0.2617,0.2312,0.1876)); }
      vec3 nor(float k, vec2 u){ return texture(tNor,vec3(u,k)).xyz*2.-1.; }
      void main(){ vec2 u=mapUv(vW); vec3 g=texture2D(tGround,u).rgb, N=normalize(texture2D(tGroundN,u).xyz*2.-1.), V=normalize(uEye-vW), G=normalize(cross(dFdx(vW),dFdy(vW))); vec4 L=texture2D(tLight,u); if(dot(G,V)<0.) G=-G;
        float px=length(fwidth(vW)), close=smoothstep(.16,.025,px), steep=smoothstep(.45,.80,1.-N.y), lum=dot(g,vec3(.333)), snow=smoothstep(.42,.62,lum), green=smoothstep(.0,.035,g.g-max(g.r,g.b*1.3)), wet=smoothstep(1.12,.98,vW.y)*step(8.,vW.x);
        vec3 a=g; float rough=mix(.92,.55,snow);
        // cliffs: photographed rock wrapped round the slope instead of stretched down it
        float side=steep*(1.-snow); if(side>.01){ vec3 w=pow(abs(N),vec3(4.)); w.y*=.4; w/=w.x+w.y+w.z; vec2 zy=vW.zy*vec2(.30,.30), xy=vW.xy*vec2(.30,.30), xz=vW.xz*.30; float n=texture2D(tN,vW.xz*.03).r;
          bool X=w.x>w.z; vec3 r; if(close>.01) r=rel9(zy)*w.x+rel9(xy)*w.z+rel10(xz)*w.y; else { float s=smoothstep(.35,.65,w.x/(w.x+w.z)); r=s<.01?rel9(xy):s>.99?rel9(zy):mix(rel9(xy),rel9(zy),s); } r*=mix(vec3(1.),rel10((X?vW.zy:vW.xy)*.085),.75); vec3 low=textureLod(tGround,u,3.5).rgb; a=mix(a,low*r*(.85+.5*n),side*.9); if(px<.12){ vec3 q=nor(9.,X?zy:xy); vec3 T=X?vec3(0.,0.,1.):vec3(1.,0.,0.); N=normalize(N+(T*q.x+vec3(0.,1.,0.)*q.y)*side*.8*smoothstep(.12,.07,px)); } }
        if(close>.01){ float k=snow>.5?12.:green>.4?11.:14.; float q=snow>.5?.55:green>.4?.9:.8; vec3 d=rel(k,vW.xz*q); d=mix(d,rel(k,vW.zx*q*.37+.3),.35); float amt=close*(1.-side)*(snow>.5?.35:.75); a*=mix(vec3(1.),clamp(mix(vec3(dot(d,vec3(.333))),d,.5),.25,2.2),amt); vec3 q2=nor(k,vW.xz*q); N=normalize(N+vec3(q2.x,0.,-q2.y)*amt*.7); }
        a*=mix(1.,.55,wet); vec3 l=vec3(L.r,L.g,lampD(L.b)); vec3 c=shade(a,N,V,rough,0.,l);
         ${END} }`
        });
        for (let q = 0; q < nz; q++)
            for (let p = 0; p < nx; p++) {
                const i0 = U / nx * p, i1 = U / nx * (p + 1), j0 = V / nz * q, j1 = V / nz * (q + 1), idx = new Uint32Array((i1 - i0) * (j1 - j0) * 6), box = new THREE.Box3(), v = new THREE.Vector3();
                let o = 0;
                for (let j = j0; j < j1; j++)
                    for (let i = i0; i < i1; i++) {
                        const k = j * (U + 1) + i, d = Math.abs(pos[k * 3 + 1] - pos[(k + U + 2) * 3 + 1]) < Math.abs(pos[(k + 1) * 3 + 1] - pos[(k + U + 1) * 3 + 1]);
                        idx.set(d ? [k, k + U + 1, k + U + 2, k, k + U + 2, k + 1] : [k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2], o);
                        o += 6;
                        if (!((i - i0) % 4) || i === i1 - 1)
                            box.expandByPoint(v.fromArray(pos, k * 3));
                    }
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', P);
                g.setIndex(new THREE.BufferAttribute(idx, 1));
                g.boundingBox = box.expandByScalar(0.6);
                g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
                this.add(new THREE.Mesh(g, m));
            }
    }
    add(m, order = 0) { m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = order; this.group.add(m); return m; }
    /** The side of the slice: turf, soils, rock, tapering to a keel. */
    cut() {
        const K = 900, J = 44, pos = [], dep = [], idx = [], hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
        const N = (a, b) => { const i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
        const loop = (a, f, y) => { const t = a / 6.28318530718, q = 0.06, m = (u) => N(u * f, y); return t < 1 - q ? m(t) : m(t) * (1 - (t - 1 + q) / q) + m(t - 1 + 0) * ((t - 1 + q) / q); };
        for (let j = 0; j <= J; j++)
            for (let k = 0; k <= K; k++) {
                const a = (k % K) / K * Math.PI * 2, t = j / J, r0 = rim(a), x0 = Math.cos(a) * r0 * A, z0 = Math.sin(a) * r0 * B, y0 = this.y(x0, z0), n = loop(a, 57, t * 7) - 0.5, n2 = loop(a, 226, t * 26) - 0.5, n3 = loop(a, 96, 50) - 0.5, led = loop(a, 74, t * 17 + 90) - 0.5, n4 = loop(a, 520, t * 40) - 0.5;
                const f = t < 0.32 ? 1 - 0.05 * (t / 0.32) ** 1.4 : 0.95 * Math.sqrt(Math.max(0, 1 - ((t - 0.32) / 0.68) ** 2.3)), jit = j === 0 ? 0 : (n * 0.026 + n2 * 0.024 + led * 0.030 + n4 * 0.010) * Math.min(1, t * 9) * (0.4 + f);
                const base = Math.min(y0, 2.2), depth = t * 6 + Math.max(0, t - 0.25) * (13 + n3 * 13 + n * 3), y = (j < 3 ? y0 : y0 + (base - y0) * Math.min(1, (j - 2) / 8)) - depth;
                pos.push(x0 * (f + jit), y, z0 * (f + jit));
                dep.push(y0 - y, base - y);
            }
        for (let j = 0; j < J; j++)
            for (let k = 0; k < K; k++) {
                const a = j * (K + 1) + k, b = a + K + 1;
                idx.push(a, a + 1, b, a + 1, b + 1, b);
            }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('dep', new THREE.Float32BufferAttribute(dep, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const nn = g.attributes.normal;
        for (let j = 0; j <= J; j++) {
            const a = j * (K + 1), b = a + K;
            const v = new THREE.Vector3(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize();
            nn.setXYZ(a, v.x, v.y, v.z);
            nn.setXYZ(b, v.x, v.y, v.z);
        }
        this.add(new THREE.Mesh(g, mat({ side: THREE.DoubleSide,
            v: `attribute vec2 dep; varying vec3 vW, vN; varying vec2 vD; void main(){ vW=position; vN=normal; vD=dep; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
            f: basic.BUMP + /* glsl */ `uniform sampler2DArray tMat, tNor; uniform sampler2D tN; varying vec3 vW, vN; varying vec2 vD;
      void main(){ vec3 V=normalize(uEye-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; float an=atan(vW.z/43.,vW.x/60.); vec2 u=vec2(an*17.,vW.y*.33); float big=texture2D(tN,u*.10).r-.5, mid=texture2D(tN,u*vec2(.35,.9)).r-.5, d=vD.y+big*2.6+mid*.9, t=vD.x+mid*.35, cliff=smoothstep(.6,1.2,vD.x-vD.y)*smoothstep(-.2,-.9,d);
        vec4 so=texture(tMat,vec3(u*.8,13.)), rk=texture(tMat,vec3(u*.55,9.)), r2=texture(tMat,vec3(u*.42,10.)), gv=texture(tMat,vec3(u*1.1,14.));
        vec3 soil=so.rgb*mix(vec3(.42,.40,.38),vec3(.86,.86,.84),smoothstep(.5,2.2,d)); soil=mix(soil,so.rgb*vec3(1.30,1.36,1.32),smoothstep(.10,.32,texture2D(tN,vec2(u.x*.02,d*.23)).r-.42)*smoothstep(1.4,2.,d)); float st=smoothstep(.10,.2,gv.g+mid*.35-.05)*(smoothstep(2.2,2.8,d)*smoothstep(4.0,3.4,d)); soil=mix(soil,gv.rgb*.8,st*.85);
        vec3 rock=mix(rk.rgb,r2.rgb,smoothstep(-.1,.1,big))*mix(vec3(1.),vec3(.62,.60,.62),smoothstep(5.,12.,d))*(.72+.5*texture2D(tN,vec2(u.x*.03,vW.y*.13)).r);
        float w=max(smoothstep(3.6,4.8,d+mid*1.6),cliff); vec3 a=mix(soil,rock,w); a=mix(mix(vec3(.055,.075,.022),vec3(.10,.085,.05),smoothstep(.0,.28,t))*(.6+so.g*3.),a,max(smoothstep(.12,.34,t),cliff));
        vec3 q=mix(texture(tNor,vec3(u*.8,13.)).xyz,texture(tNor,vec3(u*.55,9.)).xyz,w)*2.-1.; N=bump(N,vW,u,q.xy,1.25); float under=smoothstep(.35,-.7,N.y), ao=mix(1.,.42,smoothstep(3.,15.,vD.y))*(1.-under*.35); vec3 c=shade(a,N,V,.95,0.,vec3(smoothstep(-.1,.25,dot(normalize(vN),uSun)),ao,0.)); ${END} }` })));
    }
    ribbon(P, w, lift = 0) {
        const pos = [], uv = [], idx = [];
        let s = 0;
        P.forEach((p, i) => {
            const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, W = w(i);
            if (i)
                s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]);
            for (const k of [0, 0.25, 0.5, 0.75, 1]) {
                pos.push(p[0] - dz / l * W * (k - 0.5), p[1] + lift, p[2] + dx / l * W * (k - 0.5));
                uv.push(k, s);
            }
            if (i)
                for (let q = 0; q < 4; q++) {
                    const e = (i - 1) * 5 + q;
                    idx.push(e, e + 5, e + 1, e + 1, e + 5, e + 6);
                }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    }
    flowing(fall) {
        return mat({ clear: true, side: THREE.DoubleSide,
            v: `varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
            f: /* glsl */ `uniform sampler2D tN; varying vec2 vU; varying vec3 vW;
      float h(vec2 p){ return texture2D(tN,p*vec2(.42,.10)-vec2(0.,uT*${fall ? '.30' : '.085'})).r*.6+texture2D(tN,p*vec2(1.1,.27)+vec2(.3,-uT*${fall ? '.55' : '.15'})).r*.4; }
      void main(){ float e=abs(vU.x*2.-1.), a=h(vU), b=h(vU+vec2(.05,0.)), k=h(vU+vec2(0.,.16)); vec3 V=normalize(uEye-vW), N=normalize(vec3((a-b)*1.6,1.,(a-k)*1.6)); vec3 l=vec3(1.); vec4 g=texture2D(tLight,mapUv(vW)); ${fall ? '' : 'l=g.rgb;'}
        float f=smoothstep(${fall ? '.40,.62' : '.57,.72'},a+e*e*.10); vec3 deep=mix(vec3(.030,.090,.092),vec3(.070,.165,.160),a); vec3 day=sunC()*l.x*${fall ? '.55' : 'max(dot(N,uSun),0.)'}+skyC()*l.y*.8;
        float fr=.03+.60*pow(1.-max(dot(N,V),0.),5.); vec3 c=mix(deep*day,skyC()*.8*l.y,${fall ? '0.' : 'fr'}); c=mix(c,vec3(.82,.88,.90)*day*.75,f*${fall ? '.95' : '.75'}); c+=sunC()*l.x*pow(max(dot(reflect(-V,N),uSun),0.),90.)*${fall ? '0.' : '.7'};
        float o=${fall ? '(.45+.55*f)*(1.-smoothstep(.70,1.,e+(.5-a)*.4))*smoothstep(0.,.6,vU.y)*(1.-smoothstep(11.,17.,vU.y))' : '.90*(1.-smoothstep(.80,1.,e))'}; gl_FragColor=vec4(${fall ? 'c' : 'haze(c,vW)'},o);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    }
    water() {
        const L = this.layout, flow = this.flowing(false);
        const riv = smooth(L.river, 5), bro = smooth(L.brook, 5).filter(p => inside(p[0], p[2], 0.1));
        // widths as the bake cut them: thin meltwater at the top, wider below every stream that joins
        const wide = (T, z) => { let i = 1; while (i < T.length - 1 && T[i][0] < z)
            i++; const [a, u] = T[i - 1], [b, v] = T[i]; return u + (v - u) * Math.min(1, Math.max(0, (z - a) / (b - a))); };
        const still = [this.ribbon(riv, i => wide(L.riverW, riv[i][2]) * (1.06 + 0.2 * Math.min(1, Math.max(0, (riv[i][2] - 9) / 5))), -0.05), this.ribbon(bro, i => wide(L.brookW, bro[i][2]), -0.02)], white = [];
        for (const s of L.streams) {
            const P = smooth(s.p, 3).map((p, i, A) => [p[0], p[1] - 0.09 * Math.max(0, 1 - (A.length - 1 - i) / 6), p[2]]), w = (i) => s.w * (0.65 + 0.45 * i / P.length) * Math.min(1, 0.25 + i / 8);
            still.push(this.ribbon(P, w, -0.02));
            const steep = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return a[1] - b[1] > 0.85 * Math.hypot(a[0] - b[0], a[2] - b[2]); });
            for (let i = 0; i < P.length; i++)
                if (steep[i]) {
                    let j = i;
                    while (j < P.length - 1 && (steep[j + 1] || steep[j + 2]))
                        j++;
                    const F = P.slice(Math.max(0, i - 2), j + 3), o = Math.max(0, i - 2);
                    if (F[0][1] - F[F.length - 1][1] > 0.8)
                        white.push(this.ribbon(F, k => w(o + k) * 1.15, 0.035));
                    i = j + 1;
                }
        }
        this.add(new THREE.Mesh(merge(still), flow), 1);
        // the river leaves the lakes of Gokyo over the edge of their valley
        const top = riv.filter(p => p[1] < 13.25 && p[1] > 9.1 && p[2] < -11.5), over = top.map((p, i) => [p[0], p[1] + 0.03, p[2] + 0.13 * Math.sin(Math.min(1, i / (top.length - 1)) * Math.PI)]);
        white.push(this.ribbon(over, i => wide(L.riverW, over[i][2]) * 1.2));
        this.add(new THREE.Mesh(merge(white), this.flowing(true)), 2);
        // waterfall where the brook leaves the island
        const e = bro[bro.length - 1], q = bro[bro.length - 4], dx = e[0] - q[0], dz = e[2] - q[2], l = Math.hypot(dx, dz), F = [];
        for (let i = 0; i < 26; i++) {
            const t = i / 25;
            F.push([e[0] + dx / l * (0.1 + t * 1.6), e[1] - t * t * 19 + 0.02, e[2] + dz / l * (0.1 + t * 1.6)]);
        }
        this.add(new THREE.Mesh(this.ribbon(F, i => 1.3 + i * 0.03), this.flowing(true)), 4);
        // lake surface with its own depth, plus the cut face where the island edge slices through it
        const S = 200, X0 = 13, X1 = 60, Z0 = 4, Z1 = 42, pos = [], dep = [], idx = [], lv = L.lake;
        for (let j = 0; j <= S; j++)
            for (let i = 0; i <= S; i++) {
                let x = X0 + (X1 - X0) * i / S, z = Z0 + (Z1 - Z0) * j / S;
                const a = Math.atan2(z / B, x / A), r = Math.hypot(x / A, z / B), m = rim(a);
                if (r > m) {
                    x *= m / r;
                    z *= m / r;
                }
                pos.push(x, lv, z);
                dep.push(lv - this.y(x, z));
            }
        for (let j = 0; j < S; j++)
            for (let i = 0; i < S; i++) {
                const k = j * (S + 1) + i, q = [k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2];
                if (Math.max(dep[k], dep[k + 1], dep[k + S + 1], dep[k + S + 2]) > -0.05)
                    idx.push(...q);
            }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('dep', new THREE.Float32BufferAttribute(dep, 1));
        g.setIndex(idx);
        const lake = mat({ clear: true,
            v: `attribute float dep; varying float vD; varying vec3 vW; void main(){ vD=dep; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
            f: /* glsl */ `uniform sampler2D tN, tGround; varying float vD; varying vec3 vW;
      float h(vec2 p){ return texture2D(tN,p*.045+uT*.005).r+.55*texture2D(tN,p*.14-uT*.010).r+.28*texture2D(tN,p*.37+vec2(uT*.017,0.)).r; }
      // what the water mirrors: the hills, found by stepping along the reflected ray over the height map
      vec4 mirror(vec3 o, vec3 d){ float t=.6, p=0.; for(int i=0;i<18;i++){ vec3 q=o+d*t; vec2 u=mapUv(q); if(q.y>31.||abs(u.x-.5)>.47||abs(u.y-.5)>.46) break; float g=textureLod(tHigh,u,0.).r; if(q.y<g){ float a=p,b=t; for(int j=0;j<4;j++){ float m=(a+b)*.5; vec3 r=o+d*m; if(r.y<textureLod(tHigh,mapUv(r),0.).r) b=m; else a=m; } vec3 r=o+d*b; u=mapUv(r); vec4 L=textureLod(tLight,u,2.); vec3 c=textureLod(tGround,u,2.).rgb; return vec4(haze(c*(sunC()*L.r*.55+skyC()*L.g*.7+lampC()*lampD(L.b)),r),1.); } p=t; t+=max(.4,(q.y-g)*.62)+t*.06; } return vec4(0.); }
      void main(){ if(vD<-.02) discard; vec3 V=normalize(uEye-vW); float D=distance(uEye,vW), calm=mix(.34,.10,smoothstep(20.,110.,D)); vec2 e=vec2(.16,0.); float a=h(vW.xz); vec3 N=normalize(vec3((a-h(vW.xz+e.xy))*calm,1.,(a-h(vW.xz+e.yx))*calm)); vec4 L=texture2D(tLight,mapUv(vW)); float ld=lampD(L.b);
        float d=clamp(vD/3.2,0.,1.); vec3 c=mix(vec3(.075,.19,.155),vec3(.010,.055,.075),pow(d,.5))*(sunC()*L.r*.55+skyC()*.8*L.g+lampC()*ld); float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=max(R.y,.02); vec4 m=fr>.045?mirror(vW,normalize(R)):vec4(0.);
        vec3 sk=mix(mix(vec3(.80,.90,1.),vec3(.022,.036,.085),uNight),mix(vec3(.24,.46,.86),vec3(.008,.014,.040),uNight),smoothstep(0.,.6,R.y)); c=mix(c,mix(sk,m.rgb,m.a),fr); c+=sunC()*L.r*pow(max(dot(R,uSun),0.),420.)*2.6;
        float fo=smoothstep(.13,.02,vD+.07*sin(uT*1.1+a*9.))*step(0.,vD); c=mix(c,vec3(.7)*(sunC()*L.r*.5+skyC()*.6),fo*.35); gl_FragColor=vec4(haze(c,vW),max(mix(.50,.965,smoothstep(0.,1.5,vD)),fr));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
        this.add(new THREE.Mesh(g, lake), 2);
        const sp = [], sd = [], si = [];
        let run = false;
        for (let k = 0; k <= 900; k++) {
            const a = -0.2 + k / 900 * 1.6, r = rim(a) * 1.0015, x = Math.cos(a) * r * A, z = Math.sin(a) * r * B, y = this.y(x * 0.998, z * 0.998), ok = y < lv - 0.02 && x > 14;
            if (ok) {
                const n = sp.length / 3;
                for (let q = 0; q <= 6; q++) {
                    sp.push(x, y + (lv - y) * q / 6, z);
                    sd.push((lv - y) * (1 - q / 6));
                    if (run && q < 6)
                        si.push(n - 7 + q, n + q, n - 6 + q, n - 6 + q, n + q, n + 1 + q);
                }
            }
            run = ok;
        }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
        sg.setAttribute('dep', new THREE.Float32BufferAttribute(sd, 1));
        sg.setIndex(si);
        this.add(new THREE.Mesh(sg, mat({ clear: true, side: THREE.DoubleSide, v: `attribute float dep; varying float vD; varying vec3 vW; void main(){ vD=dep; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
            f: `uniform sampler2D tN; varying float vD; varying vec3 vW; void main(){ float a=texture2D(tN,vec2(vW.x*.05+uT*.01,vW.y*.12)).r, ray=smoothstep(.45,.8,texture2D(tN,vec2(vW.x*.09+vW.y*.05+uT*.006,.3)).r)*exp(-vD*.55); vec3 c=mix(vec3(.10,.30,.27),vec3(.012,.085,.115),clamp(vD/3.2,0.,1.)); c+=ray*.07+a*.015; c*=sunC()*.42+skyC()*.55; c=mix(c,(sunC()*.35+skyC()*.5)*.8,smoothstep(.07,.015,vD)*.6); gl_FragColor=vec4(c,.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })), 3);
    }
    /** Buildings, stones and everything else that stands still. */
    town({ head, data }, cut = []) {
        const m = this.stone ??= built(true);
        for (const [i, q] of head.meshes.entries()) {
            const g = new THREE.BufferGeometry(), at = (a, k, n = false) => new THREE.BufferAttribute(a, k, n);
            g.setAttribute('position', at(new Uint16Array(data, q.p, q.v * 4), 4));
            g.setAttribute('normal', at(new Int8Array(data, q.n, q.v * 4), 4, true));
            g.setAttribute('tint', at(new Uint8Array(data, q.c, q.v * 4), 4));
            g.setAttribute('uv', at(new Int16Array(data, q.u, q.v * 2), 2));
            g.setAttribute('lit', at(new Uint8Array(data, q.l, q.v * 4), 4, true));
            let x = q.b ? new Uint32Array(data, q.x, q.i) : new Uint16Array(data, q.x, q.i);
            for (const c of cut)
                if (c.mesh === i)
                    x = without(x, c.runs);
            g.setIndex(at(x, 1));
            const lo = q.from ?? head.lo, st = q.st ?? head.st, s = (v, k) => (v - lo[k]) / st;
            g.boundingBox = new THREE.Box3(new THREE.Vector3(...q.lo.map(s)), new THREE.Vector3(...q.hi.map(s)));
            g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
            const o = new THREE.Mesh(g, m);
            o.position.set(...lo);
            o.scale.setScalar(st);
            this.add(o);
        }
    }
    /** Cloud banks that hang around the peaks, drifting; smoke and mist use the same soft puffs. */
    clouds() {
        const R = rng(31), a = [], b = [];
        let n = 0;
        const add = (x, y, z, s, k, speed, o) => { a.push(x, y, z, s); b.push(k, R() * 6.28, speed, o); n++; };
        for (const [X, Y, Z, w, k] of [[-46, 18.4, -14, 9, 6], [-18, 24, -13, 8, 5], [19, 29, -30, 7, 4], [47, 23, -11, 9, 6], [8, 30, -27, 9, 5], [-57, 11.6, 0, 6, 4], [58, 13, -3, 7, 4], [-31, 32, -31, 7, 4], [43, 35, -29, 7, 4], [-10, 19.5, -22, 7, 4]])
            for (let i = 0; i < k; i++) {
                const q = (R() - 0.5) * w * 1.9;
                add(X + q, Y + (R() - 0.35) * 1.6 * (1 - Math.abs(q) / w / 1.2), Z + (R() - 0.5) * 4, 4.4 + R() * 4.6, (R() * 6) | 0, 0.6 + R() * 0.8, 0.8 + R() * 0.2);
            }
        this.add(puffs(a, b, n, `p.x+=sin(uT*.045*look.z+look.y*.3)*3.4; float sz=at.w; al=look.w*smoothstep(12.,25.,distance(cameraPosition,p));`), 5);
        // the honey hunters' fire: a leaning column that climbs the cliff to the combs; and the bees
        {
            const [x, z] = HONEY.fire, y = this.y(x, z) + 0.25, ha = [], hb = [], n = 17;
            for (let i = 0; i < n; i++) {
                ha.push(x, y, z, 1);
                hb.push((i * 5) % 6, i / n, R(), 0.62);
            }
            this.add(puffs(ha, hb, n, `float k=fract(uT*.052+look.y); p+=vec3(-k*.75+sin(look.z*9.+k*4.)*.22*k,k*4.9,-k*.55+sin(look.z*30.+k*3.)*.20*k); float sz=.22+k*1.05; al=look.w*smoothstep(0.,.10,k)*(1.-smoothstep(.45,1.,k));`), 6);
            this.add(swarm(260), 6);
        }
        const sa = [], sb = [];
        let m = 0;
        for (const p of this.layout.smoke)
            for (let i = 0; i < 6; i++) {
                sa.push(p[0], p[1], p[2], p[3] ?? 1);
                sb.push((i * 5) % 6, i / 6, 0, 0.34);
                m++;
            }
        const e = this.layout.brook, l = e[e.length - 1];
        void l;
        if (m)
            this.add(puffs(sa, sb, m, `float k=fract(uT*.13+look.y); p+=vec3(k*.55+sin(look.y*40.+k*3.)*.16,k*2.3,cos(look.y*40.)*.14*k)*at.w; float sz=(.35+k*1.15)*at.w; al=look.w*sin(k*3.1416);`), 6);
    }
    /** Sky above, a sea of cloud below. */
    sky() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
        const m = mat({
            v: `varying vec3 vR; void main(){ vec4 a=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vR=transpose(mat3(viewMatrix))*(a.xyz/a.w); gl_Position=vec4(position.xy,1.,1.); }`,
            f: /* glsl */ `uniform sampler2D tN; varying vec3 vR; float fb(vec2 p){ return texture2D(tN,p).r*.55+texture2D(tN,p*2.3+.17).r*.28+texture2D(tN,p*5.1+.41).r*.17; }
      void main(){ vec3 d=normalize(vR); float h=d.y; vec3 hz=mix(vec3(.50,.76,1.16),vec3(.030,.046,.105),uNight); vec3 c=mix(hz,mix(vec3(.045,.19,.64),vec3(.0045,.008,.028),uNight),pow(clamp(h*1.5,0.,1.),.5));
        float s=max(dot(d,uSun),0.); c+=mix(vec3(1.,.82,.58),vec3(.35,.45,.7)*.25,uNight)*(pow(s,8.)*.16+pow(s,900.)*mix(9.,30.,uNight));
        if(h>.015){ vec2 p=d.xz/(h+.12); float q=smoothstep(.50,.80,fb(p*.045+uT*.0004)); c=mix(c,mix(vec3(1.15),vec3(.05,.07,.13),uNight),q*.38*smoothstep(.015,.2,h)); float st=step(.9975,fract(sin(dot(floor(d.xz/(h+.4)*150.),vec2(12.9,78.2)))*43758.5)); c+=st*uNight*.45*(1.-q); }
        if(h<-.012){ float t=(uEye.y+30.)/-h; vec2 p=(uEye.xz+d.xz*t)*.0030+vec2(uT*.0005,0.); float a=fb(p), b=fb(p+vec2(-.010,.0125)), q=smoothstep(.40,.60,a), li=clamp(.60+(a-b)*5.4,.10,1.15); vec3 cl=mix(mix(vec3(.62,.76,1.0),vec3(1.62,1.56,1.46),li),mix(vec3(.018,.028,.062),vec3(.085,.11,.19),li),uNight), low=mix(vec3(.17,.36,.70),vec3(.012,.020,.050),uNight); float far=1.-exp(-t*.0030); c=mix(mix(low,cl,q),hz,clamp(far*far*1.15,0.,1.)*smoothstep(-.01,-.05,h)+smoothstep(-.05,-.012,h)); }
        gl_FragColor=vec4(c*.92,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
        });
        m.depthWrite = false;
        m.depthFunc = THREE.LessEqualDepth;
        const o = this.add(new THREE.Mesh(g, m), 0.5);
        o.frustumCulled = false;
    }
}
/** Giant honey bees: tight about the combs, loose about the hunter, gone after dark. */
export const swarm = (n, around, big = 0.0055) => {
    const R = rng(57), a = [], b = [], C = around ?? [HONEY.comb, HONEY.comb, [20.52, 8.3, 3.5], [18.12, 8.3, 3.5], [HONEY.top[0] + 0.1, HONEY.top[1] - 1.7, HONEY.top[2]]];
    for (let i = 0; i < n; i++) {
        const c = C[i % C.length];
        a.push(c[0] + (R() - 0.5) * 0.5, c[1] - 0.25 + (R() - 0.5) * 0.5, c[2] + 0.35 + R() * 0.3, big + R() * 0.0035);
        b.push(R() * 6.283, 0.18 + R() ** 2 * 0.95, 0.7 + R() * 1.5, R());
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    g.instanceCount = n;
    const o = new THREE.Mesh(g, mat({ clear: true, v: `attribute vec4 at, look; varying vec2 vU; void main(){ float t=uT*look.z; vec3 p=at.xyz+vec3(sin(t+look.x)+.35*sin(t*2.7+look.x*3.),.7*sin(t*1.31+look.x*2.)+.25*sin(t*3.1),.55*cos(t*.93+look.x*3.))*look.y; vec3 d=uEye-p; float l=length(d); d/=l; vec3 r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r); float sz=max(at.w,l*.0007)*step(l,34.)*step(uNight,.5); vU=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p+r*position.x*sz*1.35+u*position.y*sz,1.); }`,
        f: `varying vec2 vU; void main(){ float r=dot(vU,vU); if(r>1.) discard; gl_FragColor=vec4(mix(vec3(.045,.026,.012),vec3(.22,.12,.03),step(.0,vU.x)*.5),.92); }` }));
    o.frustumCulled = false;
    return o;
};
const puffs = (a, b, n, move) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    g.instanceCount = n;
    const o = new THREE.Mesh(g, mat({ clear: true, v: `attribute vec4 at, look; varying vec2 vU; varying float al; varying vec3 vW; void main(){ vec3 p=at.xyz; ${move} vec3 d=normalize(uEye-p), r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r); vW=p+r*position.x*sz+u*position.y*sz; vec2 q=position.xy*.5+.5; q.y=1.-q.y; vU=(vec2(mod(look.x,3.),floor(look.x/3.))+q)/vec2(3.,2.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
        f: `uniform sampler2D tPuff; varying vec2 vU; varying float al; varying vec3 vW; void main(){ vec4 t=texture2D(tPuff,vU); vec3 c=sunC()*t.r*.50+skyC()*(t.g*.52+.24); gl_FragColor=vec4(haze(c,vW),t.a*al*.92);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
    o.frustumCulled = false;
    return o;
};
