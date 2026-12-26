// One lighting model for everything: sun and shade worked out beforehand, sky, lamps after dark, haze.
import * as THREE from 'three';
export const time = { value: 0 }, night = { value: 0 };
export const SUN = new THREE.Vector3(-58, 74, 62).normalize();
const blank = () => ({ value: null });
export const maps = { tMat: blank(), tNor: blank(), tGround: blank(), tGroundN: blank(), tLight: blank(), tHigh: blank(), tTree: blank(), tTreeL: blank(), tPuff: blank(), tN: blank() };
const common = { uT: time, uNight: night, uSun: { value: SUN }, uEye: { value: new THREE.Vector3() }, ...maps };
export const eye = common.uEye.value;
export const LIGHT = /* glsl */ `
precision highp sampler2DArray;
uniform float uT, uNight; uniform vec3 uSun, uEye; uniform sampler2D tLight, tHigh;
vec3 sunC(){ return mix(vec3(3.55,3.12,2.52), vec3(.34,.47,.84), uNight); }
vec3 skyC(){ return mix(vec3(.70,.93,1.32), vec3(.062,.105,.235), uNight); }
vec3 gndC(){ return mix(vec3(.62,.54,.40), vec3(.034,.038,.062), uNight); }
vec3 lampC(){ return vec3(1.,.50,.17)*(uNight*uNight*5.2); }
vec3 hazeC(){ return mix(vec3(.50,.70,.98), vec3(.026,.044,.100), uNight); }
vec2 mapUv(vec3 p){ return vec2(p.x/132.+.5, p.z/96.+.5); }
float lampD(float e){ return e*e*3.; }
/* L: x sun reaching the point, y open sky, z lamp light */
vec3 shade(vec3 a, vec3 N, vec3 V, float rough, float metal, vec3 L){
  float nl=max(dot(N,uSun),0.), nv=max(dot(N,V),.04); vec3 H=normalize(uSun+V); float nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
  vec3 amb=mix(gndC(),skyC(),N.y*.5+.5)*L.y, sun=sunC()*L.x*nl, f0=mix(vec3(.04),a,metal), dif=a*(1.-metal);
  float al=rough*rough, a2=al*al, dn=nh*nh*(a2-1.)+1., D=a2/(3.1416*dn*dn), G=.25/(mix(nl,1.,al*.5)*mix(nv,1.,al*.5)+1e-3); vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
  vec3 R=reflect(-V,N), Fe=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.), env=mix(gndC()*.8,skyC()*1.15,smoothstep(-.25,.35,R.y))+sunC()*L.x*.10*pow(max(dot(R,uSun),0.),6.)*metal;
  return dif*(sun+amb+lampC()*L.z)+sun*min(D*G,18.)*F+env*L.y*Fe*(metal>.5?1.:1.-rough*.75)+f0*metal*lampC()*L.z*.8;
}
vec3 haze(vec3 c, vec3 p){ float d=distance(p,uEye)*min(1.,140./length(uEye)); return mix(c, hazeC(), 1.-exp(-d*d*3.0e-6)); }
`;
const END = `gl_FragColor=vec4(haze(c,vW),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
const BUMP = /* glsl */ `
vec3 bump(vec3 N, vec3 p, vec2 uv, vec2 t, float k){ vec3 dx=dFdx(p), dy=dFdy(p); vec2 u=dFdx(uv), v=dFdy(uv); float d=u.x*v.y-u.y*v.x; if(abs(d)<1e-12) return N; vec3 T=(dx*v.y-dy*u.y)/d, B=(dy*u.x-dx*v.x)/d; T=normalize(T-N*dot(N,T)+1e-9); B=normalize(B-N*dot(N,B)+1e-9); return normalize(N+(T*t.x+B*t.y)*k); }
`;
/** Light for things that move: read from the ground below, fading to full daylight higher up. */
const MOVING = /* glsl */ `
vec3 around(vec3 o){ vec2 u=mapUv(o); vec4 g=textureLod(tLight,u,1.5); float h=textureLod(tHigh,u,0.).r, k=smoothstep(.7,3.2,o.y-h), e=length(o.xz/vec2(60.,43.)); return mix(vec3(g.r,.25+.75*g.g,lampD(g.b)), vec3(1.,1.,0.), max(k,smoothstep(1.,1.04,e))); }
`;
const mat = (o) => new THREE.ShaderMaterial({ uniforms: { ...common, ...o.u }, vertexShader: LIGHT + o.v, fragmentShader: LIGHT + o.f, side: o.side ?? THREE.FrontSide, transparent: !!o.clear, depthWrite: !o.clear, defines: (o.defines ?? {}) });
/** Buildings, vehicles, stones: any mesh whose corners name a material layer. `fixed` meshes carry their own light. */
export const built = (fixed) => mat({
    side: THREE.DoubleSide, defines: fixed ? { FIXED: 1 } : {},
    v: MOVING + /* glsl */ `
  attribute vec4 tint; varying vec3 vW, vN, vC, vL; varying vec2 vU; flat varying int vK; varying vec3 vO;
  #ifdef FIXED
  attribute vec4 lit;
  #endif
  void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vec4 w=m*vec4(position,1.); vW=w.xyz; vN=mat3(m)*normal; vec3 q=tint.rgb/255.; vC=q*q; vK=int(tint.a+.5); vU=uv; vO=floor(vW*vec3(1.6,1.9,1.6));
    #ifdef FIXED
    vL=vec3(lit.x,.11+.89*lit.y,lampD(lit.z)); vU=uv/2048.;
    #else
    vL=around(m[3].xyz);
    #endif
    gl_Position=projectionMatrix*viewMatrix*w; }`,
    f: BUMP + /* glsl */ `
  uniform sampler2DArray tMat, tNor; varying vec3 vW, vN, vC, vL; varying vec2 vU; flat varying int vK; varying vec3 vO;
  void main(){ vec3 V=normalize(uEye-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; bool gold=vK==24; float k=gold?0.:float(vK);
    vec4 t=texture(tMat,vec3(vU,k)); vec3 q=texture(tNor,vec3(vU,k)).xyz; N=bump(N,vW,vU,vec2(q.x,q.y)*2.-1., gold?.35:1.);
    vec3 a=t.rgb*vC; float r=max(q.z,.2); if(gold){ a=vec3(.95,.60,.20)*mix(.75,1.,t.r)*(.55+.6*vC.r); r=.34; }
    vec3 c=shade(a,N,V,r,gold?1.:0.,vL);
    if(vK>15&&vK<24){ float h=fract(sin(dot(vO,vec3(12.98,78.2,37.7)))*43758.5); c+=vec3(1.,.55,.20)*t.a*uNight*(.35+1.5*h)*step(.18,h)*vC; }
    ${END} }`,
});
/** People and animals: colour per corner, legs and arms swung in the vertex stage. */
export const figure = (mode = 'crowd') => mat({ defines: { [mode.toUpperCase()]: 1 },
    v: MOVING + /* glsl */ `
  attribute vec4 col; varying vec3 vW, vN, vC, vL;
  #ifdef CROWD
  attribute vec3 limb; attribute vec4 walk;
  void main(){ vec3 p=position, n=normal; float a=limb.x*sin(walk.x)*walk.y, c=cos(a), s=sin(a); if(limb.x!=0.){ vec2 q=p.yz-limb.yz; p.yz=limb.yz+vec2(c*q.x-s*q.y,s*q.x+c*q.y); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
    mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(p,1.); vW=w.xyz; vN=mat3(m)*n; vC=pow(col.rgb,vec3(2.2))*mix(vec3(1.),vec3(.72+.5*walk.z,.75+.4*fract(walk.z*7.),.75+.4*fract(walk.z*13.)),walk.w); vL=around(m[3].xyz); vL.y*=.25+.75*min(col.a*1.5,1.); vL.z=max(vL.z,0.); gl_Position=projectionMatrix*viewMatrix*w; }
  #else
  #ifdef STILL
  attribute vec3 foot;
  #endif
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=pow(col.rgb,vec3(2.2));
    #ifdef STILL
    vL=around(foot);
    #else
    vL=around(modelMatrix[3].xyz);
    #endif
    vL.y*=.25+.75*min(col.a*1.5,1.); gl_Position=projectionMatrix*viewMatrix*w; }
  #endif`,
    f: /* glsl */ `varying vec3 vW, vN, vC, vL; void main(){ vec3 V=normalize(uEye-vW), N=normalize(vN); vec3 c=shade(vC,N,V,.78,0.,vL); c+=vC*sunC()*vL.x*.10*pow(1.-max(dot(N,V),0.),2.); ${END} }`,
});
/** Thin cloth that lets sunlight glow through. */
export const cloth = (flag) => mat({
    side: THREE.DoubleSide, u: flag ? { map: { value: flag } } : {}, defines: flag ? { FLAG: 1 } : {},
    v: MOVING + /* glsl */ `
  attribute vec3 tone; attribute vec2 ph; varying vec3 vW, vC, vL; varying vec2 vU;
  void main(){ vec3 p=position; vU=uv;
    #ifdef FLAG
    p.z+=sin(uT*3.4-uv.x*6.)*.13*uv.x; p.y+=sin(uT*2.6-uv.x*4.)*.05*uv.x; vC=vec3(1.);
    #else
    float w=sin(uT*4.6+ph.y)+.6*sin(uT*7.3+ph.y*1.7); p+=vec3(w*.05,abs(w)*.035,w*.05+.05)*ph.x; vC=tone;
    #endif
    vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; vL=around(q.xyz); gl_Position=projectionMatrix*viewMatrix*q; }`,
    f: /* glsl */ `uniform sampler2D map; varying vec3 vW, vC, vL; varying vec2 vU;
  void main(){ vec3 a=vC;
    #ifdef FLAG
    vec4 t=texture2D(map,vU); if(t.a<.5) discard; a=t.rgb;
    #endif
    vec3 N=normalize(cross(dFdx(vW),dFdy(vW))), V=normalize(uEye-vW); if(dot(N,V)<0.) N=-N; float s=dot(N,uSun); vec3 c=a*(sunC()*vL.x*(max(s,0.)*.75+max(-s,0.)*.42+.08)+mix(gndC(),skyC(),N.y*.5+.5)*vL.y*.9+lampC()*vL.z*.8); ${END} }`,
});
/** Soft directional shadow under anything that moves. */
export const underfoot = () => {
    const m = mat({ clear: true,
        v: /* glsl */ `varying vec2 vU; varying float vS; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vU=position.xz*2.; vec2 u=mapUv(instanceMatrix[3].xyz); vS=mix(.25,.62,textureLod(tLight,u,1.).r)*(1.-uNight*.45); gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z-=.0006*gl_Position.w; }`,
        f: `varying vec2 vU; varying float vS; void main(){ float d=length(vU); gl_FragColor=vec4(0.,0.,0.,vS*smoothstep(1.,.35,d)); }` });
    return m;
};
export const basic = { common, mat, END, BUMP, MOVING };
