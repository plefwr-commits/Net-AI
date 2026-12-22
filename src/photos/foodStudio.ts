// The studio light for meal photos: draws a photo again, brighter and cleaner,
// on the phone's own graphics chip. A white plate comes out white, the food
// keeps its own colors but richer and crisper, and the table around it goes
// soft and light. When it's certain what's food, the meal is then set on fine
// ceramic: the food stays the photo, the plate is drawn. The same steps on a
// phone (expo-gl) and on the web link.

import { PLATED } from './ceramic.ts';
import { readPlating } from './cutOut.ts';
import { type FoodLook, LOOK_SIZE, type PhotoBox, readLook } from './foodLook.ts';
import { EDGE_REACH, MAP_SIZE, readPlate } from './plateMap.ts';
import { fallen, setMeal, shapes } from './replate.ts';

/** The longest side of a finished photo, in pixels. */
const FINISHED = 1080;
/** A small photo is drawn a little bigger, so it's smooth on a sharp screen. */
const MOST_BIGGER = 2;
/** The longest side of anything drawn on the way there: every phone can hold this. */
const LARGEST = 2400;
/** The small blurred copy the finish compares with. */
const SOFT_SIZE = 96;
/** Closer to the photo's side than this share counts as at its side. */
const SIDE = 0.012;
/** How much more of the photo a second, wider look takes in on a side, in shares of the first. */
const WIDER = 0.2;

const VERTEX = `
attribute vec2 spot;
uniform float upright;
varying vec2 at;
void main() {
  at = spot * 0.5 + 0.5;
  if (upright > 0.5) at.y = 1.0 - at.y;
  gl_Position = vec4(spot, 0.0, 1.0);
}`;

/** Averages a patch, so a tiny copy is true to the photo. */
const SHRINK = `
precision highp float;
varying vec2 at;
uniform sampler2D photo;
uniform vec4 crop;
uniform vec2 texel;
void main() {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    for (int j = 0; j < 4; j++) {
      vec2 off = (vec2(float(i), float(j)) - 1.5) * 0.25 * texel;
      sum += texture2D(photo, crop.xy + clamp(at + off, 0.0, 1.0) * crop.zw).rgb;
    }
  }
  gl_FragColor = vec4(sum / 16.0, 1.0);
}`;

