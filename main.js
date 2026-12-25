// Three small features, no libraries:
//   1. The planet at the top of the page (WebGL 2).
//   2. Screenshots that open full size in a dialog.
//   3. The light and dark theme button.
// The page works without this file. It shows a still image of the planet, and
// each screenshot links to its image file.

// ---------------------------------------------------------------- 1. Planet
// The planet from Planetary Fluid Simulator, with the same terrain formula and
// colors: subdivide an icosahedron, then push each vertex out by noise.
// Sources in that repository: src/geometry/Icosahedron.cpp for the terrain,
// and planet.frag, sky.frag, and ssfr_debug.frag for the land, the air, and the
// water. Here the water is a level surface, not a particle simulation.

const TERRAIN = { amplitude: 0.078, frequency: 1.26, octaves: 6, shore: 0.054 };
const DRY = -0.045, FLOODED = 0.105; // the water levels at the ends of the slider
const SUBDIVISIONS = 6; // 81,920 triangles

function icosphere(levels) {
  const t = (1 + Math.sqrt(5)) / 2;
  const points = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
    [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(normalize);
  let faces = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  for (let level = 0; level < levels; level++) {
    const cache = new Map(); // each edge is split once and shared by two faces
    const middle = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (!cache.has(key)) {
        const p = points[a], q = points[b];
        cache.set(key, points.push(normalize([p[0] + q[0], p[1] + q[1], p[2] + q[2]])) - 1);
      }
      return cache.get(key);
    };
    const next = [];
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
      const ab = middle(a, b), bc = middle(b, c), ca = middle(c, a);
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = next;
  }
  return { directions: new Float32Array(points.flat()), indices: new Uint32Array(faces) };
}

function normalize([x, y, z]) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

// 3D simplex noise (Ashima Arts), the function that the C++ and GLSL versions use.
const mod289 = (x) => x - Math.floor(x / 289) * 289;
const permute = (x) => mod289((x * 34 + 1) * x);

function simplex(x, y, z) {
  const s = (x + y + z) / 3;
  const i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
  const u = (i + j + k) / 6;
  const x0 = x - i + u, y0 = y - j + u, z0 = z - k + u;
  const gx = x0 >= y0 ? 1 : 0, gy = y0 >= z0 ? 1 : 0, gz = z0 >= x0 ? 1 : 0;
  const lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const mi = mod289(i), mj = mod289(j), mk = mod289(k);
  let sum = 0;
  for (let n = 0; n < 4; n++) {
    let cx, cy, cz;
    if (n === 0) { cx = cy = cz = 0; }
    else if (n === 1) { cx = Math.min(gx, lz); cy = Math.min(gy, lx); cz = Math.min(gz, ly); }
    else if (n === 2) { cx = Math.max(gx, lz); cy = Math.max(gy, lx); cz = Math.max(gz, ly); }
    else { cx = cy = cz = 1; }
    const dx = x0 - cx + n / 6, dy = y0 - cy + n / 6, dz = z0 - cz + n / 6;
    const falloff = 0.6 - dx * dx - dy * dy - dz * dz;
    if (falloff <= 0) continue;
    const p = permute(permute(permute(mk + cz) + mj + cy) + mi + cx);
    const r = p - 49 * Math.floor(p / 49);
    const col = Math.floor(r / 7), row = Math.floor(r - 7 * col);
    let ax = (col * 2) / 7 - 13 / 14, ay = (row * 2) / 7 - 13 / 14;
    const h = 1 - Math.abs(ax) - Math.abs(ay);
    if (h <= 0) {
      const sx = Math.floor(ax) * 2 + 1, sy = Math.floor(ay) * 2 + 1;
      ax -= sx; ay -= sy;
    }
    const scale = 1.79284291400159 - 0.85373472095314 * (ax * ax + ay * ay + h * h);
    sum += falloff ** 4 * scale * (ax * dx + ay * dy + h * dz);
  }
  return 42 * sum;
}

