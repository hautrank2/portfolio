import type { PawRig } from "./type";

// Project the source artwork over a shallow head volume so the nose and cheeks
// turn with the eyes. The same mesh keeps the torso and laptop anchored.
const vertex = `
attribute vec2 a_uv;
uniform vec2 u_fit;
uniform vec2 u_taps;
uniform vec2 u_roll;
uniform vec4 u_face_turn;
uniform mediump vec4 u_liquid;
varying vec2 v_uv;
void main() {
  v_uv = a_uv;
  vec2 p = a_uv;
  float left = 1.0 - smoothstep(0.1, 1.0, length((p - vec2(0.415, 0.670)) / vec2(0.070, 0.060)));
  float right = 1.0 - smoothstep(0.1, 1.0, length((p - vec2(0.535, 0.642)) / vec2(0.055, 0.055)));
  // Stop at the keyboard and screen boundaries rather than bending the laptop.
  left *= 1.0 - smoothstep(0.705, 0.725, p.y);
  right *= 1.0 - smoothstep(0.565, 0.590, p.x);
  p += left * u_taps.x * vec2(-0.0010, -0.0045);
  p += right * u_taps.y * vec2(0.0008, -0.0038);
  float head = 1.0 - smoothstep(0.50, 0.605, a_uv.y);
  vec2 faceCenter = vec2(0.51, 0.33);
  vec2 local = p - faceCenter;
  vec2 sphere = local / vec2(0.28, 0.26);
  float depth = sqrt(max(0.0, 1.0 - dot(sphere, sphere))) * 0.15;
  // Orthographic yaw/pitch: the muzzle travels farther than the silhouette.
  // Rotation coefficients arrive precomputed, with no per-vertex trig calls.
  float turnedX = local.x * u_face_turn.x + depth * u_face_turn.y;
  float turnedZ = depth * u_face_turn.x - local.x * u_face_turn.y;
  float turnedY = local.y * u_face_turn.z + turnedZ * u_face_turn.w;
  p += (vec2(turnedX, turnedY) - local) * head;
  vec2 neck = vec2(0.51, 0.565);
  mat2 turn = mat2(u_roll.x, u_roll.y, -u_roll.y, u_roll.x);
  p = mix(p, neck + turn * (p - neck), head);
  if (u_liquid.z > 0.002) {
    vec2 offset = a_uv - u_liquid.xy;
    float distance = length(offset);
    float ripple = sin(distance * 48.0 - u_liquid.w * 7.0) * exp(-distance * 5.0);
    p += normalize(offset + vec2(0.0001)) * ripple * u_liquid.z * head * 0.004;
  }
  gl_Position = vec4((p * vec2(2.0, -2.0) + vec2(-1.0, 1.0)) * u_fit, 0.0, 1.0);
}`;

