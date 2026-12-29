/**
 * The image is formed the way a scanner forms it, one pass per step, on a grid of scan lines by
 * depth samples:
 *
 *   beams    each line's skin contact, first air surface and the surface's tilt
 *   tissue   what lies at each sample, how strongly it scatters and absorbs
 *   loss     absorption and reflection losses, summed down each line (log-step prefix sum)
 *   field    scatter and interface echoes as a complex field, weighted by what sound is left
 *   blur     the beam: lateral width that opens away from the focus, then pulse length
 *   detect   envelope, reverberation behind air, time gain, log compression, persistence
 *   display  scan conversion to the sector or rectangle
 *
 * Speckle, rib shadow, enhancement behind fluid, A-lines, B-lines, mirror image and the loss of an
 * oblique interface all come out of those steps; none is painted on.
 */

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp usampler3D;
`

export const VERTEX = `#version 300 es
in vec2 aCorner;
out vec2 vUv;
void main() { vUv = aCorner * 0.5 + 0.5; gl_Position = vec4(aCorner, 0.0, 1.0); }
`

const ANATOMY = `
uniform usampler3D uWall;
uniform usampler3D uInterior;
uniform sampler3D uFields;
uniform sampler3D uNoise;
uniform vec3 uOrigin;
uniform vec3 uSpacing;
uniform ivec3 uSize;
uniform vec3 uFace;
uniform vec3 uLateral;
uniform vec3 uDepthAxis;
uniform vec4 uShape;      // face radius, half angle or half width, 1 if flat, depth shown (mm)
uniform float uTime;
uniform float uBreath;    // mm the diaphragm has descended
uniform float uBeat;      // 0 relaxed .. 1 contracted
uniform float uFrequency; // MHz
uniform vec4 uFluid;      // debris, septa, layering, swirl
uniform vec4 uFluidLine;  // up direction, height of the cell layer
uniform float uFloat;     // how freely lung moves in fluid (mm)
uniform float uSweep;     // mm the edge of a pneumothorax moves per mm of breath
uniform float uNoiseCell; // mm

const int SKIN = 1, FAT = 2, MUSCLE = 3, RIB = 4, CARTILAGE = 5, BUNDLE = 6, VERTEBRA = 7, OUTSIDE = 9;
const int LUNG = 10, WET = 11, ATELECTASIS = 12, CONSOLIDATION = 13, FLUID = 14, PAIR = 15, NODULE = 16;
const int DIAPHRAGM = 20, LIVER = 21, SPLEEN = 22, KIDNEY = 23, BOWEL = 24, GAS = 25, BELLYFAT = 26;
const int HEART = 30, BLOOD = 31, MEDIASTINUM = 32, BILE = 33, ASCITES = 34, VALVE = 35, CHAMBER = 36;

bool isAir(int c) { return c == LUNG || c == WET || c == PAIR || c == GAS || c == OUTSIDE; }
bool isBone(int c) { return c == RIB || c == VERTEBRA; }
bool isClear(int c) { return c == FLUID || c == ASCITES || c == BLOOD || c == BILE || c == CHAMBER; }

vec3 toVoxel(vec3 p) { return (p - uOrigin) / uSpacing; }

int labelAt(ivec3 at, bool wall) {
  at = clamp(at, ivec3(0), uSize - 1);
  return int(wall ? texelFetch(uWall, at, 0).r : texelFetch(uInterior, at, 0).r);
}

/** The label that weighs most around a point, so whole-voxel labels still give smooth surfaces. */
int vote(vec3 v, bool wall) {
  vec3 top = vec3(uSize - 1);
  v.z = clamp(v.z, 0.0, top.z);
  if (any(lessThan(v.xy, vec2(0.0))) || any(greaterThan(v.xy, top.xy))) return OUTSIDE;
  ivec3 a = ivec3(floor(v));
  int first = labelAt(a, wall);
  bool same = true;
  for (int i = 1; i < 8 && same; i++)
    same = labelAt(a + ivec3(i & 1, (i >> 1) & 1, (i >> 2) & 1), wall) == first;
  if (same) return first;
  ivec3 c = ivec3(floor(v + 0.5));
  vec3 f = v - vec3(c);
  vec3 w[3];
  w[0] = 0.5 * (0.5 - f) * (0.5 - f);
  w[1] = 0.75 - f * f;
  w[2] = 0.5 * (0.5 + f) * (0.5 + f);
  int code[6];
  float weight[6];
  int found = 0;
  for (int z = 0; z < 3; z++) for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) {
    int l = labelAt(c + ivec3(x, y, z) - 1, wall);
    float k = w[x].x * w[y].y * w[z].z;
    bool known = false;
    for (int n = 0; n < found; n++) if (code[n] == l) { weight[n] += k; known = true; break; }
    if (!known && found < 6) { code[found] = l; weight[found] = k; found++; }
  }
  int winner = code[0];
  float best = weight[0];
  for (int n = 1; n < found; n++) if (weight[n] > best) { best = weight[n]; winner = code[n]; }
  return winner;
}

