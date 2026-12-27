// The flowering rhododendron beside the village trail. Its shapes come from tools/gurans.mjs; the trunk is part of the town.
import * as THREE from 'three';
import { bloom } from './shade.js';
import { swarm } from './world.js';
export function gurans(movers, { head, data }) {
    const { at, tips, kinds } = head.gurans, [X, Y, Z] = at, m = bloom(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), parts = [];
    kinds.forEach((k, i) => {
        const mine = tips.filter(t => t[10] === 1 - i), g = new THREE.BufferGeometry(), lit = new Float32Array(mine.length * 2);
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data, k.p, k.n * 3), 3));
        g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(data, k.c, k.n * 3), 3, true));
        g.setAttribute('ph', new THREE.BufferAttribute(new Uint8Array(data, k.k, k.n * 2), 2, true));
        const o = new THREE.InstancedMesh(g, m, mine.length);
        mine.forEach((t, j) => {
            const [x, y, z, a, b, c, s, sun, sky, turn] = t;
            Q.setFromUnitVectors(UP, D.set(a, b, c).normalize()).multiply(T.setFromAxisAngle(UP, turn));
            o.setMatrixAt(j, M.compose(P.set(X + x, Y + y, Z + z), Q, S.setScalar(s)));
            lit.set([sun, sky], j * 2);
        });
        g.setAttribute('lit', new THREE.InstancedBufferAttribute(lit, 2));
        o.computeBoundingSphere();
        o.matrixAutoUpdate = false;
        parts.push(o);
    });
    parts.push(swarm(16, tips.filter(t => t[10] && t[9] > 0).slice(4, 22).map(t => [X + t[0] * 1.15, Y + t[1] + 0.22, Z + t[2] * 1.15 - 0.35]), 0.0045));
    movers.prop(X, Y + 0.9, Z, 1.4, 66, parts);
    movers.cast(X, Y + 0.02, Z, 1.25, 1.3);
}
