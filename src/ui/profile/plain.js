// 技能的白話短句：卡面、換卡清單、說明欄第一行共用。照每一招的資料（data/skills/vocab.js）產生，不寫數字；精確的數字在說明欄的「詳細」（skDesc）
import { MOD, WHEN } from '../../data/skills/vocab.js';

// 三段程度：一點／更／很多
const g=(a,b)=>[a+b+'一點','更'.concat(b),a+b+'很多'],late=['對方慢一點才動','對方慢半拍','對方慢很多才動'],aim=g('','準'),W={
 spk:{spd:g('','快'),pow:g('','重'),aim,q:['打得好一點','打得更好','打得好很多'],floor:'不會打壞',late,spin:'會轉彎繞過攔網',drop:'過網就往下掉',smash:'會撞開攔網的手',heavy:'會把接球的人打飛',tool:'碰到手更容易出界',wild:'但落點會偏'},
 tip:{late,aim,floor:'不會打壞',fast:'很快就落地'},
 fake:{bite:['比較會騙到攔網','更會騙到攔網','幾乎都騙得到攔網']},
 rcv:{q:g('','穩'),floor:'不會接爛',flt:['比較不怕飄球','更不怕飄球','完全不怕飄球'],press:['比較不怕強力發球','更不怕強力發球','完全不怕強力發球'],ult:'擋得住發球大招',reach:g('搆得','遠'),safe:'不會被打飛',up:'傳得高，舉球不趕'},
 dig:{q:g('','穩'),floor:'不會接爛',safe:'不會被打飛',reach:g('搆得','遠'),calm:'不太會慢半拍',up:'彈得高，反擊不趕'},
 any:{q:g('','穩'),floor:'不會接爛',reach:g('搆得','遠'),safe:'不會被打飛',up:'彈得高，反擊不趕'},
 div:{range:g('搆得','遠'),floor:'救得起來',q:g('救得','穩'),getup:'馬上就能站起來'},
 set:{err:aim,quick:'一傳不好也能打快攻',boost:['攻手打得好一點','攻手打得更好','攻手打得好很多'],hs:g('攻手扣得','快'),hp:g('攻手扣得','重'),hl:late,guard:'不怕被干擾'},
 blk:{wide:g('擋得','寬'),high:g('擋得','高'),str:g('','硬'),keep:'不容易被打手出界',soft:'把球撐高給隊友接',solid:'不會被撞開',hush:'不怕對方的扣球技能'},
 srv:{spd:g('','快'),aim,floor:'不會發壞',press:['對方難接一點','對方更難接','對方很難接'],flt:g('','晃'),ult:'變成大招',bend:'過網會轉彎'},
 move:{run:g('跑','快'),jump:g('跳','高')},
 team:{sk:['全隊能量漲快一點','全隊能量漲更快','全隊能量漲快很多'],q:['隊友都打得好一點','隊友都打得更好','隊友都打得好很多']},
 info:{read:'看得出對方要打哪裡',set:'知道對方舉給誰',weak:'知道對方誰最不會接發球',lefty:'不會看錯左撇子',sk:'知道對方誰要放技能',hab:'知道對方愛打哪一區'},
 sync:{all:'一傳到位時，隊友全部一起進攻'}};
// 三段程度的寫法：「搆得遠一點／搆得更遠／搆得遠很多」
for(const e in W)for(const k in W[e]){const v=W[e][k];if(Array.isArray(v)&&v[1][0]==='更'&&v[0].length>v[1].length+1)v[1]=v[0].slice(0,v[0].length-3-(v[1].length-2)).concat(v[1]);}
// 代價（負的）
const NEG={wide:'手變窄',high:'手變低',run:'跑得慢',jump:'跳得低',aim:'落點會偏',err:'球會偏',spd:'比較慢',pow:'比較輕',q:'品質變差',floor:'品質變差',press:'比較好接',reach:'搆得比較近'};
const EVN={spk:'扣球',tip:'吊球',fake:'假裝起跳',rcv:'接發球',dig:'接扣球',any:'接球',div:'飛撲',set:'舉球',blk:'攔網',srv:'發球',move:'',team:'',info:'',sync:''};
function words(e,m,n){const L=Object.keys(m).filter(k=>MOD[e][k]).map(k=>({k,v:m[k],w:Math.abs((MOD[e][k].flag?1:m[k])*MOD[e][k].w)})).sort((a,b)=>b.w-a.w),bad=x=>x.v<0||x.k==='wild',ok=L.filter(x=>!bad(x)).slice(0,n),no=L.filter(bad).slice(0,1);
  const t=x=>{const p=(W[e]||{})[x.k];if(x.v<0)return NEG[x.k]||'變差';if(!p)return'更強';if(!Array.isArray(p))return p;const r=x.v/(MOD[e][x.k].max||1);return p[r<=.4?0:r<=.75?1:2];};
  const out=ok.map(t).concat(no.map(x=>(x.k!=='wild'&&ok.length?'但':'')+t(x))),oth=x=>/^(對方|攻手|一傳)/.test(x);   // 說別人的放後面：「發球更準、對方難接一點」；只有說別人的：「發球時對方更難接」
  const S=out.filter(x=>!oth(x)).concat(out.filter(oth));return(EVN[e]&&oth(S[0])?EVN[e]+'時':EVN[e]||'')+S.join('、');}
