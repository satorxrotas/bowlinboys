// weld by position -> crease-aware, area*angle weighted normals -> weld again. variants: with uv+normal map, or bare
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {weld,prune,dedup,reorder,quantize} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import fs from 'fs';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const [,,src,out,creaseDeg,keepUV]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src);const r=d.getRoot();const p=r.listMeshes()[0].listPrimitives()[0];
const P=p.getAttribute('POSITION').getArray(),I=p.getIndices().getArray(),nT=I.length/3;
const map=new Map(),id=new Uint32Array(P.length/3);
for(let i=0;i<id.length;i++){const k=P[3*i]+','+P[3*i+1]+','+P[3*i+2];if(!map.has(k))map.set(k,map.size);id[i]=map.get(k)}
const fn=new Float64Array(nT*3),ang=new Float64Array(nT*3),area=new Float64Array(nT);const inc=Array.from({length:map.size},()=>[]);
for(let t=0;t<nT;t++){const v=[0,1,2].map(c=>[0,1,2].map(k=>P[3*I[3*t+c]+k]));
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a);
 const a=sub(v[1],v[0]),b=sub(v[2],v[0]);const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=len(c);area[t]=l;
 for(let k=0;k<3;k++){fn[3*t+k]=l?c[k]/l:0;const e=sub(v[(k+1)%3],v[k]),f=sub(v[(k+2)%3],v[k]);ang[3*t+k]=Math.acos(Math.max(-1,Math.min(1,dot(e,f)/((len(e)*len(f))||1))));inc[id[I[3*t+k]]].push(3*t+k)}}
const cos=Math.cos(creaseDeg*Math.PI/180);const UV=p.getAttribute('TEXCOORD_0').getArray();
const oP=new Float32Array(nT*9),oN=new Float32Array(nT*9),oU=new Float32Array(nT*6);
for(let t=0;t<nT;t++)for(let c=0;c<3;c++){const q=3*t+c;let n=[0,0,0];
 for(const s of inc[id[I[q]]]){const u=(s/3)|0;const dt=fn[3*t]*fn[3*u]+fn[3*t+1]*fn[3*u+1]+fn[3*t+2]*fn[3*u+2];if(u===t||dt>cos){const w=ang[s]*area[u];for(let k=0;k<3;k++)n[k]+=fn[3*u+k]*w}}
 const l=Math.hypot(...n)||1;for(let k=0;k<3;k++){oP[3*q+k]=P[3*I[q]+k];oN[3*q+k]=Math.round(n[k]/l*8192)/8192}oU[2*q]=UV[2*I[q]];oU[2*q+1]=UV[2*I[q]+1]}
const idx=new Uint32Array(nT*3).map((_,i)=>i);
p.getAttribute('POSITION').setArray(oP);p.getAttribute('NORMAL').setArray(oN);p.getIndices().setArray(idx);
const m=p.getMaterial();m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setBaseColorFactor([1,1,1,1]).setMetallicFactor(1).setRoughnessFactor(.05);
if(keepUV==='1')p.getAttribute('TEXCOORD_0').setArray(oU);else{p.setAttribute('TEXCOORD_0',null);m.setNormalTexture(null)}
await d.transform(weld(),dedup(),prune({keepAttributes:true}),reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:16,quantizeNormal:12,quantizeTexcoord:14}));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(out,d);console.log(out,'verts',p.getAttribute('POSITION').getCount(),'tris',p.getIndices().getCount()/3,'KB',(fs.statSync(out).size/1024)|0);
