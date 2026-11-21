// 碰球貼合度量測：在瀏覽器裡跑比賽，每一格照主迴圈的順序擺姿勢（含頓點停格），在碰球那一格量「看得到的模型」
// 手掌／前臂表面到畫出來的球面的距離。空隙＝表面之間的距離（正＝沒碰到、負＝陷進去），單位公分。
// 另外量：碰球那一格手和身體「跳」了多少（補位有沒有一格瞬移）、球心進到身體圓柱的格數。
//   node tests/node/contact.mjs [情境…] [--steps N] [--shots] [--seq]
//   預設情境 ai_match ai6_match；加真人情境（human_oh、human_set、human6_oh…）會照固定的鍵盤腳本操作
//   --shots：每種碰球各拍 3 次（側面、正面），存到 out/contact/
//   --seq  ：每種碰球挑 2 次，拍碰球前 6 格到後 6 格的連續畫面（看有沒有瞬移、姿勢順不順）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { runScenario, SCENARIOS } from './trace.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'contact');
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; };
const flag = k => { const i = argv.indexOf(k); if (i < 0) return false; argv.splice(i, 1); return true; };
const STEPS = +opt('--steps') || 60 * 60 * 3, SHOTS = flag('--shots'), SEQ = flag('--seq');
const names = argv.length ? argv : ['ai_match', 'ai6_match'];

