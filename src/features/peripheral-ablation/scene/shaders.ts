import { GRID, HIGH, LOW, PLEURA_RADIUS } from '../engine/block'
import { DUMBBELL } from '../engine/lesion'
import { PER_MM } from '../engine/margin'
import { SIZE, STEP } from '../engine/solver'

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`)
const vec3 = (v: readonly number[]) => `vec3(${v.map(f).join(', ')})`

/** Points of the tool's course that the shaders receive. */
export const TOOL_POINTS = 24

/**
 * What lies at a point of the block. The cut face and the scans both read it, so they always agree.
 * Repeats `lesionDistance` in `engine/lesion.ts` and `pleura`, `fissure` in `engine/block.ts`.
 */
const TISSUE = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D uVolume;
uniform sampler3D uEdge;
uniform sampler3D uHeat;
uniform sampler3D uNoise;
uniform vec3 uLesion;
uniform float uRadius;
uniform float uDumbbell;
uniform float uSubsolid;
uniform float uLesionOn;
uniform float uZone;      // 0 none, 1 heat, 2 cold, 3 field
uniform vec3 uMove;
uniform float uCollapse;
uniform float uAir;
uniform float uBlood;
uniform vec4 uTool[${TOOL_POINTS}]; // xyz and radius
uniform float uToolOn;

const vec3 LOW = ${vec3(LOW)};
const vec3 HIGH = ${vec3(HIGH)};
const vec3 PLEURA = vec3(74.0, 2.0, -6.0);

float pleuraAt(vec3 p) { return length(p - PLEURA) - ${f(PLEURA_RADIUS)}; }
float fissureAt(vec3 p) {
  return dot(p, vec3(-0.4199, -0.8998, 0.12)) - 33.5 - 1.4 * sin(p.x / 13.0) * cos(p.z / 17.0);
}

// Lung carried along by a breath: the point of still lung that now lies at p.
vec3 still(vec3 p) {
  vec3 q = p;
  for (int i = 0; i < 3; i++) {
    vec3 d = q - uLesion;
    q = p - uMove * exp(-dot(d, d) / 1100.0);
  }
  return q;
}

// Airway, artery, vein: distance to the lumen in mm. Last: calibre of the nearest vessel.
vec4 branchesAt(vec3 q) {
  vec4 t = texture(uVolume, (q - LOW) / ${f(GRID.step)} / ${vec3(GRID.size)} + 0.5 / ${vec3(GRID.size)});
  return vec4(t.rgb * ${f(GRID.range * 2)} - ${f(GRID.range)}, t.a * ${f(GRID.range)});
}

float lesionAt(vec3 q) {
  if (uLesionOn < 0.5) return 99.0;
  vec3 p = (q - uLesion) / uRadius;
  float d = length(p) - 1.0;
  if (uDumbbell > 0.5) {
    float e = length(p - ${vec3(DUMBBELL.offset)}) - ${f(DUMBBELL.radius)};
    float h = clamp(0.5 + 0.5 * (e - d) / 0.25, 0.0, 1.0);
    d = mix(e, d, h) - 0.25 * h * (1.0 - h);
  }
  d += 0.07 * sin(3.1 * p.x + 1.3) * sin(2.7 * p.y + 0.4)
     + 0.06 * sin(2.9 * p.z + 2.1 * p.x + 2.0)
     + 0.045 * sin(5.3 * p.y - 3.7 * p.z + 0.7);
  return d * uRadius;
}

vec3 zoneCoord(vec3 p) { return (p - LOW) / ${f(STEP)} / ${vec3(SIZE)} + 0.5 / ${vec3(SIZE)}; }

// Smooth lookup of a coarse grid, so that edges do not show its cells.
float soft(sampler3D map, vec3 p) {
  vec3 size = ${vec3(SIZE)};
  vec3 s = zoneCoord(p) * size - 0.5;
  vec3 i = floor(s);
  vec3 t = s - i;
  vec3 w0 = (1.0 - t) * (1.0 - t) * (1.0 - t) / 6.0;
  vec3 w1 = (4.0 - 6.0 * t * t + 3.0 * t * t * t) / 6.0;
  vec3 w3 = t * t * t / 6.0;
  vec3 g0 = w0 + w1;
  vec3 g1 = 1.0 - g0;
  vec3 h0 = (i - 0.5 + w1 / g0) / size;
  vec3 h1 = (i + 1.5 + w3 / g1) / size;
  return
    g0.z * (g0.y * (g0.x * texture(map, vec3(h0.x, h0.y, h0.z)).r + g1.x * texture(map, vec3(h1.x, h0.y, h0.z)).r)
          + g1.y * (g0.x * texture(map, vec3(h0.x, h1.y, h0.z)).r + g1.x * texture(map, vec3(h1.x, h1.y, h0.z)).r))
  + g1.z * (g0.y * (g0.x * texture(map, vec3(h0.x, h0.y, h1.z)).r + g1.x * texture(map, vec3(h1.x, h0.y, h1.z)).r)
          + g1.y * (g0.x * texture(map, vec3(h0.x, h1.y, h1.z)).r + g1.x * texture(map, vec3(h1.x, h1.y, h1.z)).r));
}

// Millimeters inside the dead zone; negative outside.
float zoneAt(vec3 p) {
  if (uZone < 0.5) return -99.0;
  return (soft(uEdge, p) * 255.0 - 128.0) / ${f(PER_MM)};
}
float heatAt(vec3 p) { return soft(uHeat, p) * 255.0 / 0.92 - 160.0; }

// Distance to the surface of the tool.
float toolAt(vec3 p) {
  if (uToolOn < 0.5) return 99.0;
  float best = 99.0;
  for (int i = 0; i < ${TOOL_POINTS - 1}; i++) {
    vec3 a = uTool[i].xyz;
    vec3 ab = uTool[i + 1].xyz - a;
    float l = dot(ab, ab);
    if (l < 1e-6) continue;
    float t = clamp(dot(p - a, ab) / l, 0.0, 1.0);
    best = min(best, length(p - a - ab * t) - mix(uTool[i].w, uTool[i + 1].w, t));
  }
  return best;
}

vec4 noise(vec3 p, float tile) { return texture(uNoise, p / tile); }
`

