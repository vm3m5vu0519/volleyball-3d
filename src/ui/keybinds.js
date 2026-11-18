// 按鍵設定介面
import { $ } from '../core/dom.js';
import { store } from '../core/storage.js';
import { INP } from '../input/devices.js';
import { ACTS, ACT_LABEL, KB, keyName } from '../input/keys.js';

export function renderKB(){const box=$('kbList');box.innerHTML='';
  ACTS.forEach(a=>{const l=document.createElement('span');l.textContent=ACT_LABEL[a];box.appendChild(l);
    [0,1].forEach(i=>{const b=document.createElement('button');const c=KB[a][i],w=INP.capture&&INP.capture.a===a&&INP.capture.i===i;
      b.className='kbtn'+(w?' wait':c?'':' empty');b.textContent=w?'請按鍵…':keyName(c);b.onclick=e=>{e.stopPropagation();INP.capture={a,i};renderKB();};box.appendChild(b);});});}
export function setBind(a,i,c){if(c)ACTS.forEach(x=>[0,1].forEach(j=>{if(KB[x][j]===c&&!(x===a&&j===i))KB[x][j]='';}));KB[a][i]=c;INP.capture=null;store('fb-keys2',KB);renderKB();}
