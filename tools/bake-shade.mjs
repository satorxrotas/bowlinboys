// 1. Turns any inside-out parts the right way round (the throwing arm was exported that way).
// 2. Bakes soft self-shadowing (how open each point is to the room) into the model's vertex colours.
// Without it, folds and hollows mirror the room as if nothing were in the way, which reads as glass.
//   node bake-shade.mjs in.glb out.glb     (needs @gltf-transform, meshoptimizer, three, three-mesh-bvh)
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [,, src, out] = process.argv;
const RAYS = 160;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), I = prim.getIndices();
const n = P.getCount(), pos = new Float32Array(n * 3), t = [];
for (let i = 0; i < n; i++) { P.getElement(i, t); pos.set(t, i * 3); }

// Connected parts whose enclosed volume is negative are inside out: flip their faces and normals
const idx = new Uint32Array(I.getArray()), ids = new Map(), par = [], id = new Uint32Array(n);
const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
for (let i = 0; i < n; i++) { const k = pos.subarray(i * 3, i * 3 + 3).join(); if (!ids.has(k)) { ids.set(k, par.length); par.push(par.length); } id[i] = ids.get(k); }
for (let f = 0; f < idx.length; f += 3) for (const j of [1, 2]) par[find(id[idx[f + j]])] = find(id[idx[f]]);
const vol = {}, va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
for (let f = 0; f < idx.length; f += 3) {
  va.fromArray(pos, idx[f] * 3); vb.fromArray(pos, idx[f + 1] * 3); vc.fromArray(pos, idx[f + 2] * 3);
  const r = find(id[idx[f]]); vol[r] = (vol[r] ?? 0) + va.dot(vb.cross(vc)) / 6;
}
let flipped = 0;
for (let f = 0; f < idx.length; f += 3) if (vol[find(id[idx[f]])] < 0) { [idx[f + 1], idx[f + 2]] = [idx[f + 2], idx[f + 1]]; flipped++; }
I.setArray(n < 65536 ? new Uint16Array(idx) : idx);
for (let i = 0; i < n; i++) if (vol[find(id[i])] < 0) N.setElement(i, N.getElement(i, []).map((v) => -v));
console.log('faces flipped', flipped);

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
geo.computeBoundingBox();
const size = geo.boundingBox.getSize(new THREE.Vector3()).length();
const bvh = new MeshBVH(geo);
const ray = new THREE.Ray(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3();
const dirs = Array.from({ length: RAYS }, (_, k) => { const r = Math.sqrt((k + .5) / RAYS), a = k * 2.399963; return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)); });
const shade = new Float32Array(n);
for (let i = 0; i < n; i++) {
  N.getElement(i, t); nrm.set(...t).normalize(); q.setFromUnitVectors(up, nrm);
  let open = 0;
  for (const d of dirs) {
    ray.direction.copy(d).applyQuaternion(q);
    ray.origin.fromArray(pos, i * 3).addScaledVector(nrm, size * 4e-4);
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
    open += hit ? Math.min(hit.distance / (size * 0.35), 1) ** 1.5 : 1; // far surfaces block less
  }
  shade[i] = open / RAYS;
}
const col = new Uint8Array(n * 4);
for (let i = 0; i < n; i++) { const v = Math.round(shade[i] * 255); col.set([v, v, v, 255], i * 4); }
prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setNormalized(true).setArray(col).setBuffer(doc.getRoot().listBuffers()[0]));
await io.write(out, doc);
const s = [...shade].sort((a, b) => a - b);
console.log('verts', n, 'bytes', fs.statSync(out).size, 'shade p5/p25/p50/p75', [.05, .25, .5, .75].map((f) => s[(n * f) | 0].toFixed(2)).join(' '));