export const CUT_VERTEX = /* glsl */ `
out vec3 vAt;
void main() {
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`

/** The block as a cut specimen: the first surface that a ray meets, with open airways. */
export const CUT_FRAGMENT =
  TISSUE +
  /* glsl */ `
uniform mat4 projectionMatrix;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform float uWarmth;  // colors by temperature
uniform float uRing;    // draws the 5 mm line around the tumor
uniform float uEdgeLine;
uniform vec3 uCutAxis;
in vec3 vAt;


vec3 lit(vec3 painted, vec3 n, vec3 v, float gloss, float shine) {
  vec3 color = pow(max(painted, 0.0), vec3(2.2));
  // The lights travel with the viewer.
  mat3 world = transpose(mat3(viewMatrix));
  vec3 KEY = world * normalize(vec3(-0.45, 0.72, 0.85));
  vec3 FILL = world * normalize(vec3(0.75, -0.1, 0.65));
  float sky = dot(n, world * vec3(0.0, 1.0, 0.0));
  float key = max(dot(n, KEY), 0.0);
  float wrap = max((dot(n, KEY) + 0.45) / 1.45, 0.0);
  float fill = max(dot(n, FILL), 0.0);
  vec3 light = vec3(1.0, 0.955, 0.9) * mix(key, wrap, 0.6) * 1.55
             + vec3(0.72, 0.84, 1.0) * fill * 0.42
             + mix(vec3(0.3, 0.3, 0.36), vec3(0.62, 0.64, 0.7), sky * 0.5 + 0.5) * 0.62;
  vec3 h = normalize(KEY + v);
  vec3 h2 = normalize(FILL + v);
  float power = mix(12.0, 160.0, gloss);
  float spec = pow(max(dot(n, h), 0.0), power) * 1.1 + pow(max(dot(n, h2), 0.0), power * 0.6) * 0.3;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.25;
  return color * light * 1.12 + (spec + rim) * shine;
}

vec3 thermal(float t) {
  // 37 clear, 60 yellow, 100 white; below zero blue to violet.
  if (t > 37.0) {
    float k = clamp((t - 40.0) / 65.0, 0.0, 1.0);
    return mix(mix(vec3(0.55, 0.02, 0.10), vec3(1.0, 0.42, 0.03), smoothstep(0.0, 0.35, k)),
               vec3(1.0, 0.95, 0.62), smoothstep(0.35, 1.0, k));
  }
  float k = clamp((20.0 - t) / 100.0, 0.0, 1.0);
  return mix(mix(vec3(0.10, 0.45, 0.75), vec3(0.55, 0.90, 1.0), smoothstep(0.0, 0.4, k)), vec3(0.93, 0.93, 1.0), smoothstep(0.4, 0.9, k));
}

float lineAt(float d, float width) {
  float w = fwidth(d);
  return 1.0 - smoothstep(width * 0.5, width * 0.5 + w * 1.2, abs(d));
}

// Height of the cut surface: thin walls between opened air spaces.
float pits(vec3 q) {
  float a = noise(q, 6.2).g;
  float b = noise(q.yzx + 3.1, 11.0).g;
  return (1.0 - smoothstep(0.02, 0.5, a)) * 0.55 + (1.0 - smoothstep(0.02, 0.42, b)) * 0.45;
}

vec3 lungFace(vec3 q, out float height) {
  height = pits(q);
  vec4 broad = noise(q, 46.0);
  vec3 wall = mix(vec3(0.74, 0.42, 0.40), vec3(0.93, 0.68, 0.61), smoothstep(0.25, 0.75, broad.r));
  vec3 c = mix(vec3(0.50, 0.21, 0.23), wall, smoothstep(0.0, 0.85, height));
  float septum = 1.0 - smoothstep(0.015, 0.06, broad.b);
  c = mix(c, vec3(0.95, 0.80, 0.74), septum * 0.7);
  // Carbon collects where septa meet.
  float carbon = smoothstep(0.62, 0.8, noise(q + 11.0, 31.0).r) * (1.0 - smoothstep(0.0, 0.2, broad.b));
  return mix(c, vec3(0.13, 0.10, 0.11), carbon * 0.6);
}

vec3 tumorFace(vec3 q, float d, out float height) {
  vec4 n = noise(q, 17.0);
  vec4 m = noise(q.zxy, 6.0);
  height = 0.75 + 0.25 * m.r;
  vec3 c = mix(vec3(0.80, 0.74, 0.62), vec3(0.95, 0.92, 0.83), n.r);
  c = mix(c, vec3(0.70, 0.55, 0.47), smoothstep(0.5, 0.75, m.r) * 0.35);
  c = mix(c, vec3(0.20, 0.16, 0.17), smoothstep(0.58, 0.72, noise(q + 5.0, 12.0).r) * 0.55);
  return c * mix(0.86, 1.0, smoothstep(0.0, 1.2, -d));
}

// A groove cut down to the tool. xy: distance to its side in the plane of the cut, and depth of the
// tool below that plane.
vec2 groove(vec3 p, vec3 n) {
  if (uToolOn < 0.5) return vec2(99.0, 0.0);
  vec3 keep = 1.0 - abs(n);
  vec2 best = vec2(99.0, 0.0);
  for (int i = 0; i < ${TOOL_POINTS - 1}; i++) {
    vec3 a = uTool[i].xyz;
    vec3 ab = uTool[i + 1].xyz - a;
    vec3 flat_ = ab * keep;
    float l = dot(flat_, flat_);
    if (l < 1e-6) continue;
    float t = clamp(dot((p - a) * keep, flat_) / l, 0.0, 1.0);
    vec3 at = a + ab * t;
    float r = mix(uTool[i].w, uTool[i + 1].w, t);
    float side = length((p - at) * keep) - r - 0.45;
    if (side < best.x) best = vec2(side, dot(at, n) - r * 0.25);
  }
  return best;
}

void main() {
  vec3 ro = cameraPosition;
  vec3 rd = normalize(vAt - ro);
  // Box and lung are both convex, so the block is entered once.
  vec3 inv = 1.0 / rd;
  vec3 t0 = (uLow - ro) * inv;
  vec3 t1 = (uHigh - ro) * inv;
  vec3 near = min(t0, t1);
  vec3 far = max(t0, t1);
  float enter = max(max(near.x, near.y), near.z);
  float leave = min(min(far.x, far.y), far.z);
  vec3 oc = ro - PLEURA;
  float b = dot(oc, rd);
  float r = ${f(PLEURA_RADIUS)} - uAir * 0.8;
  float disc = b * b - dot(oc, oc) + r * r;
  if (disc < 0.0) discard;
  float s = sqrt(disc);
  bool surface = -b - s > enter;
  enter = max(enter, -b - s);
  leave = min(leave, -b + s);
  if (enter >= leave) discard;

  float thick = leave - enter;
  float cover = clamp(thick / max(fwidth(thick), 1e-4), 0.0, 1.0);
  vec3 p = ro + rd * enter;
  vec3 v = -rd;
  vec3 color;
  vec3 n;
  float sunk = 0.0;
  if (surface) {
    // Visceral pleura over lobules.
    n = normalize(p - PLEURA);
    vec4 a = noise(p, 46.0);
    float seam = 1.0 - smoothstep(0.02, 0.10, a.b);
    vec3 e = vec3(0.35, 0.0, 0.0);
    vec3 grad = vec3(noise(p + e.xyy, 7.0).g, noise(p + e.yxy, 7.0).g, noise(p + e.yyx, 7.0).g) - noise(p, 7.0).g;
    n = normalize(n - grad * 0.55);
    color = mix(vec3(0.80, 0.47, 0.45), vec3(0.93, 0.66, 0.61), a.r);
    color = mix(color, vec3(0.45, 0.22, 0.26), seam * 0.55);
    color = mix(color, vec3(0.16, 0.12, 0.14), smoothstep(0.55, 0.75, noise(p + 7.0, 23.0).r) * seam * 0.8);
    float inFissure = fissureAt(p);
    color = mix(color, vec3(0.28, 0.10, 0.13), 1.0 - smoothstep(0.2, 0.8, abs(inFissure)));
    float z = zoneAt(p);
    if (uZone > 0.5 && uZone < 1.5) color = mix(color, vec3(0.86, 0.79, 0.68), smoothstep(-0.3, 0.5, z) * 0.85);
    color = lit(color, n, v, 0.72, 0.34);
  } else {
    n = near.x >= near.y && near.x >= near.z ? vec3(-sign(rd.x), 0.0, 0.0)
      : near.y >= near.z ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sign(rd.z));
    vec3 face = n;
    if (abs(n.x * uCutAxis.x + n.y * uCutAxis.y + n.z * uCutAxis.z) > 0.5) {
      vec2 g = groove(p, face);
      float floor_ = dot(p, face) - g.y;
      if (g.x < 0.0 && floor_ > 0.0 && floor_ < 16.0) {
        float t = enter;
        for (int i = 0; i < 40; i++) {
          t += clamp(-g.x * 0.8, 0.05, 0.8);
          vec3 s = ro + rd * t;
          g = groove(s, face);
          if (t > leave || g.x > -0.01 || dot(s, face) < g.y) break;
        }
        p = ro + rd * t;
        vec2 e = vec2(0.12, 0.0);
        vec3 side = vec3(groove(p + e.xyy, face).x - groove(p - e.xyy, face).x,
                         groove(p + e.yxy, face).x - groove(p - e.yxy, face).x,
                         groove(p + e.yyx, face).x - groove(p - e.yyx, face).x);
        n = g.x > -0.06 ? normalize(-side + face * 0.25) : face;
        sunk = t - enter;
      }
    }
    vec3 q = still(p);
    vec4 tree = branchesAt(q);
    float d = lesionAt(q);
    float wall = mix(0.55, 1.05, smoothstep(0.8, 2.6, tree.a));
    float zone = zoneAt(p);
    float edge = fwidth(tree.r) + 0.02;
    bool hollow = tree.r < 0.0 && d > 0.0 && sunk < 0.001;
    if (hollow) {
      // Look into the opened bronchus.
      float t = enter;
      float gap = tree.r;
      for (int i = 0; i < 60; i++) {
        t += clamp(-gap * 0.9, 0.06, 1.2);
        if (t > leave) break;
        gap = branchesAt(still(ro + rd * t)).r;
        if (gap > -0.02) break;
      }
      p = ro + rd * min(t, leave);
      q = still(p);
      vec2 e = vec2(0.4, 0.0);
      vec3 inward = vec3(
        branchesAt(q + e.xyy).r - branchesAt(q - e.xyy).r,
        branchesAt(q + e.yxy).r - branchesAt(q - e.yxy).r,
        branchesAt(q + e.yyx).r - branchesAt(q - e.yyx).r);
      n = -normalize(inward + 1e-5);
      float deep = length(p - (ro + rd * enter));
      float folds = noise(q, 9.0).r;
      color = mix(vec3(0.86, 0.50, 0.46), vec3(0.95, 0.68, 0.62), folds);
      color = mix(color, vec3(0.50, 0.03, 0.05), uBlood * smoothstep(0.35, 0.6, folds + uBlood * 0.4));
      color = lit(color, n, v, 0.8, 0.5) * exp(-deep * 0.13) * mix(0.72, 1.0, exp(-deep * 0.4));
      if (zone > 0.0 && uZone < 1.5 && uZone > 0.5) color = mix(color, color * vec3(1.05, 1.0, 0.86) + 0.05, 0.7);
    } else {
      float height;
      float gloss = 0.35;
      float shine = 0.10;
      vec3 rimTilt = vec3(0.0);
      vec3 lung = lungFace(q, height);
      // Collapsed lung is dark, airless and smooth.
      float down = min(uCollapse, 1.0) * (1.0 - smoothstep(-14.0, -2.0, p.z + 3.0 * (noise(q, 30.0).r - 0.5) + 6.0 * (1.0 - min(uCollapse, 1.0)) - 17.0 * max(0.0, uCollapse - 1.0)));
      lung = mix(lung, vec3(0.40, 0.14, 0.17) * (0.8 + 0.4 * height), down);
      color = lung;
      float other = fissureAt(q);
      color = mix(color, vec3(0.27, 0.09, 0.11), 1.0 - smoothstep(0.18, 0.5, abs(other)));
      color = mix(color, vec3(0.95, 0.80, 0.75), (1.0 - smoothstep(0.1, 0.35, abs(abs(other) - 0.7))) * 0.6);
      float rim = -pleuraAt(p) - uAir * 0.8;
      color = mix(color, vec3(0.93, 0.78, 0.74), 1.0 - smoothstep(0.35, 0.7, rim));

      // Walls of bronchi, with cartilage in the larger ones.
      float band = 1.0 - smoothstep(wall - edge, wall + edge, tree.r);
      vec3 cartilage = mix(vec3(0.90, 0.72, 0.66), vec3(0.94, 0.93, 0.89), smoothstep(0.25, 0.5, tree.r / wall) * smoothstep(1.0, 1.8, tree.a + 1.0));
      color = mix(color, cartilage, band);
      height = mix(height, 0.95, band);

      // Vessels: thin wall, blood inside.
      float blood = min(tree.g, tree.b);
      float ew = fwidth(blood) + 0.02;
      float coat = 1.0 - smoothstep(0.38 - ew, 0.38 + ew, blood);
      color = mix(color, tree.g < tree.b ? vec3(0.92, 0.74, 0.68) : vec3(0.84, 0.70, 0.72), coat);
      float inside = 1.0 - smoothstep(-ew, ew, blood);
      vec3 pool = tree.g < tree.b ? vec3(0.38, 0.02, 0.07) : vec3(0.56, 0.03, 0.05);
      color = mix(color, pool, inside);
      height = mix(height, 0.9, coat);
      gloss = mix(gloss, 0.9, inside);
      if (inside > 0.5) {
        // The pool of blood sits a little below its rim.
        vec2 e = vec2(0.35, 0.0);
        vec4 gx = branchesAt(q + e.xyy) - branchesAt(q - e.xyy);
        vec4 gy = branchesAt(q + e.yxy) - branchesAt(q - e.yxy);
        vec4 gz = branchesAt(q + e.yyx) - branchesAt(q - e.yyx);
        vec3 slope = tree.g < tree.b ? vec3(gx.g, gy.g, gz.g) : vec3(gx.b, gy.b, gz.b);
        rimTilt = -normalize(slope + 1e-5) * (1.0 - smoothstep(0.0, 1.1, -blood)) * 0.8;
      }
      shine = mix(shine, 0.55, inside);

      // The tumor, with strands into the lung around it.
      float strands = noise(normalize(q - uLesion + 1e-4) * 9.0, 11.0).r;
      float spread = d - smoothstep(0.5, 0.78, strands) * 3.4;
      float body = 1.0 - smoothstep(-0.12, 0.12, d);
      float th;
      vec3 tumor = tumorFace(q, d, th);
      float reach = (1.0 - smoothstep(-0.2, 0.5, spread)) * (1.0 - body) * (1.0 - coat);
      color = mix(color, vec3(0.88, 0.80, 0.70), reach * 0.75);
      body *= mix(1.0, 0.55, uSubsolid);
      color = mix(color, tumor, body);
      height = mix(height, th, max(body, reach * 0.5));
      gloss = mix(gloss, 0.55, body);
      shine = mix(shine, 0.16, body);

      if (uBlood > 0.0) {
        float soak = uBlood * (1.0 - smoothstep(4.0, 15.0, length(q - uLesion) + 6.0 * (noise(q, 26.0).r - 0.5)));
        color = mix(color, vec3(0.42, 0.03, 0.06) * (0.6 + 0.6 * height), soak * (1.0 - coat) * 0.85);
        shine = mix(shine, 0.4, soak);
      }

      if (uZone > 0.5) {
        float keep = 1.0 - inside * step(zone, 1.0);
        float dead = smoothstep(-0.35, 0.35, zone);
        float heat = heatAt(p);
        if (uZone < 1.5) {
          // Coagulated: pale and dry, tan toward the antenna, with a red rim.
          vec3 cooked = mix(vec3(0.86, 0.79, 0.69), vec3(0.62, 0.47, 0.34), smoothstep(5.0, 10.5, zone));
          cooked *= 0.72 + 0.36 * height;
          float tip = 1.0 - smoothstep(0.0, 2.6, toolAt(p));
          cooked = mix(cooked, vec3(0.20, 0.13, 0.10), tip * smoothstep(3.0, 7.0, zone) * 0.85);
          color = mix(color, mix(cooked, color, body * 0.45), dead * 0.88 * keep);
          float flush = smoothstep(-4.2, -1.2, zone) * (1.0 - dead);
          color = mix(color, vec3(0.66, 0.07, 0.10) * (0.55 + 0.6 * height), flush * 0.72 * (1.0 - coat));
          shine = mix(shine, 0.05, dead);
        } else if (uZone < 2.5) {
          // Bruised where it has thawed, frosted where it is frozen.
          vec3 bruise = vec3(0.47, 0.10, 0.16) * (0.65 + 0.55 * height);
          color = mix(color, mix(bruise, color, body * 0.6), dead * 0.75 * keep);
          color = mix(color, bruise * 1.2, smoothstep(-5.0, -1.0, zone) * (1.0 - dead) * 0.45 * (1.0 - coat));
          float ice = (1.0 - smoothstep(-2.5, 1.0, heat));
          float crystal = noise(q, 5.0).r * 0.6 + noise(q.zxy, 2.3).g * 0.5;
          vec3 frost = mix(vec3(0.62, 0.82, 0.93), vec3(0.97, 0.99, 1.0), smoothstep(0.25, 0.8, crystal));
          color = mix(color, frost, ice * 0.86);
          height = mix(height, 0.55 + 0.6 * crystal, ice);
          gloss = mix(gloss, 0.85, ice);
          shine = mix(shine, 0.5, ice);
        } else {
          // Structure kept: only a faint change of color.
          color = mix(color, color * vec3(0.93, 0.86, 1.05) + vec3(0.02, 0.0, 0.05), dead * 0.55);
        }
        if (uWarmth > 0.0) {
          float show = uZone < 1.5 ? smoothstep(39.0, 48.0, heat) : (1.0 - smoothstep(4.0, 20.0, heat));
          color = mix(color, thermal(heat) * (0.7 + 0.3 * height), show * uWarmth * 0.8);
        }
      }
      // Bump from the pits, seen under a raking light.
      vec3 a1 = abs(n.x) > 0.5 ? vec3(0.0, 0.18, 0.0) : vec3(0.18, 0.0, 0.0);
      vec3 a2 = abs(n.z) > 0.5 ? vec3(0.0, 0.18, 0.0) : vec3(0.0, 0.0, 0.18);
      float solid = max(max(body, coat), band);
      float h0 = pits(q);
      n = normalize(n - (normalize(a1) * (pits(q + a1) - h0) + normalize(a2) * (pits(q + a2) - h0)) * 1.5 * (1.0 - solid) * (1.0 - down));
      n = normalize(n + rimTilt);
      float shade = smoothstep(0.0, 1.6, toolAt(p));
      color = lit(color, n, v, gloss, shine) * mix(0.42, 1.0, shade) * mix(1.0, 0.72, smoothstep(0.0, 6.0, sunk));

      // Drawn lines: edge of the dead zone, and five millimeters around the tumor.
      if (uZone > 0.5 && uEdgeLine > 0.0) {
        vec3 ink = uZone < 1.5 ? vec3(1.0, 0.58, 0.02) : uZone < 2.5 ? vec3(0.25, 0.85, 1.0) : vec3(0.93, 0.50, 1.0);
        color = mix(color, ink, lineAt(zone, 0.42) * uEdgeLine * (1.0 - inside));
      }
      if (uRing > 0.0) {
        vec3 w = q - uLesion;
        float angle = abs(n.x) > 0.5 ? atan(w.y, w.z) : abs(n.y) > 0.5 ? atan(w.z, w.x) : atan(w.y, w.x);
        float dash = smoothstep(0.35, 0.45, abs(fract(angle * 7.0) - 0.5) * 2.0);
        color = mix(color, vec3(0.92, 1.0, 1.0), lineAt(d - 5.0, 0.3) * dash * uRing);
      }
    }
  }
  gl_FragColor = vec4(color, cover);
  vec4 clip = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const CT_VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/** Largest number of scan views side by side. */
export const VIEWS = 3

/**
 * Cone-beam CT of the same block: axial seen from the feet, coronal from the front, sagittal from the
 * patient's left. Lung window.
 */
export const CT_FRAGMENT =
  TISSUE +
  /* glsl */ `
