// ---------------------------------------------------------------------------
// The kill camera in real 3D (WebGL). The film's timing, what the round hits, the sound beats and
// the flight of every drop of blood are still worked out in src/21_killcam.js; this file only
// draws them, as solid lit things, through one camera that never cuts:
//
//   the trigger  close on the finger, then along the barrel to the muzzle as the shot breaks
//   the chase    behind the round, down range, the real scene streaming past
//   the arc      time slows and the camera swings round to the side of the target, once
//   the hit      it stays there. The body turns to glass, the round goes in, flesh balloons and
//                tears open along its path, bone breaks, and it comes out of the far side
//                The film ends there, on the stamp, and the scope shows the body go down.
//
// If the phone cannot do this (no WebGL 2, no half-float pictures) kc3Ready() says no and the old
// drawn film plays instead. A failure halfway through a film also drops back to it.
//
// Space: metres, x across, y up, z down range, measured from the target's feet ("film space").
// Everything is handed to the graphics chip relative to the camera, so a shot of a kilometre is as
// steady as one of ten metres. How out of focus a spot is travels in the picture's alpha channel.
// ---------------------------------------------------------------------------
const KC3 = { state: 0, gl: null, M: {}, P: {}, W: 0, H: 0, res: 1, slow: 0 };
const KC3_MAT = { bone: 0, brain: 1, heart: 2, lung: 3, liver: 4, stomach: 5, kidney: 6, gut: 7, vessels: 8, ink: 9, glass: 10, cloth: 11, copper: 12, steel: 13, gun: 14, trench: 15, skull: 16, skullGlass: 17, plain: 18, lead: 19, mark: 20, gunEdge: 21, pane: 22, glove: 23 };
const kc3Tune = Object.assign({}, kcTune, { pre: 0.8, beat: 1.25, swing: 1.0, approach: 0.95, touch: 0.3, crawl: 0.27, linger: 0.8, rest: 0.8, insideMax: 5, hold: 1.1, holdMax: 1.9, out: 0.34 });
const kc3Torso = Object.assign({}, kc3Tune, { crawl: 0.36, linger: 0.7 });
const kc3Short = Object.assign({}, kc3Tune, { pre: 0, beat: 1.05, flightMin: 0.75, flightMax: 1.2, swing: 0.85, approach: 0.5, touch: 0.16, crawl: 0.5, linger: 0.5, rest: 0.45, insideMax: 2.6, out: 0.24 });

// ---- shaders --------------------------------------------------------------------------------
const KC3_COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uWH, uWD, uWC, uWE; uniform vec4 uWs, uWR; uniform float uAge[24];
// uWs: tip, way in, way out, 1 once it is in. uWR: how wide the hollow opens, what it falls back to, the round's own hole, the hole it tears on the way out
uniform highp sampler3D uNz; uniform highp sampler3D uWo; // ready-made roughness: a = the value, rgb = which way it rises
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { return texture(uNz, p * .0625).a; }
vec3 gN(vec3 p) { return (texture(uNz, p * .0625).rgb - .5) * 4.; }
float fbm(vec3 p) { return n3(p) * .55 + n3(p * 2.1 + 7.) * .28 + n3(p * 4.3 + 3.) * .17; }
float ageAt(float t) { float k = clamp((t - uWs.y) / max(.01, uWs.z - uWs.y), 0., 1.) * 23.; int i = int(min(k, 22.)); return mix(uAge[i], uAge[i + 1], k - float(i)); }
float cavR(float t) { // how far open the hollow is at t metres along the round's line
  if (uWs.w < .5 || t < uWs.y - .01 || t > uWs.z + .01) return 0.;
  float a = ageAt(t); if (a < 0.) return 0.;
  float e = 1. - exp(-a * 13.), fall = exp(-a * 2.3), ring = .5 + .5 * cos(a * 7.5);
  float k = e * (uWR.y + (1. - uWR.y) * fall * mix(.55, 1., ring));
  float d = t - uWs.y, w = mix(.34, 1., smoothstep(0., .07, d)) * mix(1., .8, smoothstep(.09, .0, uWs.z - t));
  return max(uWR.z, uWR.x * k * w) * step(0., a); }
float rag(float t, float z, float sd) { return 1. + .42 * (n3(vec3(t * 85., z * 70., sd * 9.)) - .5) + .22 * (n3(vec3(t * 240., z * 190., sd * 5.)) - .5); }
`;
const KC3_VS = KC3_COMMON + `
in vec3 aP; in vec2 aN; in vec2 aA;
uniform vec3 uLo, uHi; uniform mat4 uM, uVP; uniform float uTub, uInf, uSoft, uMush, uPetal, uTime;
uniform vec4 uBr1, uBr2; // skull pieces let go: the middle (film space, from the camera) and radius, and seconds since
uniform vec3 uBrV; uniform sampler2D uTexB; uniform vec4 uGun; uniform float uTap;
out vec3 vP, vN, vL; out vec2 vA; out float vC; flat out float fC;
invariant gl_Position;
vec3 octD(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); return normalize(n); }
void main() {
  vec3 l = mix(uLo, uHi, aP), n = octD(aN); vC = 0.; fC = 0.; vA = aA; if (uMat == 23) l.xz *= 1. + uTap * l.y;
  if (uMat == 12 || uMat == 13) { // the round: its nose spreads, or opens into petals
    float u = l.z, fr = clamp((u - .5) / .5, 0., 1.), an = atan(l.y, l.x), r0 = length(l.xy);
    float add = uMush * (.95 * sin(3.14159 * pow(fr, 1.5)) + .55 * pow(fr, 5.)) * (1. + .16 * sin(an * 5. + 1.) + .1 * sin(an * 9.)); l.z -= uMush * .24 * fr * fr;
    float lob = pow(.5 + .5 * cos(an * 6.), .7), pr = smoothstep(.55, 1., u) * uPetal; l.z -= pr * (.34 + .16 * lob); float r1 = mix(r0 + add, (.95 + 1.35 * lob * fr), pr);
    if (r0 > 1e-4) l.xy *= r1 / r0; if (uMush + uPetal > .01) n = normalize(vec3(n.xy, n.z + .6 * fr * uMush)); }
  if (uMat == 14 || uMat == 21) { // the rifle: its painted picture, pushed out into the round
    float hh = textureLod(uTexB, vec2(aP.x, aP.y), 0.).r; if (uGun.w == 0.) { l = aP; } else { l = vec3(aP.x * uGun.x, -aP.y * uGun.y, (hh * uGun.z) * uGun.w); n = vec3(0., 0., uGun.w); } }
  vec3 c0 = uM[0].xyz, c1 = uM[1].xyz, c2 = uM[2].xyz;
  l += n * uInf;
  vec3 p = (uM * vec4(l, 1.)).xyz; vec3 N = c0 * n.x / dot(c0, c0) + c1 * n.y / dot(c1, c1) + c2 * n.z / dot(c2, c2); N = normalize(N);
  if (uMat == 15) { // the walls of the torn-open path: a trough, open toward the camera
    float t = mix(uWs.y, min(uWs.x, uWs.z), aP.x), s = aP.y * 2. - 1., as = abs(s), R = cavR(t), y, z, deep = uM[3].w;
    vec2 nn; if (as < .5) { float q = s * 3.14159; y = sin(q) * R; z = -cos(q) * R; nn = -vec2(sin(q), -cos(q)); } else { z = (as - .5) * 2. * .16; y = sign(s) * R; nn = vec2(-sign(s), 0.); }
    if (uTub > 0.) { float q = s * 3.14159, RR = uTub * R * (.7 + .9 * n3(vec3(t * 60., cos(q) * 1.6, sin(q) * 1.6 + 5.))); y = sin(q) * RR; z = -cos(q) * RR; nn = vec2(sin(q), -cos(q)); as = 0.; }
    float g = uTub > 0. ? 1. : rag(t, z, s > 0. ? 1. : 2.); y *= g; if (as < .5) z *= g; p = uWH + uWD * t + uWE * y + uWC * z; N = normalize(uWE * nn.x + uWC * nn.y); l = vec3(t, y, z); vA = vec2(1., as < .5 ? 1. : 1. - (as - .5) * 1.2); vL = l; vP = p; vN = N; gl_Position = uVP * vec4(p, 1.); return; }
  if (uSoft > 0. && uWs.w > .5) { // flesh gets out of the way: it is pushed aside, never squashed
    vec3 q = p - uWH; float t = dot(q, uWD); vec3 rv = q - uWD * t; float r = max(1e-4, length(rv)), R = cavR(t); if (R > 0.) { float r2 = sqrt(r * r + R * R * uSoft); vec3 rn = rv / r; p += rn * (r2 - r); }
    float ahead = t - uWs.x; if (ahead > 0. && uWs.x < uWs.z) p += uWD * .010 * exp(-ahead * 26. - r * r * 700.) * uSoft; }
  if (uMat == 16 || uMat == 17) { // the skull breaks along the lines between its pieces
    float best = 9.; vec3 bs = vec3(0.); float id = 0.; vec3 e = (l - vec3(0., .04, -.022)) / vec3(.094, .093, .119); e += .16 * (vec3(n3(e * 5.), n3(e * 5. + 9.), n3(e * 5. + 17.)) - .5) + .07 * (vec3(n3(e * 14.), n3(e * 14. + 9.), n3(e * 14. + 17.)) - .5);
    for (int i = 0; i < 72; i++) { float z = 1. - 2. * (float(i) + .5) / 72., a = float(i) * 2.39996 + 1.3 * h13(vec3(float(i), 3., 1.)), r = sqrt(1. - z * z); vec3 s = vec3(cos(a) * r, z, sin(a) * r); float d = distance(e, s); if (d < best) { best = d; bs = s; id = float(i); } }
    vec3 c = (uM * vec4(vec3(0., .04, -.022) + bs * vec3(.094, .093, .119), 1.)).xyz; vC = 0.;
    for (int k = 0; k < 2; k++) { vec4 B = k == 0 ? uBr1 : uBr2; float tm = k == 0 ? uBrV.x : uBrV.y; if (tm < 0. || distance(c, B.xyz) > B.w) continue;
      vec3 out3 = normalize(c - uWH + 1e-4), ax = normalize(vec3(h13(vec3(id, 1., 2.)), h13(vec3(id, 5., 2.)), h13(vec3(id, 1., 7.))) - .5); float sp = (.35 + .9 * h13(vec3(id, 2., 9.))) * uBrV.z, th = tm * (2. + 5. * h13(vec3(id, 8., 8.)));
      vec3 v = p - c; v = v * cos(th) + cross(ax, v) * sin(th) + ax * dot(ax, v) * (1. - cos(th)); N = N * cos(th) + cross(ax, N) * sin(th) + ax * dot(ax, N) * (1. - cos(th));
      p = c + v * .97 + (out3 * .55 + uWD * (k == 0 ? -.35 : 1.)) * sp * tm + vec3(0., -.35 * tm * tm + .12 * tm, 0.); vC = id + 1.; break; } }
  fC = vC; vP = p; vN = N; vL = l; gl_Position = uVP * vec4(p, 1.);
}`;
const KC3_FS = KC3_COMMON + `
in vec3 vP, vN, vL; in vec2 vA; in float vC; flat in float fC; out vec4 o;
uniform vec3 uCol, uSkyT, uSkyB, uKey, uKeyD, uRim, uFlP, uFlC; uniform vec4 uFoc; uniform int uCov; uniform float uAl, uXr, uTime, uHeat, uSweep, uSweepW, uCut, uDim, uBone2; uniform vec3 uSwC;
uniform sampler2D uTexA, uTexB; uniform vec4 uGun; uniform vec3 uTr; uniform vec4 uHole1, uHole2; uniform vec4 uCr, uSpl; uniform mat4 uM; float gFr = 1.;
float box2(vec3 d, vec3 c, vec3 u, vec2 s, float b) { float k = dot(d, c); if (k <= 0.) return 0.; vec3 r = cross(c, u); vec2 q = abs(vec2(dot(d, r), dot(d, u)) / k) - s; return smoothstep(b, -b, max(q.x, q.y)); }
vec3 env(vec3 d, float ro) { // the world as a shiny thing sees it: the sky, the ground, and two long soft lights
  float h = d.y; vec3 c = mix(uSkyB, uSkyT, smoothstep(-.02, .75, h)); c = mix(c, uSkyB * .16, smoothstep(.03 + ro * .4, -.06 - ro * .4, h));
  float b = .05 + ro * .7; c += uKey * 2.6 * box2(d, normalize(uKeyD), normalize(cross(uKeyD, vec3(.2, .1, 1.))), vec2(.55, .16), b) * (1. - ro * .62);
  c += uRim * 1.5 * box2(d, normalize(vec3(-uKeyD.x, .25, -uKeyD.z)), vec3(0., 1., 0.), vec2(.12, .7), b) * (1. - ro * .62); return c; }
vec3 lit(vec3 N, vec3 V, vec3 alb, float met, float ro, float ao, float sss) {
  float nv = max(dot(N, V), 0.); vec3 L = normalize(uKeyD); float nl = dot(N, L), wrap = mix(max(nl, 0.), max(0., (nl + .55) / 1.55), sss); vec3 f0 = mix(vec3(.04), alb, met);
  vec3 H = normalize(L + V); float a = ro * ro, nh = max(dot(N, H), 0.), dd = nh * nh * (a * a - 1.) + 1., D = a * a / (3.14159 * dd * dd), F = pow(1. - nv, 5.) * gFr;
  vec3 amb = mix(uSkyB * .32, uSkyT * .85, N.y * .5 + .5) * ao, dif = alb * (1. - met) * (amb + uKey * wrap * mix(1., ao, .5));
  if (sss > 0.) { dif += alb * vec3(1., .22, .16) * sss * uKey * (.22 * smoothstep(-.6, .3, nl) * (1. - max(nl, 0.))); }
  vec3 fr = f0 + (max(vec3(1. - ro), f0) - f0) * F; vec3 sp = env(reflect(-V, N), ro) * fr * mix(ao, 1., .25) * mix(.3, 1., gFr) + uKey * fr * min(D, 60.) * max(nl, 0.) * .22;
  vec3 rl = normalize(vec3(-uKeyD.x, .35, -uKeyD.z)); dif += alb * (1. - met) * uRim * max(0., dot(N, rl)) * .55 * ao; 
  vec3 fl = uFlP - vP; float fd = dot(fl, fl); vec3 FL = uFlC / (.02 + fd); dif += alb * (1. - met * .5) * FL * max(0., dot(N, normalize(fl)) * .7 + .3);
  return dif + sp; }
vec3 bump(vec3 N, vec3 g, float k) { return normalize(N - k * (g - N * dot(g, N)) + 1e-6); }
#define GR(F, p, e) (gN(p) * 2. * (e))
float veins(vec3 p) { vec3 w = p + .35 * vec3(n3(p * .9), n3(p * .9 + 5.), n3(p * .9 + 9.)); float a = abs(n3(w * 1.3) - .5), b = abs(n3(w * 3.1 + 4.) - .5); return max(smoothstep(.035, .0, a), .6 * smoothstep(.03, 0., b)); }
vec2 cells(vec3 p) { return texture(uWo, p * .125).rg; }
#if uMat == 22
// a piece of what the round came through, or of the wall behind: uTr = what it is of (0 glass, 1 wood, 2 metal, 3 masonry), seconds since the round
// went through (below 0: not yet), how clear it is. It thins out away from the round's line, so it never boxes the picture in.
void kcPane(vec3 V, float coc) {
  int k = int(uTr.x + .5); vec2 e = vP.xy - uHole1.xy; float d = length(e), an = atan(e.y, e.x), hit = step(0., uTr.y), g = 1. - exp(-max(uTr.y, 0.) * 9.); vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N; vec2 w = vP.xy - uSpl.xy;
  float jag = .75 + .5 * n3(vec3(an * 2.2, 3., float(k))); if (hit > .5 && d < uHole1.w * jag) discard; float far = smoothstep(uSpl.z, uSpl.z * .35, d), a; vec3 c;
  if (k == 0) { float j = n3(vec3(d * 11., 2., 7.)) - .5, u = (an + j * .16) / 6.28318 * 13., rl = abs(fract(u) - .5) * 6.28318 / 13. * d, len = (.10 + .34 * h13(vec3(floor(u), 5., 1.))) * g, fw = max(.0008, fwidth(d) * .7), cr = smoothstep(fw * 1.6, fw * .2, abs(rl)) * step(d, len) * min(1., .0016 / fw); float rg = (smoothstep(fw * 1.6, fw * .2, abs(d - (.055 + .03 * j) * g)) + smoothstep(fw * 1.6, fw * .2, abs(d - (.13 + .05 * j) * g))) * min(1., .0016 / fw) * step(.3, h13(vec3(floor(u), 9., 2.)));
    cr = max(cr, rg * step(d, .2)) * hit; float f = pow(1. - abs(dot(N, V)), 2.); vec3 r = env(reflect(-V, N), .15); vec2 bd = 1. - abs(vL.xy); float rim = smoothstep(.05, .0, min(bd.x * uSpl.z, bd.y * uSpl.z)) * .35; a = clamp(.05 + .16 * f + rim + .75 * cr + hit * .5 * smoothstep(.03, .0, d - uHole1.w), 0., 1.) * far; c = r * (.16 + .40 * f) + vec3(.55, .78, .92) * (cr * .9 + .04 + rim * .5); }
  else { float ln = k == 1 ? smoothstep(.006, .001, abs(fract(w.x / .14) - .5) * .14) : k == 2 ? smoothstep(.006, .001, abs(w.y - .18)) : max(smoothstep(.007, .002, abs(fract(w.y / .11) - .5) * .11), smoothstep(.007, .002, abs(fract(w.x / .24 + .5 * step(.5, fract(w.y / .22))) - .5) * .24));
    vec3 alb = k == 1 ? vec3(.20, .11, .05) * (.7 + .6 * n3(vec3(w.x * 40., w.y * 5., 1.))) : k == 2 ? vec3(.16, .18, .21) : vec3(.19, .17, .16) * (.75 + .5 * n3(vec3(w * 30., 4.))); alb *= 1. - .6 * ln; alb = mix(alb, k == 2 ? vec3(.7) : alb * 2.2, hit * smoothstep(.045, .0, d - uHole1.w * jag)); c = lit(N, V, alb, k == 2 ? .7 : 0., .6, .8, 0.); a = far * .82; }
  a *= uTr.z; if (uCov == 2) { if (a < .10) discard; o = vec4(0., 0., 0., coc); return; } o = vec4(min(c, vec3(20.)) * a, a); }
#endif
vec3 flesh(int m, vec2 A) {
  if (m == 1) return vec3(.80, .44, .42); if (m == 2) return vec3(.50, .05, .045); if (m == 3) return vec3(.74, .33, .34); if (m == 4) return vec3(.36, .07, .05);
  if (m == 5) return vec3(.76, .40, .30); if (m == 6) return vec3(.42, .09, .075); return vec3(.78, .42, .34); }
