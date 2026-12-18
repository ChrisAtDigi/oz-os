/**
 * Shaders for the particle portrait. All per-point motion happens here on the
 * GPU: the CPU only updates a handful of uniforms each frame.
 *
 * three.js supplies `position`, `normal`, the matrices and precision headers.
 */

export const VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uScale;         // drawing-buffer pixels per scene unit at distance 1
uniform float uPointSize;     // average point diameter, scene units
uniform vec3 uCursor;         // a point on the cursor's line of sight, object space
uniform vec3 uTrail;          // the same for the slower wake
uniform vec3 uRayDir;         // direction of the line of sight, object space
uniform float uRadius;
uniform float uStrength;
uniform float uTrailStrength;
uniform float uPresence;      // sprung 0..1: is the cursor over the hero
uniform float uBreathe;
uniform vec3 uLight;          // key light, view space
uniform vec3 uRim;            // rim light, view space

attribute float aSeed;

varying vec3 vColor;
varying float vAlpha;

// How strongly a point is caught by a line of sight, and which way is "away" from it.
float beam(vec3 p, vec3 origin, out vec3 away) {
  vec3 rel = p - origin;
  vec3 across = rel - uRayDir * dot(rel, uRayDir);
  float d = length(across);
  away = across / max(d, 1e-4);
  float f = 1.0 - smoothstep(0.0, uRadius, d);
  return f * f;
}

void main() {
  float r1 = fract(aSeed * 13.37);
  float r2 = fract(aSeed * 91.73);

  // Idle shimmer along the surface direction.
  vec3 p = position + normal * sin(uTime * 0.9 + aSeed * 6.2831) * uBreathe;

  // Cursor: push outward from the line of sight and back into the screen.
  vec3 away1;
  vec3 away2;
  float f1 = beam(p, uCursor, away1);
  float f2 = beam(p, uTrail, away2) * uTrailStrength;
  vec3 push = (away1 * 0.55 + uRayDir * 0.9 + normal * 0.2) * f1
            + (away2 * 0.4 + uRayDir * 0.6) * f2;
  p += push * uStrength * uPresence * (0.45 + 1.1 * r1);
  float disturbed = clamp((f1 + f2) * uPresence, 0.0, 1.0);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // Light the point as if it were a patch of surface.
  vec3 n = normalize(normalMatrix * normal);
  float key = pow(max(dot(n, uLight), 0.0), 1.15);
  float edge = 1.0 - abs(n.z);
  float rim = pow(max(dot(n, uRim), 0.0), 1.4) * edge;
  // Points on the far side of the head are almost hidden, so it reads as solid.
  float facing = smoothstep(-0.3, 0.3, n.z);

  vec3 ambient = vec3(0.13, 0.17, 0.34);
  vec3 warm = vec3(1.0, 0.88, 0.72);
  vec3 cool = vec3(0.34, 0.6, 1.0);
  vec3 accent = vec3(1.0, 0.36, 0.55);
  vec3 colour = ambient * (0.55 + 0.45 * edge) + warm * key + cool * rim * 1.5;
  colour = mix(colour, accent * 1.25, disturbed * 0.85);

  float twinkle = 1.0 + 0.1 * sin(uTime * 1.7 + aSeed * 40.0);
  float fade = smoothstep(-2.2, -1.45, position.y);   // shoulders dissolve downward
  vColor = colour * twinkle;
  vAlpha = mix(facing, 1.0, disturbed * 0.7) * fade * (0.55 + 0.45 * r2);

  gl_PointSize = uPointSize * (0.6 + 0.9 * r2) * (1.0 + disturbed * 0.7) * uScale / max(-mv.z, 0.1);
}
`

export const FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  // A soft round dot.
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.1, d) * vAlpha;
  if (a < 0.004) discard;
  // Premultiplied colour, with reduced alpha so overlapping points build up.
  gl_FragColor = vec4(vColor * a * 0.8, a * 0.4);
}
`
