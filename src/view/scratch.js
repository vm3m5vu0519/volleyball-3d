// 共用的暫存 THREE 物件
import { TH } from './renderer.js';
export let dummy, tmpC, ray;

export function init_view_scratch(){
dummy=new TH.Object3D();tmpC=new TH.Color();ray=new TH.Raycaster();
}