uniform vec3 uCross;
uniform vec3 uHub[${VIEWS}];    // middle of each view
uniform vec4 uFrame[${VIEWS}];  // x, y, width, height of each view, 0-1 of the canvas
uniform int uPlane[${VIEWS}];   // 0 axial, 1 coronal, 2 sagittal
uniform int uViews;
uniform vec2 uSize;      // canvas, px
uniform float uScale;    // mm across the short side of a view
uniform float uHalo;     // how much of the ground glass has formed
uniform float uSaline;
uniform float uRing;     // outline of the tumor from before treatment
uniform float uMarginLine;
uniform float uCrossLines;
uniform float uGrain;
uniform float uPlan;     // planned zone, mm half axes along and across; 0 hides it
uniform vec2 uPlanSize;
uniform vec3 uPlanAt;
uniform vec3 uPlanAxis;
uniform vec3 uTarget;    // where the plan expects the tumor
uniform float uTargetOn;
// Months after treatment: replaces tumor and zone by the healing lung.
uniform float uHealing;
uniform vec4 uScar;      // half-size mm, density HU, ground glass mm, cavity mm
uniform float uBand;
uniform float uBulge;
uniform vec2 uPet;       // uptake in an even rim, and in one spot at its edge
in vec2 vUv;

// Distance to the edge of the healing area. It flattens toward the pleura as it contracts.
float scarAt(vec3 q) {
  float wob = 2.2 * (noise(q, 46.0).r - 0.5) + 0.7 * (noise(q, 19.0).r - 0.5);
  vec3 w = q - uLesion;
  return length(w * vec3(mix(1.0, 0.64, uBand), mix(1.0, 2.3, uBand), 1.0)) - uScar.x + wob * min(1.0, uScar.x * 0.13);
}
vec3 bulgeCentre() { return uLesion + vec3(1.5, 0.6, -1.0) * uScar.x * 0.62; }