vec2 fieldsAt(vec3 p) {
  vec3 uvw = (toVoxel(p) + 0.5) / vec3(uSize);
  vec2 t = texture(uFields, uvw).rg * 255.0;
  return vec2(t.r / 4.0, (t.g - 128.0) / 2.0);
}

float grain(vec3 p, float mm) { return texture(uNoise, p / (mm * 64.0)).b; }
vec3 grain3(vec3 p, float mm) { return texture(uNoise, p / (mm * 64.0)).rgb; }

struct Tissue {
  int code;
  vec3 at;      // where this piece of tissue sits at rest, so its texture travels with it
  float under;  // mm below the skin
};

const vec3 HEART_CENTER = vec3(37.9, -226.3, -364.1);
const mat3 HEART_BASIS = mat3(0.958, 0.24, 0.156, 0.223, -0.967, 0.12, -0.18, 0.08, 0.98);

float ball(vec3 p, vec3 c, vec3 r) { vec3 d = (p - c) / r; return dot(d, d); }

/** Chambers and valves inside the heart outline. */
int heartAt(vec3 q) {
  vec3 l = (q - HEART_CENTER) * HEART_BASIS;
  float s = uBeat;
  vec3 mitral = l - vec3(15.0, -6.0, 13.0);
  vec3 tricuspid = l - vec3(-16.0, 7.0, 12.0);
  float open = 1.0 - s;
  if (length(mitral.xy) < 14.0 && abs(mitral.z + abs(mitral.x) * open * 0.8 - open * 3.0) < 1.0) return VALVE;
  if (length(tricuspid.xy) < 15.0 && abs(tricuspid.z + abs(tricuspid.x) * open * 0.7 - open * 3.0) < 1.0) return VALVE;
  if (ball(l, vec3(17.0, -4.0, -13.0), mix(vec3(22.0, 23.0, 41.0), vec3(15.0, 16.0, 32.0), s)) < 1.0) return CHAMBER;
  vec3 rvR = mix(vec3(25.0, 17.0, 37.0), vec3(18.0, 11.0, 29.0), s);
  if (ball(l, vec3(-16.0, 12.0, -10.0), rvR) < 1.0 && ball(l, vec3(17.0, -4.0, -13.0), vec3(31.0, 32.0, 50.0)) > 1.0) return CHAMBER;
  if (ball(l, vec3(15.0, -8.0, 31.0), mix(vec3(19.0, 16.0, 17.0), vec3(22.0, 18.0, 19.0), s)) < 1.0) return CHAMBER;
  if (ball(l, vec3(-17.0, 2.0, 29.0), mix(vec3(21.0, 17.0, 18.0), vec3(24.0, 19.0, 20.0), s)) < 1.0) return CHAMBER;
  return HEART;
}

Tissue tissueAt(vec3 p) {
  Tissue t;
  vec2 f = fieldsAt(p);
  t.under = f.x;
  t.at = p;
  int wall = vote(toVoxel(p), true);
  if (wall == OUTSIDE && f.x > 0.3) wall = SKIN;
  if (wall != 0) { t.code = wall; return t; }

  // Inside the chest wall everything rides on the diaphragm, least at the apex.
  float chest = smoothstep(-235.0, -410.0, p.z);
  vec3 q = p;
  q.z += uBreath * (0.1 + 0.9 * chest);
  // Inspiration also brings the lung toward the ribs, which is the sinusoid sign over fluid.
  float e = 4.0;
  vec3 inward = vec3(
    fieldsAt(p + vec3(e, 0.0, 0.0)).y - fieldsAt(p - vec3(e, 0.0, 0.0)).y,
    fieldsAt(p + vec3(0.0, e, 0.0)).y - fieldsAt(p - vec3(0.0, e, 0.0)).y,
    fieldsAt(p + vec3(0.0, 0.0, e)).y - fieldsAt(p - vec3(0.0, 0.0, e)).y);
  float slope = length(inward);
  if (slope > 0.5) q += inward / slope * uBreath * 0.32 * smoothstep(1.0, 16.0, f.y) * smoothstep(-470.0, -440.0, p.z);
  float beat = exp(-max(0.0, distance(p, HEART_CENTER) - 62.0) / 26.0);
  q += normalize(p - HEART_CENTER) * uBeat * 2.4 * beat;

  int code = vote(toVoxel(q), false);
  if (uFloat > 0.0 && (code == FLUID || code == ATELECTASIS || code == CONSOLIDATION || code == LUNG)) {
    float w = uFloat * smoothstep(6.0, 22.0, f.y);
    q += w * vec3(0.5 * sin(uTime * 1.9 + p.z * 0.05), sin(uTime * 2.3 + p.z * 0.045 + p.x * 0.02), 0.6 * sin(uTime * 1.4 + p.y * 0.04));
    int moved = vote(toVoxel(q), false);
    if (moved == FLUID || moved == ATELECTASIS || moved == CONSOLIDATION || moved == LUNG) code = moved;
  }
  // Inspiration carries the lung forward under the edge of a pneumothorax.
  if (code == PAIR && uSweep > 0.0 && vote(toVoxel(q + vec3(0.0, uSweep * uBreath, 0.0)), false) == LUNG) code = LUNG;
  if (code == HEART) code = heartAt(q);
  t.code = code == 0 ? BELLYFAT : code;
  t.at = q;
  return t;
}

