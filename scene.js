import * as THREE from 'three';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/jsm/libs/meshopt_decoder.module.js';
import { createControls } from './controls.js';

// ---- Things to tweak -------------------------------------------------
const SPIN = 0.26;          // figure, radians/sec (front face travels to the right)
const LIGHT_SPIN = 0.42;    // studio lights, opposite direction
const ROUGHNESS = 0.05;     // 0 = mirror, 0.3 = satin
const START_ANGLE = Math.PI - 0.45; // begins just before facing the viewer
const FADE_UP = 2.4;        // seconds for the lights to come up

const SHADOW = 1.5;         // how dark the folds and hollows go (0 = off)

// The room the chrome mirrors, as bands around the figure: centre angle, half-width, edge softness,
// brightness. 0 is pure black; anything over 1 burns to white. Big areas and hard edges read as metal;
// lots of thin lines on black read as glass.
const ROOM = 0.07;
const BANDS = [
  { a: 0.0, w: 0.62, s: 0.05, i: 3.2 },   // main white wall
  { a: 0.98, w: 0.27, s: 0.04, i: 0.0 },  // black flag beside it
  { a: 1.55, w: 0.2, s: 0.03, i: 1.5 },
  { a: 2.3, w: 0.42, s: 0.05, i: 0.0 },   // black
  { a: 3.15, w: 0.4, s: 0.05, i: 2.6 },   // second white wall
  { a: 3.78, w: 0.2, s: 0.03, i: 0.0 },
  { a: 4.3, w: 0.13, s: 0.02, i: 4.5 },   // hard strip
  { a: 5.05, w: 0.42, s: 0.05, i: 0.0 },  // black
];
// Lights that orbit the figure and throw moving glints: height, offset, speed multiplier
const ORBITERS = [
  { y: 55, a: 0.0, k: 1.0, c: 0xffffff },
  { y: 5, a: 2.2, k: 1.35, c: 0xcfe2ff },
  { y: -35, a: 4.3, k: 0.8, c: 0xffeede },
];
// ----------------------------------------------------------------------

