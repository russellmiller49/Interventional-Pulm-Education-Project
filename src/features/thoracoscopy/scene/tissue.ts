import {
  BackSide,
  Color,
  Data3DTexture,
  DataTexture,
  DoubleSide,
  FrontSide,
  HalfFloatType,
  DataUtils,
  LinearFilter,
  ClampToEdgeWrapping,
  RGBAFormat,
  RGFormat,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  UnsignedByteType,
  Vector3,
  Vector4,
} from 'three'

import type { Anatomy, Part } from '../engine/anatomy'
import type { Look } from '../engine/disease'
import type { Pockets } from '../engine/pockets'
import type { Vec3 } from '../engine/vec'

export function sharedUniforms(anatomy: Anatomy) {
  const [lon, lat] = anatomy.info.map
  const half = new Uint16Array(anatomy.reach.length)
  anatomy.reach.forEach((v, i) => {
    half[i] = DataUtils.toHalfFloat(v)
  })
  const reach = new DataTexture(half, lon, lat, RedFormat, HalfFloatType)
  reach.wrapS = RepeatWrapping
  reach.wrapT = ClampToEdgeWrapping
  reach.magFilter = LinearFilter
  reach.minFilter = LinearFilter
  reach.needsUpdate = true
  return {
    uReach: { value: reach },
    uCentre: { value: new Vector3(...anatomy.info.lungCentre) },
    uOpen: { value: 0 },
    uBreath: { value: 0 },
    uBeat: { value: 0 },
    uTime: { value: 0 },
    uLight: { value: new Vector3() },
    uAxis: { value: new Vector3(0, 0, -1) },
    uPower: { value: 1 },
    uAmbient: { value: 1 },
    uFluid: { value: 999 },
    /** Fluid in pockets: height, tilt, bulge and seed of each septum, and the level in each pocket. */
    uWalls: { value: 0 },
    uSepta: { value: [new Vector4(), new Vector4()] },
    uLevels: { value: new Vector3(999, 999, 999) },
    uFluidColour: { value: new Color('#b98a35') },
    uFluidClear: { value: 0.03 },
    uRedness: { value: 0 },
    uPlaque: { value: 0 },
    uRind: { value: 0 },
    uFibrin: { value: 0 },
    uPeel: { value: 0 },
    uCarbon: { value: 0.5 },
  }
}
export type SharedUniforms = ReturnType<typeof sharedUniforms>

const NOISE = /* glsl */ `
float hash31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ return vnoise(p)*.55 + vnoise(p*2.1+7.3)*.28 + vnoise(p*4.3+1.7)*.17; }
`