function terrainHeights(directions, seed) {
  const { amplitude, frequency, octaves } = TERRAIN;
  const heights = new Float32Array(directions.length / 3);
  const ox = seed * 0.127, oy = seed * 0.3117, oz = seed * 0.7431;
  for (let v = 0; v < heights.length; v++) {
    const x = directions[v * 3], y = directions[v * 3 + 1], z = directions[v * 3 + 2];
    let f = frequency, a = amplitude, weight = 1, height = 0;
    for (let octave = 0; octave < octaves; octave++) {
      let ridge = 1 - Math.abs(simplex(x * f + ox, y * f + oy, z * f + oz));
      ridge *= ridge * weight;
      weight = ridge;
      height += ridge * a;
      f *= 2;
      a *= 0.5;
    }
    // Broad continents shift the ridges up or down.
    const c = frequency * 0.8;
    const continent = simplex(x * c + ox + 11, y * c + oy + 11, z * c + oz + 11);
    heights[v] = height * 0.72 + amplitude * (0.16 + 0.78 * continent);
  }
  return heights;
}

const VERTEX_SHADER = `#version 300 es
in vec3 position; in vec3 normal; in float height;
uniform mat3 rotation;
uniform float water;
uniform bool air;
out vec3 vUp, vGround, vPosition;
out float vHeight;
out vec2 vScreen;
void main() {
  if (air) { // one triangle that covers the canvas, behind the planet
    vScreen = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(vScreen, 0.9999, 1.0);
    return;
  }
  vUp = position; vGround = normal; vHeight = height;
  vPosition = rotation * position * (1.0 + max(height, water));
  float depth = 5.0 - vPosition.z;
  gl_Position = vec4(vPosition.xy * 3.72, (depth - 3.0) / 4.0 * depth * 2.0 - depth, depth);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vUp, vGround, vPosition;
in float vHeight;
in vec2 vScreen;
uniform mat3 rotation;
uniform float water, shore, amplitude, time;
uniform bool air;
out vec4 color;

const vec3 EYE = vec3(0.0, 0.0, 5.0);
const vec3 LIGHT = vec3(2.9, 2.9, 3.4);

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 layer;
  for (int z = 0; z < 2; z++) {
    vec3 q = i + vec3(0, 0, z);
    layer[z] = mix(mix(hash(q), hash(q + vec3(1, 0, 0)), f.x), mix(hash(q + vec3(0, 1, 0)), hash(q + vec3(1, 1, 0)), f.x), f.y);
  }
  return mix(layer.x, layer.y, f.z);
}
float fbm(vec3 p) { return 0.52 * noise(p) + 0.27 * noise(p * 2.13) + 0.14 * noise(p * 4.27) + 0.07 * noise(p * 8.71); }

vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx) - 0.5;
}
vec3 noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec3 layers[2];
  for (int z = 0; z < 2; z++) {
    vec3 q = i + vec3(0, 0, z);
    layers[z] = mix(mix(hash3(q), hash3(q + vec3(1, 0, 0)), f.x), mix(hash3(q + vec3(0, 1, 0)), hash3(q + vec3(1, 1, 0)), f.x), f.y);
  }
  return mix(layers[0], layers[1], f.z);
}

// Height, slope, latitude, and climate choose soil, grass, sand, rock, or snow.
vec3 landColor(vec3 up, vec3 ground, float grain) {
  float climate = fbm(up * 5.0);
  float h = (vHeight - shore) / amplitude + grain * 0.15;
  float slope = 1.0 - max(dot(up, ground), 0.0);
  float dry = smoothstep(0.44, 0.72, climate + grain * 0.18 - abs(up.y) * 0.1);
  vec3 land = mix(vec3(0.095, 0.29, 0.19), vec3(0.46, 0.57, 0.26), climate);
  land = mix(land, vec3(0.68, 0.48, 0.28), dry);
  vec3 soil = mix(vec3(0.43, 0.28, 0.17), vec3(0.77, 0.63, 0.39), climate + grain * 0.45);
  land = mix(soil, land, smoothstep(-0.58, 0.12, h + 0.24 * grain));
  land = mix(land, vec3(0.42, 0.405, 0.38) + grain * 0.28, smoothstep(0.28, 0.68, h + slope * 2.7 + grain * 0.33));
  land = mix(land, vec3(0.9, 0.94, 0.96), smoothstep(0.61, 0.83, h + 0.34 * pow(abs(up.y), 4.0) + grain * 0.36 - slope * 0.7));
  return land * (1.0 + grain * 0.68);
}

vec3 soften(vec3 c, float knee) {
  float room = 1.0 - knee;
  return min(c, vec3(knee)) + room * (1.0 - exp(-max(c - knee, 0.0) / room));
}

void main() {
  if (air) { // a thin blue glow that follows the light
    vec3 ray = normalize(vec3(vScreen / 3.72, -1.0));
    vec3 tangent = EYE - ray * dot(ray, EYE);
    float altitude = max(length(tangent) - 1.0 - max(water, 0.02), 0.0);
    float day = smoothstep(-0.55, 0.85, dot(tangent, normalize(LIGHT)));
    float halo = (0.36 * exp(-altitude * 26.0) + 0.16 * exp(-altitude * 10.0)) * (0.12 + day);
    halo *= 1.0 - smoothstep(0.86, 1.0, length(vScreen));
    color = vec4(vec3(0.22, 0.56, 1.0) * halo, halo);
    return;
  }

  vec3 up = normalize(vUp), viewUp = rotation * up;
  vec3 ground = normalize(vGround), viewGround = rotation * ground;
  vec3 V = normalize(EYE - vPosition), L = LIGHT - vPosition;
  float far = length(L);
  L /= far;
  vec3 energy = vec3(1.0, 0.95, 0.88) * 3.0 / (1.0 + 0.09 * far + 0.032 * far * far);

  float depth = water - vHeight;
  float pixel = fwidth(depth);
  float wet = smoothstep(-pixel, pixel, depth);
  vec3 ripple = vec3(0.0);
  if (wet > 0.0) {
    vec3 wind = vec3(0.75, 0.16, -0.38) * time;
    vec3 swell = noise3(up * 45.0 + wind * 0.43);
    ripple = 0.65 * swell + noise3(up * 143.0 + wind + swell);
  }

  // The land, seen through moving water where it is covered.
  float grain = fbm((up + ripple * 0.006 * wet) * 57.0) - 0.5;
  float day = smoothstep(-0.18, 0.16, dot(viewUp, L));
  vec3 diffuse = vec3(0.13, 0.19, 0.28) + energy * day * (0.08 + max(dot(viewGround, L), 0.0));
  vec3 shade = landColor(up, ground, grain) * diffuse;
  float rim = pow(1.0 - clamp(dot(V, viewUp), 0.0, 1.0), 3.0);

  if (wet > 0.0) {
    vec3 N = normalize(viewUp + rotation * ripple * 0.12);
    float fresnel = 0.021 + 0.979 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    // Longer paths through the water absorb more light, red first.
    float path = max(depth, 0.0) / max(dot(V, viewUp), 0.25);
    float optical = min(1.7, 0.10 + path * 10.0);
    vec3 transmission = exp(-vec3(5.6, 2.5, 1.7) * optical);
    vec3 illumination = vec3(0.25, 0.31, 0.40) * (0.35 + 0.65 * day) + energy * day * (0.12 + 0.68 * max(dot(N, L), 0.0));
    vec3 scatter = vec3(0.012, 0.19, 0.36) + vec3(0.015, 0.42, 0.25) * exp(-optical * 2.7);
    vec3 R = reflect(-V, N);
    vec3 reflection = mix(vec3(0.07, 0.18, 0.28), vec3(0.46, 0.71, 0.88), smoothstep(-0.45, 0.55, R.y)) * (0.2 + 0.8 * day);
    float nh = max(dot(N, normalize(L + V)), 0.0);
    vec3 sea = mix(mix(scatter * illumination, shade, transmission), reflection, fresnel);
    sea += energy * day * (pow(nh, 620.0) * 0.8 + pow(nh, 70.0) * 0.06);
    float surf = (1.0 - smoothstep(0.0, 0.005, depth)) * smoothstep(-0.05, 0.5, ripple.x + ripple.y);
    sea = mix(sea, vec3(0.78, 0.96, 1.0) * illumination, 0.22 * surf);
    shade = mix(shade, sea, wet);
  }

  // Thin, broken clouds drift around the poles.
  float a = time * 0.008;
  vec3 q = up;
  q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz;
  q.y *= 1.7;
  float cloud = smoothstep(0.54, 0.76, fbm(q * 9.0 + 3.5 * fbm(q * 3.2)) + 0.16 * grain) * 0.42;
  shade = mix(shade, vec3(0.95, 0.98, 1.0) * (vec3(0.13, 0.19, 0.28) + energy * day * (0.08 + max(dot(viewUp, L), 0.0))), cloud);
  shade += vec3(0.19, 0.48, 0.87) * (vec3(0.12, 0.18, 0.27) + energy * smoothstep(-0.4, 0.9, dot(viewUp, L))) * (rim * 0.49 + 0.025);
  color = vec4(soften(shade, 0.68), 1.0);
}`;