function buildEnvironment(renderer) {
  const studio = new THREE.Scene();

  // Classic chrome: bright above a hard, slightly rolling horizon, black just below it, dim floor.
  // Only seen in reflections; the page itself stays black.
  const room = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { bands: { value: BANDS.map((b) => new THREE.Vector4(b.a, b.w, b.s, b.i)) } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 d;
      uniform vec4 bands[${BANDS.length}];
      void main() {
        vec3 n = normalize(d);
        float a = atan(n.x, n.z);
        float wall = ${ROOM.toFixed(3)};
        for (int i = 0; i < ${BANDS.length}; i++) {
          float off = abs(mod(a - bands[i].x + 3.14159265, 6.2831853) - 3.14159265);
          wall = mix(wall, bands[i].w, 1.0 - smoothstep(bands[i].y - bands[i].z, bands[i].y + bands[i].z, off));
        }
        float h = n.y - 0.07 * sin(a * 2.0 + 0.7) - 0.04 * sin(a * 3.0 + 2.0);
        float up = smoothstep(0.0, 1.0, h);
        // walls fade into a dark ceiling with one large soft light straight above
        float sky = mix(wall, 0.05, smoothstep(0.25, 0.75, h)) + 2.4 * smoothstep(0.86, 0.93, n.y);
        float ground = 0.14 * smoothstep(0.35, 0.95, -h) + 0.3 * wall * smoothstep(0.1, 0.45, -h) * (1.0 - smoothstep(0.45, 0.8, -h));
        float c = mix(ground, sky, smoothstep(-0.012, 0.012, h));
        gl_FragColor = vec4(c * mix(vec3(0.93, 0.97, 1.06), vec3(1.0), clamp(c, 0.0, 1.0)), 1.0); // cool in the greys
      }`,
  });
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(40, 64, 64), room));

  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 100, cube).update(renderer, studio);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromCubemap(cube.texture).texture;
  pmrem.dispose();
  cube.dispose();
  studio.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

export async function createScene(canvas, modelBuffer) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0); // see-through, so anything behind the figure shows (the page is black)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, 10, 2000);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.parseAsync(modelBuffer, '');

  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: ROUGHNESS, vertexColors: true });
  // The model carries how sheltered each spot is (tools/bake-shade.mjs); deepen it by SHADOW
  chrome.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      `diffuseColor.rgb *= pow(vColor.rgb, vec3(${SHADOW.toFixed(2)}));`);
  };
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const base = new THREE.Box3();
  const v = new THREE.Vector3();
  const points = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = chrome;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) points.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone());
  });
  const height = box.max.y - box.min.y;
  for (const p of points) if (p.y < box.min.y + height * 0.03) base.expandByPoint(p);

  // Turn around the centre of the pedestal, so the base stays planted
  const axis = base.getCenter(new THREE.Vector3());
  axis.y = (box.min.y + box.max.y) / 2;
  let radius = 0;
  for (const p of points) radius = Math.max(radius, Math.hypot(p.x - axis.x, p.z - axis.z));
  model.position.sub(axis);
  const figure = new THREE.Group();
  figure.add(model);
  figure.rotation.y = START_ANGLE;
  const tilter = new THREE.Group();
  tilter.add(figure);
  scene.add(tilter);

  const half = { x: 1, y: 1 };
  const raycaster = new THREE.Raycaster();
  const controls = createControls(canvas, {
    half: () => half,
    extent: { x: radius, y: height / 2 },
    pick(p) {
      raycaster.setFromCamera(p, camera);
      return raycaster.intersectObject(figure, true)[0]?.point ?? null;
    },
  });

  const orbiters = ORBITERS.map((o) => {
    const light = new THREE.PointLight(o.c, 0, 0, 0);
    scene.add(light);
    return { ...o, light };
  });

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const reserve = w < h ? 76 : 0; // room for the scoreboard button on upright phones
    let forHeight = (height / 2) * 1.2 / tan;
    if (reserve) { // between the corner marks and the button, without getting too small
      const room = Math.max(h - reserve - 34 - 100, h * 0.52);
      forHeight = (height * h) / (2 * tan * room) - radius * 0.6;
    }
    const forWidth = radius * 1.08 / (tan * camera.aspect);
    camera.position.z = Math.max(forHeight, forWidth) + radius * 0.6;
    half.y = tan * camera.position.z;
    half.x = half.y * camera.aspect;
    // Upright phones: stand it just above the button, which keeps the wings clear of the menu
    const tall = (height / (2 * half.y)) * h; // figure height in pixels
    const middle = h - reserve - 34 - tall / 2;
    tilter.position.y = reserve ? ((h / 2 - middle) / h) * 2 * half.y : 0;
    camera.updateProjectionMatrix();
  }

  let turn = 0;
  function pose(intensity) {
    // environmentRotation turns the reflected studio; the sign is opposite to the figure's
    scene.environmentRotation.y = -turn;
    scene.environmentIntensity = intensity;
    for (const o of orbiters) {
      const a = o.a - turn * o.k;
      o.light.position.set(Math.sin(a) * 110, o.y, Math.cos(a) * 110);
      o.light.intensity = 2.2 * intensity;
    }
  }

  resize();
  new ResizeObserver(() => { resize(); renderer.render(scene, camera); }).observe(canvas);
  pose(0);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera); // uploads everything now, so the reveal is smooth

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  return {
    start() {
      canvas.classList.add('on');
      let last = performance.now();
      let time = 0;
      renderer.setAnimationLoop((now) => {
        const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
        last = now;
        time += dt;
        const speed = calm.matches ? 0 : 1;
        controls.update(dt, SPIN * speed);
        const { view } = controls;
        figure.rotation.y = START_ANGLE + view.yaw;
        tilter.rotation.x = view.tilt;
        camera.position.x = view.x;
        camera.position.y = view.y;
        camera.zoom = view.zoom;
        camera.updateProjectionMatrix();
        turn += LIGHT_SPIN * dt * speed;
        const t = Math.min(time / FADE_UP, 1);
        pose(t * t * (3 - 2 * t));
        renderer.render(scene, camera);
      });
    },
  };
}
