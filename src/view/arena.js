// 場館幾何工具
import { TH } from './renderer.js';

export function mergeGeos(list){let n=0;list.forEach(g=>{n+=(g.index?g.index.count:g.attributes.position.count);});const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
  list.forEach(g0=>{const g=g0.index?g0.toNonIndexed():g0,P=g.attributes.position.array,N=g.attributes.normal.array;pos.set(P,o);nor.set(N,o);o+=P.length;});
  const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.BufferAttribute(pos,3));geo.setAttribute('normal',new TH.BufferAttribute(nor,3));return geo;}