float wallHU(vec3 p, float out_) {
  // Chest wall: fat, muscle, and ribs that slope down toward the front.
  float hu = mix(-70.0, 48.0, smoothstep(0.6, 1.2, out_));
  hu = mix(hu, -85.0, smoothstep(9.0, 9.8, out_));
  float along = p.y + p.z * 0.42 - 3.0;
  float row = (fract(along / 23.0 + 0.5) - 0.5) * 23.0;
  float rib = length(vec2(row / 6.2, (out_ - 5.0) / 2.9)) - 1.0;
  float bone = 1.0 - smoothstep(-0.06, 0.1, rib);
  return mix(hu, mix(720.0, 240.0, (1.0 - smoothstep(-0.38, -0.1, rib))), bone);
}

float lungHU(vec3 p) {
  vec3 q = still(p);
  float out_ = pleuraAt(p);
  if (out_ > 0.0) return wallHU(p, out_);
  // Air collects at the front of a supine chest.
  float gap = uAir * smoothstep(-26.0, 20.0, p.z) + uAir * 0.12;
  if (uAir > 0.05 && out_ > -gap) return mix(-1000.0, -300.0, (1.0 - smoothstep(0.25, 0.6, abs(out_ + gap))));
  vec4 tree = branchesAt(q);
  float hu = -872.0 + 46.0 * (noise(q, 40.0).r - 0.5) + 26.0 * (noise(q, 13.0).r - 0.5);
  hu += 14.0 * (1.0 - smoothstep(-28.0, 10.0, p.z));
  float down = min(uCollapse, 1.0) * (1.0 - smoothstep(-14.0, -2.0, p.z + 13.0 * (noise(q, 52.0).r - 0.5) + 6.0 * (noise(q, 19.0).r - 0.5) + 6.0 * (1.0 - min(uCollapse, 1.0)) - 17.0 * max(0.0, uCollapse - 1.0)));
  hu = mix(hu, -150.0 + 210.0 * (1.0 - smoothstep(-25.0 + 30.0 * max(0.0, uCollapse - 1.0), -9.0 + 30.0 * max(0.0, uCollapse - 1.0), p.z)) - 70.0 * noise(q, 12.0).r, down);
  float other = fissureAt(q);
  hu = max(hu, mix(-520.0, -1000.0, smoothstep(0.2, 0.9, abs(other))));

  float d = lesionAt(q);
  float cavity = 0.0;
  float scarred = 0.0;
  if (uHealing > 0.5) {
    vec3 w = q - uLesion;
    float s = scarAt(q);
    float haze = 1.0 - smoothstep(0.0, max(uScar.z, 0.01), s);
    hu = mix(hu, -560.0, haze * step(0.05, uScar.z) * 0.9);
    float body = 1.0 - smoothstep(-0.6, 0.6, s);
    scarred = body;
    hu = mix(hu, uScar.y + 24.0 * (noise(q, 9.0).r - 0.5), body);
    if (uScar.w > 0.05) {
      float hole = length((w - vec3(0.6, 0.9, 1.2)) * vec3(0.85, 1.15, 1.0)) - uScar.w + 1.4 * (noise(q, 31.0).r - 0.5);
      cavity = 1.0 - smoothstep(-0.4, 0.4, hole);
    }
    if (uBand > 0.0) {
      vec3 u = normalize(uLesion - PLEURA);
      float along = dot(w, u);
      vec3 side = w - u * along;
      float strand = length(side - vec3(0.0, 1.6 * sin(along * 0.35), 1.2 * sin(along * 0.27))) - 0.75;
      float strand2 = length(side - vec3(0.0, -0.18 * along, 0.12 * along)) - 0.55;
      float line = 1.0 - smoothstep(-0.2, 0.5, min(strand, strand2));
      hu = mix(hu, -160.0, line * uBand * step(0.0, along));
    }
    if (uBulge > 0.0) {
      vec3 g = q - bulgeCentre();
      float lump = length(g) - uBulge + 0.8 * (noise(q, 8.0).r - 0.5);
      hu = mix(hu, 58.0, 1.0 - smoothstep(-0.4, 0.5, lump));
    }
  } else {
    float strands = noise(normalize(q - uLesion + 1e-4) * 9.0, 11.0).r;
    float spread = d - smoothstep(0.5, 0.78, strands) * 3.0;
    float body = 1.0 - smoothstep(-0.55, 0.45, d);
    float zone = zoneAt(p);
    float hot = heatAt(p);
    float ripple = 1.5 * (noise(q, 14.0).r - 0.5) + 0.8 * (noise(q, 6.0).r - 0.5);
    if (uZone > 0.5) {
      // Ground glass reaches about four millimeters past the dead tissue, with a denser outer band.
      float haze = smoothstep(-5.0, -3.6, zone + ripple) * uHalo;
      float band = smoothstep(-5.0, -3.4, zone + ripple) * (1.0 - smoothstep(-2.6, -0.4, zone + ripple));
      float level = uZone < 1.5 ? mix(-610.0, -430.0, band) : uZone < 2.5 ? mix(-520.0, -600.0, band) : -760.0;
      level += 90.0 * (noise(q, 7.0).r - 0.5);
      if (uZone < 1.5) level = mix(level, -330.0, smoothstep(5.0, 10.0, zone));
      hu = mix(hu, level, haze);
      if (uZone > 1.5 && uZone < 2.5) {
        float ice = (1.0 - smoothstep(-1.5, 1.5, hot));
        hu = mix(hu, mix(-420.0, -170.0, uHalo) + 60.0 * (noise(q, 11.0).r - 0.5), ice);
      }
    }
    if (uSaline > 0.0) {
      // Saline runs to the back of the lung, away from the tip.
      vec3 w = p - uLesion - vec3(3.0, -4.0, -17.0);
      float pool = 1.0 - smoothstep(0.55, 1.1, length(w / vec3(15.0, 9.0, 7.5)) + 0.5 * (noise(q, 17.0).r - 0.5));
      hu = mix(hu, -590.0 + 120.0 * (noise(q, 8.0).r - 0.5), pool * uSaline * 0.9);
    }
    if (uBlood > 0.0) {
      float soak = uBlood * (1.0 - smoothstep(3.0, 16.0, length(q - uLesion) + 9.0 * (noise(q, 21.0).r - 0.5)));
      hu = mix(hu, -240.0 + 160.0 * (noise(q, 9.0).r - 0.5), soak);
    }
    float solid = mix(34.0, -540.0, uSubsolid);
    hu = mix(hu, max(hu, solid * 0.7 - 190.0), (1.0 - smoothstep(-0.3, 0.9, spread)) * (1.0 - body));
    hu = mix(hu, max(hu, solid + 30.0 * (noise(q, 8.0).r - 0.5)), body);
  }

  float blood = min(tree.g, tree.b);
  hu = mix(max(hu, 46.0), hu, smoothstep(0.1, 0.75, blood));
  float wall = mix(0.55, 1.05, smoothstep(0.8, 2.6, tree.a));
  float ring = (1.0 - smoothstep(wall, wall + 0.5, tree.r)) * smoothstep(-0.4, 0.1, tree.r);
  hu = mix(hu, max(hu, mix(-420.0, -160.0, smoothstep(1.0, 2.4, tree.a))), ring);
  if (d > 0.3 || uHealing > 0.5) hu = mix(hu, mix(-985.0, 20.0, uBlood * smoothstep(0.4, 0.6, noise(q, 14.0).r)), (1.0 - smoothstep(-0.5, 0.1, tree.r)) * (1.0 - scarred));
  return mix(hu, -970.0, cavity);
}

