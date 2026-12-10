// 大廳立繪清單（暫時版，2026-12-05；使用者看過說可以才算正式）。純資料。
// 加一位角色＝在這裡加一筆、放一張去背好的圖（tools/chara/cutout.py 產生）。圖載不到的角色不會出現。
//   id：跟 tools/chara/looks.mjs 的設定卡同一個代號　no：背號　pos：位置　color：強調色（名牌和背後色塊用）
//   quote：一句台詞（照設定卡的人設寫）　url：圖檔（外部檔，暫時分類 skins/_temp/art/）　w、h：圖的寬高（排版用）
//   ch：這張立繪是哪一位場上角色（data/characters.js 的 id）的；大招演出照發動的人找他的立繪
//   face：[臉中心的 x（佔圖寬）, 臉中心的 y（佔圖高）, 頭肩特寫的邊長（佔圖高）]，大招演出的特寫用
//   credit：怎麼來的、什麼授權（同一段也寫在 src/shell.html 主選單下方的授權說明）
export const LOBBY_ART=[
  {id:'haru',ch:'oh1',name:'晴',en:'HARU',no:5,pos:'主攻手',color:'#ff7a1a',quote:'最後一分？交給我，越關鍵我越想打。',
    url:'skins/_temp/art/haru.webp',w:617,h:1600,face:[.56,.105,.25],expr:{url:'skins/_temp/art/expr/haru.webp',box:[0.4485,0.0772,0.2431,0.0891],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  // 以下四位的主圖還沒定稿（暫時用目前最好的一張），大廳預設還是晴；先給大招演出用
  {id:'mio',ch:'s1',name:'澪',en:'MIO',no:2,pos:'舉球員',color:'#3aa0ff',quote:'先看完對面怎麼站，再決定球給誰。',
    url:'skins/_temp/art/mio.webp',w:577,h:1600,face:[.56,.11,.25],expr:{url:'skins/_temp/art/expr/mio.webp',box:[0.3928,0.0798,0.2860,0.0727],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'ran',ch:'mb3',name:'嵐',en:'RAN',no:11,pos:'攔中手',color:'#3fe0a8',quote:'網前這一步，我不會讓。',
    url:'skins/_temp/art/ran.webp',w:583,h:1600,face:[.47,.13,.25],expr:{url:'skins/_temp/art/expr/ran.webp',box:[0.3278,0.1101,0.2669,0.0710],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'momo',ch:'op3',name:'小桃',en:'MOMO',no:8,pos:'自由球員',color:'#ff5fb0',quote:'還沒落地！都還沒落地！',
    url:'skins/_temp/art/momo.webp',w:784,h:1600,face:[.52,.13,.28],expr:{url:'skins/_temp/art/expr/momo.webp',box:[0.4540,0.0880,0.2592,0.1013],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'jin',ch:'op2',name:'迅',en:'JIN',no:1,pos:'右攻手',color:'#ff3b3b',quote:'後排也是我的起跳點。',
    url:'skins/_temp/art/jin.webp',w:615,h:1600,face:[.5,.105,.25],expr:{url:'skins/_temp/art/expr/jin.webp',box:[0.4203,0.0663,0.2226,0.0722],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  // 2026-12-06：照現有角色補的七位（小圖、還沒放大，先給大招演出和主選單用）
  {id:'sora',ch:'oh2',name:'空',en:'SORA',no:9,pos:'左攻手',color:'#2f7dff',quote:'攔網再高，我也從上面打下去。',
    url:'skins/_temp/art/sora.webp',w:755,h:1216,face:[0.64,0.11,0.25],expr:{url:'skins/_temp/art/expr/sora.webp',box:[0.5684,0.0806,0.1722,0.0809],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'nagi',ch:'oh3',name:'凪',en:'NAGI',no:6,pos:'左攻手',color:'#a6e22e',quote:'爛球給我，我來處理。',
    url:'skins/_temp/art/nagi.webp',w:495,h:1216,face:[0.52,0.1,0.25],expr:{url:'skins/_temp/art/expr/nagi.webp',box:[0.4293,0.0694,0.2420,0.0746],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'hikari',ch:'mb2',name:'光',en:'HIKARI',no:10,pos:'快攻手',color:'#ffd23f',quote:'球還沒到，我已經在上面了！',
    url:'skins/_temp/art/hikari.webp',w:515,h:1216,face:[0.5,0.105,0.25],expr:{url:'skins/_temp/art/expr/hikari.webp',box:[0.4240,0.0867,0.2281,0.0762],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'akane',ch:'op1',name:'茜',en:'AKANE',no:4,pos:'右攻手',color:'#22c7b8',quote:'追得到的球，就不算好球。',
    url:'skins/_temp/art/akane.webp',w:632,h:1216,face:[0.57,0.13,0.25],expr:{url:'skins/_temp/art/expr/akane.webp',box:[0.4938,0.1084,0.1881,0.0802],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'yuki',ch:'s2',name:'雪',en:'YUKI',no:3,pos:'舉球員',color:'#9b6bff',quote:'你們以為我會舉給誰？',
    url:'skins/_temp/art/yuki.webp',w:515,h:1216,face:[0.48,0.09,0.25],expr:{url:'skins/_temp/art/expr/yuki.webp',box:[0.3323,0.0507,0.2414,0.0875],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'gaku',ch:'mb1',name:'岳',en:'GAKU',no:12,pos:'攔中手',color:'#8a5cff',quote:'……過不去的。',
    url:'skins/_temp/art/gaku.webp',w:514,h:1600,face:[0.50,0.09,0.2],expr:{url:'skins/_temp/art/expr/gaku.webp',box:[0.3971,0.0580,0.1977,0.0675],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  {id:'saku',ch:'s3',name:'朔',en:'SAKU',no:7,pos:'舉球員',color:'#ffcf33',quote:'下一球給誰，猜猜看。',
    url:'skins/_temp/art/saku.webp',w:779,h:1600,face:[0.50,0.094,0.23],expr:{url:'skins/_temp/art/expr/saku.webp',box:[0.3987,0.0727,0.1611,0.0683],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
];
export const artById=id=>LOBBY_ART.find(a=>a.id===id)||null;
export const artOfChar=ch=>LOBBY_ART.find(a=>a.ch===ch)||null;
// 頭像用：把立繪的臉部框當背景圖的樣式字串。r＝元素的高÷寬，k＝放大倍率（越大臉越大）
export const artFaceCss=(a,r=1,k=1)=>{const b=a.face[2]*a.h/k,l=a.face[0]*a.w-b/2,t=a.face[1]*a.h-b*r*.42;
  return `background-image:url(${a.url});background-size:${(a.w/b*100).toFixed(1)}% auto;background-position:${(l/(a.w-b)*100).toFixed(1)}% ${(t/(a.h-r*b)*100).toFixed(1)}%;background-repeat:no-repeat`;};
// Q 版小人的圖（暫時版）：跟立繪同一個資料夾底下的 chibi/<代號>.webp，透明底
export const chibiUrl=a=>a.url.replace('/art/','/art/chibi/');
// 主選單點角色時輪流說的話（暫時版，照各人的設定寫）
export const ART_LINES={
  haru:['欸，戳我幹嘛！要打球嗎？','今天手感超好，托給我！'],mio:['……有事嗎。戰術板在那邊。','你的習慣，我都記下來了。'],
  ran:['別鬧。……要對練的話可以。','風向不錯，適合跳發。'],momo:['嘿嘿，抓不到我！','地板是我的朋友！'],
  jin:['哼，想偷學我的扣球？','速度，才是正義。'],sora:['看我跳多高！','天空沒有天花板啦！'],
  nagi:['嗯？需要幫忙嗎。','慢慢來，球不會跑掉。……會跑掉。'],hikari:['快攻快攻快攻！','眨眼就結束囉！'],
  akane:['想跟我比腿力？','追得上再說吧。'],yuki:['呵，你在看哪裡？','下一球，猜不到的。'],
  gaku:['……嗯。','……牆在這裡。'],saku:['猜猜我要托給誰？','別急，好戲在後頭。'],
};
