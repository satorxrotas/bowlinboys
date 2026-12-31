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

// Studio lights reflected in the chrome: angle, height, width, tall, colour, brightness
const PANELS = [
  { a: 0.0, y: 2, w: 5.0, h: 13, c: 0xffffff, i: 5 },   // key softbox
  { a: 1.15, y: 0, w: 0.9, h: 18, c: 0xcfe2ff, i: 11 }, // cool strip
  { a: 2.3, y: 3, w: 3.2, h: 9, c: 0xffffff, i: 3.5 },
  { a: 3.35, y: 0, w: 0.8, h: 18, c: 0xffffff, i: 12 }, // hard strip
  { a: 4.2, y: -1, w: 2.4, h: 12, c: 0xbfd6ff, i: 3.5 },
  { a: 5.3, y: 1, w: 1.0, h: 16, c: 0xffeede, i: 9 },   // warm strip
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

  // Classic chrome backdrop: soft grey sky, dark band under the horizon, dim floor bounce.
  // Only seen in reflections; the page itself stays black.
  const dome = new THREE.SphereGeometry(40, 64, 64);
  const pos = dome.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 40;
    const sky = h > 0 ? 0.95 * (1 - h) ** 2.2 + 0.04 : 0;
    const floor = h <= 0 ? 0.004 + 0.16 * Math.min(-h * 1.2, 1) ** 2 : 0;
    // broad light and dark sides, so the turning lights sweep the whole figure
    const side = 0.62 + 0.38 * Math.sin(Math.atan2(pos.getX(i), pos.getZ(i)) * 2 + 0.6);
    col.fill((sky + floor) * side, i * 3, i * 3 + 3);
  }
  dome.setAttribute('color', new THREE.BufferAttribute(col, 3));
  studio.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, c, i) => new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
  );
  for (const p of PANELS) {
    const m = panel(p.w, p.h, p.c, p.i);
    m.position.set(Math.sin(p.a) * 12, p.y, Math.cos(p.a) * 12);
    m.lookAt(0, p.y, 0);
    studio.add(m);
  }
  const top = panel(9, 3, 0xffffff, 4);
  top.position.set(0, 13, 0);
  top.lookAt(0, 0, 0);
  studio.add(top);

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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, 10, 2000);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.parseAsync(modelBuffer, '');

  const chrome = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, metalness: 1, roughness: ROUGHNESS });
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