void rayAt(float beam, out vec3 origin, out vec3 direction) {
  if (uShape.z > 0.5) {
    origin = uFace + uLateral * beam * uShape.y;
    direction = uDepthAxis;
  } else {
    float a = beam * uShape.y;
    direction = uLateral * sin(a) + uDepthAxis * cos(a);
    origin = uFace - uDepthAxis * uShape.x + direction * uShape.x;
  }
}
`

/** One texel per scan line. */
export const BEAMS = `${HEADER}${ANATOMY}
in vec2 vUv;
layout(location = 0) out vec4 oContact; // contact gap, first air, air code / 64, organ passed on the way
layout(location = 1) out vec4 oSurface; // tilt of the air surface, share of line that touches skin

float airAt(vec3 p) { return isAir(tissueAt(p).code) ? 1.0 : 0.0; }

void main() {
  vec3 o, d;
  rayAt(vUv.x * 2.0 - 1.0, o, d);
  float gap = 0.0;
  for (int i = 0; i < 44; i++) {
    if (fieldsAt(o + d * gap).x > 1.1) break;
    gap += 0.5;
  }
  float touch = gap > 20.0 ? 0.0 : 1.0;
  float depth = uShape.w;
  float stride = max(0.55, depth / 330.0);
  float first = depth * 2.0;
  int code = 0;
  float organ = 0.0;
  if (touch > 0.5) {
    for (float s = 1.0; s < depth; s += stride) {
      int c = tissueAt(o + d * (gap + s)).code;
      if (c == LIVER || c == SPLEEN) organ += stride;
      if (isBone(c)) { break; }
      if (isAir(c)) {
        float lo = s - stride, hi = s;
        for (int k = 0; k < 5; k++) {
          float mid = 0.5 * (lo + hi);
          if (isAir(tissueAt(o + d * (gap + mid)).code)) hi = mid; else lo = mid;
        }
        first = hi;
        code = c;
        break;
      }
    }
  }
  vec3 n = -d;
  if (code != 0) {
    vec3 p = o + d * (gap + first);
    float e = 2.6;
    vec3 g = vec3(0.0);
    for (int i = 0; i < 14; i++) {
      // Fourteen directions: faces and corners of a cube.
      vec3 u = i < 6
        ? vec3(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0, i == 4 ? 1 : i == 5 ? -1 : 0)
        : vec3((i & 1) == 0 ? 0.577 : -0.577, (i & 2) == 0 ? 0.577 : -0.577, (i - 6) < 4 ? 0.577 : -0.577);
      g -= u * airAt(p + u * e);
    }
    if (length(g) > 0.2) n = normalize(g);
  }
  oContact = vec4(gap / 32.0, first / depth, float(code) / 64.0, organ > 6.0 ? 1.0 : 0.0);
  oSurface = vec4(n, touch);
}
`

/** What lies at each sample, and how it scatters and absorbs. */
export const TISSUES = `${HEADER}${ANATOMY}
uniform sampler2D uContact;
uniform sampler2D uSurface;
in vec2 vUv;
layout(location = 0) out vec4 oTissue; // code, scatter, absorption (dB/cm/MHz), surface pattern
layout(location = 1) out vec4 oGrain;  // complex scatterer strength

float db(float v) { return pow(10.0, v / 20.0); }

/** Two independent looks at the same scatterers; averaging them is what compounding does. */
vec4 looks(vec3 p) {
  return (texture(uNoise, p / (uNoiseCell * 64.0)) - 0.5) * 3.4;
}

float strands(vec3 p, float under, float along, float across) {
  float n = texture(uNoise, vec3(p.x / along, (p.y + p.z) / along, under / across) / 64.0).b;
  float m = texture(uNoise, vec3(p.z / along, (p.x - p.y) / along, under / (across * 0.6)) / 64.0).r;
  return smoothstep(0.6, 0.86, n) + 0.6 * smoothstep(0.66, 0.9, m);
}