function startPlanet(root) {
  const canvas = root.querySelector("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const uniforms = {};
  for (const name of ["rotation", "water", "shore", "amplitude", "time", "air"]) uniforms[name] = gl.getUniformLocation(program, name);
  gl.uniform1f(uniforms.shore, TERRAIN.shore);
  gl.uniform1f(uniforms.amplitude, TERRAIN.amplitude);

  const { directions, indices } = icosphere(SUBDIVISIONS);
  const buffers = {};
  for (const [name, size] of [["position", 3], ["normal", 3], ["height", 1]]) {
    const location = gl.getAttribLocation(program, name);
    buffers[name] = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const seaSlider = root.querySelector("#sea");
  const seedLabel = root.querySelector("#seed");
  const upload = (name, data) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };

  upload("position", directions);

  // The water rises from dry ground each time that a planet appears.
  let filled = 0;
  function newPlanet(seed) {
    const heights = terrainHeights(directions, seed);
    const normals = new Float32Array(directions.length);
    const point = (v, axis) => directions[v * 3 + axis] * (1 + heights[v]);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      const ax = point(a, 0), ay = point(a, 1), az = point(a, 2);
      const ux = point(b, 0) - ax, uy = point(b, 1) - ay, uz = point(b, 2) - az;
      const vx = point(c, 0) - ax, vy = point(c, 1) - ay, vz = point(c, 2) - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const corner of [a * 3, b * 3, c * 3]) { normals[corner] += nx; normals[corner + 1] += ny; normals[corner + 2] += nz; }
    }
    upload("height", heights);
    upload("normal", normals);
    seedLabel.textContent = seed;
    filled = still.matches ? 1 : 0;
    requestDraw();
  }

  // Draw only when something changes, and never while the planet is off screen.
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let yaw = 0.2, pitch = 0.42, visible = true, dragging = null, frame = 0, last = 0;
  let time = 0, sharpness = 1, slow = 0;

  function requestDraw() { if (!frame) frame = requestAnimationFrame(draw); }

  function draw(now) {
    frame = 0;
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2) * sharpness);
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    const moving = visible && !still.matches && !document.hidden;
    const step = moving ? Math.min(now - last, 50) / 1000 : 0;
    // Draw fewer pixels if the device can't keep up.
    slow = moving && now - last > 36 && now - last < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 20 && sharpness > 0.5) { sharpness *= 0.8; slow = 0; }
    last = now;
    time += step;
    if (!dragging) yaw += step * 0.12;
    if (moving) filled = Math.min(1, filled + step / 3);
    else if (still.matches) filled = 1;
    const ease = filled * filled * (3 - 2 * filled);
    const level = DRY + (FLOODED - DRY) * (seaSlider.value / 100) * ease;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    gl.uniformMatrix3fv(uniforms.rotation, false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    gl.uniform1f(uniforms.water, level);
    gl.uniform1f(uniforms.time, time);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniforms.air, 0);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    gl.uniform1i(uniforms.air, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (moving) requestDraw();
  }

  const turn = (dx, dy) => {
    yaw += dx;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + dy));
    requestDraw();
  };
  canvas.addEventListener("pointerdown", (e) => { dragging = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    turn((e.clientX - dragging[0]) * 0.008, (e.clientY - dragging[1]) * 0.008);
    dragging = [e.clientX, e.clientY];
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { dragging = null; requestDraw(); });
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (step) { e.preventDefault(); turn(...step); }
  });
  seaSlider.addEventListener("input", requestDraw);
  root.querySelector("#new-planet").addEventListener("click", () => newPlanet(1 + Math.floor(Math.random() * 9999)));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) requestDraw(); }).observe(canvas);
  new ResizeObserver(requestDraw).observe(canvas);
  document.addEventListener("visibilitychange", requestDraw);
  still.addEventListener("change", requestDraw);

  newPlanet(42);
  root.classList.add("live");
}

