// Draws the restaurant plate: matte white ceramic with a hairline of brushed
// gold, on a pale marble table, in soft window light. The food on it is the
// person's own photo, pixel for pixel, with the shadows it really threw. No
// garnish and no extras: anything drawn on the plate would be food that isn't there.

export const PLATED = `
precision highp float;
varying vec2 at;
uniform sampler2D meal;
uniform sampler2D shape;
uniform sampler2D fallen;
uniform vec2 middle;
uniform vec2 reach;
uniform vec2 cell;
uniform float bowl;
uniform float size;
uniform vec3 view;
uniform float lean;
const vec3 EYE = vec3(0.2126, 0.7152, 0.0722);
const vec3 SUN = vec3(-0.46, -0.58, 0.67);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloud(vec2 p) {
  return noise(p) * 0.5 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.15 + noise(p * 8.3 + 1.9) * 0.08;
}
/** How high the plate is, from its middle (0) to its edge (1). */
float high(float r) {
  float lip = max(r - 0.978, 0.0) / 0.022;
  float up = max(r - 0.58, 0.0) / 0.42;
  float h = mix(up * up * 0.075, smoothstep(0.74, 1.02, r) * 0.17, bowl);
  return h - lip * lip * 0.018;
}
float veins(vec2 p) {
  vec2 w = p + 0.9 * vec2(cloud(p * 0.7 + 3.0), cloud(p * 0.7 + 19.0));
  float v = abs(cloud(w * 1.1) - 0.5) * 2.0;
  return pow(1.0 - v, 14.0);
}

void main() {
  vec2 q = view.xy + (at - 0.5) * 2.0 * view.z * vec2(1.0, 1.0 / lean);
  float r = length(q);
  vec2 outward = q / max(r, 0.001);
  float px = 2.0 * view.z / size;

  // The table: pale honed stone, with the plate's soft shadow.
  vec3 table = vec3(0.868, 0.838, 0.79) * (0.965 + 0.07 * cloud(q * 1.7 + 11.0));
  table *= mix(vec3(1.0), vec3(0.93, 0.9, 0.845), veins(q * 0.9 + 4.0));
  table *= 1.0 + 0.014 * (hash(floor(at * size)) - 0.5);
  table *= 1.07 - 0.15 * dot(at, vec2(0.42, 0.58));
  float fall = 1.0 - smoothstep(0.78, 1.26, length(q - vec2(0.08, 0.105)));
  float below = 1.0 - smoothstep(0.955, 1.06, length(q - vec2(0.014, 0.02)));
  table *= mix(vec3(1.0), vec3(0.58, 0.525, 0.46), fall * 0.8);
  table *= mix(vec3(1.0), vec3(0.5, 0.44, 0.38), below * 0.6);

  // The plate.
  float e = 0.004;
  float slope = (high(r + e) - high(r - e)) / (2.0 * e);
  vec3 glaze = vec3(0.962, 0.95, 0.928);
  vec2 bump = vec2(noise(q * 70.0) - noise(q * 70.0 + vec2(1.0, 0.0)), noise(q * 70.0) - noise(q * 70.0 + vec2(0.0, 1.0))) * 0.012;
  vec3 facing = normalize(vec3(-slope * outward - bump, 1.0));
  float dim = 1.0 - dot(facing, SUN) / SUN.z;
  // Shade is warm, never grey; what faces the window gets a little brighter.
  vec3 plate = glaze * (1.0 - max(dim, 0.0) * vec3(0.4, 0.46, 0.54) - min(dim, 0.0) * vec3(0.13));
  plate *= 0.988 + 0.024 * cloud(q * 4.0);
  plate *= 1.03 - 0.075 * dot(at, vec2(0.42, 0.58));
  // The very edge catches the light, and carries a hairline of brushed gold.
  float gold = smoothstep(0.988 - px, 0.988 + px, r);
  float brushed = 0.74 + 0.3 * dot(outward, normalize(SUN.xy)) + 0.1 * noise(vec2(atan(q.y, q.x) * 30.0, 1.0));
  plate = mix(plate, vec3(0.86, 0.7, 0.44) * brushed + 0.08, gold * 0.9);

  // The meal's own shadow on it: close and dark where it touches, wide and soft away from the window.
  vec2 p = middle + q * reach;
  vec2 toward = vec2(0.46, 0.58) * reach * 0.06;
  vec2 onIt = smoothstep(vec2(0.0), vec2(0.03), p) * (1.0 - smoothstep(vec2(0.97), vec2(1.0), p));
  float contact = max(texture2D(shape, p - toward * 0.22).g, texture2D(shape, p).g * 0.7) * onIt.x * onIt.y;
  float wide = texture2D(shape, p - toward).b * onIt.x * onIt.y;
  vec3 dark = mix(vec3(1.0), vec3(0.5, 0.41, 0.32), clamp(contact * 0.8, 0.0, 1.0)) * mix(vec3(1.0), vec3(0.72, 0.655, 0.57), clamp(wide * 0.85, 0.0, 1.0));

  vec3 c = mix(plate, table, smoothstep(1.0 - px, 1.0 + px, r));

  // The food itself, as it was photographed.
  if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) {
    vec3 here = texture2D(meal, p).rgb;
    float m = texture2D(shape, p).r;
    vec3 real = texture2D(fallen, p).rgb;
    dark = min(dark, mix(vec3(1.0), real * real, onIt.x * onIt.y));
    vec3 food = vec3(0.0);
    vec3 bare = vec3(0.0);
    float foods = 0.0;
    float bares = 0.0;
    for (int i = 0; i < 28; i++) {
      float turn = float(i) * 2.39996;
      vec2 there = p + vec2(cos(turn), sin(turn)) * sqrt(float(i) + 0.5) * 0.62 * cell;
      float s = texture2D(shape, there).r;
      vec3 v = texture2D(meal, there).rgb;
      float f = smoothstep(0.7, 1.0, s);
      float b = 1.0 - smoothstep(0.0, 0.3, s);
      food += v * f;
      foods += f;
      bare += v * b;
      bares += b;
    }
    // Right around the food the old plate's finest detail comes along: the edge of an egg white, a grain of rice, a drop of sauce.
    if (bares > 0.0) {
      vec3 fine = clamp(here / max(bare / bares, vec3(0.05)), 0.6, 1.2);
      float told = texture2D(shape, p).a * smoothstep(0.012, 0.045, abs(dot(fine, EYE) - 1.0)) * onIt.x * onIt.y;
      dark *= mix(vec3(1.0), fine, told);
    }
    c = mix(min(plate * dark, vec3(1.0)), table, smoothstep(1.0 - px, 1.0 + px, r));
    if (bares > 0.0 && foods > 0.0) {
      float have = smoothstep(0.35, 0.65, m);
      food /= foods;
      bare /= bares;
      vec3 apart = food - bare;
      float gap = dot(apart, apart);
      float mixed = clamp(dot(here - bare, apart) / max(gap, 0.0001), 0.0, 1.0);
      // Trust the color where food and plate are different colors, and the outline where they aren't.
      float deep = smoothstep(0.93, 1.0, texture2D(shape, p).g);
      float close = smoothstep(0.02, 0.25, m) * smoothstep(0.18, 0.8, mixed);
      // Bits of the old plate between the food and its outline aren't food.
      float most = max(here.r, max(here.g, here.b));
      float plain = smoothstep(0.5, 0.75, most) * (1.0 - smoothstep(0.07, 0.17, (most - min(here.r, min(here.g, here.b))) / max(most, 0.01)));
      have = mix(have, max(close * (1.0 - plain), deep), smoothstep(0.008, 0.05, gap));
      // At the edge a pixel is part plate: take the old plate out of it before the new one goes in.
      vec3 own = clamp((here - (1.0 - have) * bare) / max(have, 0.4), 0.0, 1.0);
      c = mix(c, mix(food, own, smoothstep(0.2, 0.95, have)), have);
    } else {
      c = mix(c, here, foods > 0.0 ? 1.0 : 0.0);
    }
  }
  gl_FragColor = vec4(c, 1.0);
}`;