/** Branching tubes: where two smooth fields cross their middle value together. */
float tubes(vec3 p, float mm, float width) {
  vec3 g = grain3(p, mm) - 0.5;
  return length(g.xy) / width;
}

vec3 hash3(vec3 p) {
  uvec3 v = uvec3(ivec3(p) + 4096);
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v & 0xffffu) / 65535.0;
}

/** Fibrin sheets: the walls between irregular pockets, torn in places. */
float septa(vec3 p) {
  vec3 warp = (grain3(p, 9.0) - 0.5) * 9.0;
  vec3 q = (p + warp + 2.2 * (grain3(p, 3.5) - 0.5) + vec3(0.0, 1.6 * sin(uTime * 1.9 + p.z * 0.07), 1.2 * sin(uTime * 1.3 + p.y * 0.06))) / vec3(25.0, 17.0, 21.0);
  vec3 cell = floor(q), f = fract(q);
  float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    vec3 r = g + hash3(cell + g) - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  float wall = sqrt(b) - sqrt(a);
  float torn = smoothstep(0.4, 0.62, grain(p, 10.0));
  float thick = mix(0.018, 0.055, grain(p + 31.0, 14.0));
  return (1.0 - smoothstep(thick * 0.4, thick, wall)) * torn * (0.45 + 0.9 * grain(p, 2.0));
}

void describe(Tissue t, vec3 p, out float amp, out float loss) {
  float broad = grain(t.at, 5.0) + grain(t.at, 2.2) - 1.0;
  int c = t.code;
  amp = 0.02; loss = 0.6;
  if (c == SKIN) { amp = 0.05; loss = 1.2; }
  else if (c == FAT) {
    amp = db(-43.0) * (1.0 + 0.4 * broad) + 0.026 * strands(p, t.under, 7.0, 1.7);
    loss = 0.55;
  } else if (c == MUSCLE || c == BUNDLE) {
    amp = db(-42.0) * (1.0 + 0.4 * broad) + 0.034 * strands(p, t.under, 6.0, 1.15);
    loss = 0.75;
    if (c == BUNDLE) amp *= 0.4;
  } else if (isBone(c)) { amp = 0.012; loss = 40.0; }
  else if (c == CARTILAGE) { amp = db(-52.0); loss = 1.5; }
  else if (c == ATELECTASIS || c == CONSOLIDATION) {
    float tube = tubes(t.at, c == CONSOLIDATION ? 15.0 : 12.0, c == CONSOLIDATION ? 0.055 : 0.04);
    amp = db(c == CONSOLIDATION ? -35.0 : -34.0) * (1.0 + 0.7 * broad);
    loss = 0.5;
    float air = 1.0 - smoothstep(0.6, 1.1, tube);
    // Air in the bronchi: bright and slightly shadowing; it glints as it moves with the breath.
    float glint = 0.55 + 0.45 * sin(uBreath * 0.9 + t.at.z * 0.35);
    amp += air * (c == CONSOLIDATION ? 0.32 * glint : 0.13);
    loss += air * 4.0;
  } else if (c == FLUID) {
    loss = 0.02;
    vec3 drift = uFluid.w * vec3(sin(uTime * 0.7 + p.z * 0.06), cos(uTime * 0.55 + p.x * 0.05), sin(uTime * 0.8 + p.y * 0.07));
    vec3 s = p + drift * 7.0;
    amp = db(-76.0);
    if (uFluid.x > 0.0) {
      float cloud = smoothstep(0.25, 0.8, 0.6 * grain(s, 6.0) + 0.4 * grain(s, 2.6));
      float fleck = smoothstep(0.86, 0.97, grain(s, 0.9));
      amp += uFluid.x * (0.010 * cloud + 0.05 * fleck);
    }
    if (uFluid.z > 0.0) {
      float h = dot(p, uFluidLine.xyz) - uFluidLine.w + 3.0 * (grain(p, 16.0) - 0.5);
      float settled = 1.0 - smoothstep(-3.5, 3.5, h);
      float cloud = 0.7 + 0.6 * grain(s, 4.0);
      amp += uFluid.z * mix(0.0011, 0.021, settled) * cloud;
      loss += 0.25 * settled;
    }
    if (uFluid.y > 0.0) amp += uFluid.y * 0.17 * septa(t.at);
  } else if (c == ASCITES || c == BILE) { amp = db(-76.0); loss = 0.02; }
  else if (c == BLOOD || c == CHAMBER) { amp = db(-64.0); loss = 0.15; }
  else if (c == NODULE) { amp = db(-37.0) * (1.0 + 0.6 * broad); loss = 0.55; }
  else if (c == DIAPHRAGM) { amp = db(-41.0); loss = 0.7; }
  else if (c == LIVER || c == SPLEEN) {
    amp = db(c == LIVER ? -34.5 : -33.5) * (0.78 + 0.3 * broad + 0.28 * grain(t.at, 24.0) + 0.16 * grain(t.at, 11.0));
    loss = c == LIVER ? 0.5 : 0.42;
    if (c == LIVER) {
      float portal = tubes(t.at + vec3(11.0, 3.0, 5.0), 30.0, 0.05);
      float hepatic = tubes(t.at.zxy + 40.0, 36.0, 0.055);
      if (portal < 1.0) { amp = db(-62.0); loss = 0.15; }
      else if (portal < 1.32) amp *= 2.2;
      else if (hepatic < 1.0) { amp = db(-62.0); loss = 0.15; }
    }
  } else if (c == KIDNEY) { amp = db(-39.0) * (1.0 + 0.3 * broad); loss = 0.5; }
  else if (c == BOWEL) { amp = db(-36.0) * (1.0 + 1.1 * broad); loss = 0.7; }
  else if (c == BELLYFAT || c == MEDIASTINUM) { amp = db(-32.0) * (1.0 + 0.8 * broad); loss = 0.6; }
  else if (c == HEART) { amp = db(-38.0) * (1.0 + 0.5 * broad); loss = 0.6; }
  else if (c == VALVE) { amp = 0.12; loss = 0.6; }
  amp = max(amp, 0.0);
}

