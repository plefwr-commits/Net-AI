// The studio light for meal photos: draws a photo again, brighter and cleaner,
// on the phone's own graphics chip. A white plate comes out white, the food
// keeps its own colors but richer and crisper, and the table around it goes
// soft and light. The same steps on a phone (expo-gl) and on the web link.

import { type FoodLook, LOOK_SIZE, readLook } from './foodLook.ts';

/** The longest side of a finished photo, in pixels. */
const FINISHED = 1080;
/** The small blurred copy the finish compares with. */
const SOFT_SIZE = 96;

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
uniform vec4 crop;
uniform vec2 texel;
uniform vec2 softTexel;
uniform vec3 gains;
uniform float light;
uniform vec4 focus;
const vec3 EYE = vec3(0.2126, 0.7152, 0.0722);

vec3 lit(vec3 c) {
  vec3 l = pow(max(c, vec3(0.0)), vec3(2.2)) * gains * light;
  // Highlights roll off gently instead of burning out.
  vec3 over = max(l - 0.62, 0.0) / 0.38;
  l = min(l, vec3(0.62)) + 0.38 * (1.0 - exp(-over));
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

void main() {
  vec2 p = crop.xy + at * crop.zw;
  vec2 x = vec2(texel.x, 0.0);
  vec2 y = vec2(0.0, texel.y);
  vec3 raw = texture2D(photo, p).rgb;
  vec3 c = lit(raw);
  vec3 near = lit((texture2D(photo, p + x).rgb + texture2D(photo, p - x).rgb + texture2D(photo, p + y).rgb + texture2D(photo, p - y).rgb) * 0.25);
  vec3 around = lit(softAt(at));

  // Crisp edges and a little more shape, so food looks juicy, not flat. A
  // photo from a dark room is grainy, so it's smoothed instead.
  float grain = smoothstep(2.2, 3.8, light);
  c = mix(c, near, grain * 0.7);
  c += dot(c - near, EYE) * 0.55 * (1.0 - grain) + clamp(dot(c - around, EYE), -0.25, 0.25) * 0.2;
  c = clamp(c, 0.0, 1.0);

  float most = max(c.r, max(c.g, c.b));
  float least = min(c.r, min(c.g, c.b));
  float colorful = most <= 0.0 ? 0.0 : (most - least) / most;
  float bright = dot(c, EYE);

  // Strong colors (berries, a red plate) need less light, or they turn to neon.
  float strong = smoothstep(0.68, 0.94, colorful);
  c *= 1.0 - strong * 0.13;
  c = mix(c, vec3(bright), strong * 0.1);

  // Food: richer color, most for the pale ones, and warm things a touch more.
  float warm = smoothstep(0.0, 0.25, c.r - c.b);
  float rich = smoothstep(0.1, 0.3, colorful) * (1.0 - smoothstep(0.62, 0.95, colorful));
  c = mix(vec3(bright), c, 1.0 + rich * (0.2 + 0.05 * warm));
  // Greens go fresh, not grey.
  float leafy = smoothstep(0.03, 0.22, (c.g - max(c.r, c.b)) / max(c.g, 0.04));
  c *= 1.0 + leafy * vec3(0.12, 0.26, -0.02) * (1.0 - smoothstep(0.45, 0.85, bright));
  // Shadows on the food open up, so nothing on the plate is a black hole.
  float dim = smoothstep(0.12, 0.35, colorful) * (1.0 - smoothstep(0.1, 0.45, bright));
  c = mix(c, pow(max(c, vec3(0.0)), vec3(0.84)), dim);

  // Plates and napkins: no color cast, and lighter without losing their shape.
  // The shaded side of a bowl is smooth, so there a little more color still counts as white.
  float smoothness = 1.0 - smoothstep(0.02, 0.07, abs(dot(near - around, EYE)) + abs(dot(c - near, EYE)));
  float plain = (1.0 - smoothstep(0.1 + 0.05 * smoothness, 0.24 + 0.07 * smoothness, colorful)) * smoothstep(0.3, 0.6, bright);
  vec3 clean = vec3(1.0, 0.988, 0.965) * pow(clamp(bright, 0.0, 1.0), 0.62);
  c = mix(c, clean, plain * 0.8);

  // A gentle curve: deep but never black.
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
  c = 0.018 + c * 0.982;

  // Away from the food, the table goes soft and light. Anything with real color
  // stays sharp: it could be the end of a carrot.
  float away = smoothstep(1.1, 1.6, length((at - focus.xy) / focus.zw)) * (1.0 - smoothstep(0.28, 0.5, colorful));
  vec3 quiet = mix(vec3(dot(around, EYE)), around, 0.6);
  quiet = mix(quiet, vec3(0.965, 0.948, 0.912), 0.62);
  c = mix(c, quiet, away * 0.92);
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

export interface Finished {
  width: number;
  height: number;
  look: FoodLook;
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
  const crop = [look.crop.x, look.crop.y, look.crop.width, look.crop.height];

  // 2. A soft copy of just the part that's kept.
  const soft = small(SOFT_SIZE, crop);

  // 3. The finished photo, never bigger than what was there.
  const wide = look.crop.width * photo.width;
  const tall = look.crop.height * photo.height;
  const scale = Math.min(1, FINISHED / Math.max(wide, tall));
  const width = Math.max(1, Math.round(wide * scale));
  const height = Math.max(1, Math.round(tall * scale));
  gl.bindFramebuffer(gl.FRAMEBUFFER, target(width, height));
  const finish = program(gl, FINISH);
  gl.useProgram(finish);
  gl.uniform1i(gl.getUniformLocation(finish, 'photo'), 0);
  gl.uniform1i(gl.getUniformLocation(finish, 'soft'), 1);
  gl.activeTexture(gl.TEXTURE0 + 1);
  gl.bindTexture(gl.TEXTURE_2D, soft.texture);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, source);
  draw(gl, finish, width, height, {
    upright: [1],
    crop,
    texel: [1 / photo.width, 1 / photo.height],
    softTexel: [1 / SOFT_SIZE, 1 / SOFT_SIZE],
    gains: look.gains,
    light: [look.light],
    focus: [look.focus.x, look.focus.y, look.focus.rx, look.focus.ry],
  });
  return { width, height, look };
}