const VERTEX = /* glsl */ `
#include <common>
${NOISE}
#ifdef NODULE
attribute vec3 aLook;
varying vec3 vLook;
#endif
#ifdef DUST
attribute float aTalc;
varying float vTalc;
#endif
attribute vec4 color;
uniform sampler2D uReach; uniform vec3 uCentre; uniform float uOpen, uBreath, uBeat;
varying vec3 vWorld, vN, vRest, vTint; varying vec2 vUv2; varying float vSeat;
float reach(vec3 u){ return texture2D(uReach, vec2(atan(u.z,u.x)/6.2831853, acos(clamp(u.y,-1.,1.))/3.1415927)).r; }
vec3 opened(vec3 q){ vec3 d = q - uCentre; return uCentre + d * mix(1., reach(normalize(d)), uOpen); }
void main(){
  vec4 w = vec4(position, 1.); vec3 n = normal; vSeat = 1.;
#ifdef USE_INSTANCING
  w = instanceMatrix * w; n = mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2])));
  vLook = aLook; vSeat = position.z;
#endif
  w = modelMatrix * w; vec3 p = w.xyz; n = normalize(mat3(modelMatrix) * n);
#ifdef NODULE
  // Lumps on the lump: deposits are never smooth.
  float tall = length(instanceMatrix[2].xyz), wide = length(instanceMatrix[0].xyz);
  vec3 q = p / (wide*.62), g = vec3(vnoise(q+vec3(.2,0,0))-vnoise(q-vec3(.2,0,0)), vnoise(q+vec3(0,.2,0))-vnoise(q-vec3(0,.2,0)), vnoise(q+vec3(0,0,.2))-vnoise(q-vec3(0,0,.2)))/.4;
  p += normalize(instanceMatrix[2].xyz) * (vnoise(q)-.42) * tall * .75 * smoothstep(0.,.5,position.z);
  g -= n*dot(g,n); n = normalize(n - g*tall/wide*1.1*smoothstep(0.,.5,position.z));
#endif
  vRest = p; vTint = color.rgb; vUv2 = uv;
#ifdef DUST
  vTalc = aTalc;
#endif
#ifdef LUNG
  vec3 t = normalize(cross(n, abs(n.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))), b = cross(n, t);
  p = opened(p);
  n = normalize(cross(opened(vRest + t*2.) - p, opened(vRest + b*2.) - p));
  p += vec3(0,1,0) * uBreath * .35;
#endif
#ifdef WALL
  // The lens holds the tissue it rests on.
  p.y += uBreath * color.g * smoothstep(2., 24., distance(p, cameraPosition));
  p -= n * uBeat * color.b;
#endif
  vWorld = p; vN = n;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

/** Which pocket a point lies in. The same line as `septumHeight` in `engine/pockets.ts`. */
const POCKETS = /* glsl */ `
uniform vec4 uSepta[2]; uniform vec3 uLevels; uniform int uWalls;
int pocketAt(vec3 p){
  int k = 0;
  for (int i=0;i<2;i++){ vec4 s = uSepta[i]; if (i < uWalls && p.y < s.x + s.y*p.z + s.z*sin(p.x/23.+s.w)*cos(p.z/27.+s.w*2.)) k++; }
  return k;
}
`

/** Light, fluid and output shared by tissue and instruments. */
const LIGHT = /* glsl */ `
uniform vec3 uLight, uAxis, uFluidColour; uniform float uPower, uAmbient, uFluid, uFluidClear, uTime;
${POCKETS}
float levelAt(vec3 p){ if (uWalls == 0) return uFluid; int k = pocketAt(p); return k == 0 ? uLevels.x : k == 1 ? uLevels.y : uLevels.z; }
float ggx(float nh, float a){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
vec3 lit(vec3 albedo, vec3 n, vec3 wetN, float rough, float wet, float ao, float metal){
  vec3 toL = uLight - vWorld; float d2 = dot(toL,toL); vec3 L = toL/sqrt(d2);
  vec3 V = normalize(cameraPosition - vWorld); vec3 H = normalize(L+V);
  float cone = smoothstep(.42,.93,dot(-L,uAxis));
  float e = uPower * mix(.16,1.,cone) / (d2 + 90.);
#ifdef TOOL
  // An instrument right at the lens sits beside the beam, not in it.
  e *= smoothstep(0.,26.,sqrt(d2)) * .8 + .05;
#endif
#ifdef CORD
  e *= smoothstep(0.,45.,sqrt(d2)) * .62 + .03;
#endif
  float nl = max(dot(n,L),0.);
  float skin = mix(pow(nl,.85), nl*.5+.5, .16);
  vec3 bounce = uAmbient * vec3(1.,.50,.36);
  vec3 c = albedo * (1.-metal*.6) * (e * skin * vec3(1.,.985,.95) + bounce * mix(.25,1.,ao));
  float nh = max(dot(wetN,H),0.), vh = max(dot(V,H),0.), nv = max(dot(wetN,V),.05);
  float f0 = mix(.035,.55,metal); float fr = f0 + (1.-f0)*pow(1.-vh,5.);
  float vis = .25/max(max(dot(wetN,L),.05)*nv,.12);
  float sharp = min(ggx(nh,rough*rough), 220.) * fr * vis * 2.6;
  float broad = ggx(max(dot(n,H),0.), .32) * .04;
  c += e * nl * (sharp * wet + broad * wet) * vec3(1.,.99,.96);
  // The wet film also mirrors the lit chest around it.
  c += bounce * wet * (.02 + .5*pow(1.-nv,5.)) * vec3(1.,.8,.7);
  return c;
}
vec3 underFluid(vec3 c){
  float near0 = levelAt(cameraPosition);
  // A septum belongs to the pocket it is seen from.
  float far0 = levelAt(vWorld + normalize(cameraPosition - vWorld)*2.);
  float level = vWorld.x > far0 ? far0 : near0;
  float deep = vWorld.x - level;
  float camDeep = cameraPosition.x - near0 > 0. ? cameraPosition.x - near0 : min(cameraPosition.x - level, 0.);
  if (deep <= 0. && camDeep <= 0.) return c;
  float whole = distance(vWorld, cameraPosition);
  float run = deep > 0. && camDeep > 0. ? whole : whole * (deep > 0. ? deep/(deep-camDeep) : camDeep/(camDeep-deep));
  vec3 k = uFluidClear * (vec3(1.12) - uFluidColour);
  vec3 through = exp(-run * k * 2.1);
  vec3 toL = uLight - vWorld; float near = max(whole - run, 6.);
  float glow = uPower * .85 / (near*near + 200.) + uAmbient * 1.5;
  c *= 1. - .35*smoothstep(1.4,.0,abs(deep))*step(0.,deep);
  return c * through + uFluidColour * uFluidColour * 1.5 * glow * (1. - through);
}
`

const FRAGMENT = /* glsl */ `
#include <common>
varying vec3 vWorld, vN, vRest, vTint; varying vec2 vUv2; varying float vSeat;
#ifdef NODULE
varying vec3 vLook;
#endif
#ifdef DUST
varying float vTalc;
#endif
#ifdef SEPTUM
uniform vec4 uTears[TEARS]; uniform int uTorn; uniform float uDown;
#endif
uniform sampler2D uMap, uBump, uMask; uniform vec2 uBumpSize; uniform float uFlip;
uniform float uRedness, uPlaque, uRind, uFibrin, uPeel, uCarbon, uOpen;
${NOISE}
${LIGHT}
vec3 bend(vec3 n, vec3 m, vec2 uv, float s){
  vec3 q0=dFdx(vWorld), q1=dFdy(vWorld); vec2 st0=dFdx(uv), st1=dFdy(uv);
  vec3 q1p=cross(q1,n), q0p=cross(n,q0);
  vec3 T=q1p*st0.x+q0p*st1.x, B=q1p*st0.y+q0p*st1.y;
  float det=max(dot(T,T),dot(B,B)); float k = det==0.?0.:inversesqrt(det);
  return normalize(T*(m.x*k*s)+B*(m.y*k*s)+n*m.z);
}
vec3 ripple(vec3 n, vec3 p, float size, float s){
  float e=.35*size; vec3 q=p/size; float c=vnoise(q);
  vec3 g=vec3(vnoise(q+vec3(.35,0,0))-c, vnoise(q+vec3(0,.35,0))-c, vnoise(q+vec3(0,0,.35))-c)/.35;
  g-=n*dot(g,n); return normalize(n - g*s);
}
// Rounded islands, longer along the ribs than across them.
float plaqueField(vec3 p, float share){
  vec3 q = p/vec3(34.,21.,34.); q += (vec3(vnoise(p/11.),vnoise(p/11.+7.),vnoise(p/11.+13.))-.5)*.15;
  vec3 c = floor(q); float best = -1.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){
    vec3 o = c+vec3(i,j,k); float h = hash31(o+3.7); if (h > share) continue;
    vec3 at = o+.25+.5*vec3(hash31(o+11.1),hash31(o+23.3),hash31(o+41.9));
    best = max(best, .34+.24*hash31(o+57.)-distance(q,at));
  }
  return best;
}
// Powder: specks where it is thin, a dull white coat where it is thick, cakes where it is heaped.
float powder(float dose, vec3 p){
  float m = clamp(dose*2.6, 0., 1.), grain = vnoise(p*4.6);
  float drift = vnoise(p/1.3)*.5 + vnoise(p/4.7)*.3 + grain*.2;
  return smoothstep(1.0-m*1.02, 1.24-m*1.02, drift + .12);
}
void main(){
  float talc = 0.;
  vec3 n = normalize(vN) * uFlip; vec3 albedo; float ao = vTint.r, rough = .34, wet = 1.; vec3 fine = n;
  vec3 mask = vec3(0.);
#ifdef LUNG
  vec3 w = pow(abs(n), vec3(5.)); w /= w.x+w.y+w.z; vec3 q = vRest/60.;
  vec3 t = texture2D(uMap,q.zy).rgb*w.x + texture2D(uMap,q.xz).rgb*w.y + texture2D(uMap,q.xy).rgb*w.z;
  vec3 nx=texture2D(uBump,q.zy).xyz*2.-1., ny=texture2D(uBump,q.xz).xyz*2.-1., nz=texture2D(uBump,q.xy).xyz*2.-1.;
  vec3 bumpv = vec3(0.,nx.y,nx.x)*w.x + vec3(ny.x,0.,ny.y)*w.y + vec3(nz.xy,0.)*w.z;
  fine = normalize(n + bumpv*mix(.62,.30,uOpen));
  float patchy = fbm(vRest/19.);
  vec3 fallen = mix(vec3(.30,.085,.080), vec3(.46,.17,.14), patchy);
  vec3 aired = mix(vec3(.72,.40,.34), vec3(.82,.55,.48), patchy);
  albedo = mix(fallen, aired, smoothstep(.0,.85,uOpen*.9 + (t.g-.5)*.18 + (patchy-.5)*.5));
  albedo *= mix(1., .80 + .28*t.g, .8);
  albedo = mix(albedo, albedo*vec3(.72,.66,.68), t.r*.55);
  albedo = mix(albedo, vec3(.035,.032,.04), clamp(t.b*uCarbon*1.25,0.,.92));
  rough = .30;
  float peel = smoothstep(1.05-uPeel*1.0, 1.25-uPeel*1.0, fbm(vRest/14.)+.35) * step(.001,uPeel);
  vec3 rindC = mix(vec3(.74,.62,.48), vec3(.86,.79,.68), vnoise(vRest/4.));
  albedo = mix(albedo, rindC, peel*.92); fine = normalize(mix(fine, ripple(n,vRest,3.2,.5), peel));
#elif defined(NODULE)
  // aLook: 0 tumour .. 1 granuloma, tint, redness of the base
  fine = ripple(ripple(n, vRest, 2.4, .35), vRest, .7, .10);
  float mott = vnoise(vRest/1.7);
  vec3 tum = mix(vec3(.70,.44,.35), vec3(.82,.62,.50), mott);
  tum = mix(tum, vec3(.66,.28,.23), vLook.y*.6);
  tum = mix(tum, vec3(.80,.63,.45), vLook.x);
  float ves = smoothstep(.05,.0,abs(vnoise(vRest/1.7+3.)-.5)) * (1.-vLook.x);
  tum = mix(tum, vec3(.50,.09,.08), ves*.18);
  albedo = mix(vec3(.60,.22,.17), tum, smoothstep(.02,.42,vSeat));
  ao = mix(.35,1.,smoothstep(0.,.5,vSeat)); rough=.30;
#elif defined(SEPTUM)
  // Fibrin: a soft, wet, yellow sheet of matted strands, torn where the forceps went through.
  float hole = 99.;
  for (int i=0;i<TEARS;i++){ if (i >= uTorn) break; hole = min(hole, distance(vRest,uTears[i].xyz) - uTears[i].w); }
  hole += (fbm(vRest/3.2)-.5)*8. + (vnoise(vRest/.9)-.5)*1.6;
  // Opened wide, it comes down and leaves a fringe on the lung and the wall.
  float inset = min(vTint.g, 1.-vTint.g)*2.;
  hole = min(hole, 30.*(.24 - inset + (fbm(vRest/7.)-.5)*.5 + 1.2*(1.-uDown)));
  if (hole < 0.) discard;
  float rag = smoothstep(3.6,.0,hole);
  // Fibres run from the lung to the wall and cross one another at a slant.
  vec2 at = vUv2 + 7.*vec2(vnoise(vRest/16.), vnoise(vRest/16.+7.));
  #define RIDGE(a,b,s) (1.-abs(2.*vnoise(vec3(dot(at,a),dot(at,b),s))-1.))
  float strand = pow(RIDGE(vec2(.030,.012),vec2(-.05,.21),2.), 9.);
  strand = max(strand, .55*pow(RIDGE(vec2(.040,-.030),vec2(.10,.24),9.), 10.));
  strand = max(strand, .28*pow(RIDGE(vec2(.09,.05),vec2(-.20,.55),17.), 5.));
  float thick = fbm(vRest/12.+3.), mat = fbm(vRest/3.4+11.);
  albedo = mix(vec3(.47,.29,.15), vec3(.73,.56,.31), smoothstep(.22,.72,thick*.7+mat*.3));
  albedo = mix(albedo, vec3(.86,.74,.49), clamp(strand*.6+rag*.55+smoothstep(.5,.8,mat)*.4,0.,1.));
  albedo = mix(albedo, vec3(.50,.13,.08), .4*smoothstep(.70,.86,vnoise(vRest/8.+20.)));
  if (dot(n, cameraPosition - vWorld) < 0.) n = -n;
  fine = ripple(ripple(ripple(n, vRest, 9., .7), vRest, 3., .45), vRest, 1., .2);
  ao = mix(.62,1.,clamp(thick*.8+strand*.5,0.,1.)); rough = .24;
#elif defined(CORD)
  // Collagen: every fibre and vessel runs from one surface to the other. vUv2: mm along, place across.
  float seed = vTint.b*91.;
#ifdef VEIL
  vec2 wide = vec2(vUv2.y, 0.);
#else
  vec2 wide = vec2(cos(vUv2.y*6.2832), sin(vUv2.y*6.2832))*.9;
#endif
  float fibre = vnoise(vec3(wide*1.1+seed, vUv2.x/15.))*.55 + vnoise(vec3(wide*3.1+seed, vUv2.x/8.))*.45;
  // Fine vessels wander along the fibres and never close into a ring.
  float drift = vnoise(vec3(seed, 3., vUv2.x/17.)) + .25*vnoise(vec3(seed, 9., vUv2.x/4.));
#ifdef VEIL
  float lane = vUv2.y/5.5 + drift*1.1 + seed;
  float vessel = smoothstep(.034,.012,abs(fract(lane)-.5)) * step(.45,hash31(vec3(floor(lane), seed, 2.)));
#else
  float vessel = smoothstep(.07,.03,abs(fract(vUv2.y + drift*.7)-.5));
#endif
  albedo = mix(vec3(.50,.27,.22), vec3(.74,.58,.49), smoothstep(.2,.8,fibre));
  albedo = mix(vec3(.62,.27,.22), albedo, smoothstep(.0,.8,vTint.r));
  albedo = mix(albedo, vec3(.42,.05,.05), vessel*.8);
#ifdef VEIL
  n *= sign(dot(n, uLight - vWorld)); // Thin enough to be lit from either side.
  fine = ripple(n, vRest, 2.6, .22);
#else
  fine = ripple(n, vRest, 1.4, .16);
#endif
  ao = 1.; rough=.27;
#else
  albedo = texture2D(uMap, vUv2).rgb;
  vec3 m = texture2D(uBump, vUv2).xyz*2.-1.;
  fine = bend(n, m, vUv2, 1.25*uFlip);
  // A film of fluid lies over the finest relief.
  fine = ripple(ripple(fine, vRest, 6.5, .17), vRest, 1.9, .11); rough = .2;
  mask = texture2D(uMask, vUv2).rgb;
  float low = clamp(.45 + (-vWorld.y-10.)/160. + (-vWorld.z)/260., 0., 1.);
  float blotch = fbm(vRest/13.);
  float red = uRedness * smoothstep(.62-.5*uRedness, .98-.42*uRedness, blotch + low*.38);
  float inj = smoothstep(.07,.0,abs(vnoise(vRest/3.4)-.5)) + smoothstep(.06,.0,abs(vnoise(vRest/1.5+9.)-.5))*.8;
  albedo = mix(albedo, albedo*vec3(1.02,.40,.36)+vec3(.05,.0,.0), red*.85);
  albedo = mix(albedo, vec3(.42,.035,.035), clamp(inj*red,0.,1.)*.5);
  // Diffuse rind: pale, opaque, lumpy.
  float rind = smoothstep(.80-.75*uRind, 1.0-.70*uRind, blotch*.8 + low*.42) * step(.001,uRind);
  albedo = mix(albedo, mix(vec3(.78,.62,.50),vec3(.88,.78,.68),vnoise(vRest/3.)), rind*.88);
  fine = normalize(mix(fine, ripple(ripple(n,vRest,8.,.75),vRest,2.4,.35), rind));
  // Plaque: ivory, flat topped, sharp edged, on the ribs and the dome.
  float pl = 0., edge = 0.;
  if (uPlaque > .001) {
    float field = plaqueField(vRest, .16 + .5*uPlaque*smoothstep(.15,.7,low));
    pl = smoothstep(.0,.035,field); edge = pl*smoothstep(.13,.02,field);
    albedo = mix(albedo, mix(vec3(.70,.63,.50),vec3(.80,.75,.64),fbm(vRest/5.)), pl*.95);
    albedo = mix(albedo, albedo*vec3(.80,.66,.55), edge*.7);
    fine = normalize(mix(fine, ripple(n,vRest,7.,.20), pl));
  }
  // Fibrin: web of yellow-white strands.
  float web = smoothstep(.055,.0,abs(vnoise(vRest/6.)-.5)) + smoothstep(.05,.0,abs(vnoise(vRest/3.1+5.)-.5))*.8 + smoothstep(.55,.9,vnoise(vRest/9.+2.))*.8;
  float fib = clamp(web,0.,1.) * smoothstep(1.12-uFibrin*.62, 1.42-uFibrin*.62, blotch+low*.6) * step(.001,uFibrin);
  albedo = mix(albedo, vec3(.80,.66,.42), fib*.72);
  // Bites and blood, painted while the instruments work.
  albedo = mix(albedo, vec3(.30,.012,.014), smoothstep(.05,.65,mask.g)*.93);
  rough = mix(rough,.16,smoothstep(.1,.7,mask.g));
  float raw = smoothstep(.25,.7,mask.b); albedo = mix(albedo, mix(vec3(.42,.06,.05),vec3(.70,.34,.26),vnoise(vRest)), raw);
  fine = normalize(mix(fine, ripple(n,vRest,1.1,.6), raw)); ao *= 1.-raw*.35;
  talc = powder(mask.r, vRest) * (1.-raw*.6);
#endif
#ifdef DUST
  talc = powder(vTalc, vRest);
#endif
#ifdef NODULE
  talc = powder(vLook.z, vRest);
#endif
  if (talc > .001) {
    float heap = 0.;
#ifdef WALL
    heap = smoothstep(.74,1.,mask.r);
#endif
    float grain = vnoise(vRest*5.);
    albedo = mix(albedo, vec3(.80,.80,.78)*(.80+.20*grain), talc*.95);
    fine = normalize(mix(fine, ripple(ripple(n,vRest,2.6,.25+1.1*heap),vRest,.8,.3), talc));
    wet *= 1.-talc*.92; rough = mix(rough,.9,talc);
  }
  vec3 c = lit(albedo, normalize(mix(n,fine,.75)), fine, rough, wet, ao, 0.);
  float solid = 1.;
#ifdef SEPTUM
  solid = mix(.80, 1., clamp(strand + thick*.7 + rag, 0., 1.)) * smoothstep(2.,8.,distance(cameraPosition, vWorld));
  // Over the pleura it thins out into separate strands.
  solid *= smoothstep(0., .45, vTint.r*1.5 - .75 + mat*.7 + strand*.5);
  if (solid < .03) discard;
#endif
#ifdef NODULE
  solid = smoothstep(.0,.20,vSeat); if (solid < .03) discard;
#endif
#ifdef CORD
  float face = abs(dot(n, normalize(cameraPosition - vWorld)));
#ifdef VEIL
  // Seen edge on, a film is thicker and so whiter. It has worn through in places.
  float film = .07 + .55*pow(fibre,3.) + .5*vTint.g;
  solid = 1. - exp(-film/max(face,.14));
  solid = max(solid*smoothstep(.30,.46,fbm(vec3(vUv2.x/12.,vUv2.y/6.,seed))+.35*vTint.g), vessel*.6);
#else
  solid = mix(.96, .62+.3*fibre, face);
#endif
  solid *= smoothstep(0.,.55,vTint.r);
  // The scope pushes aside what touches the lens.
  solid *= smoothstep(5.,15.,distance(cameraPosition, vWorld));
  if (solid < .02) discard;
#endif
  gl_FragColor = vec4(underFluid(c), solid);
}
`

const TOOL_FRAGMENT = /* glsl */ `
#include <common>
varying vec3 vWorld, vN, vRest, vTint; varying vec2 vUv2; varying float vSeat;
uniform vec3 uTint; uniform float uMetal;
${LIGHT}
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  gl_FragColor = vec4(underFluid(lit(uTint, n, n, .42, .8, 1., uMetal)), 1.);
}
`

const FLUID_FRAGMENT = /* glsl */ `
#include <common>
varying vec3 vWorld, vN, vRest, vTint; varying vec2 vUv2; varying float vSeat;
uniform vec3 uLight, uAxis, uFluidColour; uniform float uPower, uAmbient, uTime, uStir; uniform int uPocket;
${NOISE}
${POCKETS}
void main(){
  if (uWalls > 0 && pocketAt(vWorld) != uPocket) discard;
  vec3 q = vec3(vWorld.yz/9., uTime*.35);
  float a = vnoise(q), e=.12;
  vec2 g = vec2(vnoise(q+vec3(e,0,0))-a, vnoise(q+vec3(0,e,0))-a)/e;
  q = vec3(vWorld.yz/2.6, uTime*.8); a = vnoise(q); g += .35*vec2(vnoise(q+vec3(e,0,0))-a, vnoise(q+vec3(0,e,0))-a)/e;
  vec3 n = normalize(vec3(-1., g*(.035+.16*uStir)));
  vec3 V = normalize(cameraPosition - vWorld), toL = uLight - vWorld; float d2 = dot(toL,toL); vec3 L = toL/sqrt(d2);
  if (dot(n,V) < 0.) n = -n;
  float fr = .02 + .98*pow(1.-max(dot(n,V),0.),5.);
  float nh = max(dot(n,normalize(L+V)),0.);
  float s = pow(nh, 1400.)*3. + pow(nh,160.)*.10;
  vec3 c = uAmbient*vec3(1.,.62,.5)*(fr*2.4+.10) + min(uPower/(d2+90.),1.2)*s*vec3(1.,.98,.94);
  gl_FragColor = vec4(c + uFluidColour*uAmbient*.05, clamp(fr*.9+.10+s*.5,0.,1.));
}
`

const STUDIO_FRAGMENT = /* glsl */ `
#include <common>
varying vec3 vWorld, vN, vRest, vTint; varying vec2 vUv2; varying float vSeat;
uniform sampler2D uMap; uniform vec3 uTint, uKey; uniform float uAlpha, uRim, uMapped, uGlow, uOpen;
void main(){
  vec3 V = normalize(cameraPosition - vWorld), n = normalize(vN); if (dot(n,V) < 0.) n = -n;
  vec3 c = uTint;
#ifdef LUNG
  c = mix(uTint, vec3(.80,.52,.46), uOpen); c *= mix(.45,1.,vTint.r);
#else
  c = mix(uTint, texture2D(uMap, vUv2).rgb*uTint, uMapped) * mix(vTint, vec3(mix(.45,1.,vTint.r)), uMapped);
#endif
  float key = max(dot(n,normalize(uKey)),0.), fill = .5+.5*dot(n,normalize(vec3(-.75,.1,.35)));
  float edge = 1.-abs(dot(n,V));
  vec3 lit = c*(key*vec3(1.05,1.,.94) + fill*vec3(.34,.38,.46)) + pow(max(dot(n,normalize(normalize(uKey)+V)),0.),38.)*.16;
  lit += uGlow*vec3(.16,.62,.75)*(.35+edge);
  gl_FragColor = vec4(lit, clamp(mix(uAlpha, 1., uRim*pow(edge,2.6)), 0., 1.));
  #include <colorspace_fragment>
}
`

/**
 * Fluid with depth, for the view from outside: each line of sight is followed through the space
 * between the chest wall and the lung, and the more fluid it crosses the denser it looks.
 */
const BODY_FRAGMENT = /* glsl */ `
#include <common>
varying vec3 vWorld;
uniform mat4 projectionMatrix;
uniform sampler3D uFields; uniform vec3 uOrigin, uExtent, uCentre, uFluidColour, uKey; uniform float uStep, uFluidClear, uFluid, uOpen;
uniform sampler2D uReach;
${POCKETS}
float levelAt(vec3 p){ if (uWalls == 0) return uFluid; int k = pocketAt(p); return k == 0 ? uLevels.x : k == 1 ? uLevels.y : uLevels.z; }
vec2 grid(vec3 p){
  vec3 size = vec3(textureSize(uFields, 0));
  return (texture(uFields, ((p - uOrigin)/uExtent*(size-1.) + .5)/size).rg*255. - 128.)*uStep;
}
// Distance to the chest wall and to the lung.
vec2 space(vec3 p){
  vec2 d = grid(p); if (uOpen < .001) return d;
  vec3 out3 = p - uCentre, u = normalize(out3);
  float m = mix(1., texture(uReach, vec2(atan(u.z,u.x)/6.2831853, acos(clamp(u.y,-1.,1.))/3.1415927)).r, uOpen);
  return vec2(d.x, grid(uCentre + out3/m).y*m);
}
void main(){
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 a = (uOrigin - cameraPosition)/ray, b = (uOrigin + uExtent - cameraPosition)/ray;
  vec3 lo = min(a,b), hi = max(a,b);
  float t = max(max(max(lo.x,lo.y),lo.z), 0.), end = min(min(hi.x,hi.y),hi.z);
  float run = 0.; bool inside = false, wet = false; vec3 first = vec3(0.);
  for (int i=0;i<150;i++){
    if (t > end) break;
    vec3 p = cameraPosition + ray*t; vec2 d = space(p); float top = levelAt(p) - p.x;
    if (d.x < 0.) inside = true;
    if (inside && (d.y < 0. || d.x > .6)) break; // Lung, or out through the far wall.
    float f = max(max(d.x, -d.y), top);
    float go = max(abs(f)*.9, .5);
    if (f < 0.) { if (!wet) { wet = true; first = p; } run += go; }
    t += go;
  }
  if (!wet) discard;
  vec2 d = space(first); float deep = first.x - levelAt(first);
  bool onTop = deep < -d.x && ray.x > 0.;
  const vec2 e = vec2(3.,0.);
  vec3 n = onTop ? vec3(-1.,0.,0.) : normalize(vec3(
    grid(first+e.xyy).x-grid(first-e.xyy).x, grid(first+e.yxy).x-grid(first-e.yxy).x, grid(first+e.yyx).x-grid(first-e.yyx).x) + 1e-5);
  float key = max(dot(n, normalize(uKey)), 0.), edge = 1. - abs(dot(n, ray));
  float body = 1. - exp(-run*uFluidClear*1.4);
  // Shallow fluid is pale and deep fluid takes its full color.
  vec3 c = mix(mix(uFluidColour, vec3(1.,.90,.72), .12), uFluidColour*.70, body)*(.74 + .42*key);
  float alpha = mix(.36, .80, body);
  if (onTop) {
    // The surface catches the light, most of all where it meets the wall and the lung.
    float rim = smoothstep(3.2, .4, min(-d.x, d.y));
    c = mix(c*1.16, vec3(1.,.95,.84), .06 + .30*rim + .25*pow(edge,4.)); alpha = max(alpha, mix(.42,.70,rim));
  } else {
    float line = smoothstep(2.4, .6, deep);
    c = mix(c, vec3(1.,.95,.84), .40*line + .22*pow(edge,3.)); alpha = max(alpha, .75*line);
  }
  vec4 clip = projectionMatrix*viewMatrix*vec4(first,1.);
  gl_FragDepth = clip.z/clip.w*.5 + .5;
  gl_FragColor = vec4(c, alpha);
  #include <colorspace_fragment>
}
`

/** The fluid as one body. Its mesh is a box around the pleural space. */
export function fluidBodyMaterial(shared: SharedUniforms, anatomy: Anatomy) {
  const { origin, size, spacing, step } = anatomy.info
  const fields = new Data3DTexture(anatomy.packed(), ...size)
  fields.format = RGFormat
  fields.type = UnsignedByteType
  fields.magFilter = LinearFilter
  fields.minFilter = LinearFilter
  fields.unpackAlignment = 1
  fields.needsUpdate = true
  return new ShaderMaterial({
    vertexShader:
      'varying vec3 vWorld; void main(){ vec4 w = modelMatrix*vec4(position,1.); vWorld = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: BODY_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: BackSide,
    uniforms: {
      ...shared,
      uFields: { value: fields },
      uOrigin: { value: new Vector3(...origin) },
      uExtent: { value: new Vector3(...size).subScalar(1).multiplyScalar(spacing) },
      uStep: { value: step },
      uKey: { value: new Vector3(-0.8, 0.35, 0.65) },
    },
  })
}

/** Plain studio light, for the view of the chest from outside. */
export function studioMaterial(
  shared: SharedUniforms,
  options: {
    tint: string
    map?: Texture
    alpha?: number
    rim?: number
    kind?: 'LUNG' | 'WALL' | 'PLAIN'
    side?: typeof FrontSide | typeof DoubleSide
  },
) {
  const { tint, map, alpha = 1, rim = 0, kind = 'PLAIN', side = DoubleSide } = options
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: STUDIO_FRAGMENT,
    defines: { [kind]: 1 },
    side,
    transparent: alpha < 1,
    depthWrite: alpha === 1,
    uniforms: {
      ...shared,
      uMap: { value: map ?? null },
      uMapped: { value: map ? 1 : 0 },
      uTint: { value: new Color(tint) },
      uKey: { value: new Vector3(-0.8, 0.35, 0.65) },
      uAlpha: { value: alpha },
      uRim: { value: rim },
      uGlow: { value: 0 },
    },
  })
}

export type TissueKind = 'wall' | 'lung' | 'nodule' | 'cord' | 'veil' | 'septum'

/** The most holes one septum is drawn with. */
export const TEARS = 40

export function tissueMaterial(
  kind: TissueKind,
  shared: SharedUniforms,
  maps: { map?: Texture; bump?: Texture; mask?: Texture; flip?: boolean } = {},
) {
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: {
      [kind.toUpperCase()]: 1,
      ...(kind === 'lung' && { DUST: 1 }),
      ...(kind === 'veil' && { CORD: 1 }),
      ...(kind === 'septum' && { TEARS }),
    },
    side: kind === 'veil' || kind === 'septum' ? DoubleSide : FrontSide,
    transparent: kind !== 'wall' && kind !== 'lung',
    depthWrite: kind !== 'veil',
    uniforms: {
      ...shared,
      uMap: { value: maps.map ?? null },
      uBump: { value: maps.bump ?? null },
      uMask: { value: maps.mask ?? null },
      uFlip: { value: maps.flip ? -1 : 1 },
      ...(kind === 'septum' && {
        uTears: { value: Array.from({ length: TEARS }, () => new Vector4()) },
        uTorn: { value: 0 },
        uDown: { value: 0 },
      }),
    },
  })
}

export function toolMaterial(shared: SharedUniforms, tint: string, metal = 1) {
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: TOOL_FRAGMENT,
    defines: { TOOL: 1 },
    side: DoubleSide,
    uniforms: { ...shared, uTint: { value: new Color(tint) }, uMetal: { value: metal } },
  })
}

export function fluidMaterial(shared: SharedUniforms, pocket = 0) {
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FLUID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...shared, uStir: { value: 0 }, uPocket: { value: pocket } },
  })
}

export type PaintedPart = Exclude<Part, 'lung'>
const MASK: Record<PaintedPart, { size: [number, number]; mm: [number, number] }> = {
  wall: { size: [768, 624], mm: [361, 298] },
  mediastinum: { size: [408, 596], mm: [204, 298] },
  diaphragm: { size: [300, 408], mm: [150, 204] },
}

/** Talc (red), blood (green) and raw biopsy beds (blue), painted while the instruments work. */
export class PaintLayer {
  readonly texture: DataTexture
  private readonly data: Uint8Array
  constructor(private readonly part: PaintedPart) {
    const [w, h] = MASK[part].size
    this.data = new Uint8Array(w * h * 4)
    this.texture = new DataTexture(this.data, w, h, RGBAFormat, UnsignedByteType)
    this.texture.magFilter = LinearFilter
    this.texture.minFilter = LinearFilter
    this.texture.needsUpdate = true
  }
  dab([u, v]: [number, number], channel: 0 | 1 | 2, radius: number, amount: number) {
    const { size, mm } = MASK[this.part]
    const [w, h] = size
    const rx = (radius / mm[0]) * w
    const ry = (radius / mm[1]) * h
    const cx = u * w
    const cy = v * h
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(h - 1, cy + ry); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(w - 1, cx + rx); x += 1) {
        const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry)
        if (d >= 1) continue
        const i = (y * w + x) * 4 + channel
        const add = amount * (1 - d * d) * 255
        this.data[i] = Math.max(0, Math.min(255, this.data[i] + add))
      }
    }
    this.texture.needsUpdate = true
  }
  clear() {
    this.data.fill(0)
    this.texture.needsUpdate = true
  }
}

export function setLook(shared: SharedUniforms, look: Look) {
  shared.uRedness.value = look.redness
  shared.uPlaque.value = look.plaque
  shared.uRind.value = look.rind
  shared.uFibrin.value = look.fibrin
  shared.uPeel.value = look.peel
  shared.uCarbon.value = look.carbon
}

/** Tells the shaders where the septa stand and how full each pocket is. */
export function setPockets(shared: SharedUniforms, pockets: Pockets | null) {
  shared.uWalls.value = pockets?.septa.length ?? 0
  pockets?.septa.forEach(({ y, tilt, bulge, seed }, i) =>
    shared.uSepta.value[i].set(y, tilt, bulge, seed),
  )
  if (pockets) shared.uLevels.value.fromArray([...pockets.levels, 999, 999])
}

export const toVector = (v: Vec3) => new Vector3(...v)

/** The camera chip: lens curve, bloom, noise and the round picture. */
export const POST_VERTEX = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
export const POST_FRAGMENT = /* glsl */ `
varying vec2 vUv; uniform sampler2D uImage; uniform float uTime, uFog, uHaze, uAspect, uGain;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float puff(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 film(vec3 x){ x*=1.05; return clamp((x*(2.35*x+.08))/(x*(2.2*x+.62)+.13),0.,1.); }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p);
  vec2 q = p*(1. - .13*(1.-r*r)) ;
  vec2 uv = q*.5+.5; float px = 1./float(textureSize(uImage,0).x);
  float fogged = uFog*(.75+.25*hash(floor(uv*9.)));
  vec3 c;
  c.r = textureLod(uImage, .5+(uv-.5)*1.0012, fogged*5.).r;
  c.g = textureLod(uImage, uv, fogged*5.).g;
  c.b = textureLod(uImage, .5+(uv-.5)*.9988, fogged*5.).b;
  vec3 soft = c;
  for (int i=0;i<4;i++){ vec2 o = vec2(i==0?1.:i==1?-1.:0., i==2?1.:i==3?-1.:0.)*px; soft += textureLod(uImage, uv+o, fogged*5.).rgb; }
  c += (c - soft/5.)*.55;
  vec3 bloom = max(textureLod(uImage,uv,4.).rgb-.9,0.)*.10 + max(textureLod(uImage,uv,6.).rgb-.7,0.)*.10;
  c = max(c,0.) + min(bloom,vec3(.4));
  c = mix(c, vec3(.55,.50,.48)*(.5+dot(textureLod(uImage,uv,6.).rgb,vec3(.33))), uFog*.55);
  // Powder in the air throws the light straight back.
  if (uHaze > .001) {
    vec2 w = p*2.2 + vec2(uTime*.22, -uTime*.13);
    float swirl = puff(w + 1.6*puff(w*1.7 - uTime*.2))*.6 + puff(p*5.5 - uTime*.35)*.4;
    c = mix(c, vec3(.74,.75,.76)*(.72+.5*swirl), clamp(uHaze*(.62+.75*swirl),0.,.97));
  }
  c *= uGain * mix(1.,.42,smoothstep(.45,1.02,r));
  // Hold back the brightest parts, as the camera does, so pale tissue keeps its relief.
  c /= 1. + .8*max(max(c.r,max(c.g,c.b))-.5, 0.);
  c = film(c);
  c += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.012;
  c = mix(12.92*c, 1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055, step(.0031308,c));
  float edge = smoothstep(1.,1.-3.*px*2.,r);
  gl_FragColor = vec4(c*edge, 1.);
}
`