void main() {
#if uMat == 21
  { vec2 uv = vec2(vL.x / uGun.x, -vL.y / uGun.y); float a = texture(uTexA, uv).a, w = max(fwidth(a), .02); a = clamp((a - .5) / w + .5, 0., 1.); if (a < .04 || vL.x > uTr.x) discard; o = vec4(0., 0., 0., a); return; }
#endif
#if uMat == 20
  o = vec4(0.); return;
#endif
  if (abs(vC - fC) > .01) discard;
  vec3 V = normalize(-vP), N = dot(vN, vN) > 1e-8 ? normalize(vN) : -normalize(vP), P = vP; float ao = vA.x, dist = length(vP), al = uAl; vec3 c = vec3(0.);
  float coc = clamp(uFoc.y * (dist - uFoc.x) / dist, -1., 1.) * uFoc.z;
#if uMat == 22
  kcPane(V, coc); return;
#endif
  vec3 q = P - uWH; float t = dot(q, uWD); vec3 rv = q - uWD * t; float r = length(rv);
  if (uSweepW != 0.) { // the body turning to glass (or back), spreading out from where the round goes in
    float d = distance(P, uSwC) + .05 * (n3(P * 26. + uSwC * 9.) - .5), e = d - uSweep; if (e * uSweepW < 0.) discard; c += vec3(.35, .85, 1.) * 2.2 * smoothstep(.028, 0., abs(e)); }
  float edge = 0.;
  if (uCut > 0. && uWs.w > .5) { // the near side of what it went through is torn open so the path can be seen
    float R = cavR(t); if (R > 0. && t < uWs.x) { float z = dot(q, uWC), y = dot(q, uWE), w = R * rag(t, max(z, 0.), y > 0. ? 1. : 2.); if (z > -R * .3 && abs(y) < w) discard; edge = smoothstep(.013, 0., abs(y) - w) * step(-R, z); } }
  if (uMat == 15 && uTr.x < .5) { float w = fbm(vL * 130. + 3.), en = min(t - uWs.y, uWs.z - t); if (w < .40 + .35 * smoothstep(.05, .0, en)) discard; N = bump(N, GR(n3, vL * 170., .3), .5); if (dot(N, V) < 0.) N = -N; c = lit(N, V, mix(vec3(.15, .002, .004), vec3(.05, .001, .002), smoothstep(.45, .7, w)), 0., .24, .8, .3); o = vec4(c, coc); return; }
  if (uMat == 15) {
    float w = fbm(vec3(vL.x * 90., vL.y * 120., vL.z * 90.)), w2 = n3(vL * 330.); vec3 g = GR(n3, vL * 150., .3); N = bump(N, uWD * g.x + uWE * g.y + uWC * g.z, .9);
    vec3 a = mix(flesh(int(uTr.x), vec2(0.)), vec3(.30, .012, .016), .42 + .45 * smoothstep(.35, .7, w)); a = mix(a, vec3(.16, .004, .008), smoothstep(.55, .8, w2) * .5); float dp = smoothstep(.0, .06, vL.z + .02);
    c = lit(N, V, a, 0., .22, mix(.45, .95, dp), .7) * 1.25; o = vec4(c, coc); return; }
  if (dot(N, V) < 0.) N = -N;
  if (uMat == 16 || uMat == 17) { // the near half of the vault is kept back, to be drawn last as glass
    float nr = dot(P - uSpl.xyz, normalize(-uSpl.xyz)), v0 = -.020 + .055 * smoothstep(.035, .085, vL.z); bool gone = nr > .004 && vL.y > v0 && vC < .5; if (uMat == 16 ? gone : !gone) discard; if (uMat == 17 && dot(vN, V) < 0.) discard; }
  float sss = 0., ro = .5, met = 0.; vec3 alb = uCol;
  if (uMat == 0 || uMat == 16 || uMat == 17) {
    alb = mix(vec3(.74, .64, .48), vec3(.84, .77, .64), n3(vL * 60.)); float po = fbm(vL * 340.); alb *= .82 + .26 * po; alb = mix(alb, vec3(.62, .74, .74), smoothstep(.2, .5, vA.y) * step(vA.y, .7)); alb = mix(alb, vec3(.97, .94, .86), step(.7, vA.y));
    alb = mix(alb * vec3(.55, .36, .26), alb, smoothstep(.15, .85, ao)); vec3 g = GR(n3, vL * 420., .35); N = bump(N, g, .10); ro = .42; sss = .25;
    if (uMat != 0) { // seams where the plates of the skull meet
      float wv = .004 * sin(vL.y * 900.) + .003 * sin(vL.x * 700.); float s1 = abs(vL.z - .028 + .25 * (vL.y - .1) + wv), s2 = abs(vL.x + .004 * sin(vL.z * 850.)) + step(.03, vL.z), s3 = abs(vL.z + .098 - .35 * (vL.y - .06) + wv) + step(vL.y, .0); float s = min(s1 + step(vL.y, .03), min(s2, s3)); alb *= mix(.62, 1., smoothstep(.0, .0016, s)); }
    // holes and the cracks that run out from them
    float cr = 0.; for (int k = 0; k < 2; k++) { vec4 Ho = k == 0 ? uHole1 : uHole2; if (Ho.w <= 0.) continue; vec3 e = P - Ho.xyz; float d = length(e), j = .75 + .6 * n3(e * 260. + float(k) * 9.); if (d < Ho.w * j) discard; cr = max(cr, smoothstep(Ho.w * j + .006, Ho.w * j, d) * .8);
      vec3 ex = e - uWD * dot(e, uWD); float an = atan(dot(ex, uWE), dot(ex, uWC)), rr = length(ex), reach = k == 0 ? uCr.x : uCr.y; float jit = 1.7 * (n3(vec3(rr * 45., float(k) * 5., 1.)) - .5) + .7 * (n3(vec3(rr * 160., 2., float(k))) - .5), m = abs(fract((an + jit) / 6.28318 * 9. + .5 * h13(vec3(float(k)))) - .5) * 6.28318 / 9. * rr; float ln = smoothstep(.0014, .0003, m - .0) * step(rr, reach * (.55 + .5 * h13(vec3(floor((an + jit) / 6.28318 * 9. + .5 * h13(vec3(float(k))) + 0.), float(k), 4.)))); cr = max(cr, ln); }
    if (uMat == 0 && uWs.w > .5) { float R = uBone2 * (.75 + .6 * n3(P * 0. + vL * 210.)); float yy = abs(dot(q, uWE)), zz = dot(q, uWC), wd = cavR(t) * (.95 + .5 * (n3(vL * 160.) - .5)); if ((r < R || (zz > 0. && yy < wd && uCut < 0.)) && t < uWs.x && t > uWs.y) discard; if (uCut < 0. && zz > 0. && t < uWs.x && t > uWs.y) cr = max(cr, smoothstep(wd + .010, wd, yy)); cr = max(cr, smoothstep(R + .009, R, r) * step(t, uWs.x) * step(uWs.y, t)); }
    alb = mix(alb, vec3(.35, .02, .02), clamp(cr, 0., 1.) * .9); 
    if (uMat == 17) { // the near half of the vault: glass, so the brain can be seen inside
      float f = pow(1. - abs(dot(N, V)), 1.7); vec3 e = env(reflect(-V, N), .12); c += vec3(.82, .93, 1.) * f * .75 + e * (.05 + .5 * f) + vec3(1., .22, .14) * cr * 1.3; float a = clamp(.05 + .55 * f + .75 * cr, 0., 1.) * uAl; c = min(max(c, 0.), 40.); o = vec4(c * a, a); return; }
  } else if (uMat == 1) { float su = 1. - ao; float ve = veins(vL * 62.); alb = mix(vec3(.90, .60, .57), vec3(.80, .43, .42), n3(vL * 45.)); alb = mix(alb, vec3(.42, .07, .08), smoothstep(.08, .25, vA.y) * step(vA.y, .3) * .85); alb = mix(alb, vec3(.90, .70, .58), step(.35, vA.y)); alb = mix(alb, vec3(.55, .05, .07), ve * .55); N = bump(N, GR(n3, vL * 300., .4), .12); ro = .24; sss = .9; ao = pow(ao, 1.25);
  } else if (uMat == 2) { float y = vA.y; alb = mix(vec3(.46, .045, .04), vec3(.62, .09, .07), n3(vec3(vL.x * 60., vL.y * 210., vL.z * 60.))); alb = mix(alb, vec3(.88, .66, .34), smoothstep(.05, .18, y) * step(y, .28)); if (y > .3) alb = y < .39 ? vec3(.62, .03, .04) : y < .5 ? vec3(.74, .13, .10) : vec3(.20, .22, .46); N = bump(N, GR(n3, vec3(vL.x * 90., vL.y * 260., vL.z * 90.), .4), .16); ro = .22; sss = .6;
  } else if (uMat == 3) { vec2 ce = cells(vL * 95.); alb = mix(vec3(.84, .47, .46), vec3(.72, .30, .33), n3(vL * 26.)); alb = mix(alb, vec3(.38, .12, .16), smoothstep(.09, .0, ce.y) * .55 + smoothstep(.55, .8, n3(vL * 70.)) * .25); N = bump(N, GR(n3, vL * 210., .4), .14); ro = .28; sss = .8;
  } else if (uMat == 4) { alb = mix(vec3(.36, .07, .045), vec3(.48, .12, .07), fbm(vL * 60.)); if (vA.y > .5) alb = vec3(.25, .36, .10); N = bump(N, GR(n3, vL * 170., .4), .06); ro = .16; sss = .35;
  } else if (uMat == 5 || uMat == 7) { alb = uMat == 5 ? mix(vec3(.86, .52, .40), vec3(.74, .36, .29), fbm(vL * 50.)) : mix(vec3(.90, .58, .48), vec3(.78, .42, .36), fbm(vL * 60.)); if (uMat == 7 && vA.y > .3) alb = mix(vec3(.74, .47, .36), vec3(.60, .33, .26), n3(vL * 50.)); alb = mix(alb, vec3(.55, .07, .07), veins(vL * 75.) * .5); N = bump(N, GR(n3, vL * 230., .4), .10); ro = .22; sss = .8;
  } else if (uMat == 6) { alb = mix(vec3(.44, .10, .08), vec3(.56, .16, .11), n3(vL * 80.)); if (vA.y > .5) alb = vec3(.20, .22, .46); ro = .18; sss = .4;
  } else if (uMat == 8) { alb = vA.y < .5 ? vec3(.72, .08, .07) : vA.y < .7 ? vec3(.17, .20, .48) : vec3(.72, .70, .66); ro = .26; sss = .4;
  } else if (uMat == 9) { alb = uCol; ro = .42; float f = pow(1. - max(dot(N, V), 0.), 4.); c += uRim * f * .42;
  } else if (uMat == 10) { // the outline of the body: a skin of glass
    float f = pow(1. - abs(dot(N, V)), 2.3); float R = 0., bl = 0.; for (int k = 0; k < 2; k++) { vec4 Ho = k == 0 ? uHole1 : uHole2; if (Ho.w <= 0.) continue; float d = distance(P, Ho.xyz), age = k == 0 ? uCr.z : uCr.w; bl += smoothstep(.055, .0, d) * .5; float rg = age * .42; bl += exp(-pow((d - rg) / .014, 2.)) * exp(-age * 3.2) * .8; }
    c = uCol * (f * 1.05 + .035) + vec3(1., .12, .08) * bl * (.35 + f); o = vec4(c * uAl, mix(uFoc.w, coc, smoothstep(.02, .16, f))); return;
  } else if (uMat == 11) { vec3 w = vL * 900.; float we = sin(w.x + w.y * .4) * sin(w.y - w.z * .5); { vec3 fw = fwidth(w); we *= 1. - smoothstep(.7, 1.8, max(fw.x, max(fw.y, fw.z))); } alb = uCol * (.86 + .14 * we) * (.85 + .3 * fbm(vL * 14.)); N = bump(N, GR(n3, vL * 13., .3), .22); ro = .8; float f = pow(1. - max(dot(N, V), 0.), 3.); c += uRim * f * .22;
  } else if (uMat == 12 || uMat == 13) { // the round
    float an = atan(vL.y, vL.x), u = vL.z; bool st = uMat == 13; alb = st ? vec3(.62, .66, .72) : vec3(.93, .55, .36); met = 1.; ro = st ? .2 : .2;
    float body = smoothstep(.10, .13, u) * smoothstep(.56, .50, u); float gr = fract((an / 6.28318 + u * .42) * 6.); float g1 = smoothstep(.0, .07, gr) * smoothstep(.40, .33, gr); float dg = (smoothstep(.0, .05, gr) - smoothstep(.05, .1, gr)) - (smoothstep(.32, .37, gr) - smoothstep(.37, .42, gr)); // the barrel's rifling, cut into it
    vec3 tan1 = normalize(cross(uM[2].xyz, vN)); N = normalize(N + tan1 * dg * body * .75); alb *= 1. - .32 * g1 * body; ro += .16 * g1 * body;
    float kn = smoothstep(.325, .333, u) * smoothstep(.372, .364, u); alb *= 1. - .55 * kn * (.5 + .5 * sin(an * 60.)); ro += .3 * kn;
    float sc = n3(vec3(an * 40., u * 6., 1.)) ; ro += .22 * smoothstep(.55, .9, sc); alb *= .82 + .3 * n3(vec3(an * 9., u * 60., 4.)); alb = mix(alb, vec3(.08, .07, .07), smoothstep(.10, .0, u) * .75); if (u < .012) { met = .4; alb = length(vL.xy) < .62 ? vec3(.26, .27, .30) : alb; ro = .5; }
    if (!st) alb = mix(alb, vec3(.45, .30, .62), .22 * smoothstep(.05, .2, u) * smoothstep(.34, .2, u)); alb = mix(alb, vec3(.30, .32, .36), uTr.y * smoothstep(.62, .9, u) * .8);
    c += (st ? vec3(.25, .65, 1.) : vec3(1., .28, .05)) * uHeat * .4 * (.1 + .75 * smoothstep(.5, .0, u)); float wet = uTr.z * smoothstep(.45, .62, fbm(vec3(cos(an) * 2., sin(an) * 2., u * 4.) + 3.)); alb = mix(alb, vec3(.35, .01, .015), wet); met *= 1. - wet; ro = mix(ro, .12, wet); ao = 1.;
  } else if (uMat == 14) { // the rifle in the player's own finish
    vec2 uv = vec2(vL.x / uGun.x, -vL.y / uGun.y); vec4 tx = texture(uTexA, uv); if (uGun.w == 0. ? tx.a < .05 : (tx.a < .03 || vL.x > uTr.x)) discard; vec2 e = vec2(1.6) / vec2(textureSize(uTexB, 0)); float hx = texture(uTexB, uv + vec2(e.x, 0.)).r - texture(uTexB, uv - vec2(e.x, 0.)).r, hy = texture(uTexB, uv + vec2(0., e.y)).r - texture(uTexB, uv - vec2(0., e.y)).r;
    vec3 n = normalize(vec3(-hx * uGun.z / (2. * e.x * uGun.x), hy * uGun.z / (2. * e.y * uGun.y), 1.)); n.z *= uGun.w; if (uGun.w != 0.) N = normalize(normalize(uM[0].xyz) * n.x + normalize(uM[1].xyz) * n.y + normalize(uM[2].xyz) * n.z); float ins = 0.; if (uGun.w != 0. && dot(N, V) < 0.) { N = -N; ins = 1.; } vec3 lin = pow(tx.rgb / max(tx.a, .01), vec3(2.2)); float lu = dot(lin, vec3(.3, .6, .1)), sat = max(lin.r, max(lin.g, lin.b)) - min(lin.r, min(lin.g, lin.b));
    alb = mix(vec3(lu), lin, .80) * .9; met = mix(.85, .0, smoothstep(.02, .12, sat)); ro = mix(.30, .46, smoothstep(.02, .12, sat)); alb = mix(alb, alb * 1.3 + vec3(.060, .062, .070), met); { vec2 e2 = vec2(1.2) / vec2(textureSize(uTexA, 0)); vec3 w3 = vec3(.33); float gx = dot(texture(uTexA, uv + vec2(e2.x, 0.)).rgb - texture(uTexA, uv - vec2(e2.x, 0.)).rgb, w3), gy = dot(texture(uTexA, uv + vec2(0., e2.y)).rgb - texture(uTexA, uv - vec2(0., e2.y)).rgb, w3); N = normalize(N - 1.1 * met * (normalize(uM[0].xyz) * gx - normalize(uM[1].xyz) * gy)); } N = bump(N, vec3(n3(vec3(uv * 900., 1.)) - .5, n3(vec3(uv * 900., 4.)) - .5, 0.), .10); ao = uGun.w == 0. ? 1. : .55 + .45 * smoothstep(0., .5, texture(uTexB, uv).r); ao *= 1. - .55 * ins; alb *= 1. - .45 * ins;
  } else if (uMat == 23) { // the glove: matt, so a finger pointing away does not shine like glass
    gFr = .10; ro = .5; float f = pow(1. - max(dot(N, V), 0.), 3.); c += uRim * f * .07; ao = .55 + .45 * smoothstep(-.9, .5, N.y);
  } else { ro = .35; met = uMat == 19 ? .9 : 0.; }
  if (uMat < 9 && uMat != 0) { alb = mix(alb, vec3(.24, .008, .012), edge * .9); ro = mix(ro, .13, edge); float br = uWs.w * smoothstep(.10, .02, r) * step(t, uWs.x) * step(uWs.y, t) * clamp(ageAt(t) * 1.2, 0., 1.); alb = mix(alb, vec3(.26, .01, .03), br * .55 * smoothstep(.3, .7, fbm(vL * 55.))); }
  c += lit(N, V, alb, met, clamp(ro, .06, 1.), ao, sss) * uDim; 
  if (uXr > 0. && uMat < 9) c += vec3(.20, .55, .75) * pow(1. - max(dot(N, V), 0.), 3.5) * .5 * uXr;
  c = min(max(c, 0.), 60.); if (!(c.r < 100. && c.g < 100. && c.b < 100.)) c = vec3(0.); o = vec4(c, uCov == 1 ? 1. : coc);
}`;
const KC3_BGF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform int uMode; uniform vec4 uC, uRc; uniform vec3 uR, uU, uF; uniform vec4 uPn, uBl; uniform float uX, uCoc; uniform vec3 uTint;
vec3 dec(vec3 c) { vec3 y = min(pow(c, vec3(2.2)), vec3(.93)); vec3 a = 2.51 - 2.43 * y, b = .03 - .59 * y, k = -.14 * y; return (-b + sqrt(max(b * b - 4. * a * k, 0.))) / (2. * a) / 1.03; }
void main() { vec2 px = vec2(v.x * .5 + .5, .5 - v.y * .5) * uRc.xy; vec3 c = vec3(0.);
  if (uMode == 0) { vec2 uv = px / uRc.xy, cn = uBl.xy; float w = 0.; float jt = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 12; i++) { float k = (float(i) + jt) / 12.; vec2 q = cn + (uv - cn) * (1. - uBl.z * k * smoothstep(.02, .7, distance(uv, cn))); float a = 1. - .5 * k; c += dec(texture(uT, q).rgb) * a; w += a; } c /= w; }
  else { vec3 d = uF + uR * (px.x - uC.y) / uC.x - uU * (px.y - uC.z) / uC.x; float A = uPn.x, tA = tan(A), th = atan(d.x, d.z), el = d.y / length(d.xz); vec3 g = vec3(0.); int n = abs(uBl.w) > .004 ? 7 : 1; float jt = n > 1 ? fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453) - .5 : 0.;
    for (int i = 0; i < n; i++) { float a = n > 1 ? th + uBl.w * (float(i) - 3. + jt) / 3. : th; float f = mod(a + A, 4. * A); f = f > 2. * A ? 4. * A - f : f; f -= A; float cf = cos(f); vec2 q = vec2(.5 + .5 * sin(f) / cf / tA, .5 - .5 * (el / cf) / uPn.y + uPn.z); q.y = clamp(q.y, .004, .996); g += textureLod(uT, q, uPn.w).rgb; } c = dec(g / float(n)); }
  float l = dot(c, vec3(.3, .59, .11)); vec3 xr = mix(vec3(l), c, .42) * vec3(.40, .62, .92) * .20; c = mix(c, xr, uX) * uTint; o = vec4(c, uCoc); }`;
const KC3_FV = `#version 300 es
in vec2 aQ; out vec2 v; uniform float uZ; void main() { v = aQ; gl_Position = vec4(aQ, uZ, 1.); }`;
// bits in the air: blood, mist, bone, sparks, fire and smoke, each a small card turned to the camera
const KC3_PV = `#version 300 es
precision highp float; in vec2 aQ; in vec4 iA, iB, iC; uniform mat4 uVP; uniform vec3 uR, uU; out vec2 v; out vec4 vB; out vec3 vP; out vec4 vCc;
void main() { vec3 p = iA.xyz, vel = iB.xyz; float sz = iA.w; vec2 q = aQ; vec3 ax = uR, ay = uU; float sp = length(vel);
  vec3 F = normalize(p); if (sp > 1e-5) { vec3 d = vel / sp; vec3 e = d - F * dot(d, F); float el = length(e); if (el > .05) { ay = e / el; ax = normalize(cross(F, ay)); } ay *= 1. + sp / sz * el; } else { float a = iB.w * 6.28; ax = uR * cos(a) + uU * sin(a); ay = uU * cos(a) - uR * sin(a); }
  p += (ax * q.x + ay * q.y) * sz; v = q; vB = vec4(iB.w, iC.xyz); vCc = vec4(iC.w, ax); vP = p; gl_Position = uVP * vec4(p, 1.); }`;