void main() {
  vec4 contact = texelFetch(uContact, ivec2(gl_FragCoord.x, 0), 0);
  vec4 surface = texelFetch(uSurface, ivec2(gl_FragCoord.x, 0), 0);
  float gap = contact.x * 32.0, depth = uShape.w, first = contact.y * depth;
  float s = vUv.y * depth;
  int air = int(contact.z * 64.0 + 0.5);
  vec3 o, d;
  rayAt(vUv.x * 2.0 - 1.0, o, d);
  oGrain = vec4(0.0);
  if (surface.w < 0.5) { oTissue = vec4(9.0, 0.0, 0.0, 0.0); return; }

  vec3 p = o + d * (gap + s);
  if (air != 0 && s > first) {
    vec3 hit = o + d * (gap + first);
    if (contact.w > 0.5 && air != GAS) {
      // Sound turned back by the lung surface paints the organ again on its far side.
      vec3 r = reflect(d, normalize(surface.xyz));
      Tissue m = tissueAt(hit + r * (s - first));
      float amp, loss;
      describe(m, hit + r * (s - first), amp, loss);
      bool keep = m.code == LIVER || m.code == SPLEEN || isClear(m.code) || m.code == DIAPHRAGM;
      oTissue = vec4(128.0 + float(m.code), keep ? amp * 0.55 : 0.002, keep ? loss : 1.0, 0.0);
      oGrain = looks(m.at);
      return;
    }
    // Behind air: only the pattern of the surface itself, carried by whatever forms it.
    Tissue lung = tissueAt(hit + d * 0.6);
    vec3 a = air == PAIR ? hit : lung.at;
    float pattern = 0.45 + 0.95 * grain(a, 1.5) * (0.5 + grain(a, 4.0));
    float haze = (air == PAIR ? 0.0055 : air == GAS ? 0.03 : 0.025) * exp(-(s - first) / 70.0);
    // The time gain is already matched to tissue; undo it here so the haze fades with depth.
    haze *= pow(10.0, -0.0062 * pow(uFrequency, 0.85) * 10.0 * s / 20.0);
    oTissue = vec4(64.0 + float(air), haze, 0.0, pattern);
    // Sand under a sliding pleura: its grain changes as the lung moves past the line.
    oGrain = looks(vec3(a.x + a.y, a.z * 6.0, s) * 0.7) * 1.15;
    return;
  }
  Tissue t = tissueAt(p);
  float amp, loss;
  describe(t, p, amp, loss);
  float rough = 0.35 + 1.15 * grain(t.at, 2.4) * (0.4 + 1.2 * grain(t.at, 7.0));
  oTissue = vec4(float(t.code), amp, loss, rough);
  oGrain = looks(t.at);
}
`

const INTERFACES = `
float impedance(int c) {
  if (c >= 128) c -= 128;
  if (c == 2 || c == 26) return 1.40;
  if (c == 1) return 1.62;
  if (c == 3 || c == 6) return 1.68;
  if (c == 4 || c == 7) return 5.2;
  if (c == 5) return 1.86;
  if (c == 14 || c == 34 || c == 33) return 1.52;
  if (c == 31 || c == 36) return 1.60;
  if (c == 20) return 1.86;
  if (c == 21) return 1.66;
  if (c == 22) return 1.65;
  if (c == 23) return 1.63;
  if (c == 12 || c == 13) return 1.70;
  if (c == 16) return 1.68;
  if (c == 30) return 1.68;
  if (c == 35) return 1.90;
  return 1.60;
}
float reflection(int a, int b) {
  if (a == b) return 0.0;
  if (b >= 64 && b < 128) return 0.85;
  if (a >= 64 && a < 128) return 0.0;
  float za = impedance(a), zb = impedance(b);
  return abs(za - zb) / (za + zb);
}
`

/** Loss across each sample, ready to be summed down the line. */
export const LOSS = `${HEADER}${INTERFACES}
uniform sampler2D uTissue;
uniform float uStep; // mm
uniform float uFrequency;
out vec4 oLoss;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uTissue, at, 0);
  int here = int(t.x + 0.5);
  int before = at.y > 0 ? int(texelFetch(uTissue, at - ivec2(0, 1), 0).x + 0.5) : here;
  // There and back, in nepers. Higher frequencies are taxed a little less than linearly so the
  // linear probe still reaches the pleura at the depths it is used for.
  float absorbed = 2.0 * t.z * pow(uFrequency, 0.85) * uStep * 0.1 / 8.686 * 0.62;
  float r = reflection(before, here);
  oLoss = vec4(min(absorbed, 3.0) + (r > 0.3 && r < 0.8 ? 2.2 : 0.0), 0.0, 0.0, 1.0);
}
`

export const SUM = `${HEADER}
uniform sampler2D uTexture;
uniform int uOffset;
out vec4 oSum;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float v = texelFetch(uTexture, at, 0).r;
  if (at.y >= uOffset) v += texelFetch(uTexture, at - ivec2(0, uOffset), 0).r;
  oSum = vec4(min(v, 60.0), 0.0, 0.0, 1.0);
}
`

/** The echo field before the beam shapes it. */
export const FIELD = `${HEADER}${INTERFACES}
uniform sampler2D uTissue;
uniform sampler2D uGrain;
uniform sampler2D uLoss;
uniform float uStep;
uniform float uCoherence; // mm per turn of phase
uniform vec4 uShape;
out vec4 oField;