// 條件的短寫法（完整的在 vocab.js 的 COND）
const CD={behind:'落後時',behind3:'落後 3 分以上',ahead:'領先時',ahead3:'領先 3 分以上',tie:'平手時',late:'比賽後段',early:'剛開局',point:'有人到賽點時',lost1:'剛丟分後',won1:'剛得分後',run2:'我們連得分時',frun2:'對方連得分時',ours:'我方發球時',theirs:'對方發球時',long:'來回很多下後',myserve:'自己發球的這一分',
  first:'第一球是你接的',dove:'撲過球後',blocked:'攔網碰到球後',untouched:'還沒碰過球時',hot:'連續扣球得分後',cold:'上次扣球沒得分',stuffed:'上次被攔到',dugup:'上次扣球被接起',tipped:'上次是吊球',smashed:'上次是扣球',full:'能量滿一格時',empty:'能量快沒時',ran:'跑了很遠後',
  back:'後排起跳',tight:'貼近網子',app:'助跑夠長',stand:'沒有助跑',quick:'打快攻',fast:'打平快',high:'打高球',broken:'一傳不好時',clean:'一傳到位時',nb0:'面前沒人攔',nb1:'面前有人攔',nb2:'面前兩人攔',line:'打直線',cross:'打斜線',deep:'打後場',short:'打前場',edge:'打邊線',ovr:'對方直接打過來的球',same:'打跟上次同一區',other:'換一區打',
  js:'對方跳發',fl:'對方發飄球',hard:'來球很快',soft:'對方吊球',offblk:'球先碰到攔網',moving:'跑動中',still:'站定時',diving:'飛撲救球',deepD:'站在後場',frontD:'站在前場',ace:'對方王牌打來',
  jset:'跳起來舉',tomb:'舉給中間手',towing:'舉給兩邊攻手',diff:'換人舉',again:'連續舉同一人',toback:'舉到背後',tempo:'舉快球',bump:'低手舉球',tofoe:'對方先跳起來攔',
  solo:'一個人攔',duo:'兩個人攔',vsq:'對方打快攻',vsw:'對方從兩邊打',vst:'對方吊球',apex:'最高點碰到球',again2:'對上剛得分的人',kj:'跳發',kf:'跳飄',ks:'站飄、平飄',streak:'連續發球',fresh:'這一輪第一發'},
  CN={long:'來回還不多時',tempo:'舉高球',quick:'不是快攻',back:'前排起跳',ks:'跳發、跳飄',deepD:'不在後場時',early:'過了開局後',first:'第一球不是你接的',apex:'沒碰在最高點',vsq:'對方不打快攻',bump:'上手舉球'};
export const COND_SHORT=CD;
const cond=L=>(L||[]).map(c=>c[0]==='!'?CN[c.slice(1)]||'不是'+CD[c.slice(1)]:CD[c]).join('、');
const WS={me:'你',mates:'每位隊友',setter:'舉球員',hitter:'攻手',low:'最累的隊友',foe:'對手',foes:'每個對手',fset:'對方舉球員',fsrv:'對方發球的人',next:'下一個隊友'};
const wh=w=>({used:'做完後',win:'得分後',lose:'丟分後',ast:'隊友打下你舉的球後',dug:'被接起來後',blkd:'被攔到後'})[w]||WHEN[w].t.replace(/（.*?）/g,'').replace(/之後$/,'後');
function after(t){const who=t.to&&t.to!=='me'?WS[t.to]:'你',o=[];
  if(t.sk){const a=Math.abs(t.sk);o.push(who+(t.sk>0?'的能量漲':'的能量少')+(a<=15?'一點':a<=25?'一些':'很多'));}
  if(t.b)o.push((o.length?'':who)+'下一次'+words(t.b.on,t.b.m,1));
  return(t.w==='now'?'':wh(t.w)+'，')+o.join('，');}
const C={};
// 一張卡的一行效果，例：「落後時：扣球更快、更重」
export function plain(s){if(C[s.id])return C[s.id];const E=Object.keys(s.ev||{}),c=cond(s.if),th=(s.th||[])[0];let t='';
  if(E.length){t=E.slice(0,2).map(e=>words(e,s.ev[e],E.length>1?1:2)).join('，');
    if(s.stk)t=`每次${wh(s.stk.w).replace(/後$/,'')}，${t}`;}
  const n=E.reduce((n,e)=>n+Object.keys(s.ev[e]).length,0);
  if(th&&(!E.length||n<2&&!s.stk)){const a=(t?'；':'')+after(th);if(!t||[...(c+t+a)].length<=30)t+=a;}
  return C[s.id]=(c?c+'：':'')+t;}