startPlanet(document.querySelector(".planet-demo"));

// ----------------------------------------------------------- 2. Screenshots
const viewer = document.querySelector("#viewer");
for (const link of document.querySelectorAll("a.shot")) {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let new-tab clicks work
    event.preventDefault();
    const thumbnail = link.querySelector("img");
    const image = viewer.querySelector("img");
    image.src = thumbnail.currentSrc || link.href; // currentSrc picks the dark version in the dark theme
    image.alt = thumbnail.alt;
    showClip(link);
    viewer.showModal();
  });
}
viewer.addEventListener("click", (event) => { if (!event.target.matches("img, video")) viewer.close(); });

// In the viewer, an animation replaces its still image and gets full controls.
function showClip(link) {
  if (!link.dataset.clip) return;
  const video = document.createElement("video");
  Object.assign(video, { controls: true, loop: true, muted: true, playsInline: true, autoplay: !stillness.matches, src: clipUrl(link) });
  const image = link.querySelector("img");
  video.setAttribute("aria-label", image.alt);
  video.style.setProperty("--shape", image.naturalWidth / image.naturalHeight);
  viewer.append(video);
  viewer.classList.add("playing");
}
viewer.addEventListener("close", () => {
  viewer.querySelector("video")?.remove();
  viewer.classList.remove("playing");
});