/** How squarely the line meets the surface it has just crossed: 1 head on, 0 along it. */
float facing(ivec2 at, int here) {
  ivec2 size = textureSize(uTissue, 0);
  float pitch = 2.0 * uShape.y / float(size.x) * (uShape.z > 0.5 ? 1.0 : uShape.x + float(at.y) * uStep);
  float tall = clamp(pitch * 3.0 / uStep / 3.0, 1.0, 14.0);
  vec2 g = vec2(0.0);
  for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
    ivec2 q = clamp(at + ivec2(x, int(float(y) * tall)), ivec2(0), size - 1);
    if (int(texelFetch(uTissue, q, 0).x + 0.5) == here) g += vec2(float(x) * pitch, float(y) * tall * uStep);
  }
  float l = length(g);
  return l < 0.01 ? 1.0 : abs(g.y) / l;
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uTissue, at, 0);
  vec4 grain = texelFetch(uGrain, at, 0);
  int here = int(t.x + 0.5);
  // A line is formed by a stretch of the probe face, so part of it can see around a rib.
  float left = 0.0, open = 0.0;
  for (int i = -4; i <= 4; i++) {
    int x = clamp(at.x + i, 0, textureSize(uLoss, 0).x - 1);
    float w = 1.0 - abs(float(i)) / 5.0;
    left += w * exp(-texelFetch(uLoss, ivec2(x, at.y), 0).r);
    open += w;
  }
  left = min(left / open, 2.5 * exp(-texelFetch(uLoss, at, 0).r) + 0.12 * left / open);
  float entering = at.y > 0 ? exp(-texelFetch(uLoss, at - ivec2(0, 1), 0).r) : 1.0;
  vec4 echo = grain * t.y * left;
  if (at.y > 0) {
    int before = int(texelFetch(uTissue, at - ivec2(0, 1), 0).x + 0.5);
    float r = reflection(before, here);
    if (r > 0.0) {
      bool air = here >= 64 && here < 128;
      float strength = air ? 3.0 * t.w : r > 0.3 ? 3.4 * r : 5.5 * r;
      // Serous surfaces are thin bright membranes wherever fluid or an organ meets them.
      int lo = min(before, here) & 63, hi = max(before, here) & 63;
      if (hi == 20) strength = max(strength, lo == 10 || lo == 11 ? strength : 0.75);
      else if (lo == 14 || hi == 14 || hi == 34) strength = max(strength, 0.42);
      if (hi == 16) strength *= 0.5;
      if (!air) strength *= r > 0.3 ? 0.7 + 0.3 * t.w : t.w;
      strength *= mix(0.1, 1.0, smoothstep(0.12, 0.9, facing(at, here)));
      float turn = 6.2832 * float(at.y) * uStep / uCoherence;
      echo += strength * entering * (0.6 * vec2(cos(turn), sin(turn)).xyxy + 0.6 * grain);
    }
  }
  oField = echo;
}
`

/** The beam: lateral spread by depth (pass 0) or pulse length (pass 1). */
export const BLUR = `${HEADER}
uniform sampler2D uTexture;
uniform int uAxis;
uniform float uStep;      // mm per depth sample
uniform float uPulse;     // mm, one standard deviation
uniform vec4 uBeam;       // width at focus (mm), focus depth, spread per mm, 1 if flat face
uniform vec4 uShape;
uniform float uBeams;
out vec4 oField;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uTexture, 0);
  float sigma;
  if (uAxis == 0) {
    float depth = float(at.y) * uStep;
    float width = length(vec2(uBeam.x, (depth - uBeam.y) * uBeam.z));
    float pitch = uShape.z > 0.5 ? 2.0 * uShape.y / uBeams : 2.0 * uShape.y / uBeams * (uShape.x + depth);
    sigma = clamp(width / pitch, 0.45, 5.0);
  } else sigma = clamp(uPulse / uStep, 0.6, 5.0);
  vec4 total = vec4(0.0);
  float weight = 0.0;
  int reach = int(ceil(sigma * 2.4));
  for (int i = -reach; i <= reach; i++) {
    ivec2 q = at + (uAxis == 0 ? ivec2(i, 0) : ivec2(0, i));
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) continue;
    float w = exp(-0.5 * float(i * i) / (sigma * sigma));
    total += w * texelFetch(uTexture, q, 0);
    weight += w;
  }
  // Random scatter adds as power and interfaces as amplitude; split the difference.
  oField = total / pow(weight, 0.78);
}
`

/** Envelope to gray. */
export const DETECT = `${HEADER}${ANATOMY}
uniform sampler2D uField;
uniform sampler2D uContact;
uniform sampler2D uSurface;
uniform sampler2D uTissue;
uniform sampler2D uGrain;
uniform sampler2D uBefore;
uniform float uGain;      // dB
uniform float uRange;     // dB
uniform float uNear;      // dB at the skin
uniform float uFar;       // dB at the bottom of the image
uniform float uPersist;
uniform float uFrame;
uniform float uWetness;   // how many B-lines ordinary lung shows
in vec2 vUv;
out vec4 oGray;