const KC3_PF = `#version 300 es
precision highp float; in vec2 v; in vec4 vB, vCc; in vec3 vP; out vec4 o; uniform vec3 uKey, uKeyD, uSkyT, uSkyB, uRim, uR, uU; uniform vec4 uFoc; uniform int uPass, uCov; uniform float uTime;
uniform highp sampler3D uNz; float n2(vec2 p) { return texture(uNz, vec3(p, 5.3) * .0625).a; } float fb(vec2 p) { return n2(p) * .52 + n2(p * 2.1 + 3.) * .30 + n2(p * 4.3 + 7.) * .18; }
void main() { float sd = vB.x, kind = floor(vB.y + .5), life = vB.z, al = vB.w, r = length(v), dist = length(vP), coc = clamp(uFoc.y * (dist - uFoc.x) / dist, -1., 1.) * uFoc.z; vec3 V = normalize(-vP), F = -V;
  if (uPass == 0) { // solid: drops, tissue, bone, glass
    float w = r + .34 * (n2(v * 2.2 + sd * 40.) - .5) * (kind == 1. ? .7 : 1.6); if (kind == 2.) w = max(abs(v.x) * (2.2 + v.y), abs(v.y)) + .3 * (n2(v * 3. + sd * 30.) - .5); if (kind == 5.) w = max(abs(v.x + .3 * v.y), abs(v.y)) * 1.15; if (w > .82) discard;
    vec2 e = v / .82; float z = sqrt(max(.04, 1. - dot(e, e))); vec3 N = normalize(uR * e.x + uU * e.y * .8 + V * z); if (kind == 2. || kind == 10.) N = normalize(N + .7 * vec3(n2(v * 4. + sd * 9.) - .5, n2(v * 4. + sd * 7. + 5.) - .5, n2(v * 5. + sd) - .5));
    vec3 a = kind == 1. ? vec3(.27, .003, .006) : kind == 10. ? vec3(.30, .02, .02) : kind == 3. ? vec3(.80, .42, .40) : kind == 2. ? vec3(.92, .84, .68) : kind == 6. ? vec3(.42, .26, .13) : kind == 5. ? vec3(.5, .7, .8) : vec3(.42, .38, .34);
    vec3 L = normalize(uKeyD), H = normalize(L + V); float nl = max(0., dot(N, L) * .7 + .3), sp = pow(max(0., dot(N, H)), kind == 1. ? 90. : 40.); vec3 rl = normalize(vec3(-uKeyD.x, .35, -uKeyD.z)); float gl = kind == 2. || kind == 6. || kind == 8. ? .15 : 1.;
    vec3 c = a * (uKey * nl + mix(uSkyB * .3, uSkyT * .8, N.y * .5 + .5) + uRim * .7 * max(0., dot(N, rl))) + gl * (uKey * sp * 1.6 + mix(uSkyB, uSkyT, reflect(-V, N).y * .5 + .5) * (.05 + .5 * pow(1. - max(0., dot(N, V)), 4.))); if (kind == 1.) c += vec3(.10, .0, .0) * pow(1. - z, 2.) * uKey; o = vec4(c, uCov == 1 ? 1. : coc); return; }
  float a = 0.; vec3 c = vec3(0.); float soft = smoothstep(1., .1, r);
  if (kind == 0. || kind == 9.) { float n = fb(v * 1.7 + sd * 50. + life * .4); n = mix(n, fb(v * 4.5 + sd * 90.), .45); a = soft * soft * smoothstep(.42, .74, n + soft * .16) * al * .7; vec3 q = vec3(.095, .003, .005) * (uKey * .75 + uSkyT * .5 + uRim * .5); c = q * (.7 + .6 * n); }
  else if (kind == 7.) { a = 0.; c = mix(vec3(1., .35, .06), vec3(1., .85, .5), 1. - life) * 9. * smoothstep(1., 0., abs(v.x)) * smoothstep(1., .2, abs(v.y)) * al; }
  else if (kind == 20.) { // fire at the muzzle
    vec2 q = v; float n = fb(vec2(q.x * 2.2, q.y * 1.7) + sd * 31. + vec2(0., -uTime * 5.)), d = 1. - r; float f = smoothstep(.05, .75, d * 1.25 + (n - .5) * 1.25 - life * .55); a = 0.; c = mix(vec3(1.4, .22, .02), vec3(1.6, .95, .42), smoothstep(.25, .9, f)) * f * f * 5.5 * al; }
  else if (kind == 21.) { float g = exp(-r * r * 5.) ; c = vec3(1., .62, .25) * g * .9 * al; }
  else if (kind == 23.) { float g = exp(-r * r * 5.) ; c = vec3(.35, .7, 1.) * g * 6. * al; }
  else if (kind == 22.) { float n = fb(v * 1.5 + sd * 50. + uTime * .15); a = soft * smoothstep(.2, .75, n + soft * .3) * al; c = (uSkyT * .55 + uSkyB * .35 + uKey * .20) * (.55 + .7 * n); }
  else if (kind == 24.) { float n = fb(vec2(v.x * 2.2, v.y * 3.4) + sd * 20. + vec2(0., uTime * 3.)); a = 0.; c = (uSkyT * .5 + uSkyB * .5 + .15) * smoothstep(1., 0., abs(v.x)) * smoothstep(1., .3, abs(v.y)) * n * n * al; }
  else { float n = fb(v * 1.8 + sd * 40.); a = soft * smoothstep(.2, .7, n + soft * .3) * al; c = (kind == 12. ? vec3(.85, .92, .95) : vec3(.62, .58, .54)) * (uKey * .5 + uSkyT * .5) ; }
  if (kind != 7. && kind < 20. || kind == 22.) c *= a; if (uCov == 1 && a == 0.) a = clamp(max(c.r, max(c.g, c.b)) * .8, 0., 1.); o = vec4(c, a); }`;
const KC3_DOF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uRad;
void main() { vec2 uv = v * .5 + .5; vec4 c = texture(uT, uv); float cc = abs(c.a); vec3 s = c.rgb; float w = 1., mxc = cc; 
  for (int i = 1; i < 24; i++) { float r = sqrt(float(i) / 24.), a = float(i) * 2.39996; vec4 t = texture(uT, uv + vec2(cos(a), sin(a)) * r * uRad * uPx); float tc = abs(t.a); if (t.a > c.a) tc = min(tc, cc * 1.0 + .02); float k = cc > .3 && tc < cc * .9 ? 0. : smoothstep(r - .12, r + .04, tc); s += min(t.rgb, vec3(24.)) * k; w += k; mxc = max(mxc, k * tc); }
  o = vec4(s / w, mxc); }`;
const KC3_BLR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform int uUp; uniform float uTh;
void main() { vec2 uv = v * .5 + .5; vec3 s;
  if (uUp == 0) { s = texture(uT, uv).rgb * 4.; s += texture(uT, uv + uPx).rgb + texture(uT, uv - uPx).rgb + texture(uT, uv + vec2(uPx.x, -uPx.y)).rgb + texture(uT, uv - vec2(uPx.x, -uPx.y)).rgb; s /= 8.; if (uTh > 0.) { s = min(s, vec3(30.)); float m = max(s.r, max(s.g, s.b)); s *= max(0., m - uTh) / max(m, 1e-3); } }
  else { s = texture(uT, uv + vec2(uPx.x * 2., 0.)).rgb + texture(uT, uv - vec2(uPx.x * 2., 0.)).rgb + texture(uT, uv + vec2(0., uPx.y * 2.)).rgb + texture(uT, uv - vec2(0., uPx.y * 2.)).rgb + 2. * (texture(uT, uv + uPx).rgb + texture(uT, uv - uPx).rgb + texture(uT, uv + vec2(uPx.x, -uPx.y)).rgb + texture(uT, uv - vec2(uPx.x, -uPx.y)).rgb); s /= 12.; }
  o = vec4(s, 1.); }`;
