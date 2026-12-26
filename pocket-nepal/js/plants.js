// Trees and grass drawn as lit pictures of real plants, chosen by the direction they are seen from.
import * as THREE from 'three';
import { basic, eye } from './shade.js';
/** How much of its square picture each kind really fills; the empty sides are not drawn. */
const WIDE = [0.45, 0.43, 1.00, 0.96, 1.00, 0.88, 1.00];
const FRAME = [1.06, 1.06, 1.291, 1.06, 1.3142, 1.06, 1.1591], SINK = [0.30, 0.30, 0.03, 0.02, 0.03, 0.01, 0.02];
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const CUT = /* glsl */ `uniform sampler2D tN; float cut(float a, vec2 u){ vec2 p=u*vec2(4096.,3072.); float l=max(0.,.5*log2(max(dot(dFdx(p),dFdx(p)),dot(dFdy(p),dFdy(p))))); a*=1.+l*.28; float near=clamp(1.-.5*log2(max(dot(dFdx(p),dFdx(p)),1e-6))-1.,0.,1.); a+=(texture2D(tN,u*vec2(16.,12.)*3.1).r-.5)*.75*near; return clamp((a-.42)/max(fwidth(a),.02)+.5,0.,1.); }`;
export function plants({ head, data }) {
    const G = new THREE.Group(), T = head.trees, add = (g, n, a, k, norm = false) => g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k, norm)), arr = (v) => `float[7](${v.map(q => q.toFixed(4)).join()})`;
    const g = quad();
    add(g, 'at', new Float32Array(data, T.p, T.n * 4), 4);
    add(g, 'kind', new Uint8Array(data, T.k, T.n * 4), 4);
    add(g, 'la', new Uint8Array(data, T.l, T.n * 4), 4, true);
    add(g, 'lb', new Uint8Array(data, T.m, T.n * 4), 4, true);
    g.instanceCount = T.n;
    const m = basic.mat({
        v: /* glsl */ `attribute vec4 at, kind, la, lb; varying vec2 vA, vB; varying float vM; varying vec3 vW, vT, vS; varying vec2 vK; varying float vY;
    void main(){ int k=int(kind.x+.5); float F=${arr(FRAME)}[k], fw=${arr(WIDE)}[k], H=at.w, R=lb.z; vec3 c=at.xyz+vec3(0.,H*(.5-${arr(SINK)}[k]),0.), v=uEye-c; float D=length(v); vec3 d=v/D, r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r);
      float az=atan(d.x,d.z)/6.28318*8.+floor(R*3.)-1.+16., el=degrees(asin(clamp(d.y,-1.,1.))); float i=floor(az), f=az-i, e=el+(R-.5)*9.<20.5?0.:el+(R-.5)*9.<47.5?1.:2.; vM=smoothstep(.32,.68,f);
      float push=H*.28, s=F*H*.5*(D-push)/D; vec2 q=vec2(position.x*fw,position.y); vY=q.y*.5+.5; vec3 p=c+d*push+(r*q.x+u*q.y)*s; float sway=sin(uT*1.2+at.x*.5+at.z*.4)+.5*sin(uT*2.7+at.x*1.7); p+=r*sway*.011*H*smoothstep(-.6,1.,q.y); vW=p;
      vec2 uv=vec2(q.x*.5+.5,.5-q.y*.5); uv=mix(vec2(.004),vec2(.996),uv); float row=kind.x*3.+e; vec2 bl=vec2(step(11.5,row)*8.,mod(row,12.)); vA=(bl+vec2(mod(i,8.)+uv.x,uv.y))/vec2(16.,12.); vB=(bl+vec2(mod(i+1.,8.)+uv.x,uv.y))/vec2(16.,12.);
      vT=kind.yzw/127.5; vS=la.rgb; vK=vec2(mix(lb.x,la.a,.6),lampD(lb.y)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        f: CUT + /* glsl */ `uniform sampler2D tTree, tTreeL; varying vec2 vA, vB; varying float vM; varying vec3 vW, vT, vS; varying vec2 vK; varying float vY;
    void main(){ vec4 t; vec3 l; if(vM<.01){ t=texture2D(tTree,vA); l=texture2D(tTreeL,vA).rgb; } else if(vM>.99){ t=texture2D(tTree,vB); l=texture2D(tTreeL,vB).rgb; } else { vec4 a=texture2D(tTree,vA), b=texture2D(tTree,vB); t=mix(a,b,vM); l=mix(texture2D(tTreeL,vA).rgb,texture2D(tTreeL,vB).rgb,vM); }
      float o=cut(t.a,vM<.5?vA:vB); if(o<.04) discard; float s=vY<.55?mix(vS.z,vS.y,clamp((vY-.25)/.3,0.,1.)):mix(vS.y,vS.x,clamp((vY-.55)/.3,0.,1.)), up=smoothstep(.1,.9,vY);
      vec3 a=t.rgb*vT, c=a*(sunC()*(l.r*1.95)*s+mix(gndC(),skyC(),.35+.5*up)*(l.g*1.35)*mix(vK.x,1.,up*.4)+lampC()*vK.y*(1.1-up)*.8); gl_FragColor=vec4(haze(c,vW),o);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
    });
    m.alphaToCoverage = true;
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 0.2;
    G.add(o);
    const C = head.cards, cm = basic.mat({
        v: /* glsl */ `attribute vec4 at, kind; uniform sampler2D tGround; varying vec2 vU; varying vec3 vW, vT, vL; varying float vY, vG;
    void main(){ vec3 b=at.xyz, v=uEye-b; float D=length(v), k=1.-smoothstep(34.,56.,D+fract(at.x*7.3)*8.); vec3 d=v/D, r=normalize(cross(vec3(0.,1.,0.),d)), u=normalize(mix(vec3(0.,1.,0.),cross(d,r),.45)); float H=at.w*k, flower=step(7.5,kind.x); vec2 q=position.xy; vY=q.y*.5+.5; vec3 p=b+r*q.x*H*mix(.62,.5,flower)+u*vY*H+vec3(0.,-.015,0.); float w=sin(uT*1.6+b.x*.8+b.z*.6)+.6*sin(uT*3.3+b.x*2.1); p+=r*w*.06*H*vY*vY; vW=p;
      vec2 g=mapUv(b); vec4 L=textureLod(tLight,g,0.); vL=vec3(L.rg,lampD(L.b)); vec3 soil=textureLod(tGround,g,2.).rgb; vT=kind.yzw/127.5; float tall=step(1.35,vT.x); vG=max(flower,tall); vT=mix(vT*soil,vT,vG); vU=vec2(8.+mod(kind.x,8.)+mix(.01,.99,q.x*.5+.5),9.+floor(kind.x/8.)+mix(.99,.01,vY))/vec2(16.,12.); gl_Position=k<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
        f: CUT + /* glsl */ `uniform sampler2D tTree, tTreeL; varying vec2 vU; varying vec3 vW, vT, vL; varying float vY, vG;
    void main(){ vec4 t=texture2D(tTree,vU); float o=cut(t.a,vU); if(o<.04) discard; vec2 l=texture2D(tTreeL,vU).rg; vec3 a=mix(vec3(clamp(dot(t.rgb,vec3(3.2)),.45,1.9)),t.rgb,vG)*vT; vec3 c=a*(.62+.55*vY)*(sunC()*(l.r*.45+.45)*vL.x+skyC()*vL.y*.95+lampC()*vL.z); gl_FragColor=vec4(haze(c,vW),o);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
    });
    cm.alphaToCoverage = true;
    const cells = C.cells.map(([a, n, x0, y0, z0, x1, y1, z1]) => { const q = quad(); add(q, 'at', new Float32Array(data, C.p + a * 16, n * 4), 4); add(q, 'kind', new Uint8Array(data, C.k + a * 4, n * 4), 4); q.instanceCount = n; q.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 1); const o = new THREE.Mesh(q, cm); o.renderOrder = 0.3; G.add(o); return o; });
    return { group: G, tick() { for (const c of cells) {
            const s = c.geometry.boundingSphere;
            c.visible = eye.distanceTo(s.center) - s.radius < 56;
        } } };
}