float envelope(float beam, float depth) {
  vec4 f = texture(uField, vec2(beam, depth / uShape.w));
  return 0.5 * (length(f.rg) + length(f.ba));
}
/** What comes back a second time: strong surfaces survive the extra trip, scatter mostly does not. */
float echoes(float beam, float depth) {
  float e = envelope(beam, depth);
  return e * min(1.4, pow(e / 0.4, 0.5));
}
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uFrame * 7.13) * 43758.5453); }

void main() {
  vec4 contact = texelFetch(uContact, ivec2(gl_FragCoord.x, 0), 0);
  vec4 surface = texelFetch(uSurface, ivec2(gl_FragCoord.x, 0), 0);
  float depth = uShape.w, s = vUv.y * depth, first = contact.y * depth;
  int air = int(contact.z * 64.0 + 0.5);
  float reference = 0.062 * pow(uFrequency, 0.85); // dB per mm the time gain assumes
  float echo = envelope(vUv.x, s);
  float sand = 0.0; // dB
  bool behind = air != 0 && s > first && !(contact.w > 0.5 && air != GAS);
  if (behind && surface.w > 0.5) {
    // Voxel-sized ripples in the pleura would grow with every trip; the wavefront averages them.
    float total = 0.0, weight = 0.0;
    for (int i = -6; i <= 6; i++) {
      int x = clamp(int(gl_FragCoord.x) + i, 0, textureSize(uContact, 0).x - 1);
      float other = texelFetch(uContact, ivec2(x, 0), 0).y * depth;
      if (abs(other - first) < 2.5) { total += other; weight += 1.0; }
    }
    float even = total / weight;
    vec3 o, d;
    rayAt(vUv.x * 2.0 - 1.0, o, d);
    float facing = abs(dot(d, normalize(surface.xyz)));
    float k = max(1.0, floor((s + 0.7) / even));
    float back = clamp(s - k * even + first, 0.0, first + 0.7);
    if (s - k * even < 1.0) back = first + s - k * even;
    else back = s - k * even;
    // Sound rings between the pleura and the probe face; each trip comes back fainter.
    float ring = pow(0.34 * smoothstep(0.78, 0.985, facing), k) * pow(10.0, -reference * k * even / 20.0);
    float copy = s > first + 2.0 && s > even * 1.0 + 2.0 || k > 1.0 ? echoes(vUv.x, back) * ring : 0.0;
    vec3 a = tissueAt(o + d * (contact.x * 32.0 + first + 0.6)).at;
    float lines = 0.0;
    if (air == WET || air == LUNG) {
      // B-lines start from points on the pleura and move with it.
      // Points are scattered over the lung surface, laid out by height and by angle around the chest.
      vec2 at = vec2(atan(a.x - (a.x < 0.0 ? -60.0 : 60.0), a.y + 190.0) * 80.0, a.z) / 5.0;
      vec2 cell = floor(at);
      float wanted = air == WET ? 0.96 : 0.1 * uWetness;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        vec2 c = cell + vec2(x, y);
        vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453);
        if (h.z > wanted) continue;
        float r = length((c + 0.15 + 0.7 * h.xy - at) * 5.0);
        lines = max(lines, exp(-r * r / 1.1) * (0.55 + 0.45 * fract(h.z * 91.7)));
      }
    }
    // On the motion trace every column meets new lung as it slides past, and the same lung while it is still.
    if (air == WET || air == LUNG) {
      sand = 34.0 * (grain(vec3(a.z * 3.0, s * 1.3, a.x + a.y), 0.8) - 0.5) + 16.0 * (grain(vec3(s, a.z * 1.4, a.x), 1.4) - 0.5);
      sand *= smoothstep(first + 0.6, first + 2.0, s);
    }
    float fade = pow(10.0, -reference * s / 20.0);
    float shimmer = 0.62 + 0.24 * sin(s * 2.4 + 9.0 * grain(a, 3.0)) + 0.5 * grain(vec3(a.xy, s), 1.3);
    echo = echo * (1.0 - 0.6 * lines) + copy * (1.0 - 0.92 * lines);
    echo += lines * fade * 0.085 * shimmer * smoothstep(first, first + 1.5, s);
  }
  float ramp = s / depth;
  float gain = reference * s + uGain + mix(uNear, uFar, ramp);
  float level = echo * pow(10.0, gain / 20.0);
  // Ring-down at the probe face, then electronic noise lifted by the time gain.
  level += 0.05 * exp(-s / 0.9) * step(0.5, surface.w);
  level += 0.0003 * pow(10.0, (gain * 0.8) / 20.0) * (0.3 + noise(gl_FragCoord.xy));
  if (surface.w < 0.5) level = 0.03 * exp(-s / 3.0) + 0.0005;
  float value = clamp((20.0 * log(level) / 2.302585 + uRange + 3.0) / uRange, 0.0, 1.0);
  float before = texelFetch(uBefore, ivec2(gl_FragCoord.xy), 0).r;
  // The second channel feeds the motion trace, which keeps no memory of earlier frames.
  oGray = vec4(mix(value, before, uPersist), clamp(value + sand / uRange, 0.0, 1.0), 0.0, 1.0);
}
`

/** Sector or rectangle, or the motion trace. */
export const DISPLAY = `${HEADER}
uniform sampler2D uGray;
uniform vec2 uCanvas;
uniform vec4 uShape;
uniform vec3 uLayout;   // pixels per mm, top, center x
uniform int uMode;      // 0 image, 1 motion trace
uniform float uHead;    // newest column of the trace
in vec2 vUv;
out vec4 oColor;

