// 得分的那一句話：為什麼、是誰（2026-12-26 新手試玩：只寫「紅隊得分！」看不出原因）。
// 事實由 sim/rules/pointFacts.js 記在訊息上，這裡照「我是哪一隊、我是誰」寫成句子：自己＝你，隊友＝名字，對面＝對手。
import { WORLD } from '../sim/world.js';

// 犯規：接在「我們／對手」後面
const FOUL={連擊犯規:'有人連續碰了兩次球',四次擊球:'碰了四次球，最多只能三次',攻擊發球犯規:'直接把發過來的球打回去',後排攻擊犯規:'站後排的人跑到前面扣球',
  發球打到隊友:'發球打到自己人',後排球員攔網犯規:'站後排的人去攔網','攔網觸網！':'攔網時碰到網子',從標竿外過網:'把球打到網子旁邊的標竿外面'};
// 回傳 {tx：原因, res：我們得分／對手得分, win}
export function pointLine(F,me,human){const win=F.w===me,L=1-F.w,S=win?'對手':'我們',hid=human?human.id:-2;
  const who=id=>{const p=WORLD.players.find(x=>x.id===id);return!p?'':p===human?'你':p.team===me?p.ch.name:'對手';};
  const act=F.k==='srv'?'發球':F.k==='atk'?(F.tip?'吊球':'扣球'):F.k==='blk'?'攔網':'',by=who(F.by)||S,pa=F.pk==='ace'?'發球':'扣球',first=F.tch===1&&F.pt===F.w&&F.k==='oth';   // first：對方扣（發）過來，第一下就沒接好
  let tx='';
  if(F.why==='掛網！')tx=F.k==='blk'?`${by}攔到球，但球掉在自己這邊`:act?`${by}${act}掛網`:`${by}把球打到網子上`;
  else if(F.why==='出界！')tx=F.k==='blk'?win?`${who(F.ba)||'我們'}扣球打到對手的手，飛出界`:'對手扣球打到我們的手，飛出界':first?(win?`${who(F.pp)||'我們'}${pa}，對手接飛出界`:`對手${pa}，${by}接飛出界`):act?`${by}${act}出界`:F.bt===null?'球出界':`${by}把球打出界`;
  else if(FOUL[F.why])tx=S+FOUL[F.why];
  else if(/站位重疊/.test(F.why))tx=S+'發球時站錯位置';
  else if(F.why)tx=F.why;
  else if(F.bt===F.w)tx=win?(act?`${by}${act}得分`:'球落在對手場內'):F.k==='blk'?'我們的球被攔下來，落在我們場內':F.near===hid?`${act?`對手${act}`:'球'}落在你旁邊，沒接到`:`${act?`對手${act}`:'球'}落在我們場內`;
  else if(F.hit!==undefined&&!win)tx=F.hit===hid?(F.hj?'球舉給你，你跳了但沒打到':'球舉給你，你沒有跳'):`球舉給${who(F.hit)}，沒有打到`;
  else if(F.k==='blk')tx=win?`${who(F.ba)||'我們'}扣球穿過對手的攔網得分`:'對手扣球穿過我們的攔網';
  else if(first)tx=win?`${who(F.pp)||'我們'}${pa}，對手沒接好`:`對手${pa}，${by}沒接好`;
  else tx=win?'對手沒有把球打過來':'我們沒有把球打過網';
  return{tx,res:win?'我們得分':'對手得分',win};}