const FINISH = `
precision highp float;
varying vec2 at;
uniform sampler2D photo;
uniform sampler2D soft;
uniform sampler2D wiped;
uniform sampler2D places;
uniform vec4 crop;
uniform vec4 trim;
uniform vec2 texel;
uniform vec2 softTexel;
uniform vec3 gains;
uniform float light;
uniform vec4 focus;
uniform float edge;
const vec3 EYE = vec3(0.2126, 0.7152, 0.0722);

vec3 lit(vec3 c) {
  vec3 l = pow(max(c, vec3(0.0)), vec3(2.2)) * gains * light;
  // Highlights roll off gently instead of burning out. Mostly all three colors
  // together, or an orange yolk would turn mustard.
  vec3 over = max(l - 0.62, 0.0) / 0.38;
  vec3 each = min(l, vec3(0.62)) + 0.38 * (1.0 - exp(-over));
  float most = max(l.r, max(l.g, l.b));
  float rolled = min(most, 0.62) + 0.38 * (1.0 - exp(-max(most - 0.62, 0.0) / 0.38));
  l = mix(each, l * rolled / max(most, 0.001), 0.8);
  return pow(l, vec3(1.0 / 2.2));
}

vec3 softAt(vec2 p) {
  vec2 x = vec2(softTexel.x, 0.0);
  vec2 y = vec2(0.0, softTexel.y);
  vec3 sum = texture2D(soft, p).rgb * 4.0;
  sum += (texture2D(soft, p + x).rgb + texture2D(soft, p - x).rgb + texture2D(soft, p + y).rgb + texture2D(soft, p - y).rgb) * 2.0;
  sum += texture2D(soft, p + x + y).rgb + texture2D(soft, p - x - y).rgb + texture2D(soft, p + x - y).rgb + texture2D(soft, p - x + y).rgb;
  return sum / 16.0;
}

/** The photo between its own pixels, with smooth curves instead of little squares. */
vec3 sharpAt(vec2 p) {
  vec2 spot = p / texel;
  vec2 mid = floor(spot - 0.5) + 0.5;
  vec2 f = spot - mid;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 a = (mid - 1.0) * texel;
  vec2 b = (mid + w2 / w12) * texel;
  vec2 c = (mid + 2.0) * texel;
  vec3 sum = texture2D(photo, vec2(b.x, a.y)).rgb * w12.x * w0.y + texture2D(photo, vec2(a.x, b.y)).rgb * w0.x * w12.y;
  sum += texture2D(photo, b).rgb * w12.x * w12.y + texture2D(photo, vec2(c.x, b.y)).rgb * w3.x * w12.y + texture2D(photo, vec2(b.x, c.y)).rgb * w12.x * w3.y;
  return clamp(sum / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0, 1.0);
}

/** Evens out grain and the little blocks a saved photo has, but never blurs across an edge. */
vec3 calmAt(vec2 p, vec3 here, float reach) {
  vec3 sum = here;
  float total = 1.0;
  for (int i = -2; i <= 2; i++) {
    for (int j = -2; j <= 2; j++) {
      vec2 step = vec2(float(i), float(j));
      vec3 there = texture2D(photo, p + step * texel).rgb;
      vec3 change = (there - here) * light;
      float w = exp(-dot(step, step) * 0.45 - dot(change, change) / reach);
      sum += there * w;
      total += w;
    }
  }
  return sum / total;
}

void main() {
  vec2 on = trim.xy + at * trim.zw;
  vec2 p = crop.xy + on * crop.zw;
  vec2 x = vec2(texel.x, 0.0);
  vec2 y = vec2(0.0, texel.y);
  vec4 place = texture2D(places, on);

  // Crumbs, drips and stains on the bare plate are wiped away.
  vec3 tidy = texture2D(wiped, on).rgb;
  float wipe = smoothstep(0.1, 0.6, place.r);
  float grain = smoothstep(2.2, 3.8, light);
  // Bare plate: where the map says so, and only what's plain. The map is coarse; the color finds the exact edge of the food.
  vec3 first = lit(mix(texture2D(photo, p).rgb, tidy, wipe));
  float firstMost = max(first.r, max(first.g, first.b));
  float bare = smoothstep(0.1, 0.75, place.b) * (1.0 - smoothstep(0.12, 0.26, (firstMost - min(first.r, min(first.g, first.b))) / max(firstMost, 0.01)));
  vec3 c = lit(mix(calmAt(p, sharpAt(p), 0.0035 + 0.05 * grain + 0.04 * bare), tidy, wipe));
  vec3 near = lit(mix((texture2D(photo, p + x).rgb + texture2D(photo, p - x).rgb + texture2D(photo, p + y).rgb + texture2D(photo, p - y).rgb) * 0.25, tidy, wipe));
  vec3 around = lit(softAt(on));

  // Crisp edges and more shape, so food looks juicy, not flat. A photo from a
  // dark room is grainy, so it's smoothed instead. The plate stays smooth, and a
  // photo that was already well lit needs only a light touch.
  float need = 0.4 + 0.6 * smoothstep(1.1, 1.9, light);
  c = mix(c, near, max(grain * 0.7, bare * 0.6));
  float isFood = smoothstep(0.08, 0.26, (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))) / max(max(c.r, max(c.g, c.b)), 0.01));
  c += clamp(dot(c - near, EYE), -0.1, 0.1) * 0.75 * need * (1.0 - grain) * isFood * (1.0 - bare);
  c += clamp(dot(c - around, EYE), -0.25, 0.25) * 0.24 * need * mix(0.3, 1.0, isFood) * (1.0 - bare);
  c = clamp(c, 0.0, 1.0);

  float most = max(c.r, max(c.g, c.b));
  float least = min(c.r, min(c.g, c.b));
  float colorful = most <= 0.0 ? 0.0 : (most - least) / most;
  float bright = dot(c, EYE);

  // Strong colors (berries, a red plate) need less light, or they turn to neon.
  float strong = smoothstep(0.68, 0.94, colorful);
  c *= 1.0 - strong * need * 0.09;
  c = mix(c, vec3(bright), strong * need * 0.08);

  // Food: richer color, most for the pale ones, and warm things a touch more.
  float warm = smoothstep(0.0, 0.25, c.r - c.b);
  float rich = smoothstep(0.1, 0.3, colorful) * (1.0 - smoothstep(0.62, 0.95, colorful));
  c = mix(vec3(bright), c, 1.0 + rich * need * (0.13 + 0.03 * warm));
  // Egg yolk and pineapple are golden, not neon.
  float yellow = smoothstep(0.5, 0.9, colorful) * smoothstep(0.68, 0.86, c.g / max(c.r, 0.01)) * step(c.g, c.r);
  c = mix(c, vec3(bright), yellow * 0.2 * (1.0 - smoothstep(0.9, 1.0, colorful)));
  // Greens go fresh, not grey.
  float leafy = smoothstep(0.03, 0.22, (c.g - max(c.r, c.b)) / max(c.g, 0.04));
  c *= 1.0 + leafy * need * vec3(0.12, 0.26, -0.02) * (1.0 - smoothstep(0.45, 0.85, bright));
  // Shadows on the food open up, so nothing on the plate is a black hole.
  float dim = smoothstep(0.12, 0.35, colorful) * (1.0 - smoothstep(0.1, 0.45, bright));
  c = mix(c, pow(max(c, vec3(0.0)), vec3(0.84)), dim);

  // Plates and napkins: no color cast, and lighter without losing their shape.
  // The shaded side of a bowl is smooth, so there a little more color still counts as white.
  float smoothness = 1.0 - smoothstep(0.02, 0.07, abs(dot(near - around, EYE)) + abs(dot(c - near, EYE)));
  float plain = (1.0 - smoothstep(0.1 + 0.05 * smoothness, 0.24 + 0.07 * smoothness, colorful)) * smoothstep(0.3, 0.6, bright);
  vec3 clean = vec3(1.0, 0.988, 0.965) * pow(clamp(bright, 0.0, 1.0), 0.7);
  c = mix(c, clean, max(plain * 0.8, bare * 0.94));

  // A gentle curve: deep but never black.
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.24 * need);
  // Pale food (rice, cheese, egg white) keeps its shape instead of burning out.
  float glare = max(dot(c, EYE) - 0.8, 0.0) * (1.0 - bare);
  c *= 1.0 - glare * 0.42;
  c = 0.018 + c * 0.982;

  // Away from the food, the table goes soft and light. Anything with real color
  // stays sharp: it could be the end of a carrot. So does anything dark, which
  // could be a berry, and everything on the plate when the map knows where that is.
  float inside = (place.g * 255.0 - 128.0) / 127.0 * edge;
  float neutral = (1.0 - smoothstep(0.28, 0.5, colorful)) * smoothstep(0.1, 0.24, dot(near, EYE));
  if (edge > 0.0) neutral *= 1.0 - smoothstep(-1.0, 1.0, inside);
  float away = smoothstep(1.1, 1.6, length((on - focus.xy) / focus.zw)) * neutral * (1.0 - bare);
  vec3 quiet = mix(vec3(dot(around, EYE)), around, 0.6);
  quiet = mix(quiet, vec3(0.965, 0.948, 0.912), 0.62);
  c = mix(c, quiet, away * 0.92);

  // Past the plate's edge: a clean table, with the plate's soft shadow on it.
  if (edge > 0.0) {
    float table = 1.0 - smoothstep(-2.2, -0.4, inside);
    float shadow = smoothstep(-edge, 0.0, inside);
    vec3 cloth = vec3(0.94, 0.918, 0.876) * (1.0 - 0.1 * shadow * shadow);
    // Halfway is a wooden table: pale and out of focus, like in a cookbook.
    c = mix(c, mix(around, cloth, 0.55), smoothstep(0.0, 0.5, table));
    c = mix(c, cloth, smoothstep(0.5, 1.0, table));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

type Gl = WebGLRenderingContext;

function program(gl: Gl, fragment: string): WebGLProgram {
  const made = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error('No shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader');
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'Program');
  return made;
}

function texture(gl: Gl): WebGLTexture {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return made;
}

/** A picture in memory to draw into. */
export function sheet(gl: Gl, width: number, height: number): { framebuffer: WebGLFramebuffer; texture: WebGLTexture } {
  const made = texture(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
  return { framebuffer, texture: made };
}

function draw(gl: Gl, made: WebGLProgram, width: number, height: number, numbers: Record<string, readonly number[]>): void {
  gl.viewport(0, 0, width, height);
  for (const [name, value] of Object.entries(numbers)) {
    const at = gl.getUniformLocation(made, name);
    if (at === null) continue;
    if (value.length === 1) gl.uniform1f(at, value[0]);
    else if (value.length === 2) gl.uniform2f(at, value[0], value[1]);
    else if (value.length === 3) gl.uniform3f(at, value[0], value[1], value[2]);
    else gl.uniform4f(at, value[0], value[1], value[2], value[3]);
  }
  const spot = gl.getAttribLocation(made, 'spot');
  gl.enableVertexAttribArray(spot);
  gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/** Hands the pictures a program reads to it. The last one goes in the first place, which stays the active one. */
function read(gl: Gl, made: WebGLProgram, pictures: Record<string, WebGLTexture>): void {
  Object.entries(pictures).forEach(([name, picture], n, all) => {
    const place = (n + 1) % all.length;
    gl.uniform1i(gl.getUniformLocation(made, name), place);
    gl.activeTexture(gl.TEXTURE0 + place);
    gl.bindTexture(gl.TEXTURE_2D, picture);
  });
}

export interface Finished {
  width: number;
  height: number;
  look: FoodLook;
  /** The meal was set on fine ceramic; false when it kept its own plate. */
  plated: boolean;
}

/** The same part of the photo with more room on the sides that need it. */
function widened({ x, y, width, height }: PhotoBox, [left, right, top, bottom]: readonly boolean[]): PhotoBox {
  const x0 = Math.max(0, x - (left ? width * WIDER : 0));
  const x1 = Math.min(1, x + width * (right ? 1 + WIDER : 1));
  const y0 = Math.max(0, y - (top ? height * WIDER : 0));
  const y1 = Math.min(1, y + height * (bottom ? 1 + WIDER : 1));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * Relights one photo. `load` puts the picture in the texture that's ready for
 * it; `target` gets the finished size and says where to draw it (null is the
 * canvas itself). Throws when the picture didn't load, so the caller keeps the
 * photo as it was.
 */
export function developFood(gl: Gl, photo: { width: number; height: number; load: () => void }, target: (width: number, height: number) => WebGLFramebuffer | null): Finished {
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  gl.activeTexture(gl.TEXTURE0);
  const source = texture(gl);
  photo.load();

  const shrink = program(gl, SHRINK);
  const small = (size: number, crop: readonly number[]) => {
    const into = sheet(gl, size, size);
    gl.useProgram(shrink);
    gl.bindTexture(gl.TEXTURE_2D, source);
    draw(gl, shrink, size, size, { upright: [0], crop, texel: [1 / size, 1 / size] });
    return into;
  };

  // 1. Read a tiny copy: what's white, where the food is.
  small(LOOK_SIZE, [0, 0, 1, 1]);
  const pixels = new Uint8Array(LOOK_SIZE * LOOK_SIZE * 4);
  gl.readPixels(0, 0, LOOK_SIZE, LOOK_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  if (!pixels.some((v, i) => i % 4 !== 3 && v > 12)) throw new Error('No picture');
  const look = readLook(pixels, LOOK_SIZE, LOOK_SIZE, photo.width / photo.height);
  const gains = look.gains.map((v) => v * look.light);

  // 2. A closer look at the part that's kept: crumbs, stains, where the plate ends, and what's food.
  const closer = (box: PhotoBox) => {
    const crop = [box.x, box.y, box.width, box.height];
    small(MAP_SIZE, crop);
    const cells = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
    gl.readPixels(0, 0, MAP_SIZE, MAP_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, cells);
    const plate = readPlate(cells, MAP_SIZE, MAP_SIZE, gains);
    const [wide, tall] = [box.width * photo.width, box.height * photo.height];
    // For left, right, top and bottom: the photo goes on past this part.
    const goesOn = [box.x > SIDE, box.x + box.width < 1 - SIDE, box.y > SIDE, box.y + box.height < 1 - SIDE];
    const plating = plate.cells && readPlating(cells, gains, plate.cells, MAP_SIZE, MAP_SIZE, goesOn, tall / wide);
    return { box, crop, plate, plating, wide, tall, goesOn };
  };
  let seen = closer(look.crop);
  const short = seen.goesOn.map((v, n) => v && seen.plating !== null && seen.plating.off[n]);
  if (short.some(Boolean)) {
    // Food right up to the side, and more photo past it: looked at again with more room, to see all of it.
    // With more room comes more table, so then the rim has to be certain and the whole meal in view.
    const wider = closer(widened(look.crop, short));
    if (wider.plating?.fits && wider.plating.round && !wider.plating.off.some(Boolean)) seen = wider;
  }
  const { crop, plate, plating, wide, tall } = seen;
  const upload = (data: Uint8Array) => {
    const made = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MAP_SIZE, MAP_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return made;
  };
  const wiped = upload(plate.wiped);
  const places = upload(plate.places);
  const soft = small(SOFT_SIZE, crop);

  // 3. The finished photo, with its own plate.
  const finish = program(gl, FINISH);
  const finished = (into: WebGLFramebuffer | null, width: number, height: number, trim: readonly number[], upright: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.useProgram(finish);
    read(gl, finish, { soft: soft.texture, wiped, places, photo: source });
    draw(gl, finish, width, height, {
      upright: [upright],
      crop,
      trim,
      texel: [1 / photo.width, 1 / photo.height],
      softTexel: [1 / SOFT_SIZE, 1 / SOFT_SIZE],
      gains: look.gains,
      light: [look.light],
      focus: [look.focus.x, look.focus.y, look.focus.rx, look.focus.ry],
      edge: [plate.edge ? EDGE_REACH : 0],
    });
  };

  // 4. When it's certain what's food, the meal goes on fine ceramic.
  let setting: ReturnType<typeof setMeal> = null;
  if (plating?.fits) {
    // The part that was read can be smaller than the old plate; the tiny copy shows all of it.
    const whole = readPlate(pixels, LOOK_SIZE, LOOK_SIZE, gains).cells;
    const share = whole ? whole.inside.reduce((sum, v) => sum + (v > 0 ? 1 : 0), 0) / LOOK_SIZE ** 2 : 0;
    const half = (Math.sqrt((share * photo.width * photo.height) / (Math.PI * plating.lean)) / wide) * MAP_SIZE;
    setting = setMeal({ ...plating, plate: Math.max(plating.plate, half) }, MAP_SIZE, MAP_SIZE, tall / wide);
  }
  if (plating && setting) {
    const { middle, reach, view, bowl } = setting;
    // Drawn as large as it will be seen, so the food stays sharp.
    const scale = Math.min((FINISHED * 0.5) / view[2] / (reach[0] * wide), LARGEST / Math.max(wide, tall));
    const [width, height] = [Math.round(wide * scale), Math.round(tall * scale)];
    const meal = sheet(gl, width, height);
    finished(meal.framebuffer, width, height, [0, 0, 1, 1], 0);
    const pictures = { shape: upload(shapes(plating, MAP_SIZE, MAP_SIZE)), fallen: upload(fallen(plating, MAP_SIZE, MAP_SIZE)), meal: meal.texture };
    gl.bindFramebuffer(gl.FRAMEBUFFER, target(FINISHED, FINISHED));
    const plated = program(gl, PLATED);
    gl.useProgram(plated);
    read(gl, plated, pictures);
    draw(gl, plated, FINISHED, FINISHED, { upright: [1], middle, reach, view, lean: [plating.lean], cell: [1 / MAP_SIZE, 1 / MAP_SIZE], bowl: [bowl ? 1 : 0], size: [FINISHED] });
    return { width: FINISHED, height: FINISHED, look, plated: true };
  }

  const scale = Math.min(MOST_BIGGER, FINISHED / Math.max(wide * plate.trim.width, tall * plate.trim.height));
  const width = Math.max(1, Math.round(wide * plate.trim.width * scale));
  const height = Math.max(1, Math.round(tall * plate.trim.height * scale));
  finished(target(width, height), width, height, [plate.trim.x, plate.trim.y, plate.trim.width, plate.trim.height], 1);
  return { width, height, look, plated: false };
}
