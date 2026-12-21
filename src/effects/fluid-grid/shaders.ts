/**
 * GLSL for the fluid grid: a small stable-fluids solver (advect, curl,
 * vorticity, divergence, pressure, gradient) and one display pass that reads
 * the dye out onto a grid of squares. WebGL2 / GLSL ES 3.00.
 */

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
`

/** One triangle that covers the whole target. */
export const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

/** Add a soft gaussian blob of `uColor` at `uPoint`. Used for dye and for velocity. */
export const SPLAT = `${HEAD}
uniform sampler2D uTarget;
uniform float uAspect;
uniform vec3 uColor;
uniform vec2 uPoint;
uniform float uRadius;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  vec3 add = exp(-dot(p, p) / uRadius) * uColor;
  o = vec4(texture(uTarget, vUv).xyz + add, 1.0);
}
`

/** Carry a quantity along the velocity field, fading it as it goes. */
export const ADVECT = `${HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uDt;
uniform float uDissipation;
void main() {
  vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy * uTexel;
  o = texture(uSource, coord) / (1.0 + uDissipation * uDt);
}
`

export const DIVERGENCE = `${HEAD}
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  vec2 vL = vUv - vec2(uTexel.x, 0.0);
  vec2 vR = vUv + vec2(uTexel.x, 0.0);
  vec2 vT = vUv + vec2(0.0, uTexel.y);
  vec2 vB = vUv - vec2(0.0, uTexel.y);
  float L = texture(uVelocity, vL).x;
  float R = texture(uVelocity, vR).x;
  float T = texture(uVelocity, vT).y;
  float B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;
  // Walls: fluid cannot flow out through the edges.
  if (vL.x < 0.0) L = -C.x;
  if (vR.x > 1.0) R = -C.x;
  if (vT.y > 1.0) T = -C.y;
  if (vB.y < 0.0) B = -C.y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}
`

export const CURL = `${HEAD}
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}
`

/** Feed small swirls back in, so the smoke curls instead of smearing. */
export const VORTICITY = `${HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float uCurlAmount;
uniform float uDt;
void main() {
  float L = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 0.0001;
  force *= uCurlAmount * C;
  force.y *= -1.0;
  vec2 v = texture(uVelocity, vUv).xy + force * uDt;
  o = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
}
`

/** Scale the previous pressure down, as a warm start for the next solve. */
export const FADE = `${HEAD}
uniform sampler2D uTexture;
uniform float uValue;
void main() {
  o = uValue * texture(uTexture, vUv);
}
`

export const PRESSURE = `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float div = texture(uDivergence, vUv).x;
  o = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
}
`

/** Remove the pressure gradient, leaving a velocity field that neither piles up nor drains. */
export const GRADIENT = `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  vec2 v = texture(uVelocity, vUv).xy - vec2(R - L, T - B);
  o = vec4(v, 0.0, 1.0);
}
`

/**
 * The look: every grid cell samples the dye at its centre. Thin dye draws a
 * small dim dot; thick dye draws a larger, brighter outline (a few cells use
 * circles). A faint dot marks every empty cell so the grid is always there.
 */
export const DISPLAY = `${HEAD}
uniform sampler2D uDye;
uniform vec2 uResolution;
uniform float uCell;
uniform float uLine;
uniform float uGain;
uniform float uFloor;
uniform float uLift;
uniform float uSaturation;
uniform float uSteps;
uniform float uOutlineFrom;
uniform float uCircleShare;
uniform float uBase;
uniform float uMinSize;
uniform float uMaxSize;
uniform vec3 uBaseColor;
uniform float uBrightness;
uniform float uGlow;
uniform float uGlowRadius;
uniform vec2 uGlowPoint;
uniform vec3 uGlowColor;
uniform vec3 uBackground;
uniform float uLight;
uniform float uInk;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 id = floor(p / uCell);
  vec2 c = (id + 0.5) * uCell;
  vec3 dye = max(texture(uDye, c / uResolution).rgb, vec3(0.0));
  float d = max(dye.r, max(dye.g, dye.b));
  // Thin dye below the floor shows only the resting dot, so plumes stand apart.
  float level = clamp((d * uGain - uFloor) / (1.0 - uFloor), 0.0, 1.0);
  // Lift the middle of the range so plumes read bright; empty cells stay at 0.
  level = pow(level, uLift);
  // A soft glow around the cursor lights up the grid even where there is no dye yet.
  vec2 toPointer = c - uGlowPoint;
  float glow = uGlow * exp(-dot(toPointer, toPointer) / (uGlowRadius * uGlowRadius));
  float own = level;
  level = max(level, glow);
  if (uSteps > 0.5) level = floor(level * uSteps + 0.5) / uSteps;

  vec2 q = abs(p - c);
  float r = hash(id) < uCircleShare ? length(q) : max(q.x, q.y);
  float halfCell = uCell * 0.5;
  float aa = 0.75;

  float baseSize = halfCell * uMinSize;
  float baseMask = 1.0 - smoothstep(baseSize - aa, baseSize + aa, r);
  // Dark: light added onto black. Light: ink laid over the page colour.
  vec3 col = uLight > 0.5
    ? mix(uBackground, uBaseColor, uBase * baseMask)
    : uBaseColor * uBase * baseMask;

  if (level > 0.0) {
    vec3 hue = d > 0.0001 ? dye / d : uGlowColor;
    hue = mix(uGlowColor, hue, own / (own + glow + 0.0001));
    // Mixed colours drift towards grey; push them back out.
    float grey = dot(hue, vec3(0.299, 0.587, 0.114));
    hue = clamp(mix(vec3(grey), hue, uSaturation), 0.0, 1.0);
    float s = mix(uMinSize, uMaxSize, level) * halfCell;
    float shape;
    if (level >= uOutlineFrom) {
      float ring = 1.0 - smoothstep(uLine * 0.5 - aa, uLine * 0.5 + aa, abs(r - s));
      float core = 1.0 - smoothstep(s * 0.3 - aa, s * 0.3 + aa, r);
      shape = max(ring, core * step(0.8, level));
    } else {
      shape = 1.0 - smoothstep(s - aa, s + aa, r);
    }
    if (uLight > 0.5) {
      // Darken the hue so pale colours (cyan, lime, amber) still read on a light page.
      vec3 ink = hue * uInk;
      float a = clamp(shape * (0.35 + 0.65 * level) * uBrightness, 0.0, 1.0);
      col = mix(col, ink, a);
    } else {
      vec3 tint = mix(hue, vec3(1.0), 0.05 * level * level * level);
      col = max(col, tint * shape * (0.2 + 0.8 * level) * uBrightness);
    }
  }
  o = vec4(col, 1.0);
}
`
