import * as THREE from 'three'
const head = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 aCol, aTint; attribute vec4 aAux; attribute vec4 aEx;
varying vec3 vN, vCol, vTint, vView; varying vec4 vAux; varying vec4 vEx;
`
const body = /* glsl */`
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 world = modelMatrix * vec4(transformed, 1.);
vN = normalize(mat3(modelMatrix) * objectNormal);
vCol = aCol; vTint = aTint; vAux = aAux; vEx = aEx; vView = cameraPosition - world.xyz;
gl_Position = projectionMatrix * viewMatrix * world;
`
export const shared = { light: { value: new THREE.Vector3(-.42, .5, .76).normalize() }, mode: { value: 0 }, view: { value: new THREE.Vector2(1, 1) }, face: { value: null }, paint: { value: null }, sun: { value: new THREE.Vector3(.80, .66, .40).normalize() }, capeShade: { value: 1 }, ringShift: { value: 0 }, lineScale: { value: 1 }, ghost: { value: 0 } }
export const cel = () => new THREE.ShaderMaterial({ uniforms: shared, side: THREE.DoubleSide,
  vertexShader: head + 'void main(){' + body + '}',
  fragmentShader: /* glsl */`
uniform vec3 light; uniform float mode, capeShade, ringShift, ghost; uniform sampler2D face, paint;
varying vec3 vN, vCol, vTint, vView; varying vec4 vAux; varying vec4 vEx;
void main(){
  float kind = vAux.x; vec3 n = normalize(vN); bool inner = !gl_FrontFacing; if (inner) n = -n;
  if (mode > 1.5) { gl_FragColor = vec4(normalize((viewMatrix * vec4(n, 0.)).xyz) * .5 + .5, 1.); return; }
  // two flat tones: the edge is only as soft as one pixel
  float shade = vAux.z + (kind < .5 ? vEx.y * capeShade : 0.);
  float d = dot(n, light) - shade, edge = kind > 2.5 && kind < 3.5 ? .02 : kind > .5 && kind < 1.5 ? .05 : .16;
  if (kind > 1.5 && kind < 2.5 && abs(vEx.x - .77) < .001) d += .03 * (abs(fract(vEx.y / 11.) - .5) - .25) * smoothstep(86., 60., vAux.y); // drawn jags where the light ends near the crown
  float w = max(fwidth(d) * .75, .004), lit = smoothstep(edge - w, edge + w, d);
  vec3 base = vCol, dark = vTint;
  if (kind > 2.5 && kind < 3.5 && vEx.y > 0.) { vec3 t = texture2D(face, vEx.xy).rgb; base = t; dark = t * vTint / vCol; }
  bool painted = kind > 4.5 && kind < 5.5, ball = kind > 5.5 && kind < 6.5, coat = kind > 6.5 && kind < 7.5;
  if (painted) { base = texture2D(paint, vEx.xy).rgb; float l = dot(base, vec3(.3, .6, .1)); dark = base.r - base.b > .08 && l > .8 ? vec3(.878, .698, .651) : base * mix(vec3(.60, .58, .60), vec3(.75, .76, .84), smoothstep(.3, .8, l)); }
  if (coat && inner) { base = vec3(.93, .47, .15); dark = vec3(.70, .31, .09); }
  if (ball) { vec2 q = abs(vEx.xy); float s = min(min(1. - q.x, 1. - q.y), abs(q.y - .34)), a = fwidth(s) * .8, m = smoothstep(.022 + a, .022 - a, s); base = mix(base, vec3(.52, .54, .62), m); dark = mix(dark, vec3(.40, .42, .50), m); }
  if (mode > .5) { if (coat && inner) dark = vec3(.40, .48, .60); base = vec3(.72, .79, .86); dark = vec3(.47, .56, .68); if (kind > 2.5 && kind < 3.5 && vEx.y > 0.) { float g = dot(texture2D(face, vEx.xy).rgb, vec3(.3, .6, .1)); float m = smoothstep(.62, .5, g); base = mix(base, vec3(.25, .32, .42), m); dark = mix(dark, vec3(.2, .26, .36), m); } }
  vec3 col = mix(dark, base, lit);
  if (inner && !coat) col = dark * .82;
  else if (mode < .5) {
    if (kind > 1.5 && kind < 2.5 && abs(vEx.x - .77) < .001) { // the continuous sheet: angle, distance to the cut edge
      float a = vEx.y, r = vAux.y; col = mix(col, col * vec3(.972, .984, 1.), smoothstep(84., 138., r)); col = mix(col, min(col * 1.03, vec3(1.)), smoothstep(70., 56., r));
      // shade beside the split on her right and along the locks that lie under a neighbour
      float g = 0., e, w1; vec3 S[4]; S[0] = vec3(256.6, 116., 7.); S[1] = vec3(281.5, 138., 3.6); S[2] = vec3(245.6, 100., 3.2); S[3] = vec3(226., 128., 4.);
      for (int i = 0; i < 4; i++) { e = min(a - S[i].x, S[i].x + S[i].z * smoothstep(S[i].y, 160., r) - a); if (i == 2) e = min(S[i].x - a, a - S[i].x + S[i].z * smoothstep(S[i].y, 160., r) * 2.); w1 = fwidth(a) * .8; g = max(g, smoothstep(-w1, w1, e) * step(S[i].y, r)); }
      col = mix(col, dark, g * 0.);
      // shine: fine upright strokes of uneven length in a soft band
      float c0 = 80.5 + ringShift + 4.5 * exp(-pow((a - 62.) / 24., 2.)), m = 0., near = smoothstep(1.3, .35, fwidth(a));
      for (int i = 0; i < 3; i++) { float fi = float(i), s = a / (2.5 - .72 * fi) + fi * 13.7 + (r - c0) * .012, cell = floor(s), f = abs(fract(s) - .5) * 2., q = fract(sin((cell + fi * 71.) * 12.98) * 437.5), q2 = fract(sin((cell + fi * 37.) * 78.23) * 143.7), k = (2.6 + 9. * q * q) * (1. - .85 * f * f) - abs(r - c0 - 5. * (q2 - .5)); m = max(m, smoothstep(-1.4, 2.2, k) * (i == 0 ? 1. : i == 1 ? .85 : .7) * (.55 + .45 * q2)); }
      m = mix(smoothstep(7., 1., abs(r - c0)) * .6, m, near); col = mix(col, lit > .5 ? vec3(1.) : vec3(.905, .915, .95), m * mix(.62, .96, lit) * step(.5, vEx.z));
    } else if (kind > 1.5 && kind < 2.5) {
      float u = vEx.y, id = vEx.x, t = vEx.z, sd = vEx.w, h1 = fract(id * 17.31), h2 = fract(id * 43.17), h3 = fract(id * 91.7); bool pale = vCol.b > .5 && vCol.r > .6;
      // grey runs up one side of each lock from the tip, and there is a wedge of shade at the parting
      float e = sd * u - (1.18 - 1.05 * smoothstep(.42 + .16 * h1, 1.02, t)), ae = fwidth(e) + .002; col = mix(col, dark, smoothstep(-ae, ae, e) * step(.001, abs(sd)));
      float p = .20 + .10 * h2 - t - .10 * abs(u - .3 * (h1 - .5)), ap = fwidth(p) + .002; if (abs(sd) > .001 && t < .3) col = mix(col, dark, smoothstep(-ap, ap, p) * 0.);
      if (pale && id != .31) { // clustered shine, every lock at its own height
        float c0 = 81. + ringShift + (h1 - .5) * 9., s = u * 2.6 + h2 * 7., cell = floor(s), f = abs(fract(s) - .5) * 2., amp = fract(sin((cell + h3 * 31.) * 12.98) * 437.5);
        float k = (1.5 + 10. * amp) * (1. - f * f) - abs(vAux.y - c0 - 2. * (amp - .5)) - 3.5 * step(.86, abs(u)), a1 = fwidth(k) + .001;
        float m = smoothstep(-a1 - .6, a1 + 1.4, k) * step(.18, amp); col = mix(col, vec3(1.), m * step(vAux.y, 108.) * (.25 + .75 * lit) * step(.16, t)); }
      // fine drawn strands: thin lines that start and stop along the lock
      float w1 = fwidth(u) * .75 + .002, near = smoothstep(.22, .07, fwidth(u)); for (int i = 0; i < 3; i++) { float fi = float(i), r1 = fract(id * (23.7 + 11.3 * fi)), r2 = fract(id * (57.1 + 7.9 * fi)), u0 = (r1 - .5) * 1.35 + .10 * sin(t * 5. + r2 * 6.), a0 = .10 + .45 * r2, a1 = a0 + .22 + .35 * r1, w = w1 * smoothstep(a0, a0 + .1, t) * smoothstep(a1, a1 - .12, t); if (abs(sd) > .001) col = mix(col, dark * vec3(.74, .74, .80), smoothstep(w, w * .4, abs(u - u0)) * step(.0021, w) * (i == 2 ? .22 : .42) * near); }
    }
    if (kind > 3.5 && kind < 4.5) { float s = dot(n, normalize(light + normalize(vView))); col = mix(col, vec3(1.), smoothstep(.93, .94, s)) ; }
    if (dot(base, vec3(1.)) < .95 && kind != 2. && !(kind < .5 && vEx.x < -.5) && !(painted && vEx.z < -.5)) { float g = dot(n, normalize(light * vec3(1.3, .8, .7) + normalize(vView))); col = mix(col, col * 1.32 + .01, smoothstep(.966, .971, g)); } // satin glint on black cloth
    float f = 1. - abs(dot(n, normalize(vView))); // thin rim from the horizon behind her
    if (kind < 2.5) col = mix(col, min(col * 1.18 + vec3(.07), vec3(1.)), smoothstep(.80, .83, f) * step(0., n.x * .9 + .35) * .55 * (kind > .5 && kind < 1.5 ? .5 : 1.));
  }
  gl_FragColor = vec4(mix(col, col * vec3(.55, .57, .60), ghost), 1.);
}` })
export const outline = () => new THREE.ShaderMaterial({ uniforms: shared, side: THREE.BackSide,
  vertexShader: head + 'uniform vec2 view; uniform float lineScale; void main(){' + body + /* glsl */`
  // push the back faces outward in screen space: an even ink line at any distance
  vec4 m = projectionMatrix * viewMatrix * (world + vec4(vN, 0.)); vec2 dir = (m.xy / m.w - gl_Position.xy / gl_Position.w) * view; float l = length(dir);
  float far = clamp(900. / gl_Position.w, .45, 1.5); if (aAux.x > 1.5 && aAux.x < 2.5) far *= clamp(1100. / gl_Position.w, .55, 1.);
  if (l > 1e-6) gl_Position.xy += dir / l / view * (aAux.x > 4.5 && aAux.x < 5.5 ? 1.5 : 1.8) * lineScale * aAux.w * far * gl_Position.w * min(1., l * 40.);
  gl_Position.z += .00012 * gl_Position.w;
}`,
  fragmentShader: `uniform float mode; uniform sampler2D paint; varying vec3 vTint, vN, vCol, vView; varying vec4 vAux; varying vec4 vEx; vec3 inkOf(){ vec3 c = texture2D(paint, vEx.xy).rgb; float hi = max(c.r, max(c.g, c.b)), sa = (hi - min(c.r, min(c.g, c.b))) / max(hi, .01); vec3 k = c / max(hi, .01); return mix(vec3(.17, .15, .18), k * k * vec3(.70, .60, .66) * smoothstep(.1, .6, hi), smoothstep(c.r > c.b ? .04 : .10, c.r > c.b ? .11 : .28, sa) * smoothstep(.25, .5, hi)); }  void main(){ if (mode > 1.5) discard; gl_FragColor = vec4(mode > .5 ? vec3(.17, .23, .33) : (vAux.x > 4.5 && vAux.x < 5.5 ? inkOf() : vAux.x > 1.5 && vAux.x < 2.5 ? vTint * vec3(.52, .46, .54) : vTint * (vAux.x > 2.5 && vAux.x < 3.5 || vAux.x > .5 && vAux.x < 1.5 ? vec3(.66, .46, .44) : vec3(.36, .28, .32))), 1.); }` })

// The hard black shadow of the original drawing: the same mesh pressed flat on the floor along the sun
export const floorShadow = () => new THREE.ShaderMaterial({ name: 'shadow', uniforms: shared, side: THREE.DoubleSide,
  vertexShader: head + 'uniform vec3 sun; void main(){' + body + ' vec4 f = vec4(world.xyz - sun * (world.y / sun.y), 1.); f.y = .7; gl_Position = projectionMatrix * viewMatrix * f; }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(.075, .07, .08, 1.); }' })
