// 戰術小圖：從上往下看的半個球場，用箭頭粗細、落點、站位表示這個打法（2026-12-26，暫時版）。看圖就懂，不用讀字
//   進攻＝我方半場（網在上），箭頭越粗＝球給得越多；發球＝對方半場（網在下），橘圈＝瞄的地方；防守＝我方半場，三個人站哪裡
const TCO='#ff7a1a',TCW='#fff',TCB='#4fa3ff';
const tcCourt=net=>`<rect x="3" y="4" width="114" height="64" rx="4" fill="#b9693a"/><path d="M3 ${net?25:47}h114" stroke="${TCW}" stroke-opacity=".45" stroke-width="1.500"/><rect x="3" y="4" width="114" height="64" rx="4" fill="none" stroke="${TCW}" stroke-width="2"/><path d="M0 ${net?4:68}h120" stroke="${TCW}" stroke-width="5"/><path d="M0 ${net?4:68}h120" stroke="#1a2436" stroke-width="2" stroke-dasharray="2 4"/>`;
const tcMan=(x,y,c)=>`<circle cx="${x}" cy="${y}" r="5.500" fill="${c||TCB}" stroke="${TCW}" stroke-width="1.800"/>`;
const tcHit=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r||7}" fill="${TCO}" fill-opacity=".35" stroke="${TCO}" stroke-width="2.200"/><circle cx="${x}" cy="${y}" r="2.200" fill="${TCO}"/>`;
const tcArc=(x,w)=>`<path d="M74 56Q${(74+x)/2} 12 ${x} 26" fill="none" stroke="${w>4?TCO:TCW}" stroke-opacity="${w>2?1:.5}" stroke-width="${w}" stroke-linecap="round"/><circle cx="${x}" cy="26" r="${w>4?6.5:4.5}" fill="${w>4?TCO:TCW}" fill-opacity="${w>2?1:.6}"/>`;
const TC_PIC={
  off:{bal:[3.2,3.2,3.2],ace:[7,1.6,1.6],quick:[1.6,7,1.6],wide:[5.5,1.6,5.5]},
  srv:{bal:[[22,16],[60,54],[98,16]],hunt:[[90,30,12]],deep:[[18,13],[102,13]],short:[[30,55],[60,55],[90,55]],bomb:[[60,24,15]]},
  def:{bal:[[24,44],[60,56],[96,44]],deep:[[22,60],[60,62],[98,60]],up:[[60,24],[26,54],[94,54]]}};
export function tacPic(k,v){const D=TC_PIC[k]&&TC_PIC[k][v];if(!D)return'';let s=tcCourt(k!=='srv');
  if(k==='off')s+=[18,54,102].map((x,i)=>[x,D[i]]).sort((a,b)=>a[1]-b[1]).map(([x,w])=>tcArc(x,w)).join('')+tcMan(74,57);
  else if(k==='srv'){if(v==='hunt')s+=tcMan(30,30,'#8fa0ba')+tcMan(60,20,'#8fa0ba')+tcMan(90,30,'#8fa0ba')+`<path d="M90 12v10M90 38v10M72 30h10M98 30h10" stroke="${TCO}" stroke-width="2.500"/>`;if(v==='bomb')s+=`<path d="M60 68V34" stroke="${TCO}" stroke-width="8"/>`;s+=D.map(([x,y,r])=>tcHit(x,y,r)).join('');}
  else s+=D.map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="19" ry="8" fill="${TCB}" fill-opacity=".35"/>`).join('')+D.map(([x,y])=>tcMan(x,y,v==='up'&&y<30?TCO:'')).join('');
  return`<svg class="tacPic" viewBox="0 0 120 72" aria-hidden="true">${s}</svg>`;}
