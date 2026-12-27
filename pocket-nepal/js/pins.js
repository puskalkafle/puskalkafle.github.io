// The small round marks over everything that can be opened, drawn as one set of points, and the touch test behind them.
import * as THREE from 'three';
import { eye, time } from './shade.js';
import { SPOTS } from './sites.js';
export const TINT = { heritage: 0xd0213f, wildlife: 0x1f9a50, flowers: 0xd6387f, trekking: 0x2f6fd0, lakes: 0x0c97a6, craft: 0xe08a12, adventure: 0x8a4bc0, people: 0x46536b };
/** Beyond this distance only the places marked `far` keep their pin. */
const NEAR = 46, FAR = 200;
export class Pins {
    glider;
    mesh;
    on = true; /** Out of sight while nobody touches anything. */
    rest = false;
    only = null;
    chosen = -1;
    show;
    pos;
    size = { value: 1 };
    /** Where each spot is: the pin itself, and an unseen ball round the thing. A tap is tested against these alone. */
    at = SPOTS.map(() => ({ pin: new THREE.Vector3(), ball: new THREE.Sphere() }));
    v = new THREE.Vector3();
    w = new THREE.Vector3();
    ray = new THREE.Ray();
    constructor(island, glider) {
        this.glider = glider;
        const n = SPOTS.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2), C = new THREE.Color();
        SPOTS.forEach((o, i) => { const y = island.y(o.x, o.z), a = this.at[i], top = o.id === 'everest' ? 33.7 : o.id === 'bridge' ? 8.9 : y + o.up; a.pin.set(o.x, top, o.z).toArray(p, i * 3); a.ball.center.set(o.x, o.id === 'everest' ? 26 : o.id === 'bridge' ? 7.6 : y + Math.min(o.up * 0.5, o.r * 0.8), o.z); a.ball.radius = o.r; C.setHex(TINT[o.cat]).toArray(c, i * 3); });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', this.pos = new THREE.BufferAttribute(p, 3));
        g.setAttribute('tone', new THREE.BufferAttribute(c, 3));
        g.setAttribute('show', this.show = new THREE.BufferAttribute(s, 2));
        this.show.setUsage(THREE.DynamicDrawUsage);
        this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, uPx: this.size },
            // show.x: how far it has opened, 0 to 1; show.y: 1 for the chosen one
            vertexShader: `attribute vec3 tone; attribute vec2 show; uniform float uPx, uT; varying vec3 vC; varying vec2 vS; varying float vP; void main(){ vC=tone; vS=show; vP=fract(uT*.42+position.x*.13+position.z*.07); vec4 q=viewMatrix*vec4(position,1.); q.z+=min(.9,-q.z*.05); gl_Position=projectionMatrix*q; gl_PointSize=uPx*(show.y>.5?46.:34.)*show.x; if(show.x<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
            fragmentShader: `uniform float uPx; varying vec3 vC; varying vec2 vS; varying float vP; void main(){ float d=length(gl_PointCoord-.5)*2., e=fwidth(d), r=vS.y>.5?.46:.36; float white=1.-smoothstep(r-e,r+e,d), dot_=1.-smoothstep(r*.66-e,r*.66+e,d), k=r+(1.-r)*vP, ring=(1.-smoothstep(0.,.10,abs(d-k)))*(1.-vP)*.75, shade=(1.-smoothstep(r,r+.22,d))*.35; vec3 c=mix(vec3(1.),vC,dot_); float a=max(white,max(ring,shade)); c=white>.01?mix(vec3(.05,.07,.18),c,white):mix(vec3(.05,.07,.18),vec3(1.),step(shade,ring)); gl_FragColor=vec4(c,a*min(vS.x*1.4,1.)); }` }));
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 8;
        this.mesh.matrixAutoUpdate = false;
    }
    seen(o, i) { if (o.egg && i !== this.chosen)
        return false; if (i === this.chosen)
        return true; if (!this.on || this.rest || (this.only && o.cat !== this.only))
        return false; const d = this.at[i].pin.distanceTo(eye); return d < NEAR || (!!o.far && d < FAR); }
    /** Opens and closes pins as the view changes. True while something is still moving. */
    tick(px, dt) {
        this.size.value = px;
        const s = this.show.array, g = this.glider();
        let busy = false;
        for (let i = 0; i < SPOTS.length; i++) {
            const o = SPOTS[i], a = this.at[i];
            if (o.with && g) {
                a.pin.set(g.position.x, g.position.y + 2.5, g.position.z);
                a.ball.center.set(g.position.x, g.position.y + 0.9, g.position.z);
                a.pin.toArray(this.pos.array, i * 3);
                this.pos.needsUpdate = true;
            }
            const want = this.seen(o, i) ? 1 : 0, v = s[i * 2];
            if (v !== want) {
                s[i * 2] = Math.abs(want - v) < 0.02 ? want : v + (want - v) * Math.min(1, dt * 9);
                busy = true;
            }
            const k = i === this.chosen ? 1 : 0;
            if (s[i * 2 + 1] !== k) {
                s[i * 2 + 1] = k;
                busy = true;
            }
        }
        if (busy)
            this.show.needsUpdate = true;
        return busy;
    }
    choose(id) { this.chosen = id ? SPOTS.findIndex(s => s.id === id) : -1; }
    filter(c) { this.only = c; }
    where(id) { return this.at[SPOTS.findIndex(s => s.id === id)].ball.center; }
    /** What lies under a tap at x, y (in pixels of a w by h picture)? `solid` is how far the ray runs before it meets the ground. */
    under(x, y, w, h, cam, solid) {
        let best = null, near = 26;
        for (let i = 0; i < SPOTS.length; i++) {
            if (!this.seen(SPOTS[i], i))
                continue;
            const p = this.at[i].pin, v = this.v.copy(p).project(cam);
            if (v.z > 1)
                continue;
            const d = Math.hypot((v.x * 0.5 + 0.5) * w - x, (0.5 - v.y * 0.5) * h - y);
            if (d < near && p.distanceTo(eye) < solid + 3) {
                near = d;
                best = SPOTS[i];
            }
        }
        if (best)
            return best;
        const r = this.ray;
        r.origin.setFromMatrixPosition(cam.matrixWorld);
        r.direction.set(x / w * 2 - 1, 1 - y / h * 2, 0.5).unproject(cam).sub(r.origin).normalize();
        let far = Math.min(solid + 2.5, 90);
        for (let i = 0; i < SPOTS.length; i++) {
            const b = this.at[i].ball, q = r.intersectSphere(b, this.w);
            if (!q)
                continue;
            const d = q.distanceTo(r.origin);
            if (d < far) {
                far = d;
                best = SPOTS[i];
            }
        }
        return best;
    }
}
