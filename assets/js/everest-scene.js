/* ==========================================================================
   Everest — real-time hero scene (WebGL2, no dependencies)

   What it draws, every frame:
     1. sky + stars, then the real terrain (Copernicus DEM, 25 m mesh) with
        dusk lighting                                  -> multisampled target
     2. the cloud sea, the mist around the massif and the summit's banner
        cloud, ray-marched at half resolution           -> cloud target
     3. both composited, bloom, tone curve, grain       -> the canvas

   The camera starts on exactly the frame of the still poster, so the canvas
   can fade in over the picture without a jump. From there it drifts a little,
   follows the pointer and sinks toward the cloud as the page scrolls.

   Public API (window.EverestScene):
     supported()                       -> can this browser run it at all
     create(canvas, options)           -> Promise<scene>
     windowFromPoster(img, canvas)     -> the frustum that matches the <img>
     windowFromMaster(x0, y0, x1, y1)  -> the same, from master-frame pixels
   ========================================================================== */
(function () {
  'use strict';

  var D2R = Math.PI / 180;

  // ---- world ---------------------------------------------------------------
  // Local frame of the terrain patch, in metres: x east, y north, z altitude.
  var H_BASE = 5300, H_UNIT = 2;   // height texture: z = H_BASE + H_UNIT * (R * 256 + G)
  var ORIGIN = [25050, 24500];     // patch origin in the DEM's own metric frame
  var SUMMIT = [19000, 13575, 8848];
  var SUMMIT_DEM = 8738.9;         // the summit as the 30 m DEM has it (the plume starts here)
  var CAM = [SUMMIT[0] - 22000, SUMMIT[1] - 3500, 6900];

  // The poster is a crop of one 4800 x 2700 "master" frame rendered offline from
  // CAM, looking at the summit with a 32 degree lens shifted right and up.
  var MASTER = { w: 4800, h: 2700, th: Math.tan(16 * D2R), sx: -0.22, sy: 0.441 };
  var CROPS = { desktop: [198, 75, 4398, 2700], phone: [1988, 228, 4051, 2700] };

  var NEAR = 300, FAR = 160000;

  // ---- light and air (same numbers as the offline render) ---------------------
  function dir(azDeg, elDeg) {
    var a = azDeg * D2R, e = elDeg * D2R;
    return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
  }
  var SUN = dir(292, 2.5), GLOWD = dir(292, 6);
  var TERM = [6900, 8000];         // last light: the sun only reaches above this band

  // banner cloud: axis from the summit, downwind
  var PL_LEN = 4300;
  var PL_D = norm([Math.sin(128 * D2R), Math.cos(128 * D2R), 0.05]);
  var PL_U = norm(cross(PL_D, [0, 0, 1]));
  var PL_V = cross(PL_U, PL_D);
  var PL_O = add([SUMMIT[0], SUMMIT[1], SUMMIT_DEM - 40], mul(PL_D, 60));

  // ---- vectors -----------------------------------------------------------------
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = 1 / Math.sqrt(dot(a, a)); return mul(a, l); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // GLSL literals
  function F(x) { var s = String(+x.toFixed(7)); return /[.e]/.test(s) ? s : s + '.0'; }
  function V3(a) { return 'vec3(' + F(a[0]) + ',' + F(a[1]) + ',' + F(a[2]) + ')'; }

  // ==========================================================================
  // Shaders
  // ==========================================================================
  var HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler3D;\n';

  var COMMON = [
    'const vec3 SUN = ' + V3(SUN) + ';',
    'const vec3 GLOWD = ' + V3(GLOWD) + ';',
    'const vec3 EV = ' + V3(SUMMIT) + ';',
    'const vec3 SUN_HI = vec3(1.0, 0.50, 0.17), SUN_LO = vec3(1.0, 0.24, 0.09);',
    'const float SUN_INT = 3.4;',
    'const vec3 AMB_COL = vec3(0.30, 0.36, 0.52); const float AMB_INT = 0.26;',
    'const vec3 GLOW_COL = vec3(1.0, 0.50, 0.30); const float GLOW_INT = 0.13;',
    'const vec3 HAZE_COL = vec3(0.030, 0.027, 0.036), HAZE_GLOW = vec3(0.10, 0.05, 0.04);',
    'const float HAZE_B = 2.2e-5, HAZE_H = 2600.0, HAZE_REF = 5000.0;',
    'float sstep(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }',
    // filmic shoulder with white at 3.0; scene values stay small, so this is gentle
    'vec3 tonemap(vec3 x) { x = max(x, 0.0); return x * (1.0 + x / 9.0) / (1.0 + x); }',
    'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }',
    'vec3 hazeColor(vec3 rd) { return HAZE_COL + HAZE_GLOW * (0.5 * clamp(0.5 + 0.5 * (rd.x * SUN.x + rd.y * SUN.y), 0.0, 1.0)); }',
    // transmittance through air that thins with altitude, along a ray of length t from altitude z0
    'float hazeT(float z0, vec3 rd, float t) {',
    '  float k = rd.z / HAZE_H, base = HAZE_B * exp(-(z0 - HAZE_REF) / HAZE_H);',
    '  float tau = abs(k) < 1e-7 ? base * t : base * (1.0 - exp(-k * t)) / k;',
    '  return exp(-tau);',
    '}'
  ].join('\n');

  // one triangle that covers the screen
  var VS_FULL = HEAD +
    'void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0); }';

  // ---- terrain -------------------------------------------------------------------
  // No vertex buffers: each instance is one strip between two rows of the height texture.
  var VS_TERRAIN = HEAD + [
    'uniform highp sampler2D uH;',
    'uniform int uStep, uLast;',
    'uniform float uCell;',
    'uniform vec3 uCam, uR, uU, uF;',
    'uniform vec4 uWin;',
    'out vec3 vP;',
    'void main() {',
    '  ivec2 ij = min(ivec2(gl_VertexID >> 1, gl_InstanceID + (gl_VertexID & 1)) * uStep, ivec2(uLast));',
    '  vec4 t = texelFetch(uH, ij, 0);',
    '  vec3 P = vec3(vec2(ij) * uCell, ' + F(H_BASE) + ' + ' + F(H_UNIT) + ' * floor(t.r * 255.0 + 0.5) * 256.0 + ' + F(H_UNIT) + ' * floor(t.g * 255.0 + 0.5));',
    '  vP = P;',
    '  vec3 d = P - uCam;',
    '  float vx = dot(d, uR), vy = dot(d, uU), vz = dot(d, uF);',
    '  gl_Position = vec4((2.0 * vx - (uWin.x + uWin.y) * vz) / (uWin.y - uWin.x),',
    '                     (2.0 * vy - (uWin.z + uWin.w) * vz) / (uWin.w - uWin.z),',
    '                     (vz * ' + F(FAR + NEAR) + ' - ' + F(2 * FAR * NEAR) + ') / ' + F(FAR - NEAR) + ', vz);',
    '}'
  ].join('\n');

  var FS_TERRAIN = HEAD + [
    'uniform sampler2D uA;        // r,g: surface normal x,y   b: snow margin   a: sun shadow',
    'uniform sampler2D uAO;       // sky visibility',
    'uniform sampler2D uStrata;   // r: bed tone   g: ledge relief   b: its slope',
    'uniform sampler3D uN3;       // r: fbm   gba: its gradient',
    'uniform sampler2D uC2;       // b: fine noise',
    'uniform vec3 uCam;',
    'uniform vec2 uTerm;',
    'in vec3 vP;',
    'out vec4 o;',
    COMMON,
    'const float G0 = 8.0;',
    'void main() {',
    '  vec3 p = vP;',
    '  vec3 dv = p - uCam; float t = length(dv); vec3 rd = dv / t;',
    '  vec4 A = texture(uA, (p.xy / 12.5 + 0.5) / 2048.0);',
    '  vec2 nxy = A.rg * 2.0 - 1.0;',
    '  vec3 n0 = normalize(vec3(nxy, sqrt(max(1.0 - dot(nxy, nxy), 0.0025))));',
    '  float sv = texture(uAO, (p.xy / 25.0 + 0.5) / 1024.0).r;',
    '  float slp0 = sqrt(max(1.0 - n0.z * n0.z, 0.0)) / max(n0.z, 0.05);',
    '  float rockiness = sstep(0.45, 1.2, slp0);',
    '',
    '  // tilted sedimentary beds: one coordinate runs across them',
    '  float warp = 115.0 * (texture(uN3, vec3(p.xy / 520.0, p.z / 380.0) * 0.25).r - 0.5)',
    '             + 34.0 * (texture(uN3, vec3(p.xy / 140.0, p.z / 90.0) * 0.25 + 0.37).r - 0.5);',
    '  float s = p.z + 0.16 * (p.y + ' + F(ORIGIN[1]) + ') - 0.05 * (p.x + ' + F(ORIGIN[0]) + ') + warp;',
    '  vec3 L = texture(uStrata, vec2(s / 2760.0, 0.5)).rgb;',
    '  float st = L.r;',
    '  float kS = mix(0.30, 1.0, sstep(6700.0, 7800.0, p.z));',
    '',
    '  // relief the mesh is too coarse for: ledges of the beds + rock roughness',
    '  vec3 sc1 = vec3(1.0 / 55.0, 1.0 / 55.0, 1.0 / 28.0) * 0.25, sc2 = vec3(1.0 / 190.0, 1.0 / 190.0, 1.0 / 110.0) * 0.25;',
    '  vec3 g = (L.b * 2.0 - 1.0) * 0.9 * kS * vec3(-0.05, 0.16, 1.0)',
    '         + (texture(uN3, p * sc1).gba * 2.0 - 1.0) * (2.0 * G0) * sc1',
    '         + (texture(uN3, p * sc2 + 0.31).gba * 2.0 - 1.0) * (3.0 * G0) * sc2;',
    '  g -= n0 * dot(g, n0);',
    '  vec3 n = normalize(n0 - g * (0.20 + 0.80 * rockiness));',
    '',
    '  // runnels down the fall line: fine noise stretched along the way the ground drains.',
    '  // The drain direction is snapped to 16 headings and the two nearest are blended.',
    '  float ang = atan(n0.y, n0.x + 1e-5) * 2.5464791, i0 = floor(ang), wv = ang - i0; wv = wv * wv * (3.0 - 2.0 * wv);',
    '  float a0 = i0 * 0.3926991, a1 = a0 + 0.3926991;',
    '  vec2 T0 = vec2(-sin(a0), cos(a0)), T1 = vec2(-sin(a1), cos(a1));',
    '  vec3 px = dFdx(p), py = dFdy(p); const float SU = 1.0 / 2816.0, SV = 1.0 / 53760.0;',
    '  float k0 = textureGrad(uC2, vec2(dot(p.xy, T0) * SU + i0 * 0.137, p.z * SV), vec2(dot(px.xy, T0) * SU, px.z * SV), vec2(dot(py.xy, T0) * SU, py.z * SV)).b;',
    '  float k1 = textureGrad(uC2, vec2(dot(p.xy, T1) * SU + i0 * 0.137 + 0.137, p.z * SV + 0.5), vec2(dot(px.xy, T1) * SU, px.z * SV), vec2(dot(py.xy, T1) * SU, py.z * SV)).b;',
    '  float streak = (mix(k0, k1, wv) - 0.5) * 2.0 * rockiness;',
    '',
    '  // snow: holds where the ground is gentler than a threshold that the bake worked out',
    '  float slope_b = acos(clamp(n.z, 0.0, 1.0)) * 57.29578, slope_g = acos(clamp(n0.z, 0.0, 1.0)) * 57.29578;',
    '  float north = n0.y;',
    '  float nz1 = texture(uN3, vec3(p.xy / 2600.0, 1.48) * 0.25).r;',
    '  float margin = (A.b * 32.0 - 18.0) - 0.5 * (slope_b - slope_g) + 4.5 * streak;',
    '  float line = 5650.0 + 420.0 * (nz1 - 0.5) - 420.0 * north;',
    '  float zc = sstep(line - 300.0, line + 380.0, p.z);',
    '  float sn = max(sstep(-3.5, 3.5, margin), (1.0 - sstep(2.0, 16.0, -margin)) * (0.30 + 0.25 * north)) * zc;',
    '',
    '  // rock',
    '  vec3 rock = mix(vec3(0.175, 0.150, 0.130), vec3(0.105, 0.090, 0.082), sstep(6600.0, 8000.0, p.z));',
    '  float sk = mix(0.35, 1.0, sstep(6700.0, 7800.0, p.z));',
    '  rock = mix(rock, vec3(0.34, 0.30, 0.25), sstep(0.60, 0.82, st) * 0.70 * sk);',
    '  float ybz = p.z + 0.10 * (p.y - EV.y) - 8330.0;',
    '  rock = mix(rock, vec3(0.40, 0.30, 0.17), 0.70 * exp(-ybz * ybz / 22050.0));   // the Yellow Band',
    '  rock *= 1.0 + sk * (0.60 * st - 0.30);',
    '  vec3 low = mix(vec3(0.12, 0.105, 0.07), vec3(0.19, 0.165, 0.135), sstep(4300.0, 5300.0, p.z + 600.0 * (nz1 - 0.5)));',
    '  rock = mix(low, rock, sstep(4900.0, 5700.0, p.z));',
    '  vec3 snowc = mix(vec3(0.78, 0.82, 0.88), vec3(0.93, 0.94, 0.955), sstep(5600.0, 6800.0, p.z));',
    '  vec3 alb = mix(rock * (1.0 - 0.16 * streak), snowc * (1.0 - 0.035 * streak), sn);',
    '  vec3 ns = normalize(mix(n, n0, 0.60 * sn));   // snow smooths the small relief',
    '',
    '  // light: low sun above the terminator band, cool sky, warm horizon glow',
    '  float ndl = dot(ns, SUN);',
    '  float dif = mix(clamp(ndl, 0.0, 1.0), clamp((ndl + 0.20) / 1.20, 0.0, 1.0), sn);',
    '  float term = sstep(uTerm.x, uTerm.y, p.z + 240.0 * (nz1 - 0.5));',
    '  vec3 lit = mix(SUN_LO, SUN_HI, term) * (SUN_INT * dif * A.a * term);',
    '  lit += AMB_COL * (AMB_INT * sv * (0.50 + 0.50 * ns.z));',
    '  float gl = clamp((dot(ns, GLOWD) + 0.45) / 1.45, 0.0, 1.0);',
    '  lit += GLOW_COL * (GLOW_INT * sv * gl * gl);',
    '  lit += vec3(0.9, 0.9, 1.0) * (0.04 * AMB_INT * (1.0 - ns.z));',
    '  vec3 c = alb * lit;',
    '',
    '  float T = hazeT(uCam.z, rd, t);',
    '  c = c * T + hazeColor(rd) * (1.0 - T);',
    '  o = vec4(sqrt(tonemap(c)) + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);',
    '}'
  ].join('\n');

  // ---- sky -------------------------------------------------------------------------
  var FS_SKY = HEAD + [
    'uniform vec3 uR, uU, uF;',
    'uniform vec4 uWin;',
    'uniform vec2 uRes;',
    'uniform float uTime, uPx;   // uPx: canvas pixels per CSS pixel',
    'out vec4 o;',
    COMMON,
    'vec3 skyCol(vec3 d) {',
    '  float e = asin(clamp(d.z, -1.0, 1.0)) * 57.29578;',
    '  vec3 c = mix(vec3(0.036, 0.028, 0.033), vec3(0.021, 0.0165, 0.017), sstep(-1.0, 4.0, e));',
    '  c = mix(c, vec3(0.0103, 0.0091, 0.0075), sstep(4.0, 9.0, e));',
    '  float b = exp(-(e - 1.6) * (e - 1.6) / 11.52);',
    '  // the belt of Venus is strongest opposite the sun',
    '  float az = -(d.x * SUN.x + d.y * SUN.y) / (length(d.xy) * length(SUN.xy) + 1e-6);',
    '  return c + vec3(0.050, 0.021, 0.015) * (b * (0.55 + 0.45 * az));',
    '}',
    'vec4 hash4(vec2 p) {',
    '  vec4 q = fract(p.xyxy * vec4(0.1031, 0.1030, 0.0973, 0.1099));',
    '  q += dot(q, q.wzxy + 33.33);',
    '  return fract((q.xxyz + q.yzzw) * q.zywx);',
    '}',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  vec3 rd = normalize(uF + uR * mix(uWin.x, uWin.y, uv.x) + uU * mix(uWin.z, uWin.w, uv.y));',
    '  vec3 c = skyCol(rd);',
    '  // a few faint stars, high up: one candidate per 1.1 degree cell of sky',
    '  float el = asin(clamp(rd.z, -1.0, 1.0)) * 57.29578;',
    '  float fade = sstep(3.0, 7.5, el);',
    '  if (fade > 0.0) {',
    '    vec2 gcell = vec2(atan(rd.y, rd.x) * 57.29578, el) / 1.1;',
    '    vec2 id = floor(gcell);',
    '    vec4 h = hash4(id + 17.0);',
    '    if (h.x < 0.30) {',
    '      vec2 dlt = (fract(gcell) - (0.2 + 0.6 * h.yz)) * 1.1;                       // degrees',
    '      float degPerPx = (uWin.y - uWin.x) / uRes.x * 57.29578;',
    '      float mag = h.w * h.w;',
    '      float rad = (0.75 + 0.9 * mag) * uPx;',
    '      float r2 = dot(dlt, dlt) / (degPerPx * degPerPx);',
    '      float tw = 0.74 + 0.26 * sin(uTime * (0.7 + 2.3 * h.y) + 6.2832 * h.z);',
    '      c += vec3(1.0, 0.93, 0.84) * (0.050 * (0.10 + 0.90 * mag) * tw * fade * exp(-r2 / (2.0 * rad * rad)));',
    '    }',
    '  }',
    '  o = vec4(sqrt(tonemap(c)) + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);',
    '}'
  ].join('\n');

  // ---- clouds ------------------------------------------------------------------------
  var FS_CLOUD = HEAD + [
    'uniform highp sampler2D uDepth;',
    'uniform sampler2D uC2;       // r: broad swell   g: billows   (tiles every LC metres)',
    'uniform sampler3D uN3;',
    'uniform vec3 uCam, uR, uU, uF;',
    'uniform vec4 uWin;',
    'uniform vec2 uRes, uTerm;',
    'uniform float uTime, uMist, uFoot;',
    'uniform int uSteps;',
    'out vec4 o;',
    COMMON,
    'const float CL_TOP = 6150.0, CL_AMP = 330.0, CL_SOFT = 85.0, CL_DENS = 0.012, LC = 57600.0;',
    'const vec3 CL_AMB = vec3(0.046, 0.050, 0.068), CL_GLOW = vec3(0.105, 0.058, 0.044), CL_SUN = vec3(1.0, 0.40, 0.18);',
    'const vec2 W1 = vec2(24.0, -13.0), W2 = vec2(-8.0, -19.0);    // two layers sliding past each other, m/s',
    'const vec3 PL_O = ' + V3(PL_O) + ', PL_D = ' + V3(PL_D) + ', PL_U = ' + V3(PL_U) + ', PL_V = ' + V3(PL_V) + ';',
    'const float PL_LEN = ' + F(PL_LEN) + ', PL_DENS = 0.0058, PL_R = 1500.0;',
    '',
    '// height of the top of the cloud sea, and how deep in a crease the point is',
    'vec2 cloudTop(vec2 xy, float lod) {',
    '  vec2 s1 = textureLod(uC2, (xy + W1 * uTime) / LC, lod).rg;',
    '  vec2 s2 = textureLod(uC2, (vec2(xy.y, -xy.x) * 0.83 + W2 * uTime) / LC + vec2(0.37, 0.11), lod).rg;',
    '  float a = mix(s1.r, s2.r, 0.35);',
    '  float b = 0.07 + 1.30 * min(s1.g, s2.g);',
    '  return vec2(CL_TOP + CL_AMP * 1.6 * (a - 0.5) + 0.95 * CL_AMP * (b - 0.35), b);',
    '}',
    'vec3 seaLight(vec3 n, float ao, float term) {',
    '  float gl = clamp((dot(n, GLOWD) + 0.6) / 1.6, 0.0, 1.0);',
    '  return CL_AMB * ((0.45 + 0.55 * n.z) * (0.25 + 0.75 * ao)) + CL_GLOW * (gl * gl * (0.20 + 0.80 * ao))',
    '       + CL_SUN * (term * ao * clamp(dot(n, SUN) + 0.4, 0.0, 1.0));',
    '}',
    'float n3(vec3 q) { return textureLod(uN3, q * 0.25, 0.0).r; }',
    'float ruffle(vec3 p) { return 190.0 * (textureLod(uN3, (p + vec3(W1 * uTime, 0.0)) * vec3(1.0 / 560.0, 1.0 / 560.0, 1.0 / 280.0) * 0.25, 0.0).r - 0.5); }',
    'float wave(float x) { return 0.5 + 0.5 * sin(x * 2.1) * sin(x * 0.63 + 1.3); }',
    'float plumeDens(vec3 p) {',
    '  vec3 q = p - PL_O; float s = dot(q, PL_D);',
    '  if (s < -160.0 || s > PL_LEN) return 0.0;',
    '  vec3 perp = q - PL_D * s; float f = max(s / PL_LEN, 0.0);',
    '  float rad = 85.0 + 0.185 * max(s, 0.0) * (1.0 - 0.35 * f);',
    '  float a = dot(perp, PL_U) - 240.0 * f * (wave(s / 1300.0 + 4.2 - uTime * 0.021) - 0.5);            // the banner meanders',
    '  float b = dot(perp, PL_V) + 0.000010 * s * s - 150.0 * f * (wave(s / 900.0 + 9.9 - uTime * 0.027) - 0.35);',
    '  float r2 = (a * a + b * b * 2.2) / (rad * rad);',
    '  if (r2 > 3.2) return 0.0;',
    '  float env = sstep(-160.0, 60.0, s) * pow(1.0 - f, 1.35);',
    '  float sa = s - 34.0 * uTime;                                                                    // turbulence streams downwind',
    '  float wx = 90.0 * (n3(vec3(sa / 520.0, a / 210.0, b / 210.0)) - 0.5);',
    '  float w = 0.62 * n3(vec3(sa / 900.0 + 1.7, (a + wx) / 125.0, (b - wx) / 125.0))',
    '          + 0.38 * n3(vec3(sa / 260.0 + 9.0, (a - wx) / 46.0, (b + wx) / 46.0));',
    '  float thr = 0.34 + 0.095 * r2 + 0.09 * f;',
    '  return PL_DENS * env * sstep(thr, thr + 0.16, w) * (0.55 + 0.9 * (1.0 - f));',
    '}',
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  vec3 rdu = uF + uR * mix(uWin.x, uWin.y, uv.x) + uU * mix(uWin.z, uWin.w, uv.y);',
    '  float rl = length(rdu); vec3 rd = rdu / rl;',
    '  // how far this ray gets before it meets the ground',
    '  float dz = texelFetch(uDepth, ivec2(gl_FragCoord.xy) * 2, 0).r, tmax = 1.0e9;',
    '  if (dz < 1.0) tmax = rl * ' + F(2 * NEAR * FAR) + ' / (' + F(FAR + NEAR) + ' - (dz * 2.0 - 1.0) * ' + F(FAR - NEAR) + ');',
    '  float jit = ign(gl_FragCoord.xy);',
    '  vec3 acc = vec3(0.0); float T = 1.0, tfirst = -1.0;',
    '',
    '  // ---- mist hanging over the deck, around the massif',
    '  if (uMist > 0.0) {',
    '    float zl = CL_TOP - 150.0, zh = CL_TOP + 1300.0, m0 = 3000.0, m1 = min(tmax, 30000.0);',
    '    if (abs(rd.z) > 1e-5) { float u0 = (zl - uCam.z) / rd.z, u1 = (zh - uCam.z) / rd.z; m0 = max(m0, min(u0, u1)); m1 = min(m1, max(u0, u1)); }',
    '    else if (uCam.z < zl || uCam.z > zh) m1 = -1.0;',
    '    if (m1 > m0) {',
    '      float ds = (m1 - m0) / 12.0, t = m0 + ds * jit, lod = max(log2(ds / 330.0), 0.0);',
    '      vec3 cm = CL_AMB * 0.85 + CL_GLOW * 0.30;',
    '      for (int i = 0; i < 12; i++) {',
    '        vec3 p = uCam + rd * t; float hgt = p.z - CL_TOP;',
    '        float env = sstep(-150.0, 300.0, hgt) * (1.0 - sstep(585.0, 1300.0, hgt)) * (1.0 - 0.85 * sstep(5000.0, 11000.0, length(p.xy - EV.xy + vec2(2500.0, 0.0))));',
    '        if (env > 0.001) {',
    '          vec3 q = (p + vec3(31.0, -12.0, 0.0) * uTime) * vec3(1.0 / 2600.0, 1.0 / 2600.0, 1.0 / 800.0) * 0.25 + vec3(0.13, 0.57, 0.31 + uTime * 0.0011);',
    '          float dm = uMist * env * sstep(0.52, 0.66, textureLod(uN3, q, lod).r);',
    '          if (dm > 0.0) {',
    '            float a = 1.0 - exp(-dm * ds);',
    '            acc += (cm + CL_SUN * (0.55 * sstep(uTerm.x, uTerm.y, p.z))) * (a * T); T *= 1.0 - a;',
    '            if (tfirst < 0.0) tfirst = t;',
    '          }',
    '        }',
    '        t += ds;',
    '      }',
    '    }',
    '  }',
    '',
    '  // ---- the cloud sea: a soft-topped height field. Stride down to the top, then walk through it.',
    '  float zhi = CL_TOP + 2.2 * CL_AMP + 120.0, ta = 0.0, tb = min(tmax, 60000.0);',
    '  bool go = T > 0.02;',
    '  if (uCam.z > zhi) { if (rd.z > -1e-5) go = false; else ta = (zhi - uCam.z) / rd.z; }',
    '  else if (rd.z > 1e-5) tb = min(tb, (zhi - uCam.z) / rd.z);',
    '  if (go && tb > ta) {',
    '    float K = 1.0 / (max(-rd.z, 0.0) + 0.15);          // bold strides; an overshoot is caught below',
    '    float skin = clamp(CL_SOFT / (abs(rd.z) + 0.12) * 0.25, 30.0, 320.0);   // about four samples through the soft top',
    '    float t = ta + skin * jit * 0.5, tp = t;',
    '    bool inside = false; vec3 colS = vec3(0.0);',
    '    for (int i = 0; i < 72; i++) {',
    '      if (i >= uSteps) break;',
    '      vec3 p = uCam + rd * t;',
    '      float lod = max(log2(t * uFoot * 4.0 / 56.25), 0.0);',
    '      vec2 tc = cloudTop(p.xy, lod);',
    '      float c = p.z - tc.x, st = max(skin, t * 0.003);',
    '      if (c > 300.0) st = max(st, (c - 200.0) * K);',
    '      else {',
    '        float d = (tc.x - p.z - ruffle(p)) / CL_SOFT;',
    '        if (d <= 0.0) st = max(st * 0.6, -d * CL_SOFT * K);',
    '        if (d > 0.0) {',
    '          if (!inside) {',
    '            if (d > 0.45) {                       // landed deep: back up to the skin',
    '              float lo = tp, hi = t;',
    '              for (int k = 0; k < 4; k++) {',
    '                float mid = 0.5 * (lo + hi); vec3 pm = uCam + rd * mid;',
    '                if (cloudTop(pm.xy, lod).x - pm.z - ruffle(pm) > 0.1 * CL_SOFT) hi = mid; else lo = mid;',
    '              }',
    '              t = hi; p = uCam + rd * t; tc = cloudTop(p.xy, lod); d = (tc.x - p.z - ruffle(p)) / CL_SOFT;',
    '            }',
    '            inside = true; if (tfirst < 0.0) tfirst = t;',
    '            // shade once, where the ray meets the surface',
    '            float gx = cloudTop(p.xy + vec2(300.0, 0.0), lod).x - tc.x, gy = cloudTop(p.xy + vec2(0.0, 300.0), lod).x - tc.x;',
    '            colS = seaLight(normalize(vec3(-gx, -gy, 300.0)), 0.62 * (0.42 + 0.58 * sstep(0.05, 0.55, tc.y)), sstep(uTerm.x, uTerm.y, p.z))',
    '                 * mix(0.58, 1.30, sstep(-0.9, 1.1, (tc.x - CL_TOP) / CL_AMP))    // troughs see less sky than crests',
    '                 * (0.80 + 0.40 * textureLod(uN3, (p + vec3(W1 * uTime, 0.0)) * vec3(1.0 / 230.0, 1.0 / 230.0, 1.0 / 150.0) * 0.25, lod).r);',
    '          }',
    '          d = clamp(d, 0.0, 1.0);',
    '          float a = 1.0 - exp(-CL_DENS * d * d * (3.0 - 2.0 * d) * st);',
    '          acc += colS * (a * T); T *= 1.0 - a;',
    '          if (T < 0.02) { T = 0.0; break; }',
    '        } else if (inside && c > 0.0) inside = false;   // out the far side of a billow',
    '      }',
    '      tp = t; t += st;',
    '      if (t > tb) break;',
    '    }',
    '    // past the march the deck is a flat sheet to the horizon',
    '    if (T > 0.02 && rd.z < -1e-5 && t < tmax) {',
    '      float th = max((CL_TOP + 0.3 * CL_AMP - uCam.z) / rd.z, t);',
    '      if (th < tmax) { acc += seaLight(vec3(0.0, 0.0, 1.0), 0.62, 0.0) * T; T = 0.0; if (tfirst < 0.0) tfirst = th; }',
    '    }',
    '  }',
    '  float alpha = 1.0 - T;',
    '  if (alpha > 0.0) { float Th = hazeT(uCam.z, rd, max(tfirst, 0.0)); acc = acc * Th + hazeColor(rd) * ((1.0 - Th) * alpha); }',
    '',
    '  // ---- banner cloud streaming off the summit (behind everything above)',
    '  if (T > 0.02) {',
    '    vec3 oc = uCam - PL_O;',
    '    vec3 av = rd - PL_D * dot(rd, PL_D), bv = oc - PL_D * dot(oc, PL_D);',
    '    float qa = dot(av, av), qb = dot(av, bv), disc = qb * qb - qa * (dot(bv, bv) - PL_R * PL_R);',
    '    if (disc > 0.0 && qa > 1e-6) {',
    '      float sq = sqrt(disc), t0 = max((-qb - sq) / qa, 0.0), t1 = min((-qb + sq) / qa, tmax);',
    '      float s0 = dot(oc, PL_D), sd = dot(rd, PL_D);',
    '      if (abs(sd) > 1e-5) { float u0 = (-160.0 - s0) / sd, u1 = (PL_LEN - s0) / sd; t0 = max(t0, min(u0, u1)); t1 = min(t1, max(u0, u1)); }',
    '      if (t1 > t0) {',
    '        float ds = (t1 - t0) / 24.0, t = t0 + ds * jit, Tp = 1.0; vec3 pacc = vec3(0.0);',
    '        for (int i = 0; i < 24; i++) {',
    '          vec3 p = uCam + rd * t; float d = plumeDens(p);',
    '          if (d > 0.0) {',
    '            float shade = exp(-plumeDens(p + SUN * 120.0) * 330.0);       // denser toward the sun = darker',
    '            float term = sstep(uTerm.x, uTerm.y, p.z);',
    '            vec3 cc = mix(SUN_LO, SUN_HI, term) * (SUN_INT * 0.50 * term * (0.30 + 0.70 * shade)) + AMB_COL * (AMB_INT * 1.1);',
    '            float a = 1.0 - exp(-d * ds);',
    '            pacc += cc * (a * Tp); Tp *= 1.0 - a;',
    '            if (Tp < 0.02) break;',
    '          }',
    '          t += ds;',
    '        }',
    '        float pa = 1.0 - Tp;',
    '        if (pa > 0.0) {',
    '          float Th = hazeT(uCam.z, rd, 0.5 * (t0 + t1));',
    '          acc += (pacc * Th + hazeColor(rd) * ((1.0 - Th) * pa)) * T; T *= Tp;',
    '        }',
    '      }',
    '    }',
    '  }',
    '',
    '  alpha = 1.0 - T;',
    '  vec3 c = alpha > 1e-4 ? tonemap(acc / alpha) * alpha : vec3(0.0);',
    '  float dth = (ign(gl_FragCoord.xy + 31.7) - 0.5) / 255.0;',
    '  o = vec4(sqrt(c) + dth, alpha + dth);',
    '}'
  ].join('\n');

  // ---- composite ---------------------------------------------------------------------
  var FS_FINAL = HEAD + [
    'uniform sampler2D uScene;',
    'uniform sampler2D uCloud;',
    'uniform highp sampler2D uDepth;',
    'uniform vec2 uRes;',
    'uniform float uSeed;',
    'out vec4 o;',
    'float linZ(float d) { return d >= 1.0 ? 1.0e9 : ' + F(2 * NEAR * FAR) + ' / (' + F(FAR + NEAR) + ' - (d * 2.0 - 1.0) * ' + F(FAR - NEAR) + '); }',
    'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'void main() {',
    '  ivec2 fc = ivec2(gl_FragCoord.xy);',
    '  vec3 S = texelFetch(uScene, fc, 0).rgb; S *= S;',
    '  // the clouds were marched at half size: take them back up without letting them',
    '  // bleed across the edge of a ridge (pick the sample whose depth matches this pixel)',
    '  float z0 = linZ(texelFetch(uDepth, fc, 0).r);',
    '  vec2 cp = gl_FragCoord.xy * 0.5 - 0.5; ivec2 b0 = ivec2(floor(cp + 0.5));',
    '  ivec2 cmax = textureSize(uCloud, 0) - 1, dmax = textureSize(uDepth, 0) - 1;',
    '  vec4 sum = vec4(0.0), bestC = vec4(0.0); float wsum = 0.0, best = 1.0e20;',
    '  for (int k = 0; k < 9; k++) {',
    '    ivec2 q = clamp(b0 + ivec2(k % 3 - 1, k / 3 - 1), ivec2(0), cmax);',
    '    vec4 c = texelFetch(uCloud, q, 0);',
    '    float z = linZ(texelFetch(uDepth, min(q * 2, dmax), 0).r);',
    '    float dd = abs(z - z0) / max(min(z, z0), 1.0);',
    '    vec2 dv = vec2(q) - cp;',
    '    float w = exp(-dot(dv, dv) / 1.3) * exp(-dd * 25.0);',
    '    sum += c * w; wsum += w;',
    '    if (dd < best) { best = dd; bestC = c; }',
    '  }',
    '  vec4 cl = wsum > 1e-3 ? sum / wsum : bestC;',
    '  vec3 col = S * (1.0 - clamp(cl.a, 0.0, 1.0)) + cl.rgb * cl.rgb;',
    '  // glow around the sunlit snow',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  vec3 b1 = textureLod(uScene, uv, 3.0).rgb, b2 = textureLod(uScene, uv, 5.0).rgb;',
    '  col += 0.42 * max(b1 * b1 - 0.30, 0.0) + 0.34 * max(b2 * b2 - 0.16, 0.0);',
    '  col = clamp(col, 0.0, 1.0);',
    '  col = mix(12.92 * col, 1.055 * pow(max(col, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));',
    '  col += (hash(gl_FragCoord.xy + uSeed) - 0.5) * (2.6 / 255.0);',
    '  o = vec4(col, 1.0);',
    '}'
  ].join('\n');

  // ---- procedural textures (made on the GPU once, at start) -------------------------
  var GEN_HASH = [
    'uint hashu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }',
    'float h3(ivec3 p, int per, uint seed) {',
    '  p = ((p % per) + per) % per;',
    '  return float(hashu(uint(p.x) * 0x8da6b343u ^ uint(p.y) * 0xd8163841u ^ uint(p.z) * 0xcb1ab31fu ^ seed * 0x9e3779b9u) >> 8) / 16777216.0;',
    '}',
    // value noise that repeats every `per` cells
    'float vn3(vec3 x, int per, uint seed) {',
    '  vec3 f = floor(x); ivec3 i = ivec3(f); vec3 u = x - f; u = u * u * (3.0 - 2.0 * u);',
    '  float a = h3(i, per, seed), b = h3(i + ivec3(1, 0, 0), per, seed), c = h3(i + ivec3(0, 1, 0), per, seed), d = h3(i + ivec3(1, 1, 0), per, seed);',
    '  float e = h3(i + ivec3(0, 0, 1), per, seed), g = h3(i + ivec3(1, 0, 1), per, seed), h = h3(i + ivec3(0, 1, 1), per, seed), k = h3(i + ivec3(1, 1, 1), per, seed);',
    '  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);',
    '}'
  ].join('\n');

  // 3D fbm (three octaves) with its gradient, tiling
  var FS_GEN3 = HEAD + [
    'uniform float uZ, uSize;',
    'out vec4 o;',
    GEN_HASH,
    'float fbm(vec3 q) { return (0.5 * vn3(q * 4.0, 4, 1u) + 0.25 * vn3(q * 8.0 + 0.5, 8, 2u) + 0.125 * vn3(q * 16.0 + 0.25, 16, 3u)) / 0.875; }',
    'void main() {',
    '  vec3 q = vec3(gl_FragCoord.xy / uSize, uZ);',
    '  float e = 0.5 / uSize;',
    '  vec3 g = vec3(fbm(q + vec3(e, 0.0, 0.0)) - fbm(q - vec3(e, 0.0, 0.0)), fbm(q + vec3(0.0, e, 0.0)) - fbm(q - vec3(0.0, e, 0.0)),',
    '                fbm(q + vec3(0.0, 0.0, e)) - fbm(q - vec3(0.0, 0.0, e))) / (2.0 * e);',
    '  o = vec4(fbm(q), 0.5 + 0.5 * clamp(g / 8.0, -1.0, 1.0));',
    '}'
  ].join('\n');

  // cloud-sea texture: broad swell in r, billows in g, both tiling
  var FS_GEN2 = HEAD + [
    'uniform float uSize;',
    'out vec4 o;',
    GEN_HASH,
    'float vn2(vec2 x, int per, uint seed) { return vn3(vec3(x, 0.0), per, seed); }',
    'void main() {',
    '  vec2 q = gl_FragCoord.xy / uSize;',
    '  vec2 w = q + 0.038 * (vec2(vn2(q * 8.0, 8, 11u), vn2(q * 8.0 + 0.5, 8, 12u)) - 0.5);',
    '  float a = (0.5 * vn2(w * 4.0, 4, 21u) + 0.25 * vn2(w * 8.0 + 0.3, 8, 22u) + 0.125 * vn2(w * 16.0 + 0.6, 16, 23u)) / 0.875;',
    '  float b = 0.0, amp = 0.5, tot = 0.0; int f = 16;',
    '  for (int i = 0; i < 4; i++) { b += amp * abs(2.0 * vn2(w * float(f) + 0.37 * float(i), f, uint(31 + i)) - 1.0); tot += amp; amp *= 0.5; f *= 2; }',
    '  o = vec4(a, b / tot, 0.65 * vn2(q * 128.0, 128, 41u) + 0.35 * vn2(q * 256.0 + 0.5, 256, 42u), 1.0);',
    '}'
  ].join('\n');

  // four greyscale bakes -> one RGBA texture
  var FS_PACK = HEAD + [
    'uniform sampler2D uNx, uNy, uSnow, uShadow;',
    'uniform float uSize;',
    'out vec4 o;',
    'void main() { vec2 uv = gl_FragCoord.xy / uSize; o = vec4(texture(uNx, uv).r, texture(uNy, uv).r, texture(uSnow, uv).r, texture(uShadow, uv).r); }'
  ].join('\n');

  // ==========================================================================
  // Sedimentary beds: a 1D lookup along the bedding coordinate, repeating every 2760 m
  // ==========================================================================
  function hashu(x) {
    x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }
  function h2(x, y) { return (hashu((Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841)) >>> 0) >>> 8) / 16777216; }
  function strataLUT(n) {
    var P = 2760, counts = [162, 67, 28, 12], amps = [0.40, 0.60, 0.62, 0.50];   // beds of ~17, 41, 99 and 230 m
    var toneCells = [106, 32, 11], toneW = [0.5, 0.5, 0.6];
    function relief(s) {
      var b = 0;
      for (var i = 0; i < 4; i++) {
        var per = P / counts[i], t = s / per + 0.37 * i, band = Math.floor(t); t -= band;
        var hard = 0.35 + 0.65 * h2(((band % counts[i]) + counts[i]) % counts[i], 31 + i);   // each bed has its own strength
        b += amps[i] * hard * sstep(0, 0.20, t) * (1 - sstep(0.55, 1, t)) * per * 0.040;
      }
      return b;   // metres
    }
    function tone(s) {
      var v = 0;
      for (var i = 0; i < 3; i++) {
        var x = s / P * toneCells[i], f = Math.floor(x), u = x - f; u = u * u * (3 - 2 * u);
        var a = h2(((f % toneCells[i]) + toneCells[i]) % toneCells[i], 70 + i), b = h2((((f + 1) % toneCells[i]) + toneCells[i]) % toneCells[i], 70 + i);
        v += toneW[i] * (a + (b - a) * u);
      }
      return v / 1.6;
    }
    var px = new Uint8Array(n * 4);
    for (var k = 0; k < n; k++) {
      var s = (k + 0.5) / n * P;
      px[k * 4] = Math.round(clamp(tone(s), 0, 1) * 255);
      px[k * 4 + 1] = Math.round(clamp(relief(s) / 9, 0, 1) * 255);
      px[k * 4 + 2] = Math.round((0.5 + 0.5 * clamp((relief(s + 0.25) - relief(s - 0.25)) / 0.5 / 0.9, -1, 1)) * 255);
      px[k * 4 + 3] = 255;
    }
    return px;
  }

  // ==========================================================================
  // Frustum that matches the poster
  // ==========================================================================
  function windowFromMaster(x0, y0, x1, y1) {
    var M = MASTER, asp = M.h / M.w;
    function X(mx) { return (mx / M.w * 2 - 1 + M.sx) * M.th; }
    function Y(my) { return -(my / M.h * 2 - 1 + M.sy) * M.th * asp; }
    return [X(x0), X(x1), Y(y1), Y(y0)];   // left, right, bottom, top on the plane one unit ahead
  }
  // Which part of the master frame does the <img> show inside the canvas box?
  // Layout boxes only (offset*), so a CSS transform on the picture does not skew the answer.
  function boxIn(el, root) {
    var x = 0, y = 0;
    for (var n = el; n && n !== root; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { left: x, top: y, width: el.offsetWidth, height: el.offsetHeight };
  }
  function windowFromPoster(img, canvas) {
    var root = canvas.offsetParent;
    if (!root) return null;
    var ib = boxIn(img, root), cb = boxIn(canvas, root);
    if (!ib.width || !ib.height || !cb.width || !cb.height) return null;
    var pos = (getComputedStyle(img).objectPosition || '50% 50%').split(' ');
    var px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1]) / 100;
    if (isNaN(px)) px = 0.5;
    if (isNaN(py)) py = 0.5;
    // the files are these crops of the master frame, scaled; only their proportions matter here
    var isPhone = img.currentSrc ? /phone/.test(img.currentSrc) : (window.matchMedia && window.matchMedia('(max-width: 700px)').matches);
    var crop = isPhone ? CROPS.phone : CROPS.desktop;
    var cw = crop[2] - crop[0], ch = crop[3] - crop[1];
    var s = Math.max(ib.width / cw, ib.height / ch);                     // object-fit: cover
    var ox = ib.left + (ib.width - cw * s) * px, oy = ib.top + (ib.height - ch * s) * py;
    return windowFromMaster(crop[0] + (cb.left - ox) / s, crop[1] + (cb.top - oy) / s,
                            crop[0] + (cb.left + cb.width - ox) / s, crop[1] + (cb.top + cb.height - oy) / s);
  }

  // ==========================================================================
  // GL helpers
  // ==========================================================================
  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    return sh;
  }
  function link(gl, vsSrc, fsSrc, name) {
    var p = gl.createProgram(), vs = compile(gl, gl.VERTEX_SHADER, vsSrc), fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    return { p: p, vs: vs, fs: fs, name: name, u: {} };
  }
  function finish(gl, pg) {
    var p = pg.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      var log = (gl.getShaderInfoLog(pg.vs) || '') + (gl.getShaderInfoLog(pg.fs) || '') + (gl.getProgramInfoLog(p) || '');
      throw new Error('everest: shader "' + pg.name + '" failed: ' + log.slice(0, 600));
    }
    gl.deleteShader(pg.vs); gl.deleteShader(pg.fs);
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); pg.u[info.name] = gl.getUniformLocation(p, info.name); }
    return pg;
  }
  function program(gl, vsSrc, fsSrc, name) { return finish(gl, link(gl, vsSrc, fsSrc, name)); }
  // resolves when every program has finished compiling; polls where the browser can compile in parallel
  function compiled(gl, list) {
    var ext = gl.getExtension('KHR_parallel_shader_compile');
    if (!ext) return Promise.resolve();
    return new Promise(function (resolve) {
      (function poll() {
        if (gl.isContextLost() || list.every(function (pg) { return gl.getProgramParameter(pg.p, ext.COMPLETION_STATUS_KHR); })) resolve();
        else setTimeout(poll, 40);
      })();
    });
  }
  function tex2D(gl, w, h, internal, format, type, filterMin, filterMag, wrap, data) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMin);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }
  // The bakes are data, not pictures: ask for the raw bytes. If fetch is not allowed where the
  // page is hosted, or the options bag is not understood, fall back one step at a time.
  function loadBitmap(url, tries) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('everest: ' + url + ' -> ' + r.status);
      return r.blob();
    }).then(function (b) {
      return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
        .catch(function () { return createImageBitmap(b); });
    }).catch(function () {
      if ((tries || 0) < 2) {
        return new Promise(function (res) { setTimeout(res, 100 * ((tries || 0) + 1)); })
          .then(function () { return loadBitmap(url, (tries || 0) + 1); });
      }
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { reject(new Error('everest: cannot load ' + url)); };
        img.src = url;
      });
    });
  }

  function supported() {
    try {
      return !!(window.WebGL2RenderingContext && window.createImageBitmap && window.fetch && window.Promise);
    } catch (e) { return false; }
  }

  // Start modest; the frame timer below steps down if the GPU cannot keep up.
  //   0: full mesh, 4x MSAA, up to 2.3 MP     1: full mesh, 4x MSAA, 1.5 MP
  //   2: half mesh, no MSAA, 0.9 MP           3: half mesh, no MSAA, 0.5 MP
  // A scene that STARTS on tier 2 or 3 (phones, mostly) loads the "lite" files: a third of the bytes.
  var TIERS = [
    { px: 2.0e6, step: 1, msaa: 4, steps: 52 },
    { px: 1.4e6, step: 1, msaa: 4, steps: 44 },
    { px: 1.0e6, step: 1, msaa: 0, steps: 38 },
    { px: 0.6e6, step: 2, msaa: 0, steps: 32 }
  ];
  function guessTier(gl) {
    var r = '';
    try {
      r = String(gl.getParameter(gl.RENDERER) || '');
      if (!/angle|apple|nvidia|amd|radeon|intel|mali|adreno|powervr|swiftshader|llvmpipe/i.test(r)) {
        var ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || r);
      }
    } catch (e) { /* keep what we have */ }
    if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return -1;            // CPU rendering: not worth it
    if (/mali|adreno|powervr|apple a\d|videocore/i.test(r) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) return 2;
    if (/nvidia|geforce|rtx|gtx|radeon rx|radeon pro/i.test(r)) return 0;
    return 1;
  }

  // ==========================================================================
  // The scene
  // ==========================================================================
  function create(canvas, opts) {
    opts = opts || {};
    var base = opts.base || 'assets/img/hero/3d/';
    if (!supported()) return Promise.reject(new Error('everest: WebGL2 not available'));

    var gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false,
      failIfMajorPerformanceCaveat: !opts.force
    });
    if (!gl) return Promise.reject(new Error('everest: no WebGL2 context'));

    var tierIndex = opts.tier != null ? opts.tier : guessTier(gl);
    if (tierIndex < 0) { if (opts.force) tierIndex = 2; else return Promise.reject(new Error('everest: software renderer')); }
    var tier = TIERS[tierIndex];
    var lite = tierIndex >= 2;                    // which set of files; fixed once loading starts
    var last = lite ? 511 : 1023, cell = lite ? 50 : 25;
    if (lite) base += 'lite/';

    var lost = false, running = false, raf = 0, destroyed = false;
    var onLost = function (e) { e.preventDefault(); lost = true; stop(); if (opts.onLost) opts.onLost(); };
    canvas.addEventListener('webglcontextlost', onLost, false);

    var R = {};                                   // GL resources
    var S = {                                     // animation state
      t: 0, last: 0, input: -1e9, px: 0, py: 0, tx: 0, ty: 0, scroll: 0, tscroll: 0,
      win: opts.window || windowFromMaster.apply(null, CROPS.desktop), w: 0, h: 0, scale: 1
    };

    // ---- textures that are generated here
    function makeNoise3(size) {
      var pg = program(gl, VS_FULL, FS_GEN3, 'noise3');
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_3D, t);
      gl.texStorage3D(gl.TEXTURE_3D, Math.round(Math.log2(size)) + 1, gl.RGBA8, size, size, size);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
      var fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, size, size);
      gl.useProgram(pg.p); gl.uniform1f(pg.u.uSize, size);
      for (var z = 0; z < size; z++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z);
        gl.uniform1f(pg.u.uZ, (z + 0.5) / size);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb); gl.deleteProgram(pg.p);
      gl.generateMipmap(gl.TEXTURE_3D);
      return t;
    }
    function renderTo2D(pg, size, wrap, setup) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.round(Math.log2(size)) + 1, gl.RGBA8, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      var fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, size, size);
      gl.useProgram(pg.p); gl.uniform1f(pg.u.uSize, size);
      if (setup) setup();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }

    // ---- render targets
    function freeTargets() {
      ['fbMS', 'fbScene', 'fbCloud'].forEach(function (k) { if (R[k]) { gl.deleteFramebuffer(R[k]); R[k] = null; } });
      ['rbColor', 'rbDepth'].forEach(function (k) { if (R[k]) { gl.deleteRenderbuffer(R[k]); R[k] = null; } });
      ['tScene', 'tDepth', 'tCloud'].forEach(function (k) { if (R[k]) { gl.deleteTexture(R[k]); R[k] = null; } });
    }
    function makeTargets(w, h) {
      freeTargets();
      R.tScene = tex2D(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.tDepth = tex2D(gl, w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
      R.fbScene = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbScene);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.tScene, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.tDepth, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('everest: scene target incomplete');
      if (tier.msaa) {
        var samples = Math.min(tier.msaa, gl.getParameter(gl.MAX_SAMPLES));
        R.rbColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.rbColor);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
        R.rbDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.rbDepth);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
        R.fbMS = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbMS);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.rbColor);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.rbDepth);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('everest: multisample target incomplete');
      }
      R.cw = w >> 1; R.ch = h >> 1;
      R.tCloud = tex2D(gl, R.cw, R.ch, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
      R.fbCloud = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbCloud);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.tCloud, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function resize() {
      if (lost || destroyed) return;
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var scale = Math.min(dpr, Math.sqrt(tier.px / (cw * ch)));
      var w = Math.max(2, Math.round(cw * scale / 2) * 2), h = Math.max(2, Math.round(ch * scale / 2) * 2);
      if (opts.getWindow) { var win = opts.getWindow(); if (win) S.win = win; }
      if (w === S.w && h === S.h) return;
      S.w = w; S.h = h; S.scale = w / cw;
      canvas.width = w; canvas.height = h;
      makeTargets(w, h);
    }

    // ---- one frame
    function setCam(pg, cam) {
      if (pg.u.uCam) gl.uniform3fv(pg.u.uCam, cam.pos);
      if (pg.u.uR) gl.uniform3fv(pg.u.uR, cam.r);
      if (pg.u.uU) gl.uniform3fv(pg.u.uU, cam.u);
      if (pg.u.uF) gl.uniform3fv(pg.u.uF, cam.f);
      if (pg.u.uWin) gl.uniform4fv(pg.u.uWin, S.win);
    }
    function bind(unit, target, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, tex); }

    function draw() {
      if (lost || !S.w) return;
      var t = S.t, sc = S.scroll;
      var e = sc * sc * (3 - 2 * sc);

      // camera: master position, a slow drift, the pointer, and a sink into the cloud on scroll
      var f0 = norm(sub(SUMMIT, CAM)), r0 = norm(cross(f0, [0, 0, 1])), u0 = cross(r0, f0);
      var m = opts.still ? 0 : sstep(1.2, 3.0, t);
      var lat = m * 300 * Math.sin(t * 6.2832 / 53) + 430 * S.px;
      var up = m * 70 * Math.sin(t * 6.2832 / 71) - 150 * S.py - 640 * e;
      var fwd = m * 420 * Math.sin(t * 6.2832 / 97);
      var pos = add(add(add(CAM, mul(r0, lat)), mul(u0, up)), mul(f0, fwd));
      var f = norm(sub(SUMMIT, pos)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
      var cam = { pos: pos, f: f, r: r, u: u };
      var term = [TERM[0] + 620 * e, TERM[1] + 520 * e];       // the light climbs off the mountain as you leave
      var w = S.w, h = S.h, win = S.win;

      gl.bindVertexArray(R.vao);
      gl.disable(gl.BLEND);

      // 1. sky, then terrain
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbMS || R.fbScene);
      gl.viewport(0, 0, w, h);
      gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false);
      gl.useProgram(R.pSky.p); setCam(R.pSky, cam);
      gl.uniform2f(R.pSky.u.uRes, w, h); gl.uniform1f(R.pSky.u.uTime, t); gl.uniform1f(R.pSky.u.uPx, S.scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CW);
      gl.useProgram(R.pTerrain.p); setCam(R.pTerrain, cam);
      var step = lite ? 1 : tier.step;
      gl.uniform1i(R.pTerrain.u.uStep, step); gl.uniform1i(R.pTerrain.u.uLast, last); gl.uniform1f(R.pTerrain.u.uCell, cell);
      gl.uniform2fv(R.pTerrain.u.uTerm, term);
      bind(0, gl.TEXTURE_2D, R.tHeight); bind(1, gl.TEXTURE_2D, R.tA); bind(2, gl.TEXTURE_2D, R.tAO);
      bind(3, gl.TEXTURE_2D, R.tStrata); bind(4, gl.TEXTURE_3D, R.tN3); bind(5, gl.TEXTURE_2D, R.tCloud2);
      var cols = Math.floor(last / step) + 1;
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cols * 2, cols - 1);
      gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);

      if (R.fbMS) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.fbMS); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fbScene);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      }
      bind(0, gl.TEXTURE_2D, R.tScene); gl.generateMipmap(gl.TEXTURE_2D);

      // 2. clouds, at half size
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbCloud);
      gl.viewport(0, 0, R.cw, R.ch);
      gl.useProgram(R.pCloud.p); setCam(R.pCloud, cam);
      gl.uniform2f(R.pCloud.u.uRes, R.cw, R.ch);
      gl.uniform2fv(R.pCloud.u.uTerm, term);
      gl.uniform1f(R.pCloud.u.uTime, t);
      gl.uniform1f(R.pCloud.u.uMist, 0.00060 * (1 + 1.6 * e));
      gl.uniform1f(R.pCloud.u.uFoot, (win[1] - win[0]) / R.cw);
      gl.uniform1i(R.pCloud.u.uSteps, tier.steps);
      bind(0, gl.TEXTURE_2D, R.tDepth); bind(1, gl.TEXTURE_2D, R.tCloud2); bind(2, gl.TEXTURE_3D, R.tN3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 3. to the canvas
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(R.pFinal.p);
      gl.uniform2f(R.pFinal.u.uRes, w, h);
      gl.uniform1f(R.pFinal.u.uSeed, opts.still ? 0 : (Math.floor(t * 24) % 997) * 1.37);
      bind(0, gl.TEXTURE_2D, R.tScene); bind(1, gl.TEXTURE_2D, R.tCloud); bind(2, gl.TEXTURE_2D, R.tDepth);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ---- the loop: 60 fps at most, pointer and scroll eased, quality stepped down if slow
    var slow = 0, frames = 0, tAccum = 0;
    function tick(now) {
      raf = 0;
      if (!running || lost) return;
      raf = requestAnimationFrame(tick);
      var real = S.last ? (now - S.last) / 1000 : 1 / 60;
      if (real < (now - S.input < 1500 ? 0.0125 : 0.029)) return;   // 60 fps while something moves, 30 for drifting cloud
      S.last = now;
      var dt = Math.min(real, 0.1);               // a long frame slows the clouds; it never makes them jump
      S.t += dt;
      var k = 1 - Math.exp(-dt * 4.5);
      S.px += (S.tx - S.px) * k; S.py += (S.ty - S.py) * k;
      S.scroll += (S.tscroll - S.scroll) * (1 - Math.exp(-dt * 10));
      draw();
      // judge the pace over two-second windows: mildly slow twice in a row -> one tier down,
      // hopeless -> straight to the lowest tier, and from there back to the picture
      frames++; tAccum += real;
      if (tAccum >= 2) {
        var avg = tAccum / frames; frames = 0; tAccum = 0;
        if (avg > 0.140) slow += 2; else if (avg > (now - S.input < 1500 ? 0.042 : 0.068)) slow++; else slow = 0;
        if (slow >= 2) {
          slow = 0;
          if (tierIndex < TIERS.length - 1 && !opts.lockTier) {
            tierIndex = avg > 0.140 ? TIERS.length - 1 : tierIndex + 1; tier = TIERS[tierIndex];
            S.w = 0; resize();
          } else if (!opts.force && avg > 0.100 && opts.onSlow) { stop(); opts.onSlow(); }
        }
      }
    }
    // a tab that was hidden did not "take long": start the clock again
    function onShow() { if (!document.hidden) { S.last = 0; slow = 0; frames = 0; tAccum = 0; } }
    document.addEventListener('visibilitychange', onShow, false);
    function start() { if (running || lost || destroyed) return; running = true; S.last = 0; slow = 0; frames = 0; tAccum = 0; raf = requestAnimationFrame(tick); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function destroy() {
      stop(); destroyed = true;
      canvas.removeEventListener('webglcontextlost', onLost, false);
      document.removeEventListener('visibilitychange', onShow, false);
      var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    }

    var scene = {
      start: start, stop: stop, destroy: destroy, resize: resize,
      setPointer: function (x, y) { S.tx = clamp(x, -1, 1); S.ty = clamp(y, -1, 1); S.input = performance.now(); },
      setScroll: function (s) { S.tscroll = clamp(s, 0, 1); S.input = performance.now(); },
      // draw one exact frame (tests, and the first frame before the fade-in)
      renderAt: function (t, o) {
        o = o || {};
        S.t = t; S.px = o.px || 0; S.py = o.py || 0; S.scroll = o.scroll || 0;
        S.tx = S.px; S.ty = S.py; S.tscroll = S.scroll;
        draw();
      },
      get tier() { return tierIndex; },
      get state() { return { t: S.t, pointer: [S.tx, S.ty], scroll: S.tscroll, window: S.win.slice() }; },
      get size() { return [S.w, S.h]; },
      get running() { return running; }
    };

    // ---- load, build, first frame
    var names = ['height.png', 'nx.webp', 'ny.webp', 'snow.webp', 'shadow.webp', 'ao.webp'];
    var progs = [link(gl, VS_FULL, FS_SKY, 'sky'), link(gl, VS_TERRAIN, FS_TERRAIN, 'terrain'), link(gl, VS_FULL, FS_CLOUD, 'cloud'), link(gl, VS_FULL, FS_FINAL, 'final')];
    return Promise.all([Promise.all(names.map(function (n) { return loadBitmap(base + 'everest-' + n); })), compiled(gl, progs)]).then(function (both) {
      var bm = both[0];
      if (lost || destroyed) throw new Error('everest: context lost while loading');
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      R.vao = gl.createVertexArray();
      gl.bindVertexArray(R.vao);

      R.pSky = finish(gl, progs[0]); R.pTerrain = finish(gl, progs[1]); R.pCloud = finish(gl, progs[2]); R.pFinal = finish(gl, progs[3]);

      function grey(b, filter) {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, b);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      }
      // heights: exact bytes, read texel by texel in the vertex shader
      R.tHeight = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.tHeight);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm[0]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      // normals + snow + shadow -> one texture, one lookup per pixel
      var parts = [grey(bm[1], gl.LINEAR), grey(bm[2], gl.LINEAR), grey(bm[3], gl.LINEAR), grey(bm[4], gl.LINEAR)];
      var pPack = program(gl, VS_FULL, FS_PACK, 'pack');
      R.tA = renderTo2D(pPack, Math.min(lite ? 1024 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), gl.CLAMP_TO_EDGE, function () {
        ['uNx', 'uNy', 'uSnow', 'uShadow'].forEach(function (n, i) { bind(i, gl.TEXTURE_2D, parts[i]); gl.uniform1i(pPack.u[n], i); });
      });
      var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      parts.forEach(function (t) { gl.deleteTexture(t); }); gl.deleteProgram(pPack.p);

      R.tAO = grey(bm[5], gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D);
      bm.forEach(function (b) { if (b.close) b.close(); });

      var lutN = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      R.tStrata = tex2D(gl, lutN, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT, strataLUT(lutN));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);

      R.tN3 = makeNoise3(64);
      var pGen2 = program(gl, VS_FULL, FS_GEN2, 'cloud texture');
      R.tCloud2 = renderTo2D(pGen2, 1024, gl.REPEAT); gl.deleteProgram(pGen2.p);

      // texture units never change
      gl.useProgram(R.pTerrain.p);
      gl.uniform1i(R.pTerrain.u.uH, 0); gl.uniform1i(R.pTerrain.u.uA, 1); gl.uniform1i(R.pTerrain.u.uAO, 2);
      gl.uniform1i(R.pTerrain.u.uStrata, 3); gl.uniform1i(R.pTerrain.u.uN3, 4); gl.uniform1i(R.pTerrain.u.uC2, 5);
      gl.useProgram(R.pCloud.p);
      gl.uniform1i(R.pCloud.u.uDepth, 0); gl.uniform1i(R.pCloud.u.uC2, 1); gl.uniform1i(R.pCloud.u.uN3, 2);
      gl.useProgram(R.pFinal.p);
      gl.uniform1i(R.pFinal.u.uScene, 0); gl.uniform1i(R.pFinal.u.uCloud, 1); gl.uniform1i(R.pFinal.u.uDepth, 2);

      resize();
      scene.renderAt(0);
      var err = gl.getError();
      if (err !== gl.NO_ERROR && err !== gl.CONTEXT_LOST_WEBGL) throw new Error('everest: GL error ' + err);
      return scene;
    }).catch(function (e) {
      destroy();          // nothing half-built stays on the GPU
      throw e;
    });
  }

  window.EverestScene = {
    supported: supported, create: create,
    windowFromPoster: windowFromPoster, windowFromMaster: windowFromMaster
  };
})();