const KC3_FIN = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT, uD, uB1, uB2, uB3; uniform vec2 uRs; uniform vec4 uTip, uAx, uRg, uGr; uniform float uTime, uBloom, uExp; uniform int uCov;
float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
vec3 pick(vec2 uv) { vec4 c = texture(uT, uv), d = texture(uD, uv); if (uCov == 1) return c.rgb; vec2 e = 1. / vec2(textureSize(uT, 0)); float m = min(min(abs(texture(uT, uv + vec2(e.x, 0.)).a), abs(texture(uT, uv - vec2(e.x, 0.)).a)), min(abs(texture(uT, uv + vec2(0., e.y)).a), abs(texture(uT, uv - vec2(0., e.y)).a))); /* right beside something sharp, keep the smoothed edge */ return mix(c.rgb, d.rgb, smoothstep(.14, .34, max(min(abs(c.a), m), d.a * step(c.a, .5) * .75))); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() { vec2 uv = v * .5 + .5, px = vec2(uv.x, 1. - uv.y) * uRs, off = vec2(0.); float gl = 0.;
  if (uTip.z > 0.) { // the air bends round a round this fast: a cone of squeezed air, and a stirred wake
    vec2 q = px - uTip.xy; float s = -dot(q, uAx.xy), pr = dot(q, vec2(-uAx.y, uAx.x)), ar = abs(pr), L = uAx.z; vec2 nn = vec2(-uAx.y, uAx.x) * sign(pr);
    for (int k = 0; k < 2; k++) { float s2 = s - float(k) * L * .95; if (s2 < 0.) continue; float e = ar - s2 * uAx.w, w = L * .035 + s2 * .035; float g = exp(-e * e / (w * w)) * exp(-s2 / (L * 3.4)); off += nn * g * uTip.z * L * .075 * (k == 0 ? 1. : .7); gl += g * uTip.z * .10 * (k == 0 ? 1. : .6); }
    float wk = smoothstep(L * .8, L * 1.4, s) * exp(-ar * ar / pow(L * .10 + s * .055, 2.)) * exp(-s / (L * 9.)); off += (vec2(n2(vec2(s / L * 7. - uTime * 14., pr / L * 9.)), n2(vec2(s / L * 7. - uTime * 14. + 40., pr / L * 9.))) - .5) * wk * uTip.w * L * .11; }
  if (uRg.w > 0.) { vec2 q = px - uRg.xy; float d = length(q), e = d - uRg.z, w = 10. + uRg.z * .10; float g = exp(-e * e / (w * w)); off += q / max(d, 1.) * g * uRg.w; }
  vec2 u2 = uv + vec2(off.x, -off.y) / uRs; vec2 ca = v * dot(v, v) * .0011; vec3 c = pick(u2); if (dot(v, v) > .55) { c.r = pick(u2 + ca).r; c.b = pick(u2 - ca).b; } c += c * gl * 1.5 + gl * .02;
  float cv = 1.; if (uCov == 1) { cv = texture(uT, u2).a; c /= max(cv, .02); }
  else { vec2 p1 = 1. / vec2(textureSize(uT, 0)); vec3 av = (texture(uT, u2 + vec2(p1.x, 0.)).rgb + texture(uT, u2 - vec2(p1.x, 0.)).rgb + texture(uT, u2 + vec2(0., p1.y)).rgb + texture(uT, u2 - vec2(0., p1.y)).rgb) * .25; float k = 1. - smoothstep(.06, .2, abs(texture(uT, u2).a)); vec3 df = abs(c - av); k *= 1. - smoothstep(.06, .22, (df.r + df.g + df.b) / (c.r + c.g + c.b + av.r + av.g + av.b + .06)); c = max(c + clamp(c - av, -.25, .25) * .55 * k, 0.); }
  vec3 bl = vec3(0.); bl += (texture(uB1, u2).rgb * .5 + texture(uB2, u2).rgb * .32 + texture(uB3, u2).rgb * .3) * uBloom; if (uCov == 0) c += bl; c *= uExp;
  float vg = .34 * smoothstep(.55, 1.5, dot(v * vec2(.9, .8), v * vec2(.9, .8))); c *= 1. - vg;
  c = aces(c * .92); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uGr.x); o = vec4(pow(max(c, 0.), vec3(1. / 2.2)) + (hs(px + fract(uTime) * 91.) - .5) * .016, 1.); if (uCov == 1) { float al = cv + (1. - cv) * vg * .55; o = vec4(clamp(o.rgb, 0., 1.) * cv + min(pow(max(bl * .5, 0.), vec3(1. / 1.6)), vec3(.8)) * (1. - cv * .6), al); } }`;

// ---- setting up (once) ------------------------------------------------------------------------
function kc3Prog(gl, vs, fs) {
  const p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }, a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs);
  ['aP', 'aN', 'aA', 'aQ', 'iA', 'iB', 'iC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('kc3 shader: ' + (gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'lost'));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i), nm = x.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, x.name); } return { p, u };
}
const kc3Oct = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); return [a, b]; } return [x, y]; };
// The solid things share one long program; each material gets its own copy with everything it does not
// use cut out (a phone runs a short program far faster). Settings are kept here and handed to a copy
// only when it is about to draw and has not seen them yet.
const kc3UV = {}; let kc3Tick = 1;
function kc3U(t, n, ...a) { const q = kc3UV[n] || (kc3UV[n] = { t, a, v: 0 }); q.t = t; q.a = t === '3fv' || t === '4fv' || t === '1fv' ? [Array.from(a[0])] : t === 'M' ? [new Float32Array(a[0])] : a; q.v = ++kc3Tick; }
function kc3Use(mat) {
  const gl = KC3.gl, P = KC3.V[mat]; if (KC3.cur !== P) { gl.useProgram(P.p); KC3.cur = P; }
  for (const n in P.u) { const q = kc3UV[n]; if (!q || P.s[n] === q.v) continue; P.s[n] = q.v; const l = P.u[n], a = q.a; if (q.t === 'M') gl.uniformMatrix4fv(l, false, a[0]); else if (q.t === '1f') gl.uniform1f(l, a[0]); else if (q.t === '1i') gl.uniform1i(l, a[0]); else if (q.t === '3f') gl.uniform3f(l, a[0], a[1], a[2]); else if (q.t === '4f') gl.uniform4f(l, a[0], a[1], a[2], a[3]); else if (q.t === '3fv') gl.uniform3fv(l, a[0]); else if (q.t === '1fv') gl.uniform1fv(l, a[0]); else gl.uniform4fv(l, a[0]); }
}
function kc3Mesh(gl, name, P, N, A, I) { // plain numbers: points, facings, [open air, kind], triangles
  const n = P.length / 3, b = new Float32Array(n * 7); for (let i = 0; i < n; i++) { const o = kc3Oct(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); b.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], o[0], o[1], A ? A[i * 2] : 1, A ? A[i * 2 + 1] : 0], i * 7); }
  const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); return (KC3.M[name] = { v, n: I.length, lo: [0, 0, 0], hi: [1, 1, 1] });
}
// a shape turned on a lathe: pairs of (along the axis, radius); round z, or round y
function kc3Lathe(gl, name, prof, seg, yUp, smoothing) {
  const m = prof.length / 2, P = [], N = [], I = []; for (let i = 0; i < m; i++) for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * TAU, c = Math.cos(a), s = Math.sin(a), z = prof[i * 2], r = prof[i * 2 + 1], i0 = Math.max(0, i - 1), i1 = Math.min(m - 1, i + 1); let dz = prof[i1 * 2] - prof[i0 * 2], dr = prof[i1 * 2 + 1] - prof[i0 * 2 + 1]; const l = Math.hypot(dz, dr) || 1; dz /= l; dr /= l;
    if (yUp) { P.push(c * r, z, s * r); N.push(c * dz, -dr, s * dz); } else { P.push(c * r, s * r, z); N.push(c * dz, s * dz, -dr); } }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } void smoothing; return kc3Mesh(gl, name, P, N, null, I);
}
function kc3Unpack(gl, raw) {
  KC_MESH.head.forEach(([name, n, ni, off, bb]) => {
    let o = off; const v = new ArrayBuffer(n * 12), u16 = new Uint16Array(v), i8 = new Int8Array(v), u8 = new Uint8Array(v), un = (e) => (e & 1 ? -((e + 1) >> 1) : e >> 1);
    const r16 = (cnt, put) => { let p = 0; for (let i = 0; i < cnt; i++) { p = (p + un(raw[o + i] | raw[o + cnt + i] << 8)) & 65535; put(i, p); } o += cnt * 2; }, r8 = (put) => { let p = 0; for (let i = 0; i < n; i++) { p = (p + un(raw[o + i])) & 255; put(i, p); } o += n; };
    for (let k = 0; k < 3; k++) r16(n, (i, q) => { u16[i * 6 + k] = Math.round(q / 16383 * 65535); }); r8((i, q) => { i8[i * 12 + 6] = q > 127 ? q - 256 : q; }); r8((i, q) => { i8[i * 12 + 7] = q > 127 ? q - 256 : q; }); r8((i, q) => { u8[i * 12 + 8] = q; }); r8((i, q) => { u8[i * 12 + 9] = q; });
    const ix = new Uint16Array(ni); r16(ni, (i, q) => { ix[i] = q; }); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 12, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); KC3.M[name] = { v: va, n: ni, lo: bb.slice(0, 3), hi: bb.slice(3) };
  });
}
async function kc3Init() {
  if (KC3.state) return; KC3.state = 1;
  try {
    if (typeof DecompressionStream === 'undefined' || typeof KC_MESH === 'undefined') throw new Error('no unpacker');
    const cv = document.createElement('canvas'); cv.width = cv.height = 16; const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no WebGL 2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half-float pictures'); gl.getExtension('OES_texture_float_linear');
    KC3.cv = cv; KC3.gl = gl; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); KC3.state = -1; KC3.gl = null; KC3.M = {}; KC3.P = {}; KC3.W = 0; }); cv.addEventListener('webglcontextrestored', () => { KC3.state = 0; kc3Init(); });
    const b64 = atob(KC_MESH.data), z = new Uint8Array(b64.length); for (let i = 0; i < z.length; i++) z[i] = b64.charCodeAt(i);
    const raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); if (raw.length !== KC_MESH.size) throw new Error('models damaged');
    const nap = () => new Promise((r) => setTimeout(r, 30)); await nap(); kc3Unpack(gl, raw); await nap();
    KC3.V = {}; for (const m of Object.values(KC3_MAT)) { const d = (q) => q.replace('precision highp int;', 'precision highp int;\n#define uMat ' + m); const P = kc3Prog(gl, d(KC3_VS), d(KC3_FS)); P.s = {}; gl.useProgram(P.p); [['uTexA', 1], ['uTexB', 2], ['uNz', 6], ['uWo', 7]].forEach(([n, k]) => { if (P.u[n]) gl.uniform1i(P.u[n], k); }); KC3.V[m] = P; await nap(); }
    { // the ready-made roughness: 64 dots a side, repeating
      const N = 64, C = 16, rnd = makeRng(4711), lat = new Float32Array(C * C * C); for (let i = 0; i < lat.length; i++) lat[i] = rnd.f(); const L = (x, y, z) => lat[((z & 15) * C + (y & 15)) * C + (x & 15)], v = new Float32Array(N * N * N), sm = [0, 1, 2, 3].map((k) => { const f = k / 4; return f * f * (3 - 2 * f); });
      for (let z = 0; z < N; z++) { const kz = z >> 2, fz = sm[z & 3]; for (let y = 0; y < N; y++) { const ky = y >> 2, fy = sm[y & 3]; for (let x = 0; x < N; x++) { const kx = x >> 2, fx = sm[x & 3], q = (a, b) => lerp(L(kx, a, b), L(kx + 1, a, b), fx); v[(z * N + y) * N + x] = lerp(lerp(q(ky, kz), q(ky + 1, kz), fy), lerp(q(ky, kz + 1), q(ky + 1, kz + 1), fy), fz); } } }
      const d = new Uint8Array(N * N * N * 4), at = (x, y, z) => v[((z & 63) * N + (y & 63)) * N + (x & 63)]; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = ((z * N + y) * N + x) * 4, g = (a, b) => clamp(((a - b) * 2) / 4 + 0.5, 0, 1) * 255; d[o] = g(at(x + 1, y, z), at(x - 1, y, z)); d[o + 1] = g(at(x, y + 1, z), at(x, y - 1, z)); d[o + 2] = g(at(x, y, z + 1), at(x, y, z - 1)); d[o + 3] = at(x, y, z) * 255; }
      const T3 = (fmt, f2, n, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, fmt, n, n, n, 0, f2, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.generateMipmap(gl.TEXTURE_3D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); return t; }; KC3.tNz = T3(gl.RGBA8, gl.RGBA, N, d); await nap();
      // the lung's little cells: how near the nearest seed is, and how much nearer than the next
      const W = 48, S = 8, sd = []; for (let i = 0; i < S * S * S; i++) sd.push(rnd.f(), rnd.f(), rnd.f()); const w = new Uint8Array(W * W * W * 2); for (let z = 0; z < W; z++) { const pz = z / 6, cz = pz | 0; for (let y = 0; y < W; y++) { const py = y / 6, cy = py | 0; for (let x = 0; x < W; x++) { const px = x / 6, cx = px | 0; let a = 9, b = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((((cz + k) & 7) * S + ((cy + j) & 7)) * S + ((cx + i) & 7)) * 3, dx = cx + i + sd[q] - px, dy = cy + j + sd[q + 1] - py, dz = cz + k + sd[q + 2] - pz, e = dx * dx + dy * dy + dz * dz; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const o = ((z * W + y) * W + x) * 2; w[o] = Math.min(1, Math.sqrt(a)) * 255; w[o + 1] = Math.min(1, Math.sqrt(b) - Math.sqrt(a)) * 255; } } if (z % 12 === 11) await nap(); } KC3.tWo = T3(gl.RG8, gl.RG, W, w); }
    await nap(); KC3.P.bg = kc3Prog(gl, KC3_FV, KC3_BGF); KC3.P.part = kc3Prog(gl, KC3_PV, KC3_PF); gl.useProgram(KC3.P.part.p); gl.uniform1i(KC3.P.part.u.uNz, 6); await nap(); KC3.P.dof = kc3Prog(gl, KC3_FV, KC3_DOF); KC3.P.blur = kc3Prog(gl, KC3_FV, KC3_BLR); KC3.P.fin = kc3Prog(gl, KC3_FV, KC3_FIN);
    // simple shapes
    const sph = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI; sph.push(-Math.cos(a), Math.sin(a)); } kc3Lathe(gl, 'ball', sph, 40, true); kc3Lathe(gl, 'rod', [0, 1, 0.25, 1, 0.5, 1, 0.75, 1, 1, 1], 24, true);
    kc3Lathe(gl, 'fedora', [0.012, 0.0, 0.012, 0.168, 0.004, 0.25, 0.018, 0.305, 0.024, 0.306, 0.012, 0.25, 0.022, 0.172, 0.10, 0.166, 0.165, 0.150, 0.186, 0.118, 0.176, 0.06, 0.170, 0.0], 40, true); kc3Lathe(gl, 'band', [0.022, 0.175, 0.026, 0.177, 0.062, 0.174, 0.066, 0.170], 40, true);
    kc3Lathe(gl, 'tophat', [0.0, 0.0, 0.0, 0.25, 0.012, 0.262, 0.018, 0.25, 0.016, 0.156, 0.15, 0.148, 0.30, 0.158, 0.312, 0.15, 0.312, 0.0], 40, true); kc3Lathe(gl, 'sun', [0.0, 0.0, 0.0, 0.17, -0.02, 0.36, -0.012, 0.385, 0.0, 0.30, 0.02, 0.172, 0.09, 0.155, 0.14, 0.10, 0.155, 0.0], 40, true);
    const dome = [0, 0.0, 0, 1.0]; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; dome.push(Math.sin(a), Math.cos(a)); } kc3Lathe(gl, 'dome', dome, 36, true); kc3Lathe(gl, 'peaked', [0.0, 0.0, 0.0, 0.172, 0.05, 0.174, 0.09, 0.212, 0.105, 0.212, 0.125, 0.16, 0.13, 0.0], 36, true); kc3Lathe(gl, 'skirt', [0, 0.42, 0.3, 0.62, 0.7, 0.86, 1, 1], 32, true);
    // the round: the same outline as the drawn one, with many more rings
    const rp = [0, 0.0, 0, 0.74, 0.012, 0.80]; { const rad = (u) => { for (let i = 0; i < kcProf.length - 2; i += 2) if (u <= kcProf[i + 2]) { const k = (u - kcProf[i]) / (kcProf[i + 2] - kcProf[i]); return lerp(kcProf[i + 1], kcProf[i + 3], k); } return 0.03; }; for (let i = 1; i <= 52; i++) { const u = 0.012 + 0.988 * (i / 52); let r; if (u > 0.52) { const k = (u - 0.52) / 0.48; r = Math.sqrt(Math.max(0, 1 - Math.pow(k, 2.15))) * 0.985; } else if (u < 0.12) r = lerp(0.80, 1, smooth(u / 0.12)); else r = rad(u); rp.push(u, Math.max(0.002, r)); } } kc3Lathe(gl, 'round', rp, 72, false);
    { const P = [], N = [], I = []; const f = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]; f.forEach((n, i) => { const u = [n[1], n[2], n[0]], w = [n[2], n[0], n[1]]; for (let k = 0; k < 4; k++) { const a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1; for (let j = 0; j < 3; j++) P.push(n[j] + u[j] * a + w[j] * b); N.push(...n); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }); kc3Mesh(gl, 'box', P, N, null, I); }
    const grid = (name, nx, ny) => { const P = [], N = [], I = []; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { P.push(x / nx, y / ny, 0); N.push(0, 0, 1); } for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } kc3Mesh(gl, name, P, N, null, I); }; grid('sheet', 420, 110); grid('trench', 90, 44);
    // the full-screen triangle and the cards
    KC3.fs = gl.createVertexArray(); gl.bindVertexArray(KC3.fs); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    KC3.pv = gl.createVertexArray(); gl.bindVertexArray(KC3.pv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    KC3.pd = new Float32Array(2600 * 12); KC3.pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, KC3.pb); gl.bufferData(gl.ARRAY_BUFFER, KC3.pd.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(4 + i, 1); } gl.bindVertexArray(null);
    const tex = (mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return t; };
    KC3.tLive = tex(false); KC3.tPano = tex(true); KC3.tPano0 = tex(true); KC3.tGun = tex(true); KC3.tGunH = tex(false); if (gl.getError()) throw new Error('graphics error'); KC3.state = 2; await nap(); kc3Warm(); while (gl.getError()) { /* a warm-up complaint does not matter */ }
  } catch (e) { KC3.state = -1; KC3.err = String(e && e.message || e); if (window.console && console.warn) console.warn('3D kill camera off:', KC3.err); }
}
// The first time a phone draws with a new set of rules it stops to prepare them. Do that now, on a
// thumbnail nobody sees, so the first kill does not stutter.
function kc3Warm() {
  const gl = KC3.gl; if (KC3.warm || !gl) return; KC3.warm = 1; kc3Size(64, 32); gl.bindFramebuffer(gl.FRAMEBUFFER, KC3.ms); gl.viewport(0, 0, 64, 32); gl.enable(gl.DEPTH_TEST);
  const modes = [() => gl.disable(gl.BLEND), () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }, () => { gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MIN); }, () => { gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); }]; const need = { 10: [2, 3], 17: [1], 15: [0, 3], 22: [1, 3] }; for (const k in KC3.V) { gl.useProgram(KC3.V[k].p); const n = k < 9 || k > 15 && k < 18 ? 'skull' : 'ball', m = KC3.M[n]; gl.bindVertexArray(m.v); (need[k] || (k < 9 ? [0, 3] : [0])).forEach((q) => { gl.blendEquation(gl.FUNC_ADD); gl.colorMask(true, true, true, true); if (q === 2) modes[1](); modes[q](); gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0); }); } gl.blendEquation(gl.FUNC_ADD); gl.colorMask(true, true, true, true);
  gl.useProgram(KC3.P.part.p); gl.bindVertexArray(KC3.pv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); modes[1](); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); gl.disable(gl.BLEND); gl.bindVertexArray(KC3.fs); gl.useProgram(KC3.P.bg.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.DEPTH_TEST);
  [['dof', KC3.dof], ['blur', KC3.b[0]], ['fin', null]].forEach(([n, d]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.useProgram(KC3.P[n].p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, KC3.tLive); gl.drawArrays(gl.TRIANGLES, 0, 3); }); gl.bindVertexArray(null); gl.flush();
}
const kc3Ready = () => KC3.state === 2 && KC3.gl && !KC3.gl.isContextLost();
if (typeof window !== 'undefined') window.addEventListener('load', () => { setTimeout(kc3Init, 900); setInterval(() => { // the rifle's solid is made ahead of the shot, while the player is still looking round
  const G = CB.Game; if (kc3Ready() && G && G.sim && G.state === 'mission' && !G.cine && G.sim.t > 0.6 && !KC3.gunBusy) { KC3.gunBusy = 1; try { const g = G.sim.gunId || G.gunId || (G.launch && G.launch.gun); if (g) kc3Gun({ o: { gunId: g, cfg: G.cfg } }); if (G.view && G.view.ctx && !(KC3.pano0 && KC3.pano0.sim === G.sim)) { const e = G.sim.eye0, F = { O: [0, 0, 0], o: { sim: G.sim, actor: null } }; { const q = Math.max(1, Math.min(2, window.devicePixelRatio || 1)); KC3.res = 1; KC3.slow = 0; kc3Size(Math.round(G.view.W * q), Math.round(G.view.H * q)); } const pn0 = kc3Pano(F, G.view, e.x, e.y, e.z, 14, false, KC3.tPano0); KC3.pano0 = { sim: G.sim, pano: pn0 }; } } catch (e) { /* made at the shot instead */ } KC3.gunBusy = 0; } }, 1200); });
CB.KC3 = KC3; KC3.init = kc3Init;

// ---- pictures drawn into ------------------------------------------------------------------------
function kc3Size(W, H) {
  const gl = KC3.gl; if (KC3.W === W && KC3.H === H) return; KC3.W = W; KC3.H = H; KC3.cv.width = W; KC3.cv.height = H; (KC3.junk || []).forEach((f) => f()); KC3.junk = [];
  const T = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); KC3.junk.push(() => { gl.deleteTexture(t); gl.deleteFramebuffer(f); }); return { t, f, w, h }; };
  const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), f = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH24_STENCIL8, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, d); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('kc3: picture format refused'); KC3.junk.push(() => { gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); gl.deleteFramebuffer(f); });
  KC3.ms = f; const h = (x, k) => Math.max(2, Math.round(x / k)); KC3.col = T(W, H); KC3.dof = T(h(W, 2), h(H, 2)); KC3.b = [T(h(W, 4), h(H, 4)), T(h(W, 8), h(H, 8)), T(h(W, 16), h(H, 16)), T(h(W, 32), h(H, 32))]; KC3.bu = [T(h(W, 4), h(H, 4)), T(h(W, 8), h(H, 8)), T(h(W, 16), h(H, 16))];
}
const kc3Lum = (a) => a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1;
const kc3Lin = (hex) => { const n = typeof hex === 'string' && hex[0] === '#' ? hex : '#808890', f = n.length === 4 ? n.slice(1).split('').map((c) => c + c) : [n.slice(1, 3), n.slice(3, 5), n.slice(5, 7)]; return f.map((c) => Math.pow((parseInt(c, 16) || 0) / 255, 2.2)); };
function kc3Upload(t, cv, mip) { const gl = KC3.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); if (mip) gl.generateMipmap(gl.TEXTURE_2D); }

// The place all round, as one wide picture taken straight down range from (x, y, z) in film space.
// Beyond its edges it is mirrored: from the side the scene is only ever seen far out of focus.
function kc3Pano(K, V, x, y, z, near, hide, to) {
  const big = !to, Wp = big ? 1920 : 1280, Hp = big ? 1140 : 760, f = Wp / 2 / Math.tan(0.84), kn = big ? 'pcv1' : 'pcv'; let cv = KC3[kn]; if (!cv) { cv = KC3[kn] = document.createElement('canvas'); cv.width = Wp; cv.height = Hp; }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; const pal = kcPal(K.o); g.fillStyle = pal.skyBot; g.fillRect(0, 0, Wp, Hp);
  const O = K.O, sim = K.o.sim, a = K.o.actor, keepCtx = V.ctx, keepDpr = V.dpr, fx = V.fx, kh = a ? a.hidden : false, sh = 0.1; K.panoSh = sh; V.fx = [];
  const cam = { cx: Wp / 2, cy: Hp * (0.5 - sh), hw: Wp / 2, hh: Hp * (0.5 + sh), ex: x + O[0], ey: y + O[1], ez: z + O[2], ax: 0, ay: 0, ppm: f / 1000 };
  try { V.ctx = g; V.dpr = 1; if (hide && a) a.hidden = true; V.drawWorld(sim, cam, 0, 0, { near }); } catch (e) { /* the sky colour stays */ } finally { V.ctx = keepCtx; V.dpr = keepDpr; V.fx = fx; if (hide && a) a.hidden = kh; }
  kc3Upload(to || KC3.tPano, cv, true); return { A: 0.84, ty: Hp / 2 / f, sh: -sh };
}
// How bright that picture is on the whole (a snowfield or a lit carriage would drown the X-ray: it is held down by this much).
function kc3PanoLum() { try { const s = document.createElement('canvas'); s.width = 16; s.height = 9; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(KC3.pcv1 || KC3.pcv, 0, 0, 16, 9); const d = g.getImageData(0, 0, 16, 9).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += Math.pow((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, 2.2); return t / 144; } catch (e) { return 0.1; } }
// The player's rifle as a solid: draw it once with its finish on, then swell the outline up so that
// thin things (the barrel, the scope) come out round and wide things (the stock) come out full.
function kc3Gun(K) {
  const o = K.o, key = o.gunId + JSON.stringify(o.cfg || {}); let G; try { G = gunShapes(o.gunId, o.cfg); } catch (e) { return null; } const tri = o.cfg && o.cfg.support === 'sp_tripod', top = -15, bot = tri ? 28 : 17, span = G.x1 - G.x0, w = span / 0.96, h = (bot - top) / 0.96, x0 = (G.x0 + G.x1) / 2 - w / 2, y0 = (top + bot) / 2 - h / 2;
  const R = { x0, y0, w, h, x1: G.x1, gx0: G.x0, art: G.art || {}, hz: 3.0 }; if (KC3.gunKey === key) { R.tube = KC3.gunTube; return R; }
  const Wt = 2048, Ht = Math.round(Wt * h / w), cv = document.createElement('canvas'); cv.width = Wt; cv.height = Ht; const g = cv.getContext('2d'); drawGun(g, o.gunId, o.cfg, Wt / 2, Ht / 2, Wt, Ht, { time: 1.2, shadow: false }); kc3Upload(KC3.tGun, cv, true);
  const nx = 1024, ny = Math.max(8, Math.round(nx * h / w)), c2 = document.createElement('canvas'); c2.width = nx; c2.height = ny; const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.imageSmoothingQuality = 'high'; g2.drawImage(cv, 0, 0, nx, ny); const d = g2.getImageData(0, 0, nx, ny).data, u = new Float32Array(nx * ny), m = new Uint8Array(nx * ny); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  // from the muzzle back, for as long as the rifle is one plain bar, it is a true round tube
  { const run = (x) => { let a = -1, b = -1, n = 0; for (let y = 0; y < ny; y++) { const i = y * nx + x, v = d[i * 4 + 3] / 255; if (v > 0.5) { if (a < 0) { a = y - (y ? d[(i - nx) * 4 + 3] / 255 : 0); n++; } b = y + 1 + (y < ny - 1 && d[(i + nx) * 4 + 3] < 128 ? d[(i + nx) * 4 + 3] / 255 : 0); } else if (a >= 0 && b < y - 1 && v > 0.5) n++; } let gaps = 0, inn = false; for (let y = 0; y < ny; y++) { const o2 = m[y * nx + x]; if (o2 && !inn) { gaps++; inn = true; } else if (!o2) inn = false; } return a < 0 ? null : [a, b, gaps]; }; const L = []; let x = nx - 1; while (x > 0 && !run(x)) x--; const px = w / nx; for (; x > nx * 0.3; x -= 2) { const q = run(x); if (!q || q[2] !== 1 || (q[1] - q[0]) * px > 6.2) break; if (L.length > 12 && x < nx * 0.86) { let lo = 1e9; for (let j = Math.max(0, L.length - 9); j < L.length; j++) lo = Math.min(lo, L[j][2]); if ((q[1] - q[0]) / 2 > lo * 1.3) break; } /* (the fore-end is not part of the barrel) */ L.push([x + 0.5, (q[0] + q[1]) / 2, (q[1] - q[0]) / 2]); }
    if (L.length > 12) { L.pop(); L.pop(); const N0 = L.length, sm = L.map((q, i) => { let c = 0, r2 = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(N0 - 1, i + 2); j++) if (Math.abs(L[j][2] - q[2]) < 1.2) { c += L[j][1]; r2 += L[j][2]; n++; } return [q[0], c / n, r2 / n]; }), P = [], N = [], I = [], sg = 28; sm.unshift([sm[0][0] + 0.2, sm[0][1], 0.02]); sm.forEach((q, i) => { const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)], sl = -(b[2] - a[2]) / Math.max(1, Math.abs(b[0] - a[0])); for (let j = 0; j <= sg; j++) { const t = (j / sg) * TAU; P.push(q[0] * px, -(q[1] - Math.cos(t) * q[2] * 0.995) * px, Math.sin(t) * q[2] * px); const nl = Math.hypot(1, sl); if (i === 0) N.push(1, 0, 0); else N.push(-sl * -1 / nl * 0 + (i < 2 ? 0.3 : clamp(sl, -1, 1) * -0.6), Math.cos(t), Math.sin(t)); } }); for (let i = 0; i < sm.length - 1; i++) for (let j = 0; j < sg; j++) { const a = i * (sg + 1) + j, b = a + sg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } kc3Mesh(KC3.gl, 'barrel', P, N, null, I); R.tube = KC3.gunTube = sm[sm.length - 1][0] * px; } else R.tube = KC3.gunTube = 0; }
  // (the height is the root of a bubble blown inside the outline: for a bar that is exactly half a circle)
  const st = w / nx, b2 = 2 * st * st; for (let it = 0; it < 110; it++) { const om = it < 6 ? 1.3 : it < 90 ? 1.91 : 1.5; for (let q = 0; q < 2; q++) for (let y = 1; y < ny - 1; y++) for (let x = 1 + ((y + q) & 1); x < nx - 1; x += 2) { const i = y * nx + x; if (m[i]) u[i] += om * ((u[i - 1] + u[i + 1] + u[i - nx] + u[i + nx] + b2) * 0.25 - u[i]); } }
  let hd = new Float32Array(nx * ny); for (let i = 0; i < u.length; i++) hd[i] = 1 - Math.exp(-Math.sqrt(Math.max(0, u[i])) / R.hz);
  // a few soft passes take the steps out of it
  for (let ps = 0; ps < 6; ps++) { const s = hd.slice(); for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = y * nx + x; hd[i] = (s[i] * 4 + s[i - 1] + s[i + 1] + s[i - nx] + s[i + nx]) / 8; } }
  const gl = KC3.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, KC3.tGunH); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nx, ny, 0, gl.RED, gl.FLOAT, hd); KC3.gunKey = key; return R;
}

// ---- the camera ---------------------------------------------------------------------------------
// (kcDirect, src/21c_kcdirect.js, still moves the camera from the arc on; these two are what it asks)
// How much of the body to show on a body shot: from above the head down past the hit, worked out once from the pose it is hit in.
function kc3Fit(K) {
  if (K.fit3 && K.fit3.pl === K.plan) return K.fit3; const F = K.fig, H = K.plan.H, top = (F && F.P.head ? F.P.head[1] + F.hr + 0.05 : H[1] + 0.6) - H[1], low = -0.36;
  const size = clamp((top - low) / 2 / 0.79, 0.53, 0.72); return (K.fit3 = { pl: K.plan, size, up: clamp(top - size * 0.79, -0.05, 0.34) });
}
function kc3Orbit(K, V, o) { // the one view of the hit: from the side, drifting in, then easing back for the fall
  const pl = K.plan, d = K.dir, H = pl.H, head = pl.part === 'head', t = Math.max(0, K.T - K.Tc), hold = K.holdT0 !== null ? K.T - K.holdT0 : 0, W = V.W, Hh = V.H, sd = 0.5 * Math.min(W, Hh), ex = K.dmg.skin1 !== undefined || K.dmg.skin0 !== undefined && !K.exit ? smooth((K.T - (K.exitT || K.stopT || K.T)) / 1.1) : 0;
  const pull = 0.10 * smooth(hold / 1.6), fit = head ? null : kc3Fit(K), size = (head ? 0.39 : fit.size) * (1 - (head ? 0.13 : 0.08) * smooth(t / 3.6)) * (1 + (head ? 1.5 : 0.9) * pull), s = lerp(lerp(-0.13, 0, smooth(t / 1.3)), 0.07, ex);
  o.fx = H[0] + d[0] * s; o.fy = H[1] + d[1] * s + (head ? 0.012 : fit.up); o.fz = H[2] + d[2] * s;
  if (K.follow && K.follow0) { const k = 1; o.fx += (K.follow[0] - K.follow0[0]) * k; o.fy += (K.follow[1] - K.follow0[1]) * k; o.fz += (K.follow[2] - K.follow0[2]) * k; }
  o.phi = K.side * (72 + 9 * smooth(t / 4.5)) * kcDeg; o.el = (5 + 2.5 * smooth(t / 4) + 5 * pull) * kcDeg; o.f = 1.2 * Math.max(W, Hh); o.R = (o.f * size) / sd; o.ax = 0.5; o.ay = 0.5; return o;
}
function kc3Arc(K, V, P) {
  const sw = K.sw, u = clamp((K.T - K.Tb) / K.tn.swing, 0, 1), e = u * u * u * (u * (u * 6 - 15) + 10), v0 = Math.min(kcSwingV0(K), (0.8 * Math.max(0.5, K.zS - K.zA)) / K.Tf), go = v0 * K.tn.swing * u * Math.pow(1 - u, 3), d = K.dir, b = kc3Orbit(K, V, kcO2), o = kcO1; let dp = b.phi - sw.phi0;
  o.fx = lerp(sw.H[0], b.fx, e) + d[0] * go; o.fy = lerp(sw.H[1], b.fy, e) + d[1] * go; o.fz = lerp(sw.H[2], b.fz, e) + d[2] * go; /* (it arrives with the chase's speed and lets it die away) */ o.phi = sw.phi0 + dp * e; o.el = lerp(sw.el0, b.el, e); o.f = lerp(sw.f, b.f, e); o.R = Math.exp(lerp(Math.log(sw.R0), Math.log(b.R), e)); o.ax = 0.5; o.ay = 0.5; kcPoseFromOrbit(K, o, P);
  const w = smooth(u / 0.4); P.yaw *= w; P.pitch *= w; P.ax = lerp(sw.phx / V.W, 0.5, w); P.ay = lerp(sw.phy / V.H, 0.5, w); return P;
}
// The rifle's own places in film space: k metres to a rifle unit (about 9 mm).
const KC3_GU = 0.009;
function kc3GunAt(K, G, u, v, w, out) { const p0 = K.path[0], O = K.O, by = G.art.type === 'rail' ? -4.6 : -3.4, rc = K.recoil || 0; const du = (u - (G.x1 - 1)) * KC3_GU, dv = -(v - by) * KC3_GU, pt = rc * 0.010; out[0] = p0[1] - O[0] + w * KC3_GU; out[1] = p0[2] - O[1] + dv + (du + 0.7) * pt; out[2] = p0[3] - O[2] + du - rc * 0.016; return out; }
function kc3RifleCam(K, V, G, c) {
  const PRE = K.tn.pre || 0, T = K.T - PRE, W = V.W, H = V.H, big = Math.max(W, H), kind = K.rfKind, tr = kcGrip[kind].tr, A = kc3GunAt(K, G, tr[0] + lerp(7, 2.5, smooth(K.T / Math.max(0.01, PRE))), tr[1] - lerp(4.2, 2.6, smooth(K.T / Math.max(0.01, PRE))), 0, [0, 0, 0]), M = kc3GunAt(K, G, G.x1 - 1, G.art.type === 'rail' ? -4.6 : -3.4, 0, [0, 0, 0]); A[2] += (K.recoil || 0) * 0.012;
  const tip = K.tip0 || 0, B = [M[0], M[1], M[2] + Math.max(0.015, tip * 0.62)]; // what is looked at: the trigger, the muzzle, then the round itself
  const a = PRE ? smooth((T - 0.02) / 0.42) : 1, fallIn = Math.min(0.78, K.tn.beat * 0.66), sq = smooth(K.T / Math.max(0.01, PRE));
  // from: [round the subject from dead abeam toward the front, up, how far off, lens]
  const p1 = [lerp(37, 28, sq), lerp(-1, 3, sq), lerp(0.60, 0.44, sq), 1.1], p2 = [lerp(30, 6, smooth((T - 0.25) / 0.6)), 7, lerp(0.36, 0.44, smooth((T - 0.2) / 0.8)), 1.05]; const m = p1.map((x, i) => lerp(x, p2[i], a)), F = [lerp(A[0], B[0], a), lerp(A[1], B[1], a), lerp(A[2], B[2], a)], th = m[0] * kcDeg, el = m[1] * kcDeg;
  const sh = T > 0 ? Math.exp(-T * 7) * 0.006 * K.gk : 0; c.x = F[0] + Math.cos(th) * Math.cos(el) * m[2] + (kcHash(K.T * 71) - 0.5) * sh; c.y = F[1] + Math.sin(el) * m[2] + (kcHash(K.T * 53) - 0.5) * sh; c.z = F[2] + Math.sin(th) * Math.cos(el) * m[2]; c.f = big * m[3]; kcLook(c, F[0], F[1], F[2]); c.px = W * 0.5; c.py = H * 0.5; let foc = m[2];
  // the last part: fall in behind the round and go with it
  const w = smooth((T - (K.tn.beat - fallIn)) / fallIn); if (w > 0) { const q = kc3ChaseCam(K, V, 0, K.camB || (K.camB = kcCamAim({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, f: 600, px: 0, py: 0 }))); const rx = M[0], ry = M[1], rz = M[2] + tip; 
    const v0 = [c.x - rx, c.y - ry, c.z - rz], v1 = [q.x - rx, q.y - ry, q.z - rz], a0 = Math.atan2(v0[0], v0[2]), a1x = Math.atan2(v1[0], v1[2]); let da = a1x - a0; if (da < 0) da += TAU; if (da > Math.PI * 1.35) da -= TAU; const an = a0 + da * w, r = Math.exp(lerp(Math.log(Math.hypot(v0[0], v0[2])), Math.log(Math.hypot(v1[0], v1[2])), w)); c.x = rx + Math.sin(an) * r; c.z = rz + Math.cos(an) * r; c.y = ry + lerp(v0[1], v1[1], w); c.f = lerp(c.f, q.f, w); const wl = smooth(w / 0.7), lk = kcLook(Object.assign({}, c), lerp(F[0], rx, wl), lerp(F[1], ry, wl), lerp(F[2], rz - 0.03, wl)), wy = lerp(lk.yaw < -Math.PI ? lk.yaw + TAU : lk.yaw, 0, w * w * w); c.yaw = lerp(lk.yaw, wy, 1); c.pitch = lerp(lk.pitch, 0, w * w * w); c.px = lerp(W * 0.5, q.px, w * w * w); c.py = lerp(H * 0.5, q.py, w * w * w); foc = r; }
  kcCamAim(c); K.foc3 = foc; return c;
}
// The chase: kcFlightCam's camera in film space (at u = 0 for the rifle to hand over to)
function kc3ChaseCam(K, V, u, c) {
  const keepCam = K.cam, keepBp = K.bp, keepFu = K.fu, sp = K.speedK; K.cam = K.camW || (K.camW = kcCamAim({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, f: 600, px: 0, py: 0 }));
  if (u === 0) { const p0 = K.path[0]; K.bp = [p0[1], p0[2], p0[3] + (K.tip0 || 0), p0[0]]; K.fu = 0; K.speedK = 0; } try { kcFlightCam(K, V); } finally { const k = K.cam; K.cam = keepCam; K.bp = keepBp; K.fu = keepFu; K.speedK = sp; const O = K.O; c.x = k.x - O[0]; c.y = k.y - O[1]; c.z = k.z - O[2]; c.yaw = 0; c.pitch = 0; c.f = k.f; c.px = k.px; c.py = k.py; kcCamAim(c); } return c;
}

// Called by the film's clock every step (src/21_killcam.js): what the camera follows, and the loose hat.
function kc3Step(K, dt) {
  if (!K.plan) return; const fig = kcBuildFig(K), P = fig.P, hd = K.plan.part === 'head' && P.head, fx = hd ? P.head[0] : (P.hip[0] + P.neck[0]) / 2, fy = hd ? Math.max(0.3, P.head[1]) : Math.max(0.35, (P.hip[1] + P.neck[1]) / 2), fz = hd ? P.head[2] : (P.hip[2] + P.neck[2]) / 2;
  if (!K.follow || !K.folV) { K.follow = [fx, fy, fz]; K.follow0 = [fx, fy, fz]; K.folV = [0, 0, 0]; } else { const w = 3.6, to = [fx, fy, fz]; for (let i = 0; i < 3; i++) { K.folV[i] += (w * w * (to[i] - K.follow[i]) - 2 * w * K.folV[i]) * dt; K.follow[i] += K.folV[i] * dt; } } // (like a heavy camera on an arm: it never starts or stops with a jerk, least of all as the round lands)
  const pl = K.plan;
  // when each bit of the path was passed (the hollow opens, rings and falls in from then)
  if (!K.age3) K.age3 = new Float32Array(24).fill(-1), K.ageT = new Float32Array(24).fill(-1); for (let i = 0; i < 24; i++) { const s = lerp(pl.sIn, pl.sOut, i / 23); if (K.hitT !== null && K.ageT[i] < 0 && K.s >= s - K.len * 0.35) K.ageT[i] = K.ct; K.age3[i] = K.ageT[i] < 0 ? -1 : K.ct - K.ageT[i]; }
  if (K.hat3 && K.hat3.t >= 0) K.hat3.t += Math.max(K.simDt, dt * 0.16);
}

// ---- drawing -------------------------------------------------------------------------------------
const kc3VP = new Float32Array(16), kc3Mm = new Float32Array(16);
function kc3SetVP(c, W, H) { const n = 0.012, f = 4000, A = (f + n) / (f - n), B = (-2 * f * n) / (f - n), sx = (2 * c.f) / W, sy = (2 * c.f) / H, ox = (2 * c.px) / W - 1, oy = 1 - (2 * c.py) / H, R = [c.rx, 0, c.rz], U = [c.ux, c.uy, c.uz], F = [c.fx, c.fy, c.fz]; for (let i = 0; i < 3; i++) { kc3VP[i * 4] = sx * R[i] + ox * F[i]; kc3VP[i * 4 + 1] = sy * U[i] + oy * F[i]; kc3VP[i * 4 + 2] = A * F[i]; kc3VP[i * 4 + 3] = F[i]; } kc3VP[12] = 0; kc3VP[13] = 0; kc3VP[14] = B; kc3VP[15] = 0; }
function kc3Draw(K, V, ctx, dt) {
  const gl = KC3.gl, o = K.o, W = V.W, H = V.H, T = K.T, h = o.hit, pal = kcPal(o), tn = K.tn, c = K.cam; if (gl.isContextLost()) throw new Error('graphics lost');
  { // sharp first. Only a long run of slow frames may take a fifth off, never more, and the next film starts sharp again
    const q = Math.max(1, Math.min(2, window.devicePixelRatio || 1)) * KC3.res; kc3Size(Math.round(W * q), Math.round(H * q)); if (K.stage !== 1) { if (dt > 0.030) KC3.slow += dt; else KC3.slow = Math.max(0, KC3.slow - dt); if (KC3.slow > 1.6 && KC3.res === 1 && !CB.debugSteady) { KC3.res = 0.8; KC3.slow = 0; } } }
  if (!K.O) K.O = [isFinite(h.ax) ? h.ax : h.x, isFinite(h.ay) ? h.ay : h.y - 1, h.z];
  // ---- where the camera is, and the picture behind everything
  let G = null, mode = 1, blur = 0, xr = 0, coc = 1, foc = 1, ap = 1, live = false; const PRE = tn.pre || 0, Tr = T - PRE, p0 = K.path[0], O = K.O, near3 = K.stage === 1 && !(o.actor && (o.actor.inVeh || o.actor.behind || o.actor.hidden)) && !(K.covers || []).length;
  if (K.stage === 0) {
    G = kc3Gun(K); if (!K.rfKind) { const A = G ? G.art : {}; K.rfKind = A.type === 'chassis' ? 'chassis' : A.type === 'ar' ? 'ar' : A.type === 'svd' ? 'svd' : A.type === 'rail' ? 'rail' : 'classic'; }
    if (!G) throw new Error('no rifle'); const e = K.zA - p0[3], tb = tn.beat; // the round comes out slowly, then goes
    K.recoil = Tr < 0 ? 0 : easeOut(Tr / 0.35) * (1 - 0.45 * smooth((Tr - 0.35) / 0.6)) * (0.6 + K.gk);
    { const t = Tr, t1 = tb * 0.62, s1 = 0.24; if (t < 0) K.tip0 = -0.05; else if (t < t1) K.tip0 = -0.05 + (s1 + 0.05) * Math.pow(t / t1, 0.85); else { const u = clamp((t - t1) / (tb - t1), 0, 1), L = tb - t1, m0 = 0.35 * L, m1 = 6 * L; K.tip0 = s1 * (2 * u * u * u - 3 * u * u + 1) + (u * u * u - 2 * u * u + u) * m0 + e * (3 * u * u - 2 * u * u * u) + (u * u * u - u * u) * m1; } }
    if (!K.pano0) { K.pano0 = true; const pre = KC3.pano0; if (pre && pre.sim === o.sim) K.pano = pre.pano; else K.pano = kc3Pano(K, V, p0[1] - O[0], p0[2] - O[1], p0[3] - O[2], 14, false, KC3.tPano0); KC3.pano0 = null; }
    if (!K.pano1 && !KC3.dry && (T > 0.12 || !PRE)) { // the picture behind the hit, made now while time stands still, from where the chase will end
      K.pano1 = true; const g = kcRig(K, W, H, 1), bz = K.dS + K.len, d = K.dir; K.panoB = kc3Pano(K, V, h.x - O[0] - d[0] * bz + g.lat, h.y - O[1] - d[1] * bz + g.up, h.z - O[2] - d[2] * bz - g.back, 0.7, true); }
    kc3RifleCam(K, V, G, c); foc = K.foc3; ap = lerp(1.5, 0.75, smooth((Tr - 0.5) / 0.4)); coc = lerp(1, 0.16, smooth((Tr - tn.beat + 0.3) / 0.3));
    if (K.yawL !== undefined && dt > 0) blur = clamp((c.yaw - K.yawL) * 0.5, -0.25, 0.25); K.yawL = c.yaw;
  } else if (K.stage === 1) {
    kc3ChaseCam(K, V, 1, c); live = true; mode = 0; foc = 0.3; ap = 0.5; const u = clamp(K.fu || 0, 0, 1); coc = lerp(0.16, 0.05, smooth(u * 1.6));
    // (the scene itself is drawn straight onto the game's own picture, at its full sharpness)
    const a = o.actor, kh = a ? a.hidden : false; ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (!KC3.dry) { try { if (near3 && a) a.hidden = true; V.drawWorld(o.sim, kcLayerCam(V, K.camW, h.x, h.y, h.z), dt, K.simDt, { near: 2 + 6 * K.speedK }); } finally { if (near3 && a) a.hidden = kh; } ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; if (K.wparts.length) kcDrawParts(ctx, K, K.camW, K.wparts);
      const sk = K.speedK; if (sk > 0.04 && kcProj(c, h.x - O[0], h.y - O[1], h.z - O[2], kcQ)) { K.streak += dt * (0.5 + 2.6 * sk); const x0 = kcQ[0], y0 = kcQ[1], Rm = Math.hypot(W, H) * 0.6; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,' + (0.20 * sk).toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = 0; i < 52; i++) { const an = kcHash(i) * TAU, r0 = (kcHash(i + 77) + K.streak * (0.5 + kcHash(i + 9))) % 1, ra = 50 + r0 * r0 * Rm, rb = ra + (8 + 170 * r0) * sk; ctx.moveTo(x0 + Math.cos(an) * ra, y0 + Math.sin(an) * ra); ctx.lineTo(x0 + Math.cos(an) * rb, y0 + Math.sin(an) * rb); } ctx.stroke(); } }
  } else {
    kcBuildFig(K); if (!K.follow) kc3Step(K, 0);
    kcDirect(K, V); if (!K.pano2) { K.pano2 = true; K.O = kcOrigin(K); if (!K.panoB) K.panoB = kc3Pano(K, V, c.x, c.y, c.z, 0.7, true); K.pano = K.panoB; K.yawL = c.yaw; }
    K.O = kcOrigin(K); const u = clamp((T - K.Tb) / tn.swing, 0, 1); foc = Math.hypot(c.x - c.fpx, c.y - c.fpy, c.z - c.fpz); ap = 1.15; coc = lerp(0.05, 1, smooth((u - 0.1) / 0.6)); if (dt > 0) blur = clamp((c.yaw - K.yawL) * 0.55, -0.3, 0.3); K.yawL = c.yaw;
    // somebody behind glass or inside a car was part of the flat picture until now: the solid figure fades in over it, while the car fades out
    K.fadeIn3 = K.flat3 && u < 0.4 && K.live3 ? smooth(u / 0.4) : 1;
    if (K.fadeIn3 < 1 && !KC3.dry && !K.snap3) { // (that flat picture, drawn once more as the chase left it)
      K.snap3 = true; const q = Math.min(1.5, V.dpr || 1), cv = KC3.lcv || (KC3.lcv = document.createElement('canvas')), lw = Math.round(W * q), lh = Math.round(H * q); if (cv.width !== lw || cv.height !== lh) { cv.width = lw; cv.height = lh; } const g = cv.getContext('2d'), kc = V.ctx, kd2 = V.dpr; g.setTransform(q, 0, 0, q, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      try { V.ctx = g; V.dpr = q; V.drawWorld(o.sim, kcLayerCam(V, K.camW, h.x, h.y, h.z), 0, 0, { near: 2 + 6 * K.speedK }); } finally { V.ctx = kc; V.dpr = kd2; } kc3Upload(KC3.tLive, cv, false); }
    const back = 0; xr = smooth((u - 0.62) / 0.38) * (1 - back); K.xr3 = xr; K.back3 = back;
  }
  if (K.stage === 1) { K.live3 = true; K.flat3 = !near3; }
  if (KC3.dry) { K.shotNow = [K.stage]; return; } // (tests that only follow the camera)
  // ---- light: the scene's own sky while it is the real world, a dark studio for the X-ray
  const sT = kc3Lin(pal.skyTop), sB = kc3Lin(pal.skyBot), nite = clamp(pal.dark || 0, 0, 1), mx3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], lum = (a) => a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1, lift = (a, m) => { const l = Math.max(0.02, lum(a)), k = Math.max(1, m / l); return [a[0] * k, a[1] * k, a[2] * k]; };
  const skT = mx3(lift(sT, 0.10), [0.035, 0.055, 0.085], xr), skB = mx3(lift(sB, 0.14).map((x) => Math.min(x, 0.5)), [0.022, 0.034, 0.05], xr), key = mx3(mx3(lift(sB, 0.5), [1.25, 1.12, 0.98], 0.55), [1.35, 1.24, 1.10], xr).map((x) => x * lerp(1, 0.8, nite * (1 - xr))), rim = mx3(mx3(lift(sT, 0.30), lift(sB, 0.45), 0.5), [0.20, 0.62, 0.90], Math.max(xr, 0.15));
  // the key light sits over the camera's shoulder, so what is filmed is always modelled
  const kd = [c.rx * -0.55 + c.ux * 0.75 - c.fx * 0.62, c.uy * 0.75 - c.fy * 0.62, c.rz * -0.55 + c.uz * 0.75 - c.fz * 0.62];
  kc3SetVP(c, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, KC3.ms); gl.viewport(0, 0, KC3.W, KC3.H); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.stencilMask(255); gl.colorMask(true, true, true, true); KC3.cov = live; gl.clearColor(0, 0, 0, live ? 0 : 1); gl.clearDepth(1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  // the scene behind
  // ---- everything solid
  const U = null; KC3.cur = null; kc3U('M', 'uVP', kc3VP); kc3U('3fv', 'uSkyT', skT); kc3U('3fv', 'uSkyB', skB); kc3U('3fv', 'uKey', key); kc3U('3fv', 'uKeyD', kd); kc3U('3fv', 'uRim', rim); kc3U('4f', 'uFoc', foc, ap, coc > 0.5 ? 1 : Math.max(coc, 0.12), coc); kc3U('1f', 'uTime', T); kc3U('1f', 'uDim', 1); kc3U('1i', 'uCov', live ? 1 : 0); kc3U('1f', 'uXr', xr); kc3U('1i', 'uTexA', 1); kc3U('1i', 'uTexB', 2); kc3U('1i', 'uNz', 6); kc3U('1i', 'uWo', 7); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_3D, KC3.tNz); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, KC3.tWo); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, KC3.tGun); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, KC3.tGunH); gl.activeTexture(gl.TEXTURE0);
  const fl = K.stage === 0 && Tr > 0 ? Math.exp(-Tr * 6.5) * (kcDeviceLoud(K) ? 1 : 0.12) * (0.4 + K.gk) : 0; { const m = G ? kc3GunAt(K, G, G.x1 + 6, -3.4, 2, [0, 0, 0]) : [0, 0, 0]; kc3U('3f', 'uFlP', m[0] - c.x, m[1] - c.y, m[2] - c.z); const q = fl * 0.10; kc3U('3f', 'uFlC', (K.steel ? 0.4 : 1) * q, (K.steel ? 0.75 : 0.6) * q, (K.steel ? 1.2 : 0.25) * q); }
  ['uTub', 'uInf', 'uSoft', 'uMush', 'uPetal', 'uHeat', 'uSweepW', 'uCut', 'uBone2'].forEach((n) => kc3U('1f', n, 0)); kc3U('1f', 'uAl', 1); kc3U('1f', 'uTap', 0); kc3U('3f', 'uBrV', -1, -1, 1); kc3U('4f', 'uHole1', 0, 0, 0, 0); kc3U('4f', 'uHole2', 0, 0, 0, 0); kc3U('4f', 'uWs', 0, 0, 0.3, 0); kc3U('3f', 'uTr', 0, 0, 0);
  const E = KC3.E || (KC3.E = {}); E.gl = gl; E.U = U; E.c = c; E.K = K; const par = []; let ring = null;
  if (K.stage === 0) kc3Rifle(E, K, G, Tr, par, fl); else if (K.stage === 1) { if (near3) kc3Figure(E, K, kcBuildFig(K), 0, o.actor.x - O[0], o.actor.y - O[1]); } else ring = kc3Body(E, K, V, dt);
  const fading = K.stage >= 2 && K.fadeIn3 < 1; if (!fading) kc3Round(E, K, G, par);
  // the scene behind, last of the solid things, so nothing is worked out where a rifle or a body covers it
  if (!live) { const B = KC3.P.bg; gl.useProgram(B.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, K.stage === 0 ? KC3.tPano0 : KC3.tPano); gl.uniform1i(B.u.uT, 0); gl.uniform1i(B.u.uMode, mode); gl.uniform1f(B.u.uZ, 0.99999); gl.uniform4f(B.u.uC, c.f, c.px, c.py, 0); gl.uniform4f(B.u.uRc, W, H, 0, 0); gl.uniform3f(B.u.uR, c.rx, 0, c.rz); gl.uniform3f(B.u.uU, c.ux, c.uy, c.uz); gl.uniform3f(B.u.uF, c.fx, c.fy, c.fz); { const pn = K.pano || { A: 0.84, ty: 0.6, sh: 0 }; gl.uniform4f(B.u.uPn, pn.A, pn.ty, pn.sh, coc > 0.5 ? 1.5 : 0); }
  gl.uniform4f(B.u.uBl, 0.5, 0.5, 0, blur); gl.uniform1f(B.u.uX, xr); gl.uniform1f(B.u.uCoc, coc); { if (xr > 0 && K.pano && K.pano.lum === undefined) K.pano.lum = kc3PanoLum(); const q = lerp(1, clamp(0.17 / Math.max(0.05, (K.pano && K.pano.lum) || 0.05), 0.35, 1), xr); gl.uniform3f(B.u.uTint, q, q, q); } gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(KC3.fs); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); KC3.cur = null; }
  if (fading) { // the chase's last picture, laid over all this and let go; it is slid and sized so the target stays where the target is
    if (kcProj(c, h.x - O[0], h.y - O[1], h.z - O[2], kcQ)) { const q = K.fade0 || (K.fade0 = [kcQ[0], kcQ[1], kcQ[2]]), k = kcQ[2] / q[2], rs = KC3.W / W, x0 = (kcQ[0] - q[0] * k) * rs, y1 = (kcQ[1] - q[1] * k) * rs; const B = KC3.P.bg; gl.useProgram(B.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(B.u.uX, 0); gl.bindTexture(gl.TEXTURE_2D, KC3.tLive); gl.uniform1i(B.u.uMode, 0); gl.uniform4f(B.u.uBl, 0.5, 0.5, 0.01, 0); gl.uniform3f(B.u.uTint, 1, 1, 1); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 - K.fadeIn3); gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ZERO, gl.ONE); gl.viewport(Math.round(x0), Math.round(KC3.H - y1 - KC3.H * k), Math.round(KC3.W * k), Math.round(KC3.H * k)); gl.bindVertexArray(KC3.fs); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.viewport(0, 0, KC3.W, KC3.H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); KC3.cur = null; }
    kc3Round(E, K, G, par); }
  // ---- bits in the air
  if (K.stage >= 2) { kc3Panes(E, K, xr); kc3Weather(K, par, c, xr); kc3Parts(K, par, dt); } kc3Cards(E, K, par, { skT, skB, key, kd, rim, foc, ap, coc });
  if (K.stage >= 2) kc3Skin(E, K);
  // ---- the lens: out of focus, glow, bent air, colour
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, KC3.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, KC3.col.f); gl.blitFramebuffer(0, 0, KC3.W, KC3.H, 0, 0, KC3.W, KC3.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, KC3.ms); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]); gl.bindVertexArray(KC3.fs);
  const pass = (P, dst, src) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : KC3.W, dst ? dst.h : KC3.H); gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(P.u.uT, 0); gl.uniform1f(P.u.uZ, 0); };
  pass(KC3.P.dof, KC3.dof, KC3.col); gl.uniform2f(KC3.P.dof.u.uPx, 1 / KC3.W, 1 / KC3.H); gl.uniform1f(KC3.P.dof.u.uRad, live ? 0 : KC3.H * 0.034); gl.drawArrays(gl.TRIANGLES, 0, 3);
  let src = KC3.dof; const Bl = KC3.P.blur; for (let i = 0; i < 4; i++) { const d = KC3.b[i]; pass(Bl, d, src); gl.uniform2f(Bl.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1i(Bl.u.uUp, 0); gl.uniform1f(Bl.u.uTh, i === 0 ? 0.85 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = d; }
  for (let i = 2; i >= 0; i--) { const s = KC3.b[i + 1], d = KC3.bu[i]; pass(Bl, d, s); gl.uniform2f(Bl.u.uPx, 0.5 / s.w, 0.5 / s.h); gl.uniform1i(Bl.u.uUp, 1); gl.uniform1f(Bl.u.uTh, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const Fi = KC3.P.fin; pass(Fi, null, KC3.col); [KC3.dof, KC3.bu[0], KC3.bu[1], KC3.bu[2]].forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); }); gl.uniform1i(Fi.u.uD, 1); gl.uniform1i(Fi.u.uB1, 2); gl.uniform1i(Fi.u.uB2, 3); gl.uniform1i(Fi.u.uB3, 4); gl.uniform2f(Fi.u.uRs, W, H); gl.uniform1f(Fi.u.uTime, T); gl.uniform1f(Fi.u.uBloom, 0.55); gl.uniform1i(Fi.u.uCov, live ? 1 : 0); gl.uniform1f(Fi.u.uExp, 1.12); gl.uniform4f(Fi.u.uGr, lerp(1.06, 1.1, xr), 0, 0, 0);
  const ti = K.tip3; let on = 0; if (ti && K.sonic && K.hitT === null && kcProj(c, ti[0], ti[1], ti[2], kcQ) && kcProj(c, ti[0] - ti[3] * K.len, ti[1] - ti[4] * K.len, ti[2] - ti[5] * K.len, kcQ2)) { let ax = kcQ[0] - kcQ2[0], ay = kcQ[1] - kcQ2[1]; const l = Math.hypot(ax, ay) || 1; on = K.stage === 0 ? smooth((K.tip0 - 0.05) / 0.2) : 1; const cs = clamp(l / (K.len * kcQ[2]), 0.12, 1); gl.uniform4f(Fi.u.uAx, ax / l, ay / l, Math.max(10, l), clamp(0.52 / cs, 0.5, 2.6)); on *= smooth((cs - 0.12) / 0.4); }
  if (live) on = 0; gl.uniform4f(Fi.u.uTip, on ? kcQ[0] : 0, on ? kcQ[1] : 0, on, K.stage === 0 ? 0 : on); gl.uniform4f(Fi.u.uRg, ring ? ring[0] : 0, ring ? ring[1] : 0, ring ? ring[2] : 0, ring ? ring[3] : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.depthMask(true);
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(KC3.cv, 0, 0, W, H);
  if (K.stage >= 2) { kcCaption(ctx, K, c, V); kcHitList(ctx, K, V); }
}
const kcDeviceLoud = (K) => { const d = K.dev3 || (K.dev3 = kcDevice(K, K.o)); return d !== 'can' && d !== 'coilD'; };
// Put one model down: its three axes (already scaled) and its middle.
function kc3Put(E, name, mat, X, Y, Z, ox, oy, oz) { const gl = E.gl, U = E.U, m = KC3.M[name], c = E.c, M = kc3Mm; M[0] = X[0]; M[1] = X[1]; M[2] = X[2]; M[3] = 0; M[4] = Y[0]; M[5] = Y[1]; M[6] = Y[2]; M[7] = 0; M[8] = Z[0]; M[9] = Z[1]; M[10] = Z[2]; M[11] = 0; M[12] = ox - c.x; M[13] = oy - c.y; M[14] = oz - c.z; M[15] = 1; kc3U('M', 'uM', M); kc3U('3fv', 'uLo', m.lo); kc3U('3fv', 'uHi', m.hi); kc3Use(mat); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
const kc3S = (v, k) => [v[0] * k, v[1] * k, v[2] * k], kc3Col = (E, c) => kc3U('3fv', 'uCol', c);
function kc3Ball(E, mat, p, r) { kc3Put(E, 'ball', mat, [r, 0, 0], [0, r, 0], [0, 0, r], p[0], p[1], p[2]); }
function kc3Bar(E, name, mat, a, b, r, hint) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1e-4, u = [d[0] / l, d[1] / l, d[2] / l]; let h = hint || (Math.abs(u[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]); const k = h[0] * u[0] + h[1] * u[1] + h[2] * u[2]; let z = [h[0] - u[0] * k, h[1] - u[1] * k, h[2] - u[2] * k]; const zl = Math.hypot(z[0], z[1], z[2]) || 1; z = kc3S(z, 1 / zl); const x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; kc3Put(E, name, mat, kc3S(x, r), d, kc3S(z, r), a[0], a[1], a[2]); }

// ---- the rifle, the hand on it, the fire at the muzzle --------------------------------------------
function kc3Rifle(E, K, G, T, par, fl) {
  const gl = E.gl, U = E.U, k = KC3_GU, at = (u, v, w) => kc3GunAt(K, G, u, v, w, [0, 0, 0]), a = at(G.x0, G.y0, 0), b = at(G.x0 + 1, G.y0, 0), up = at(G.x0, G.y0 - 1, 0), X = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Y = [up[0] - a[0], up[1] - a[1], up[2] - a[2]], Zz = [k, 0, 0];
  kc3U('3f', 'uTr', G.tube || 999, 0, 0); if (G.tube) { kc3U('4f', 'uGun', G.w, G.h, G.hz, 0); kc3Put(E, 'barrel', KC3_MAT.gun, X, Y, Zz, a[0], a[1], a[2]); }
  // first its shape alone, so the outline is smoothed like every other edge; then the finish, only where it shows
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(false, false, false, false); for (let s = 1; s >= -1; s -= 2) { kc3U('4f', 'uGun', G.w, G.h, G.hz * 1.02, s); kc3Put(E, 'sheet', KC3_MAT.gunEdge, X, Y, Zz, a[0], a[1], a[2]); }
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); for (let s = 1; s >= -1; s -= 2) { kc3U('4f', 'uGun', G.w, G.h, G.hz * 1.02, s); kc3Put(E, 'sheet', KC3_MAT.gun, X, Y, Zz, a[0], a[1], a[2]); }
  // the hand: ink, like everyone in this game, but solid. The first finger is on the trigger and draws it back.
  const g = kcGrip[K.rfKind], sq = K.tn.pre ? smooth((K.T / K.tn.pre - 0.25) / 0.75) : 1, r = 1.15, ink = [0.016, 0.018, 0.024]; kc3Col(E, ink); const M = KC3_MAT.glove, tr = g.tr, gm = [lerp(g.gt[0], g.gb[0], 0.34), lerp(g.gt[1], g.gb[1], 0.34)], pt = (q) => at(q[0], q[1], q[2]), chain = (P, rr) => { for (let i = 0; i < P.length; i++) { const p = pt(P[i]); kc3Ball(E, M, p, rr[i] * k); if (i) { kc3U('1f', 'uTap', rr[i] / rr[i - 1] - 1); kc3Bar(E, 'rod', M, pt(P[i - 1]), p, rr[i - 1] * k); kc3U('1f', 'uTap', 0); } } };
  const tx = tr[0] + 0.75 - 1.15 * sq, ty = tr[1] - 0.7; // the trigger's own travel is about a centimetre here
  chain([[gm[0] - 0.4, gm[1] + 0.6, 3.6], [gm[0] - 7, gm[1] + 7.4, 5.4], [gm[0] - 22, gm[1] + 21, 9]], [2.5, 2.2, 2.5]); // wrist and forearm
  kc3Col(E, ink); { const p = at(gm[0] + 0.4, gm[1] + 0.5, 2.5); kc3Put(E, 'ball', M, [2.2 * k, 0, 0], [0, 3.3 * k, 0], [0, 0, 3.0 * k], p[0], p[1], p[2]); }
  chain([[gm[0] + 1.2, gm[1] - 1.4, 3.5], [tr[0] - 1.7, ty - 1.9, 3.7], [tx + 1.3, ty - 0.7, 2.7], [tx + 0.75, ty + 0.1, 0.4]], [r, 1.05, 0.95, 0.82]);
  const ga = [g.gb[0] - g.gt[0], g.gb[1] - g.gt[1]], gl2 = Math.hypot(ga[0], ga[1]) || 1; for (let i = 0; i < 3; i++) { const q = 0.36 + i * 0.235, x = lerp(g.gt[0], g.gb[0], q), y = lerp(g.gt[1], g.gb[1], q), nx = -ga[1] / gl2, ny = ga[0] / gl2, f = -1; void nx; chain([[x - 0.2, y + 0.2, 3.7], [x + 3.0, y + 0.3 + ny * f * 0, 3.4], [x + 3.9, y + 0.5, 1.6], [x + 3.5, y + 0.6, -0.8]], [1.05, 1.02, 0.95, 0.85]); }
  chain([[gm[0] - 0.6, gm[1] - 3.0, 2.6], [gm[0] + 0.2, gm[1] - 4.0, 0.4], [gm[0] + 1.6, gm[1] - 3.8, -1.6]], [1.15, 1.05, 0.9]); // the thumb, over the top
  // the trigger blade itself
  kc3Col(E, [0.30, 0.31, 0.33]); chain([[tr[0] + 0.2, tr[1] - 2.2, 0], [tx - 0.25, ty - 0.5, 0], [tx - 0.1, ty + 0.9, 0]].map((q) => q), [0.42, 0.46, 0.36]);
  // ---- fire and gas
  if (T <= 0) return; const by = G.art.type === 'rail' ? -4.6 : -3.4, m = at(G.x1, by, 0), dv = K.dev3 || kcDevice(K, K.o), loud = kcDeviceLoud(K), pw = 0.55 + 0.75 * K.gk, R = K.fire3 || (K.fire3 = (() => { const q = makeRng(77), L = []; for (let i = 0; i < 64; i++) L.push([q.f(), q.f(), q.f(), q.f()]); return L; })()), put = (x, y, z, s, vx, vy, vz, sd, kind, life, al) => par.push([x, y, z, s, vx, vy, vz, sd, kind, life, al]);
  if (loud && !K.steel) { const jet = dv === 'brake' || dv === 'hammer' || dv === 'radial', a1 = Math.exp(-T * 5.2); if (a1 > 0.02) {
    for (let i = 0; i < 13; i++) { const q = R[i], f = i / 13, e = easeOut(T / 0.16), d = (0.02 + 0.20 * f * pw) * e * (jet ? 0.55 : 1), s = (0.028 + 0.050 * Math.sin(Math.PI * (0.18 + 0.75 * f)) * (0.7 + 0.6 * q[3])) * pw * (0.55 + 0.45 * e), w = s * 0.35; put(m[0] + (q[0] - 0.5) * w, m[1] + (q[1] - 0.5) * w, m[2] + d, s, 0, 0, 0.0001 + s * 0.55, q[2], 20, clamp(T * 3.4 * (0.7 + f), 0, 1), a1 * 1.0); }
    if (jet || dv === 'comp') for (let i = 0; i < 14; i++) { const q = R[20 + i], sd = i & 1 ? 1 : -1, e = easeOut(T / 0.14), d = (0.02 + 0.13 * q[0] * pw) * e, s = (0.022 + 0.022 * q[1]) * pw, up1 = dv === 'comp' ? 1 : 0; put(m[0] + (up1 ? (q[1] - 0.5) * 0.02 : sd * d), m[1] + (up1 ? d : (q[2] - 0.5) * 0.03), m[2] - 0.02 - d * 0.35, s, (up1 ? 0 : sd) * s * 0.8, up1 * s * 0.8, -s * 0.2, q[3], 20, clamp(T * 3.8, 0, 1), a1); }
    put(m[0], m[1], m[2] + 0.05 * pw, 0.30 * pw, 0, 0, 0, 0.1, 21, 0, a1 * 0.85); }
    for (let i = 0; i < 40; i++) { const q = R[(i * 7 + 3) % 64], q2 = R[(i * 11 + 5) % 64], t2 = T * (0.4 + q[3]), sp = (0.3 + 1.1 * q[0]) * pw, an = q[1] * TAU, sr = 0.32 * q2[0] * q2[0], al = clamp(1 - T / (0.35 + 0.5 * q2[1]), 0, 1); if (al <= 0) continue; const dx = Math.cos(an) * sr, dy = Math.sin(an) * sr; put(m[0] + dx * sp * t2, m[1] + dy * sp * t2 - 0.12 * T * T, m[2] + sp * t2, 0.0011, dx * sp * 0.02, dy * sp * 0.02, sp * 0.02, q2[2], 7, T, al); } }
  if (K.steel) for (let i = 0; i < 10; i++) { const q = R[i], a1 = Math.exp(-T * 4.5) * (0.6 + 0.4 * Math.sin(T * 90 + i)); put(m[0] + (q[0] - 0.5) * 0.05, m[1] + (q[1] - 0.5) * 0.05, m[2] + q[2] * 0.12, 0.05 + 0.08 * q[3], 0, 0, 0, q[3], 23, 0, a1 * 0.5); }
  { // (each bit of fire is a flat card: those round the round are set back behind it, so they never slice through it)
    const c = E.c, z0 = m[2] + K.tip0 - K.len * 1.1, z1 = m[2] + K.tip0 + 0.02; par.forEach((q) => { if (q[8] !== 20) return; const s = q[3], o2 = smooth((q[2] + s - z0) / 0.03) * smooth((z1 - q[2] + s) / 0.03); if (o2 <= 0) return; const v = [q[0] - c.x, q[1] - c.y, q[2] - c.z], l = Math.hypot(v[0], v[1], v[2]) || 1, bk = (K.rad * 2.2 + 0.012 + s * 0.35) * o2; q[0] += v[0] / l * bk; q[1] += v[1] / l * bk; q[2] += v[2] / l * bk; }); }
  const n = loud ? 26 : 14; for (let i = 0; i < n; i++) { const q = R[(i * 5 + 1) % 64], q2 = R[(i * 3 + 9) % 64], e = easeOut(T / 0.9), sd = i & 1 ? 1 : -1, d = (0.03 + 0.42 * q[0] * (loud ? pw : 0.5)) * e, sp = (0.012 + 0.09 * q[1]) * e, an = q[2] * TAU, s = (0.014 + 0.050 * e * (0.5 + q2[0])) * (loud ? 1 : 0.7), al = 0.15 * smooth((T - 0.05) / 0.14) * (1 - smooth((T - 0.45 - 0.5 * q2[1]) / 0.5)) * (loud ? 1 : 0.7); void sd; if (al > 0.01) put(m[0] + Math.cos(an) * sp, m[1] + Math.sin(an) * sp + 0.05 * T * T, m[2] + d, s, 0, 0, 0, q2[2], 22, 0, al); }
  void fl;
}

// ---- the round -----------------------------------------------------------------------------------
function kc3Round(E, K, G, par) {
  const gl = E.gl, U = E.U, T = K.T, O = K.O; const big = K.stage >= 2 ? lerp(1, 1.3, smooth((T - K.Tb) / (K.tn.swing * 0.7))) : 1; let x, y, z, d = K.dir, tum = 0, tilt = 0, mush = 0, petal = 0, wet = 0, heat = 0.35, len = K.len * big, rad = K.rad * big;
  if (K.stage === 0) { const m = kc3GunAt(K, G, G.x1 - 1, G.art.type === 'rail' ? -4.6 : -3.4, 0, [0, 0, 0]); d = [0, 0, 1]; x = m[0]; y = m[1]; z = m[2] + K.tip0 + (K.recoil || 0) * 0.016; if (T < (K.tn.pre || 0)) return; heat = 1.2; }
  else if (K.stage === 1) { x = K.bp[0] - O[0]; y = K.bp[1] - O[1]; z = K.bp[2] - O[2]; heat = 0.35 * (1 - (K.fu || 0)) + 0.05; }
  else { const pl = K.plan, s2 = K.hitT !== null ? Math.min(K.s, pl.sOut) : K.s, past = K.s - s2; kcTrack(K, s2, kcL1); x = kcL1[0] + d[0] * past; y = kcL1[1] + d[1] * past; z = kcL1[2] + d[2] * past; const inn = K.hitT !== null ? clamp((K.s - pl.sIn) / 0.25, 0, 1) : 0, L = kcRoundLook(K, inn, 0); tum = L.tumble || 0; tilt = L.tilt || 0; mush = L.mush * 0.8; petal = L.petal || 0; wet = K.gore ? smooth(inn * 4) : 0; heat = K.steel ? 0.8 : 0.05; if (K.spent && K.spentT !== undefined) { const ft = T - K.spentT; y = Math.max(K.rad, y - 1.6 * ft * ft); tum += ft * 5; } if (K.back3 > 0.6 && K.exit) return; }
  K.tip3 = [x, y, z, d[0], d[1], d[2]];
  // a slight wobble about its own middle, a real tumble once it is in a body
  const mx = x - d[0] * len * 0.55, my = y - d[1] * len * 0.55, mz = z - d[2] * len * 0.55; let e1 = [d[2], 0, -d[0]]; const l1 = Math.hypot(e1[0], e1[2]) || 1; e1 = kc3S(e1, 1 / l1); let e2 = [d[1] * e1[2], d[2] * e1[0] - d[0] * e1[2], -d[1] * e1[0]]; const sp = K.spin * (K.stage >= 2 ? 0.7 : 2.4), wx = 0.03 * Math.cos(sp * 0.31), wy = 0.03 * Math.sin(sp * 0.31) + tilt + tum, cw = Math.cos(wy), sw = Math.sin(wy);
  let D = [d[0] * cw + e2[0] * sw + e1[0] * wx, d[1] * cw + e2[1] * sw, d[2] * cw + e2[2] * sw + e1[2] * wx]; const dl = Math.hypot(D[0], D[1], D[2]); D = kc3S(D, 1 / dl); let a = [e1[0], e1[1], e1[2]]; const ad = a[0] * D[0] + a[1] * D[1] + a[2] * D[2]; a = [a[0] - D[0] * ad, a[1] - D[1] * ad, a[2] - D[2] * ad]; const al = Math.hypot(a[0], a[1], a[2]) || 1; a = kc3S(a, 1 / al); const b = [D[1] * a[2] - D[2] * a[1], D[2] * a[0] - D[0] * a[2], D[0] * a[1] - D[1] * a[0]], cs = Math.cos(sp), sn = Math.sin(sp), X = [a[0] * cs + b[0] * sn, a[1] * cs + b[1] * sn, a[2] * cs + b[2] * sn], Y = [b[0] * cs - a[0] * sn, b[1] * cs - a[1] * sn, b[2] * cs - a[2] * sn];
  kc3U('1f', 'uMush', mush); kc3U('1f', 'uPetal', petal); kc3U('1f', 'uHeat', heat); kc3U('3f', 'uTr', 0, Math.max(mush, petal), wet); kc3U('1f', 'uSweepW', 0); kc3U('1f', 'uCut', 0); kc3U('1f', 'uSoft', 0);
  kc3Put(E, 'round', K.steel ? KC3_MAT.steel : KC3_MAT.copper, kc3S(X, rad), kc3S(Y, rad), kc3S(D, len), mx - D[0] * len * 0.45, my - D[1] * len * 0.45, mz - D[2] * len * 0.45); kc3U('1f', 'uMush', 0); kc3U('1f', 'uPetal', 0); kc3U('1f', 'uHeat', 0);
  // the thread of stirred air behind it
  if (K.hitT === null && (K.stage > 0 || K.tip0 > 0.12)) { const n = 7, k0 = K.stage === 0 ? smooth((K.tip0 - 0.12) / 0.3) : 1; for (let i = 0; i < n; i++) { const q = len * (1.35 + i * 1.7), s = rad * (0.55 + 0.32 * i), al2 = 0.30 * k0 * (1 - i / n); par.push([x - d[0] * q, y - d[1] * q, z - d[2] * q, s, d[0] * len * 1.3, d[1] * len * 1.3, d[2] * len * 1.3, (i * 0.37) % 1, 24, 0, al2]); } }
}

// ---- what it came through, and the wall behind -------------------------------------------------------
function kc3Panes(E, K, xr) {
  const pl = K.plan, gl = E.gl, U = E.U, c = E.c; if (!pl || xr < 0.01) return; const L = [], d = K.dir, H = pl.H, at = (dz) => { const s = dz / Math.max(0.3, d[2]); return [H[0] + d[0] * s, H[1] + d[1] * s, H[2] + dz]; }, kind = { glass: 0, wood: 1, metal: 2 };
  (K.covers || []).forEach((v) => { if (v.flight || v.dz < -2.2) return; const m = v.mat, car = K.o.actor && K.o.actor.inVeh; L.push([at(v.dz), kind[m] === undefined ? 3 : kind[m], v.done ? K.T - v.t0 : -1, m === 'glass' ? (car ? 0.42 : 0.52) : m === 'metal' ? 0.5 : 0.6, m === 'glass' ? (car ? 0.27 : 0.5) : m === 'metal' ? 0.32 : 0.75, m === 'glass' ? 0.020 : 0.016]); });
  const w = K.wallB; if (w && w.dz < 2.6) L.push([at(w.dz), kind[w.mat] === undefined ? 3 : kind[w.mat], w.holeT !== undefined ? K.T - w.holeT : -1, 1.2, 1.2, 0.022]);
  if (!L.length) return; L.sort((a, b) => Math.hypot(b[0][0] - c.x, b[0][2] - c.z) - Math.hypot(a[0][0] - c.x, a[0][2] - c.z)); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
  L.forEach(([p, k, t, w2, h2, r]) => { const near = (p[0] - c.x) * c.fx + (p[1] - c.y) * c.fy + (p[2] - c.z) * c.fz - w2 * Math.abs(c.fx), y = Math.max(h2, p[1]), al = xr * smooth((near - 0.15) / 0.7) * (k < 3 && t > 0 ? 1 - 0.85 * smooth((t - 1.0) / 0.9) : 1); /* (what it came through has had its moment: it clears before the damage list is up) */ if (al < 0.01) return; kc3U('4f', 'uHole1', p[0] - c.x, p[1] - c.y, p[2] - c.z, r); kc3U('4f', 'uSpl', p[0] - c.x, y - c.y, Math.max(w2, h2) * 1.05, 0); kc3U('3f', 'uTr', k, t, al); kc3Put(E, 'box', KC3_MAT.pane, [w2, 0, 0], [0, h2, 0], [0, 0, k ? 0.012 : 0.003], p[0], y, p[2]); gl.disable(gl.BLEND); kc3U('1i', 'uCov', 2); gl.colorMask(false, false, false, true); kc3Put(E, 'box', KC3_MAT.pane, [w2, 0, 0], [0, h2, 0], [0, 0, k ? 0.012 : 0.003], p[0], y, p[2]); kc3U('1i', 'uCov', 0); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); });
  gl.disable(gl.BLEND); gl.depthMask(true); kc3U('3f', 'uTr', 0, 0, 0); kc3U('4f', 'uHole1', 0, 0, 0, 0); if (K.spl3) kc3U('4f', 'uSpl', ...K.spl3, 0);
}
// Rain or snow, all but hanging in the slowed air round the body.
function kc3Weather(K, par, c, xr) {
  const S = (K.o.sim && K.o.sim.S) || {}, snow = S.time === 'snow' || S.weather === 'snow', rain = S.weather === 'rain' || S.weather === 'storm'; if ((!snow && !rain) || xr < 0.02) return; const a = K.o.actor; if (a && (a.inVeh || a.behind)) return; if ((K.covers || []).some((v) => v.mat === 'glass')) return; // (indoors)
  const n = snow ? 90 : 70, H = K.plan.H, B = 1.5, fall = K.T * (snow ? 0.035 : 0.42); for (let i = 0; i < n; i++) { const q = (j) => kcHash(i * 7.3 + j * 3.1), wrap = (v) => ((v % (2 * B)) + 2 * B) % (2 * B) - B, x = H[0] + wrap(q(1) * 2 * B + (snow ? 0.03 * Math.sin(K.T * 0.7 + i) : 0)), y = H[1] + wrap(q(2) * 2 * B - fall * (0.8 + 0.4 * q(4))), z = H[2] + wrap(q(3) * 2 * B); if ((x - c.x) * c.fx + (y - c.y) * c.fy + (z - c.z) * c.fz < 0.5) continue; const e = smooth((B - Math.abs(y - H[1])) / 0.25) * xr; if (snow) par.push([x, y, z, 0.006 + 0.007 * q(5), 0, 0, 0, q(6), 12, 0.2, 0.9 * e]); else { if (e > 0.05) par.push([x, y, z, (0.0022 + 0.0014 * q(5)) * Math.min(1, e * 2), 0.0006, -0.011, 0, q(6), 5, 0, 1]); } }
}

// ---- the person ------------------------------------------------------------------------------------
// Solid (part 0), or (part 1) only the shapes, for the glass outline. ox, oy: where they stand.
function kc3Figure(E, K, fig, part, ox, oy, glassMat) {
  const gl = E.gl, U = E.U, P0 = fig.P, L = fig.look, sc = fig.sc, r = fig.lw / 2, M = KC3_MAT, glass = part === 1, tor = fig.tor, hd = fig.hd, off = (p) => [p[0] + ox, p[1] + oy, p[2]], P = {}; for (const k in P0) P[k] = off(P0[k]); const ink = glass ? null : [0.012, 0.013, 0.018], mt = glass ? glassMat || M.glass : M.ink, col = (c) => { if (!glass) kc3Col(E, c); }, cl = (hex) => kc3Lin(hex).map((x) => x * 0.9); if (!glass) kc3Col(E, ink);
  const limb = (a, b, d, rr) => { kc3Bar(E, 'rod', mt, P[a], P[b], rr); kc3Bar(E, 'rod', mt, P[b], P[d], rr); kc3Ball(E, mt, P[a], rr); kc3Ball(E, mt, P[b], rr); kc3Ball(E, mt, P[d], rr); };
  limb('hpL', 'knL', 'ftL', r); limb('hpR', 'knR', 'ftR', r); limb('shL', 'elL', 'haL', r); limb('shR', 'elR', 'haR', r);
  const kb = tor.L / 0.56, sq = K.stage === 1 ? 0.66 : lerp(0.66, 1, smooth((K.T - K.Tb) / 0.7)), bw = fig.bw, trunk = (inf, mat, k2) => { kc3U('1f', 'uInf', inf); kc3Put(E, 'trunk', mat, kc3S(tor.S, sc * bw * lerp(0.82, 1, (sq - 0.66) / 0.34) * k2), kc3S(tor.U, kb), kc3S(tor.F, sc * sq * k2), P.hip[0], P.hip[1], P.hip[2]); kc3U('1f', 'uInf', 0); };
  trunk(0, mt, 1); kc3Bar(E, 'rod', mt, P.neck, P.head, r * 1.1); kc3Put(E, 'ball', mt, kc3S(hd.S, fig.hr), kc3S(hd.U, fig.hr), kc3S(hd.F, fig.hr), P.head[0], P.head[1], P.head[2]);
  // clothes: only on the solid figure (they go to nothing with it when it turns to glass)
  const hat = L.hat, H3 = K.hat3 || (K.hat3 = { t: -1 }); const cm = M.cloth; if (!glass) {
    if (L.coat) { const c = cl(L.coat); col(c); trunk(0.016, cm, 1); [['shL', 'elL', 'haL'], ['shR', 'elR', 'haR']].forEach(([a, b, d]) => { const e = [lerp(P[b][0], P[d][0], 0.78), lerp(P[b][1], P[d][1], 0.78), lerp(P[b][2], P[d][2], 0.78)], q = r * 1.36; kc3Bar(E, 'rod', cm, P[a], P[b], q); kc3Bar(E, 'rod', cm, P[b], e, q); kc3Ball(E, cm, P[a], q * 1.02); kc3Ball(E, cm, P[b], q); kc3Ball(E, cm, e, q); }); const hl = tor.L * (L.long ? 0.62 : 0.24), w = 0.150 * sc * bw, a = kcLoc(tor, 0, 0.10 * sc, 0, [0, 0, 0]); kc3Put(E, 'skirt', cm, kc3S(tor.S, w * 1.06), kc3S(tor.U, -(hl + 0.10 * sc)), kc3S(tor.F, w * 0.86 * sq), a[0] + ox, a[1] + oy, a[2]); }
    else if (L.vest) { col(cl(L.vest)); trunk(0.013, cm, 1); }
    if (L.dress) { col(cl(L.dress)); trunk(0.012, cm, 1); const a = kcLoc(tor, 0, 0.16 * sc, 0, [0, 0, 0]); kc3Put(E, 'skirt', cm, kc3S(tor.S, 0.27 * sc), kc3S(tor.U, -0.56 * sc), kc3S(tor.F, 0.26 * sc), a[0] + ox, a[1] + oy, a[2]); }
    if (L.tie) { col(cl(L.tie)); const a = kcLoc(tor, 0, tor.L - 0.06 * sc, 0.115 * sc * sq + 0.01, [0, 0, 0]), b = kcLoc(tor, 0, tor.L - 0.34 * sc, 0.126 * sc * sq + 0.012, [0, 0, 0]); kc3Bar(E, 'rod', cm, off(a), off(b), 0.021 * sc, tor.F); }
    if (L.scarf) { col(cl(L.scarf)); kc3Put(E, 'ball', cm, kc3S(tor.S, 0.092 * sc), kc3S(tor.U, 0.05 * sc), kc3S(tor.F, 0.092 * sc), P.neck[0], P.neck[1], P.neck[2]); }
    const hc = L.hair, hcol = L.hair === 'white' ? '#e8e8e2' : L.hairCol || (hc === 'long' ? '#6b4a2b' : hc === 'bun' ? '#3a2a20' : hc === 'mohawk' ? '#e0413a' : '#7a5a3a'), hr = fig.hr; if (hc && hc !== 'bald' && hc !== 'none') { col(cl(hcol)); const a = kcLoc(hd, 0, hr * 0.12, -hr * 0.12, [0, 0, 0]); if (hc === 'mohawk') { const m = kcLoc(hd, 0, hr * 0.8, -hr * 0.1, [0, 0, 0]); kc3Put(E, 'ball', cm, kc3S(hd.S, hr * 0.16), kc3S(hd.U, hr * 0.5), kc3S(hd.F, hr * 0.85), m[0] + ox, m[1] + oy, m[2]); } else kc3Put(E, 'dome', cm, kc3S(hd.S, hr * 1.07), kc3S(hd.U, hr * 0.98), kc3S(hd.F, hr * 1.08), a[0] + ox, a[1] + oy, a[2]); if (hc === 'long') { const m = kcLoc(hd, 0, -hr * 0.55, -hr * 0.62, [0, 0, 0]); kc3Put(E, 'ball', cm, kc3S(hd.S, hr * 0.85), kc3S(hd.U, hr * 1.25), kc3S(hd.F, hr * 0.5), m[0] + ox, m[1] + oy, m[2]); } if (hc === 'bun') { const m = kcLoc(hd, 0, hr * 0.8, -hr * 0.75, [0, 0, 0]); kc3Ball(E, cm, off(m), hr * 0.42); } }
    if (L.beard) { col(cl(L.beard === true ? '#8a8f96' : L.beard)); const m = kcLoc(hd, 0, -hr * 0.5, hr * 0.42, [0, 0, 0]); kc3Put(E, 'ball', cm, kc3S(hd.S, hr * 0.6), kc3S(hd.U, hr * 0.62), kc3S(hd.F, hr * 0.62), m[0] + ox, m[1] + oy, m[2]); }
    if (L.mask) { col(cl(L.mask)); const m = kcLoc(hd, 0, 0, 0, [0, 0, 0]); kc3Put(E, 'dome', cm, kc3S(hd.S, hr * 1.03), kc3S(hd.U, -hr * 1.03), kc3S(hd.F, hr * 1.03), m[0] + ox, m[1] + oy, m[2]); }
    if (L.glasses) { col(L.glasses === 'shades' ? [0.02, 0.02, 0.025] : [0.5, 0.55, 0.6]); for (let s = -1; s <= 1; s += 2) { const m = kcLoc(hd, s * hr * 0.38, hr * 0.14, hr * 0.86, [0, 0, 0]); kc3Put(E, 'ball', M.lead, kc3S(hd.S, hr * 0.3), kc3S(hd.U, hr * 0.2), kc3S(hd.F, hr * 0.12), m[0] + ox, m[1] + oy, m[2]); } }
    if (L.phones) { col(cl(L.phones)); for (let s = -1; s <= 1; s += 2) kc3Ball(E, cm, off(kcLoc(hd, s * hr, 0, 0, [0, 0, 0])), hr * 0.3); }
    const bag = L.bag, h = P.haR; if (bag === 'case' || bag === 'shopping' || bag === 'duffel') { col(cl(L.bagCol || (bag === 'case' ? '#7b5a36' : bag === 'duffel' ? '#3f4a5c' : '#e9e2d0'))); const q = bag === 'case' ? [0.2, 0.13, 0.055] : bag === 'duffel' ? [0.3, 0.14, 0.13] : [0.15, 0.17, 0.06]; kc3Put(E, bag === 'duffel' ? 'ball' : 'box', cm, [q[0] * sc, 0, 0], [0, q[1] * sc, 0], [0, 0, q[2] * sc], h[0], h[1] - (q[1] + 0.04) * sc, h[2]); } else if (bag === 'backpack') { col(cl(L.bagCol || '#5d6b4a')); const m = kcLoc(tor, 0, tor.L * 0.62, -0.17 * sc, [0, 0, 0]); kc3Put(E, 'ball', cm, kc3S(tor.S, 0.15 * sc), kc3S(tor.U, 0.21 * sc), kc3S(tor.F, 0.1 * sc), m[0] + ox, m[1] + oy, m[2]); }
  }
  // the other things people carry
  if (!glass) { const bag = L.bag, h = P.haR, F = tor.F, S = tor.S, bar = (a, b, q, c2) => { col(c2); kc3Bar(E, 'rod', cm, a, b, q); };
    if (bag === 'umbrella') { const y = Math.max(h[1] + 0.8, oy + 2.16 * sc), wood = [0.10, 0.055, 0.028]; bar([h[0], h[1] - 0.10, h[2]], [h[0], y + 0.44, h[2]], 0.011, wood); kc3Ball(E, cm, [h[0], h[1] - 0.10, h[2]], 0.02); col(cl(L.bagCol || '#c0392b')); kc3Put(E, 'dome', cm, [0.64, 0, 0], [0, 0.40, 0], [0, 0, 0.64], h[0], y, h[2]); }
    else if (bag === 'cane') { const c2 = cl(L.bagCol || '#d8d2c4'), t = [h[0] + F[0] * 0.12, oy + 0.01, h[2] + F[2] * 0.12]; bar(t, [h[0], h[1] + 0.07, h[2]], 0.014, c2); bar([h[0], h[1] + 0.07, h[2]], [h[0] - F[0] * 0.09, h[1] + 0.085, h[2] - F[2] * 0.09], 0.014, c2); }
    else if (bag === 'clip') { const b = P.haL, m = [(h[0] + b[0]) / 2 + F[0] * 0.03, (h[1] + b[1]) / 2 + 0.07, (h[2] + b[2]) / 2 + F[2] * 0.03]; col([0.16, 0.09, 0.045]); kc3Put(E, 'box', cm, kc3S(S, 0.10 * sc), [F[0] * 0.08, 0.11 * sc, F[2] * 0.08], kc3S(F, 0.008), m[0], m[1], m[2]); col([0.7, 0.69, 0.64]); kc3Put(E, 'box', cm, kc3S(S, 0.085 * sc), [F[0] * 0.068, 0.092 * sc, F[2] * 0.068], kc3S(F, 0.004), m[0] - F[0] * 0.009, m[1] + 0.005, m[2] - F[2] * 0.009); }
    if (L.gun === 'rifle') { const b = P.haL, dx = b[0] - h[0], dy = b[1] - h[1], l = Math.hypot(dx, dy), held = l > 0.12; let u, o2; if (held) { u = [dx / l, dy / l, 0]; o2 = [h[0], h[1] + 0.02, (h[2] + b[2]) / 2 * 0.6 + h[2] * 0.4]; } else { u = [tor.U[0] + S[0] * 0.25, tor.U[1], tor.U[2] + S[2] * 0.25]; const q = kcLoc(tor, 0, tor.L * 0.42, -0.17 * sc, [0, 0, 0]); o2 = off(q); }
      const pt3 = (k2, y) => [o2[0] + u[0] * k2 - u[1] * y * tor.fs3, o2[1] + u[1] * k2 + u[0] * y * tor.fs3, o2[2] + u[2] * k2]; tor.fs3 = u[0] < 0 ? -1 : 1; const dark = [0.022, 0.024, 0.028]; bar(pt3(-0.10, 0.01), pt3(0.30, 0.01), 0.028, dark); bar(pt3(0.30, 0.018), pt3(0.62, 0.018), 0.011, dark); bar(pt3(-0.10, 0.005), pt3(-0.36, -0.035), 0.026, [0.05, 0.028, 0.016]); bar(pt3(0.07, 0), pt3(0.10, -0.14), 0.017, dark); } }
  // the hat, which comes off with the hit
  if (hat && (!glass || true)) {
    if (K.hitT !== null && H3.t < 0 && hat !== 'hood' && (K.plan.part === 'head' ? K.dmg.skullIn !== undefined || K.dmg.brain !== undefined || K.T - K.hitT > 0.4 : K.T - K.hitT > 0.7)) { H3.t = 0; H3.p = kcLoc(hd, 0, fig.hr * 0.55, 0, [0, 0, 0]); H3.a = [hd.S.slice(), hd.U.slice(), hd.F.slice()]; H3.k = K.plan.part === 'head' ? 1 : 0.4; }
    let p = kcLoc(hd, 0, fig.hr * 0.55, 0, [0, 0, 0]), S = hd.S, Up = hd.U, F = hd.F; if (H3.t >= 0) { const t = H3.t, k = H3.k, th = t * 5 * k, d = K.dir, ax = [d[2], 0, -d[0]], rot = (v) => { const cs = Math.cos(th), sn = Math.sin(th), dt2 = ax[0] * v[0] + ax[2] * v[2], cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return [v[0] * cs + cr[0] * sn + ax[0] * dt2 * (1 - cs), v[1] * cs + cr[1] * sn, v[2] * cs + cr[2] * sn + ax[2] * dt2 * (1 - cs)]; }; p = [H3.p[0] + d[0] * 1.5 * t * k, Math.max(0.03, H3.p[1] + (2.3 * t - 4.9 * t * t) * k), H3.p[2] + d[2] * 1.5 * t * k]; S = rot(H3.a[0]); Up = rot(H3.a[1]); F = rot(H3.a[2]); }
    if (!glass) col(cl(L.hatCol || '#2a2d33')); else kc3U('1f', 'uAl', (K.glass3 || 0) * 0.42); const A = [kc3S(S, sc), kc3S(Up, sc), kc3S(F, sc)], pt = (n, x, y, z, m2) => kc3Put(E, n, m2 || (glass ? glassMat || M.glass : cm), x || A[0], y || A[1], z || A[2], p[0] + ox, p[1] + oy, p[2]), dm = (k, h2) => pt('dome', kc3S(S, k * sc), kc3S(Up, (h2 || k) * sc), kc3S(F, k * sc)), brim = (k) => { const q = [p[0] + F[0] * 0.13 * sc + ox, p[1] + F[1] * 0.13 * sc + 0.008 + oy, p[2] + F[2] * 0.13 * sc]; kc3Put(E, 'ball', glass ? glassMat || M.glass : cm, kc3S(S, 0.13 * sc), kc3S(Up, 0.012 * sc), kc3S(F, k * sc), q[0], q[1], q[2]); };
    if (hat === 'fedora') pt('fedora'); else if (hat === 'tophat') pt('tophat'); else if (hat === 'sun') pt('sun'); else if (hat === 'cap') { dm(0.176, 0.15); brim(0.17); } else if (hat === 'peaked') { pt('peaked'); brim(0.15); } else if (hat === 'hardhat') { dm(0.19); brim(0.13); } else if (hat === 'helmet') dm(0.2); else if (hat === 'beanie') dm(0.182, 0.19); else if (hat === 'beret') dm(0.2, 0.085); else if (hat === 'hood') { if (!glass) kc3Put(E, 'ball', cm, kc3S(hd.S, fig.hr * 1.12), kc3S(hd.U, fig.hr * 1.14), kc3S(hd.F, fig.hr * 1.02), P.head[0] - hd.F[0] * 0.025, P.head[1] - hd.F[1] * 0.025, P.head[2] - hd.F[2] * 0.025); }
    if (L.hatBand && !glass && (hat === 'fedora' || hat === 'tophat' || hat === 'sun')) { col(cl(L.hatBand)); pt('band', hat === 'tophat' ? kc3S(S, sc * 0.91) : hat === 'sun' ? kc3S(S, sc * 0.985) : null, null, hat === 'tophat' ? kc3S(F, sc * 0.91) : hat === 'sun' ? kc3S(F, sc * 0.985) : null); } }
}
const KC3_ORG = { lungR: ['lungR', 3], lungL: ['lungL', 3], liver: ['liver', 4], stomach: ['stomach', 5], kidR: ['kidney', 6], kidL: ['kidney', 6], heart: ['heart', 2] };
function kc3Body(E, K, V, dt) {
  const gl = E.gl, U = E.U, c = E.c, fig = K.fig, pl = K.plan, M = KC3_MAT, tor = fig.tor, hd = fig.hd, P = fig.P, sc = fig.sc, bw = fig.bw, kb = tor.L / 0.56, head = pl.part === 'head', ss = sc * kcSkK, hit = K.hitT !== null; K.simDt3 = Math.max(K.simDt, dt * 0.13);
  if (!K.age3) kc3Step(K, 0);
  // the path in the body's own frame now, and the way from it to the camera
  const A = kcTrack(K, 0, [0, 0, 0]), B = kcTrack(K, 1, [0, 0, 0]), D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; let C;
  if (!K.cut3) { C = [c.x - A[0], c.y - A[1], c.z - A[2]]; if (hit) { const fr = head ? hd : tor; K.cut3 = [kcDot(fr.S, C[0], C[1], C[2]), kcDot(fr.U, C[0], C[1], C[2]), kcDot(fr.F, C[0], C[1], C[2])]; } } else { const fr = head ? hd : tor, q = K.cut3; C = [0, 1, 2].map((i) => fr.S[i] * q[0] + fr.U[i] * q[1] + fr.F[i] * q[2]); }
  { const k = C[0] * D[0] + C[1] * D[1] + C[2] * D[2]; C = [C[0] - D[0] * k, C[1] - D[1] * k, C[2] - D[2] * k]; const l = Math.hypot(C[0], C[1], C[2]) || 1; C = kc3S(C, 1 / l); } const Ee = [D[1] * C[2] - D[2] * C[1], D[2] * C[0] - D[0] * C[2], D[0] * C[1] - D[1] * C[0]];
  kc3U('3f', 'uWH', A[0] - c.x, A[1] - c.y, A[2] - c.z); kc3U('3fv', 'uWD', D); kc3U('3fv', 'uWC', C); kc3U('3fv', 'uWE', Ee); const reach = hit ? (K.exit ? K.s : Math.min(K.s, pl.sStop)) : -9; kc3U('4f', 'uWs', reach, pl.sIn, pl.sOut, hit ? 1 : 0); kc3U('4f', 'uWR', K.cavR * (head ? 0.95 : 1.25), head ? 0.42 : 0.55, K.rad * 1.05, 0.02 + 0.03 * K.gx); kc3U('1fv', 'uAge', K.age3);
  // ---- solid, glass, solid again: a front that runs out from where the round will go in
  const gone = smooth((K.T - (K.Tc - 0.30 * K.tn.swing)) / 0.55), back = K.back3 || 0, ent = kcTrack(K, pl.sIn, [0, 0, 0]); K.glass3 = gone * (1 - back);
  const solid = gone < 0.999 || back > 0.001; if (solid) { kc3U('3f', 'uSwC', ent[0] - c.x, ent[1] - c.y, ent[2] - c.z); if (gone > 0.001) { kc3U('1f', 'uSweepW', back > 0 ? -1 : 1); kc3U('1f', 'uSweep', back > 0 ? 2.4 * back : 2.2 * gone * gone); } kc3Figure(E, K, fig, 0, 0, 0); kc3U('1f', 'uSweepW', 0); }
  // blood and bruise on what is broken
  const h1 = K.dmg.skin0 !== undefined, h2 = K.dmg.skin1 !== undefined, exi = kcTrack(K, pl.sOut, [0, 0, 0]);
  kc3U('4f', 'uHole1', ent[0] - c.x, ent[1] - c.y, ent[2] - c.z, h1 ? 0.001 : 0); kc3U('4f', 'uHole2', exi[0] - c.x, exi[1] - c.y, exi[2] - c.z, h2 ? 0.001 : 0); K.hole3 = [ent, exi, h1, h2];
  if (gone < 0.02 || back > 0.98) return null;
  const part2 = gone < 0.999 && !back; if (part2) { kc3U('1f', 'uSweepW', -1); kc3U('1f', 'uSweep', 2.2 * gone * gone); } // what is inside shows only where the coat has gone
  const org = [], put = (n, m, X, Y, Z, p) => kc3Put(E, n, m, X, Y, Z, p[0], p[1], p[2]), Sx = kc3S(tor.S, sc * bw), Ux = kc3S(tor.U, kb), Fx = kc3S(tor.F, sc), hs = kc3S(hd.S, ss), hu = kc3S(hd.U, ss), hf = kc3S(hd.F, ss);
  if (K.gore) { org.push(['brain', 1, hs, hu, hf, P.head, 'brain']); kcOrgans.forEach((g) => { const q = KC3_ORG[g.id], p = kcLoc(tor, g.a * sc * bw, g.b * tor.L, g.c * sc, [0, 0, 0]), s = g.id === 'kidR' ? -1 : 1; org.push([q[0], q[1], kc3S(Sx, s), kc3S(tor.U, sc), Fx, p, g.id]); }); org.push(['gut', 7, Sx, kc3S(tor.U, sc), Fx, kcLoc(tor, 0, 0.165 * tor.L, 0.02 * sc, [0, 0, 0]), 'gut']); }
  const beat = 1 + 0.03 * Math.sin(K.T * 5) * (hit ? 0 : 1), hitBy = {}; pl.evs.forEach((e) => { if (e.kind === 'organ') hitBy[e.ref] = 1; });
  // ---- the torn walls of the path: find where they lie inside an organ (count its faces beyond them), then paint only there
  if (hit && K.gore) { kc3U('1f', 'uSoft', 1); kc3U('1f', 'uCut', 0); const T0 = org.filter((q) => hitBy[q[6]]); let first = true; T0.forEach((q) => { gl.enable(gl.STENCIL_TEST); gl.stencilMask(255); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.colorMask(false, false, false, false); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.LESS); gl.depthMask(true); put('trench', M.trench, tor.S, tor.U, tor.F, [0, 0, 0]);
    gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); gl.stencilMask(1); put(q[0], M.mark, q[2], q[3], q[4], q[5]);
    gl.colorMask(true, true, true, true); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); kc3U('3f', 'uTr', q[1], 0, 0); put('trench', M.trench, tor.S, tor.U, tor.F, [0, 0, 0]); first = false; }); void first;
    // the depth of the painted walls only (an empty picture everywhere else)
    if (T0.length) { gl.disable(gl.STENCIL_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 1, 1); gl.colorMask(false, false, false, false); put('trench', M.trench, tor.S, tor.U, tor.F, [0, 0, 0]); gl.colorMask(true, true, true, true); } gl.disable(gl.STENCIL_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); }
  if (hit && K.gore && !head) { kc3U('1f', 'uTub', 0.30); kc3U('3f', 'uTr', 0, 0, 0); put('trench', M.trench, tor.S, tor.U, tor.F, [0, 0, 0]); kc3U('1f', 'uTub', 0); }
  // ---- bones
  kc3U('1f', 'uSoft', 0); kc3U('1f', 'uBone2', 0.010 + 0.022 * K.gk); if (!head) kc3U('1f', 'uSoft', 0.10); kc3U('1f', 'uCut', -1); put('ribs', M.bone, Sx, Ux, Fx, P.hip); kc3U('1f', 'uCut', 0); put('girdle', M.bone, Sx, Ux, Fx, P.hip); put('pelvis', M.bone, Sx, kc3S(tor.U, sc), Fx, P.hip); kc3U('1f', 'uSoft', 0);
  const sp = K.dmg.spine !== undefined || K.dmg.spineC !== undefined ? K.ct - (K.dmg.spine !== undefined ? K.dmg.spine : K.dmg.spineC) : -1; for (let i = 0; i < kcVertT.length; i++) { const v = kcVertT[i], p = kcLoc(tor, 0, v[0] * tor.L, (v[3] + 0.002) * sc, [0, 0, 0]), k = (i < 5 ? 1.08 : 0.9 - 0.006 * (i - 5)) * sc; let kx = 0; if (sp >= 0) { const dd = Math.abs(v[0] * tor.L - (pl.b0 !== undefined ? pl.b0 : 9)); if (dd < 0.05) kx = (1 - dd / 0.05) * 0.03 * (1 - Math.exp(-sp * 5)); } p[0] += D[0] * kx; p[1] += D[1] * kx; p[2] += D[2] * kx; put('vert', M.bone, kc3S(tor.S, k), kc3S(tor.U, sc * (i < 5 ? 1.16 : 1.1) * (tor.L / 0.56)), kc3S(tor.F, k), p); }
  // the neck: bones strung from the trunk to the skull
  { const a = kcLoc(tor, 0, tor.L * 0.985, -0.040 * sc, [0, 0, 0]), b = kcLoc(hd, 0, -0.046 * ss, -0.046 * ss, [0, 0, 0]), n = 7; for (let i = 0; i < n; i++) { const t = i / (n - 1), p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], u2 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(u2[0], u2[1], u2[2]) || 1, mix3 = (x, y) => [lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]; put('vert', M.bone, kc3S(mix3(tor.S, hd.S), 0.72 * sc), kc3S(u2, (1 / l) * (l / n / 0.0225)), kc3S(mix3(tor.F, hd.F), 0.72 * sc), p); } }
  const lb = (a, b, r, hn) => kc3Bar(E, 'bone', M.bone, a, b, r * sc, hn), two = (a, b, r) => { const o2 = kc3S(tor.F, 0.0115 * sc), o3 = kc3S(tor.F, -0.0115 * sc); lb([a[0] + o2[0], a[1] + o2[1], a[2] + o2[2]], [b[0] + o2[0] * 0.8, b[1] + o2[1] * 0.8, b[2] + o2[2] * 0.8], r, tor.F); lb([a[0] + o3[0], a[1] + o3[1], a[2] + o3[2]], [b[0] + o3[0] * 0.8, b[1] + o3[1] * 0.8, b[2] + o3[2] * 0.8], r * 0.75, tor.F); };
  lb(P.shL, P.elL, 0.40); lb(P.shR, P.elR, 0.40); two(P.elL, P.haL, 0.26); two(P.elR, P.haR, 0.26); lb(P.hpL, P.knL, 0.46); lb(P.hpR, P.knR, 0.46); two(P.knL, P.ftL, 0.30); two(P.knR, P.ftR, 0.30);
  // ---- organs
  if (K.gore) { kc3U('1f', 'uSoft', 1); org.forEach((q) => { kc3U('1f', 'uCut', 1); const k = q[6] === 'heart' ? beat : 1; put(q[0], q[1], kc3S(q[2], k), kc3S(q[3], k), kc3S(q[4], k), q[5]); }); kc3U('1f', 'uCut', 1); kc3U('1f', 'uSoft', 0.6); put('vessels', M.vessels, Sx, Ux, Fx, P.hip); kc3U('1f', 'uCut', 0); }
  // ---- the skull: solid far side and face, the near half of the vault clear
  const sIn = pl.evs.find((e) => e.ref === 'skullIn'), sOut = pl.evs.find((e) => e.ref === 'skullOut'), iT = K.dmg.skullIn, oT = K.dmg.skullOut, a1 = iT !== undefined ? K.ct - iT : -1, a2 = oT !== undefined && K.through !== false ? K.ct - oT : -1, hp = (e) => kcTrack(K, e.s, [0, 0, 0]);
  kc3U('4f', 'uHole1', 0, 0, 0, 0); kc3U('4f', 'uHole2', 0, 0, 0, 0); if (sIn && a1 >= 0) { const p = hp(sIn); kc3U('4f', 'uHole1', p[0] - c.x, p[1] - c.y, p[2] - c.z, 0.007 + 0.006 * K.gk); kc3U('4f', 'uBr1', p[0] - c.x, p[1] - c.y, p[2] - c.z, 0.014 + 0.022 * K.gk); } if (sOut && a2 >= 0) { const p = hp(sOut); kc3U('4f', 'uHole2', p[0] - c.x, p[1] - c.y, p[2] - c.z, 0.012 + 0.012 * K.gx); kc3U('4f', 'uBr2', p[0] - c.x, p[1] - c.y, p[2] - c.z, K.burst ? 0.3 : 0.034 + 0.040 * K.gx); }
  kc3U('3f', 'uBrV', a1, K.burst && K.dmg.burst !== undefined && K.ct > K.dmg.burst ? K.ct - K.dmg.burst : a2, K.burst ? 0.7 : 0.30 + 0.25 * K.gx); kc3U('4f', 'uCr', a1 >= 0 ? 0.13 * (1 - Math.exp(-a1 * 2.6)) * (0.5 + 0.7 * K.gk) : 0, a2 >= 0 ? 0.17 * (1 - Math.exp(-a2 * 3)) * (0.5 + 0.7 * K.gk) : 0, h1 ? K.ct - K.dmg.skin0 : 0, h2 ? K.ct - K.dmg.skin1 : 0);
  { const q = kcLoc(hd, 0, 0.04 * ss, -0.022 * ss, [0, 0, 0]); K.spl3 = [q[0] - c.x, q[1] - c.y, q[2] - c.z]; kc3U('4f', 'uSpl', ...K.spl3, 0); }
  put('skull', M.skull, hs, hu, hf, P.head); K.skull3 = [hs, hu, hf, P.head]; put('jaw', M.bone, hs, hu, hf, P.head);
  if (part2) kc3U('1f', 'uSweepW', 0);
  // the ring in the air as it goes in, and as it comes out
  const ri = (t0, p, k) => { const a = K.ct - t0; if (a < 0 || a > 0.75 || !kcProj(c, p[0], p[1], p[2], kcQ)) return null; return [kcQ[0], kcQ[1], (0.02 + 0.42 * easeOut(a / 0.75)) * kcQ[2], 9 * k * (1 - a / 0.75) * (1 - a / 0.75)]; }; return (h2 && ri(K.dmg.skin1, exi, 1)) || (h1 && ri(K.dmg.skin0, ent, 0.8)) || null;
}
// last of all, over everything: the clear half of the skull, and the outline of the body in glass
function kc3Skin(E, K) {
  const gl = E.gl, U = E.U, g = K.glass3 || 0; if (g < 0.01 || !K.fig) return; KC3.cur = null; gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
  if (K.skull3) { const q = K.skull3; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); kc3U('1f', 'uAl', g); kc3Put(E, 'skull', KC3_MAT.skullGlass, q[0], q[1], q[2], q[3][0], q[3][1], q[3][2]); }
  const h = K.hole3, c = E.c; kc3U('4f', 'uHole1', h[0][0] - c.x, h[0][1] - c.y, h[0][2] - c.z, h[2] ? 0.001 : 0); kc3U('4f', 'uHole2', h[1][0] - c.x, h[1][1] - c.y, h[1][2] - c.z, h[3] ? 0.001 : 0);
  kc3U('1f', 'uSoft', 0.12); kc3Col(E, K.gore ? [0.12, 0.40, 0.54] : [0.3, 0.55, 0.75]); kc3U('1f', 'uAl', g); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); K.hatStep = 1; kc3Figure(E, K, K.fig, 1, 0, 0, KC3_MAT.mark); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.EQUAL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MIN); kc3Figure(E, K, K.fig, 1, 0, 0); gl.blendEquation(gl.FUNC_ADD); K.hatStep = 0; gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); kc3U('1f', 'uSoft', 0); gl.depthMask(true);
}
// the film's own spray (src/21_killcam.js moves it), as cards
function kc3Parts(K, par) { const ps = K.parts; for (let i = 0; i < ps.length && par.length < 2500; i++) { const p = ps[i], u = clamp(p.age / p.life, 0, 1), sd = kcHash(p.r * 9173 + i * 0.0), k = p.k; let s = p.r, st = 0, al = 1; if (k === 9) { s = p.r * (1.6 + 2.6 * Math.sqrt(u)); al = 0.5 * smooth(p.age / 0.03) * (1 - u) * (1 - u); } else if (k === 0) { s = p.r * (1.8 + 3.6 * u); al = 0.5 * (1 - u) * (1 - u); } else if (k === 4 || k === 12) { s = p.r * (1.4 + 3 * u); al = 0.4 * (1 - u); } else if (k === 7) { s = p.r * 0.4; st = 0.012; al = 1 - u; } else { const fade = clamp((p.life - p.age) / 0.06, 0, 1); s = p.r * (k === 1 ? 0.85 : k === 2 ? 0.55 : k === 10 ? 0.85 : 0.8) * fade; st = p.stuck ? 0 : k === 1 ? 0.0042 : 0; if (s < 0.0004) continue; } par.push([p.x, p.y, p.z, s, p.vx * st, p.vy * st, p.vz * st, st ? sd : (p.rot || 0) * 0.16 + sd, k, u, al]); } }
function kc3Cards(E, K, par, Lt) {
  if (!par.length) return; const gl = E.gl, P = KC3.P.part, U = P.u, c = E.c, d = KC3.pd; gl.useProgram(P.p); gl.uniformMatrix4fv(U.uVP, false, kc3VP); gl.uniform3f(U.uR, c.rx, 0, c.rz); gl.uniform3f(U.uU, c.ux, c.uy, c.uz); gl.uniform3fv(U.uKey, Lt.key); gl.uniform3fv(U.uKeyD, Lt.kd); gl.uniform3fv(U.uSkyT, Lt.skT); gl.uniform3fv(U.uSkyB, Lt.skB); gl.uniform3fv(U.uRim, Lt.rim); gl.uniform4f(U.uFoc, Lt.foc, Lt.ap, Lt.coc > 0.5 ? 1 : 0.1, 0); gl.uniform1f(U.uTime, K.T); gl.uniform1i(U.uNz, 6); kc3U('1i', 'uCov', KC3.cov ? 1 : 0); gl.bindVertexArray(KC3.pv); gl.bindBuffer(gl.ARRAY_BUFFER, KC3.pb);
  const hard = (k) => k === 1 || k === 2 || k === 3 || k === 5 || k === 6 || k === 8 || k === 10 || k === 11; for (let ps = 0; ps < 2; ps++) { let n = 0; const L = par.filter((q) => hard(q[8]) === (ps === 0)).slice(0, 2590); if (ps) L.sort((a, b) => (b[0] - c.x) * c.fx + (b[1] - c.y) * c.fy + (b[2] - c.z) * c.fz - (a[0] - c.x) * c.fx - (a[1] - c.y) * c.fy - (a[2] - c.z) * c.fz); for (const q of L) { const o = n++ * 12; d[o] = q[0] - c.x; d[o + 1] = q[1] - c.y; d[o + 2] = q[2] - c.z; d[o + 3] = q[3]; d[o + 4] = q[4]; d[o + 5] = q[5]; d[o + 6] = q[6]; d[o + 7] = q[7]; d[o + 8] = q[8]; d[o + 9] = q[9]; d[o + 10] = q[10]; d[o + 11] = 0; } if (!n) continue; gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 12); gl.uniform1i(U.uPass, ps); if (ps) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, KC3.cov ? gl.ONE : gl.ZERO, KC3.cov ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); gl.depthMask(false); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.depthMask(true); }
  KC3.cur = null;
}