const fragment = `
precision mediump float;
uniform sampler2D u_image;
uniform vec2 u_gaze;
uniform float u_blink;
uniform mediump vec4 u_liquid;
varying vec2 v_uv;

vec4 eye(vec4 base, vec2 uv, vec2 center, vec2 destination, vec2 radius, float side) {
  if (any(greaterThan(abs(uv - center), vec2(0.075, 0.068)))) return base;
  float repair = 1.0 - smoothstep(0.88, 1.18, length((uv - center) / (radius * 1.25)));
  vec4 patch = texture2D(u_image, vec2(center.x + side * 0.052, mix(center.y, uv.y, 0.35)));
  base = mix(base, patch, repair);
  float opening = max(0.055, 1.0 - u_blink);
  vec2 q = (uv - destination) / (radius * vec2(1.0, opening));
  float pupil = 1.0 - smoothstep(0.88, 1.0, length(q));
  vec4 original = texture2D(u_image, center + q * radius);
  return mix(base, original, pupil);
}

void main() {
  vec2 uv = v_uv;
  vec4 color = texture2D(u_image, uv);
  if (color.a < 0.001) { gl_FragColor = color; return; }
  if (u_liquid.z > 0.002) {
  vec2 offset = uv - u_liquid.xy;
  float distance = length(offset);
  float face = 1.0 - smoothstep(0.75, 1.0, length((uv - vec2(0.50, 0.36)) / vec2(0.28, 0.25)));
  float body = 1.0 - smoothstep(0.65, 1.0, length((uv - vec2(0.50, 0.80)) / vec2(0.24, 0.15)));
  float leftPatch = length((uv - vec2(0.403, 0.410)) / vec2(0.105, 0.125));
  float rightPatch = length((uv - vec2(0.635, 0.365)) / vec2(0.095, 0.110));
  float eyes = 1.0 - smoothstep(0.8, 1.2, min(leftPatch, rightPatch));
  float glass = max(face, body) * (1.0 - eyes);
  float wave = sin(distance * 55.0 - u_liquid.w * 7.0) * exp(-distance * 6.0);
  vec2 refracted = uv + normalize(offset + vec2(0.0001)) * wave * u_liquid.z * glass * 0.013;
  if (glass > 0.001) color = texture2D(u_image, refracted);
  float shine = pow(max(0.0, cos(distance * 55.0 - u_liquid.w * 7.0)), 18.0);
  color.rgb += shine * u_liquid.z * glass * exp(-distance * 5.0) * color.a * 0.13;
  }
  vec2 gaze = u_gaze * vec2(0.021, 0.017);
  color = eye(color, uv, vec2(0.443, 0.422), vec2(0.433, 0.418) + gaze, vec2(0.025, 0.027), -1.0);
  color = eye(color, uv, vec2(0.623, 0.382), vec2(0.629, 0.378) + gaze, vec2(0.024, 0.026), 1.0);
  gl_FragColor = color;
}
`;

export const createPawRig = (canvas: HTMLCanvasElement, image: HTMLImageElement): PawRig | null => {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const compile = (kind: number, source: string) => {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    console.warn("Panda shader compilation failed:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  };
  const vs = compile(gl.VERTEX_SHADER, vertex);
  const fs = compile(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const dispose = () => {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
  };
  if (!vs || !fs || !program || !buffer || !texture) {
    dispose();
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Panda shader linking failed:", gl.getProgramInfoLog(program));
    dispose();
    return null;
  }

  const mesh: number[] = [];
  const cells = 24;
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const x0 = x / cells;
      const y0 = y / cells;
      const x1 = (x + 1) / cells;
      const y1 = (y + 1) / cells;
      mesh.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1);
    }
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, "a_uv");
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const fit = gl.getUniformLocation(program, "u_fit");
  const taps = gl.getUniformLocation(program, "u_taps");
  const gaze = gl.getUniformLocation(program, "u_gaze");
  const roll = gl.getUniformLocation(program, "u_roll");
  const faceTurn = gl.getUniformLocation(program, "u_face_turn");
  const blink = gl.getUniformLocation(program, "u_blink");
  const liquid = gl.getUniformLocation(program, "u_liquid");

  return {
    resize: () => {
      const { width, height } = canvas.getBoundingClientRect();
      const density = Math.min(window.devicePixelRatio, 1, 520 / Math.max(width, height, 1));
      canvas.width = Math.max(1, Math.round(width * density));
      canvas.height = Math.max(1, Math.round(height * density));
      gl.viewport(0, 0, canvas.width, canvas.height);
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      gl.uniform2f(fit, image.naturalWidth * scale / Math.max(width, 1), image.naturalHeight * scale / Math.max(height, 1));
    },
    draw: (left, right, expression) => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(taps, left, right);
      gl.uniform2f(gaze, expression?.gazeX ?? 0, expression?.gazeY ?? 0);
      const tilt = expression?.tilt ?? 0;
      const yaw = expression?.yaw ?? 0;
      const pitch = expression?.pitch ?? 0;
      gl.uniform2f(roll, Math.cos(tilt), Math.sin(tilt));
      gl.uniform4f(faceTurn, Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
      gl.uniform1f(blink, expression?.blink ?? 0);
      gl.uniform4f(liquid, expression?.pointerX ?? 0.5, expression?.pointerY ?? 0.4, expression?.hover ?? 0, expression?.time ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
    },
    dispose,
  };
};
