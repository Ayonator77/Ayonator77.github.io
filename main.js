// Three small features, no libraries:
//   1. The planet at the top of the page (WebGL 2).
//   2. Screenshots that open full size in a dialog.
//   3. The light and dark theme button.
// The page works without this file. It shows a still image of the planet, and
// each screenshot links to its image file.

// ---------------------------------------------------------------- 1. Planet
// The same terrain method as Planetary Fluid Simulator: subdivide an
// icosahedron, then push each vertex out by ridged multifractal noise.
// Source: src/geometry/Icosahedron.cpp in that repository.

const TERRAIN = { amplitude: 0.1, frequency: 1.26, octaves: 6 };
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
    heights[v] = height;
  }
  return heights;
}

const VERTEX_SHADER = `#version 300 es
in vec3 position; in vec3 normal; in float height;
uniform mat3 rotation;
out vec3 vNormal; out vec3 vPosition; out float vHeight;
void main() {
  vec3 p = rotation * position;
  vNormal = rotation * normal; vPosition = p; vHeight = height;
  float depth = 5.0 - p.z;
  gl_Position = vec4(p.xy * 3.72, (depth - 3.0) / 4.0 * depth * 2.0 - depth, depth);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vNormal; in vec3 vPosition; in float vHeight;
uniform float seaLevel;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  vec3 light = normalize(vec3(0.55, 0.6, 0.75));
  vec3 view = normalize(vec3(0.0, 0.0, 5.0) - vPosition);
  float diffuse = max(dot(n, light), 0.0);
  float above = vHeight - seaLevel;
  float water = 1.0 - smoothstep(-0.0005, 0.0015, above);
  vec3 land = mix(vec3(0.13, 0.42, 0.16), vec3(0.50, 0.86, 0.42), smoothstep(0.0, 0.14, above));
  vec3 sea = vec3(0.04, 0.32, 0.86);
  float shine = pow(max(dot(n, normalize(light + view)), 0.0), 60.0) * 0.5 * water;
  color = vec4(mix(land, sea, water) * (0.16 + 1.0 * diffuse) + shine, 1.0);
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

  let heights;
  function buildSurface() {
    const sea = Number(seaSlider.value) / 1000;
    const positions = new Float32Array(directions.length);
    for (let v = 0; v < heights.length; v++) {
      const radius = 1 + Math.max(heights[v], sea); // the sea is a flat floor
      for (let axis = 0; axis < 3; axis++) positions[v * 3 + axis] = directions[v * 3 + axis] * radius;
    }
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
      const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const corner of [a, b, c]) { normals[corner] += nx; normals[corner + 1] += ny; normals[corner + 2] += nz; }
    }
    upload("position", positions);
    upload("normal", normals);
    gl.uniform1f(gl.getUniformLocation(program, "seaLevel"), sea);
    requestDraw();
  }

  function newPlanet(seed) {
    heights = terrainHeights(directions, seed);
    upload("height", heights);
    seedLabel.textContent = seed;
    buildSurface();
  }

  // Draw only when something changes, and never while the planet is off screen.
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let yaw = 0.6, pitch = 0.35, visible = true, dragging = null, frame = 0, last = 0;
  const rotation = gl.getUniformLocation(program, "rotation");

  function requestDraw() { if (!frame) frame = requestAnimationFrame(draw); }

  function draw(now) {
    frame = 0;
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    const spinning = visible && !dragging && !still.matches && !document.hidden;
    if (spinning) yaw += Math.min(now - last, 50) * 0.00012;
    last = now;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    gl.uniformMatrix3fv(rotation, false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    if (spinning) requestDraw();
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
  seaSlider.addEventListener("input", buildSurface);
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
// A script in index.html sets the first theme. The page follows the system
// theme until the visitor chooses the other one.
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const systemTheme = () => (systemDark.matches ? "dark" : "light");
const themeButton = document.querySelector(".theme");
const darkImages = document.querySelectorAll('source[media="(prefers-color-scheme: dark)"]');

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
    if (theme === systemTheme()) localStorage.removeItem("theme");
    else localStorage.setItem("theme", theme);
  } catch {}
});
systemDark.addEventListener("change", () => {
  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch {}
  if (!saved) setTheme(systemTheme());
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