float ink(float d, float px, float width) { return 1.0 - smoothstep(width * 0.5 * px, (width * 0.5 + 0.9) * px, abs(d)); }

void main() {
  int view = -1;
  vec2 at = vec2(0.0);
  for (int i = 0; i < uViews; i++) {
    vec2 c = (vUv - uFrame[i].xy) / uFrame[i].zw;
    if (all(greaterThanEqual(c, vec2(0.0))) && all(lessThanEqual(c, vec2(1.0)))) { view = i; at = c - 0.5; }
  }
  if (view < 0) discard;
  vec2 px = uSize * uFrame[view].zw;
  float mm = uScale / min(px.x, px.y);
  vec2 w = at * px * mm;
  int plane = uPlane[view];
  vec3 hub = uHub[view];
  vec3 p = plane == 0 ? vec3(hub.x + w.x, uCross.y, hub.z + w.y)
         : plane == 1 ? vec3(hub.x + w.x, hub.y + w.y, uCross.z)
         : vec3(uCross.x, hub.y + w.y, hub.z - w.x);
  vec3 color;
  bool outside = any(lessThan(p, LOW + 0.4)) || any(greaterThan(p, HIGH - 0.4));
  if (outside) {
    gl_FragColor = vec4(0.012, 0.016, 0.024, 1.0);
  } else {
    float hu = lungHU(p);
    float metal = toolAt(p);
    if (uToolOn > 0.5) {
      // Streaks fan out from metal in the plane in which the arm turns.
      for (int i = 0; i < 2; i++) {
        vec3 r = p - uTool[${TOOL_POINTS - 2} - i * 4].xyz;
        float l = length(r.xz);
        float a = atan(r.z, r.x);
        float fan = sin(a * 8.0 + 1.0) * 0.5 + sin(a * 15.0 + 2.3) * 0.35 + sin(a * 26.0) * 0.2;
        hu += fan * 150.0 * exp(-l * 0.08) * exp(-r.y * r.y * 0.3) * smoothstep(0.8, 3.0, l);
      }
      hu = mix(2600.0, hu, smoothstep(-0.15, 0.45, metal));
    }
    vec2 s = gl_FragCoord.xy;
    float grain = noise(vec3(p * 1.0) + 17.0, 9.0).a + noise(vec3(p.zxy) + 5.0, 14.0).a - 1.0;
    hu += grain * 150.0 * uGrain;
    hu += uGrain * 26.0 * sin(length(p.xz - vec2(60.0, -20.0)) * 1.9) * noise(p, 30.0).r;
    float g = clamp((hu + 1350.0) / 1500.0, 0.0, 1.0);
    color = vec3(pow(g, 1.12)) * vec3(0.97, 0.99, 1.0);

    if (uPet.x + uPet.y > 0.0) {
      vec3 q = still(p);
      float s = scarAt(q);
      float rim = uPet.x * exp(-pow((s + 1.2) / 2.6, 2.0)) * (0.86 + 0.28 * noise(q, 33.0).r);
      float spot = uPet.y * exp(-pow(length(q - bulgeCentre()) / 5.2, 2.0));
      float hot = clamp(rim + spot, 0.0, 1.0);
      vec3 fire = clamp(vec3(hot * 2.4, hot * 2.2 - 0.75, hot * 3.6 - 2.5), 0.0, 1.0);
      color = mix(color, fire, smoothstep(0.08, 0.5, hot) * 0.82);
    }
    float unit = mm;
    if (uRing > 0.0) {
      float d = lesionAt(p + 0.0);
      color = mix(color, vec3(0.20, 0.95, 1.0), ink(d, unit, 1.5) * uRing);
    }
    if (uMarginLine > 0.0) {
      float d = lesionAt(p) - 5.0;
      vec2 c = plane == 0 ? p.xz - uLesion.xz : plane == 1 ? p.xy - uLesion.xy : p.zy - uLesion.zy;
      float dash = step(0.42, abs(fract(atan(c.y, c.x) * 6.0) - 0.5) * 2.0);
      color = mix(color, vec3(1.0, 0.85, 0.25), ink(d, unit, 1.4) * dash * uMarginLine);
    }
    if (uTargetOn > 0.0) {
      float d = length(p - uTarget) - uRadius * 1.04;
      color = mix(color, vec3(0.98, 0.57, 0.24), ink(d, unit, 1.8) * uTargetOn);
    }
    if (uPlan > 0.0) {
      vec3 c = p - uPlanAt;
      float along = dot(c, uPlanAxis);
      float across = length(c - uPlanAxis * along);
      float k = length(vec2(along / uPlanSize.x, across / uPlanSize.y));
      float d = (k - 1.0) * min(uPlanSize.x, uPlanSize.y);
      float dash = step(0.35, fract((along + across) * 0.45));
      color = mix(color, vec3(1.0, 0.60, 0.20), ink(d, unit, 1.6) * uPlan * mix(1.0, dash, 0.75));
    }
    if (uCrossLines > 0.0) {
      vec2 c = plane == 0 ? p.xz - uCross.xz : plane == 1 ? p.xy - uCross.xy : p.zy - uCross.zy;
      float open = smoothstep(4.0, 5.0, max(abs(c.x), abs(c.y)));
      color = mix(color, vec3(0.45, 0.85, 0.95), max(ink(c.x, unit, 0.8), ink(c.y, unit, 0.8)) * 0.42 * open * uCrossLines);
    }
    gl_FragColor = vec4(color, 1.0);
  }
}
`