// 在頁面裡跑的量測（字串）。o＝{steps, shots, keys, seq:[{f,i,k}]}
const MEASURE = o => `(async()=>{const O=${JSON.stringify(o)};
  const V2=new THREE.Vector3(),V3=new THREE.Vector3();let BRV=BR*1.55;
  const rows=[],pend=[],through={n:0,list:[]},shots=[],shotN={};
  const pos=o=>o.getWorldPosition(new THREE.Vector3());
  const segD=(c,a,b)=>{const ab=V2.subVectors(b,a),t=Math.max(0,Math.min(1,V3.subVectors(c,a).dot(ab)/ab.lengthSq()));return V3.copy(a).addScaledVector(ab,t).distanceTo(c);};
  // 看得到的模型的骨頭（VRM／GLB）；沒有就用內建人偶
  const bones=R=>{const B=R.glb&&R.glb.B;if(B&&B.LeftHand&&B.RightHand)return{L:{f:B.LeftForeArm,h:B.LeftHand,m:B.LeftHandMiddle1},R:{f:B.RightForeArm,h:B.RightHand,m:B.RightHandMiddle1}};
    return{L:{f:R.arms[1].el,h:R.arms[1].hd},R:{f:R.arms[0].el,h:R.arms[0].hd}};};
  const shMid=R=>{const B=R.glb&&R.glb.B;return B&&B.LeftArm?pos(B.LeftArm).add(pos(B.RightArm)).multiplyScalar(.5):pos(R.arms[0].sh).add(pos(R.arms[1].sh)).multiplyScalar(.5);};
  const palm=s=>{const h=pos(s.h);if(s.m)return h.lerp(pos(s.m),.7);const f=pos(s.f);return h.add(h.clone().sub(f).normalize().multiplyScalar(.08));};
  const fore=(c,S)=>{let d=1e9;for(const s of [S.L,S.R])d=Math.min(d,segD(c,pos(s.f),pos(s.h)));return d;};
  const gap=(c,R,k)=>{const S=bones(R);
    if(k==='bump'||k==='dig'||k==='stun'||k==='blockArm')return fore(c,S)-BRV-.036;
    const a=palm(S.L).distanceTo(c),b=palm(S.R).distanceTo(c);
    if(k==='over')return Math.max(a,b)-BRV-.014;
    return Math.min(a,b)-BRV-.014;};
  // 拍照：特效（閃光、衝擊波、粒子）會把手和球蓋住，先藏起來；球照實際畫的大小
  const shoot=(p,c,tag,views)=>{const o=[cam.position.clone(),cam.quaternion.clone(),cam.fov];cam.fov=34;cam.updateProjectionMatrix();
    const hid=[],rg=new Set(rigs.map(r=>r.g));const walk=x=>{if(rg.has(x)||x===ballMesh)return;const m=x.material;if(x.visible&&(x.isSprite||x.isPoints||x.isLine||m&&!Array.isArray(m)&&(m.blending===THREE.AdditiveBlending||m.transparent&&m.depthWrite===false))){x.visible=false;hid.push(x);}x.children.forEach(walk);};walk(scene);
    const bs=ballMesh.scale.x,bp=ballMesh.position.clone(),b=WORLD.ball;ballMesh.scale.setScalar(BRV/BR);ballMesh.position.set(b.x,b.y,b.z);
    const i=WORLD.players.indexOf(p),g=rigs[i].g.position,mx=(c.x+g.x)/2,my=Math.max(.9,(c.y+g.y+1.1)/2),mz=(c.z+g.z)/2;
    for(const [nm,ox,oz] of views){cam.position.set(mx+ox*3.3,my+.35,mz+oz*3.3);cam.lookAt(mx,my,mz);cam.updateMatrixWorld(true);renderer.render(scene,cam);shots.push({name:tag+(nm?'_'+nm:''),url:renderer.domElement.toDataURL('image/jpeg',.86)});}
    hid.forEach(x=>x.visible=true);ballMesh.scale.setScalar(bs);ballMesh.position.copy(bp);cam.position.copy(o[0]);cam.quaternion.copy(o[1]);cam.fov=o[2];cam.updateProjectionMatrix();};
  const side=p=>[['side',Math.cos(p.yaw),-Math.sin(p.yaw)]],both=p=>[['side',Math.cos(p.yaw),-Math.sin(p.yaw)],['front',Math.sin(p.yaw)*.8+Math.cos(p.yaw)*.6,Math.cos(p.yaw)*.8-Math.sin(p.yaw)*.6]];
  const add=(p,c,k,zk)=>pend.push({p,c,k,zk,i:WORLD.players.indexOf(p),frames:[]});
  const oTouch=touch;touch=function(p,z){const b=WORLD.ball,c=new THREE.Vector3(b.x,b.y,b.z),n0=WORLD.SERIAL,st=p.stun;const r=oTouch.apply(this,arguments);
    if(WORLD.SERIAL!==n0)add(p,c,p.stun>st?'stun':p.pose==='spike'?'spike':z.k==='air'?'air':p.pose,z.k);return r;};
  const oServe=doServe;doServe=function(s){const b=WORLD.ball,c=new THREE.Vector3(b.x,b.y,b.z);const r=oServe.apply(this,arguments);add(s,c,'serve','srv');return r;};
  // 手、身體相對位置（看碰球那一格跳了多少）
  const prev=new Map(),track=()=>{WORLD.players.forEach((p,i)=>{const R=rigs[i];if(!R)return;const S=bones(R),g=R.g.position;const o=new THREE.Vector3(p.x,p.y,p.z);prev.set(p,{l:palm(S.L).sub(o),r:palm(S.R).sub(o),s:shMid(R).sub(o)});});};
  const keyEv=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));let ki=0;const K=O.keys||[];
  const seqAt=new Map();for(const s of O.seq||[])for(let d=-6;d<=6;d+=2){const a=seqAt.get(s.f+d)||[];a.push({...s,d});seqAt.set(s.f+d,a);}
  for(let f=0;f<O.steps;f++){
    while(ki<K.length&&K[ki][0]<=f){keyEv(K[ki][1],K[ki][2]);ki++;}
    // 跟 app/loop.js 一樣：頓點時不跑模擬、ALPHA=1，但畫面（姿勢）照跑
    if(PRES.hitstop>0){PRES.hitstop-=1/60;PRES.ALPHA=1;}else{snap();update(1/60);PRES.ALPHA=1;}
    __vt(1000/60);
    // 攔網碰球（不經過 touch）
    for(const p of WORLD.players)if(p.hit&&p.hit.t===WORLD.time&&(p.hit.k==='block'||p.hit.k==='blockArm')&&p.hitSeen!==p.hit){p.hitSeen=p.hit;add(p,new THREE.Vector3(p.hit.x,p.hit.y,p.hit.z),p.hit.k,'blk');}
    WORLD.players.forEach((p,i)=>rigs[i]&&poseRig(p,rigs[i],1/60));WORLD.players.forEach((p,i)=>rigs[i]&&rigs[i].g.updateMatrixWorld(true));
    if(PRES.ballPop>0)PRES.ballPop=Math.max(0,PRES.ballPop-7/60);BRV=BR*1.55*(1+.35*PRES.ballPop);   // 跟 render() 一樣：球碰到時放大一下
    for(const e of pend){const R=rigs[e.i];if(!R)continue;
      if(!e.frames.length){const S=bones(R),g=R.g.position,pv=prev.get(e.p),ct=R.ct||{w:0,warp:new THREE.Vector3()};
        e.ct={w:+ct.w.toFixed(2),mode:ct.mode,need:+(ct.need||0).toFixed(2),miss:+(ct.miss||0).toFixed(2),fw:+((e.c.x-e.p.x)*Math.sin(e.p.yaw)+(e.c.z-e.p.z)*Math.cos(e.p.yaw)).toFixed(2),lat:+((e.c.x-e.p.x)*Math.cos(e.p.yaw)-(e.c.z-e.p.z)*Math.sin(e.p.yaw)).toFixed(2),human:!!e.p.human};
        if(pv){const o=new THREE.Vector3(e.p.x,e.p.y,e.p.z);e.handJump=+(Math.max(palm(S.L).sub(o).distanceTo(pv.l),palm(S.R).sub(o).distanceTo(pv.r))*100).toFixed(1);e.bodyJump=+(shMid(R).sub(o).distanceTo(pv.s)*100).toFixed(1);}
        if(O.shots&&(shotN[e.k]=(shotN[e.k]||0)+1)<=3)shoot(e.p,e.c,e.k+shotN[e.k],both(e.p));}
      e.frames.push(+(gap(e.c,R,e.k)*100).toFixed(1));}
    for(let j=pend.length-1;j>=0;j--){const e=pend[j];if(e.frames.length>=1&&PRES.hitstop<=0){rows.push({ct:e.ct,k:e.k,zk:e.zk,i:e.i,name:e.p.name,first:e.frames[0],worst:Math.max(...e.frames.map(Math.abs)),n:e.frames.length,f,f0:f-e.frames.length+1,
      handJump:e.handJump,bodyJump:e.bodyJump,h:+(e.c.y-e.p.y).toFixed(2)});pend.splice(j,1);}}
    if(seqAt.has(f))for(const s of seqAt.get(f)){const p=WORLD.players[s.i],b=WORLD.ball;shoot(p,new THREE.Vector3(b.x,b.y,b.z),'seq_'+s.k+'_'+s.f+'_'+String(s.d+6).padStart(2,'0'),side(p));}
    track();
    // 球心進到身體圓柱（半徑 0.2、腳到頭頂）的格數：剛碰過球的人、正在等球的舉球員不算
    if(WORLD.state==='play'){const b=WORLD.ball;for(const p of WORLD.players){const d=Math.hypot(b.x-p.x,b.z-p.z);if(d<.2&&b.y>p.y+.1&&b.y<p.y+1.6&&!(b.lastP===p&&b.cool>0)&&!(b.lastTeam===p.team&&b.setter===p)){through.n++;if(through.list.length<12)through.list.push({f,name:p.name,y:+(b.y-p.y).toFixed(2),own:b.lastTeam===p.team,atk:!!b.atk});break;}}}
    if(WORLD.state==='over')break;
  }
  touch=oTouch;doServe=oServe;
  return JSON.stringify({rows,through,shots});})()`;

