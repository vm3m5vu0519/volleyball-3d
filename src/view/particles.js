// 方塊粒子
import { TH, scene } from './renderer.js';
export let ptsM;

export const NP=400;

export function init_view_particles(){ptsM=new TH.InstancedMesh(new TH.BoxGeometry(.05,.05,.05),new TH.MeshBasicMaterial({color:'#fff'}),NP);ptsM.frustumCulled=false;{const c=new TH.Color('#fff');for(let i=0;i<NP;i++)ptsM.setColorAt(i,c);}scene.add(ptsM);
}