vec3 tone(float v) {
  v = pow(clamp(v, 0.0, 1.0), 1.12);
  v = mix(v, v * v * (3.0 - 2.0 * v), 0.35);
  return v * mix(vec3(0.93, 0.97, 1.0), vec3(1.0, 0.99, 0.965), v);
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uCanvas;
  if (uMode == 1) {
    float column = fract(uHead + vUv.x);
    float v = texture(uGray, vec2(column, 1.0 - vUv.y)).r;
    oColor = vec4(tone(v), 1.0);
    return;
  }
  vec2 mm = vec2(px.x - uLayout.z, px.y - uLayout.y) / uLayout.x;
  float beam, depth, edge;
  if (uShape.z > 0.5) {
    beam = mm.x / uShape.y;
    depth = mm.y;
    edge = min((1.0 - abs(beam)) * uShape.y, min(depth, uShape.w - depth));
  } else {
    vec2 v = vec2(mm.x, mm.y + uShape.x);
    float r = length(v);
    beam = atan(v.x, v.y) / uShape.y;
    depth = r - uShape.x;
    edge = min((1.0 - abs(beam)) * uShape.y * r, min(depth, uShape.w - depth));
  }
  float mask = clamp(edge * uLayout.x + 0.5, 0.0, 1.0);
  vec2 uv = vec2(beam * 0.5 + 0.5, depth / uShape.w);
  float v = texture(uGray, uv).r;
  oColor = vec4(tone(v) * mask, 1.0);
}
`

/** One column of the motion trace, copied from the line under the cursor. */
export const TRACE = `${HEADER}
uniform sampler2D uGray;
uniform float uLine;
in vec2 vUv;
out vec4 oGray;
void main() { oGray = vec4(texture(uGray, vec2(uLine, vUv.y)).g, 0.0, 0.0, 1.0); }
`