const srv = await serve([ROOT]);
const url = `http://127.0.0.1:${srv.port}/test.html`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
fs.mkdirSync(OUT, { recursive: true });
const save = (n, shots) => { for (const s of shots) fs.writeFileSync(path.join(OUT, n + '_' + s.name + '.jpg'), Buffer.from(s.url.split(',')[1], 'base64')); };
const all = [];
for (const n of names) {
  const keys = (SCENARIOS[n].keys || []).filter(k => k[0] < STEPS);
  const run = async seq => { const r = await runScenario(browser, url, n, { steps: 1, after: MEASURE({ steps: STEPS, shots: SHOTS && !seq, keys, seq }) }); if (r.fatal || typeof r.extra !== 'string' || r.extra[0] !== '{') { console.log(n, r.fatal || r.extra, r.errs); return null; } if (r.errs.length) console.log('  頁面錯誤', [...new Set(r.errs)].slice(0, 3)); return JSON.parse(r.extra); };
  const R = await run(null); if (!R) continue;
  const { rows, through, shots } = R; all.push(...rows.map(r => ({ ...r, sc: n }))); save(n, shots);
  console.log(`\n== ${n}：碰球 ${rows.length} 次，球心進到身體圓柱 ${through.n} 格`);
  for (const t of through.list.slice(0, 6)) console.log('  進到身體', JSON.stringify(t));
  report(rows);
  if (SEQ) { // 第二次跑（同樣的種子＝同樣的比賽），在挑好的碰球前後連拍
    const pick = []; const seen = {}; for (const r of rows) { if (r.f0 < 10) continue; seen[r.k] = (seen[r.k] || 0) + 1; if (seen[r.k] === 2 || seen[r.k] === 5) pick.push({ f: r.f0, i: r.i, k: r.k }); }
    const R2 = await run(pick); if (R2) { save(n, R2.shots); console.log('  連拍', pick.length, '次碰球 →', R2.shots.length, '張', R2.rows.length === rows.length ? '' : '（注意：第二次跑的碰球次數不同，連拍可能沒對到）'); }
  }
}
if (names.length > 1) { console.log('\n== 全部'); report(all); }
{ const bad = all.filter(r => Math.abs(r.first) > 3 || r.worst > 3).sort((a, b) => b.worst - a.worst).slice(0, 12); for (const r of bad) console.log('  離群', r.sc, r.k, r.name, '空隙', r.first, '停格最差', r.worst, '球高', r.h, JSON.stringify(r.ct)); }
fs.writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify(all, null, 1));
await browser.close(); await srv.close();

function report(rows) {
  const by = {};
  for (const r of rows) (by[r.k] = by[r.k] || []).push(r);
  const q = (a, p) => { a = a.filter(x => x !== undefined); return a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN; };
  for (const [k, a] of Object.entries(by)) {
    const f = a.map(r => r.first), w = a.map(r => r.worst), ok = f.filter(x => Math.abs(x) <= 3).length;
    console.log(`  ${k.padEnd(8)} n=${String(a.length).padStart(4)}  空隙 中位 ${q(f, .5)}  p10 ${q(f, .1)}  p90 ${q(f, .9)}  停格最差 p90 ${q(w, .9)}  ≤3cm ${(ok / a.length * 100).toFixed(0)}%　碰球那格：手跳 中位 ${q(a.map(r => r.handJump), .5)} p90 ${q(a.map(r => r.handJump), .9)}、身體跳 中位 ${q(a.map(r => r.bodyJump), .5)} p90 ${q(a.map(r => r.bodyJump), .9)} 公分`);
  }
}