// ----------------------------------------------------------------- 3. Theme
// The page is light until the visitor chooses dark. A script in index.html
// applies a saved choice before the page draws.
const root = document.documentElement;
const themeButton = document.querySelector(".theme");
const darkImages = document.querySelectorAll('source[srcset*="-dark"]');

function setTheme(theme) {
  root.dataset.theme = theme;
  for (const source of darkImages) source.media = theme === "dark" ? "all" : "not all";
  const label = `Use ${theme === "dark" ? "light" : "dark"} theme`;
  themeButton.setAttribute("aria-label", label);
  themeButton.title = label;
  root.dispatchEvent(new Event("themechange"));
}

themeButton.addEventListener("click", () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  setTheme(theme);
  try { // storage can be blocked, and then the choice lasts until the page closes
    if (theme === "dark") localStorage.setItem("theme", theme);
    else localStorage.removeItem("theme");
  } catch {}
});
setTheme(root.dataset.theme);

// ------------------------------------------------------------ 4. Animations
// The page shows a still image first. The video loads when the figure comes
// into view, and pauses when it leaves. Visitors who prefer reduced motion see
// the still image until they press Play.
const stillness = matchMedia("(prefers-reduced-motion: reduce)");
const clipUrl = (link) => link.dataset.clip + (root.dataset.theme === "dark" && !("oneTheme" in link.dataset) ? "-dark" : "") + ".mp4";

for (const link of document.querySelectorAll("[data-clip]")) {
  let video = null, wanted = !stillness.matches, onScreen = false;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "play";
  const figure = link.closest("figure");
  (figure.querySelector("figcaption") || figure).append(" ", button);

  function update() {
    button.textContent = wanted ? "Pause" : "Play";
    button.setAttribute("aria-label", `${button.textContent} the animation`);
    if (!wanted || !onScreen) return video?.pause();
    if (!video) {
      video = document.createElement("video");
      Object.assign(video, { loop: true, muted: true, playsInline: true, src: clipUrl(link) });
      video.setAttribute("aria-hidden", "true"); // the still image has the description
      video.addEventListener("playing", () => link.append(video), { once: true });
    }
    video.play().catch((error) => {
      if (error.name === "NotAllowedError") { wanted = false; update(); }
    });
  }

  button.addEventListener("click", () => { wanted = !wanted; update(); });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }, { threshold: 0.35 }).observe(link);
  root.addEventListener("themechange", () => {
    if (!video || "oneTheme" in link.dataset) return;
    const time = video.currentTime;
    video.src = clipUrl(link);
    video.currentTime = time;
    update();
  });
}
