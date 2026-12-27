// 每個人的動作風格（2026-12-27 使用者：「我希望每個人的每個動作都稍微不一樣，男生扣球跟女生扣球本來就不一樣」）。純資料，只影響畫面。
//   動作片段是大家共用的，這裡寫「這個人做同一個動作時，跟片段差多少」；怎麼算進姿勢在 view/character/moveStyle.js。
//   一個人的風格＝性別底子（MV_SEX）＋體型（MV_BUILD，照 characters.js 的 type）＋個性（MV_WHO）；對手王牌（MV_ACE）用名字找。
//
// 寫法：{動作:{階段:{欄位:數字}}}。角度是度；長度是片段的像素（408＝1 公尺，10＝2.5 公分）
//   P 胸往前折　S 往不打球那一側倒　T 打球那一側的肩膀往後打開（負的＝往前轉過去）　HP 骨盆前傾　HT 骨盆往打球那一側轉開
//   N 低頭（負的＝抬頭）　NR 歪頭（正的＝往不打球那一側）　D 重心壓低　HZ 骨盆往前送　W 兩腳各往外站多開　ST 前後腳錯開　TO 腳尖外八　KO 膝蓋往外
//   LU、LB 空中兩腳往上收、往後勾　LS 空中兩腳前後分開
//   a 打球的手、f 另一隻手、b 兩隻手一起：[往外, 往上, 往前]　ea、ef、eb 手肘朝哪邊多一點：[往外, 往上, 往前]（1＝一整個方向，不是像素）
//   cu 手指多彎、fa 手指多張開、wr 打球的手腕往掌心折（碰球那一刻手的位置一定照球，不受這裡影響）
// 動作和階段：
//   stand 站著等球、ready 備戰、walk 走、run 跑：只有一組（寫在 all）
//   spike 扣球（跳發也用這組）：appr 助跑、load 蹬地前手往後擺、cock 弓拉滿、whip 揮到一半、foll 收手、fall 收完手往下掉、tip 吊球之後、land 著地
//   serve 站著發球：cock、foll；set 托球：wait 等球、foll 推出去之後；bump 低手：wait、foll；block 攔網：load、reach 手伸上去、fall 收手下來
//   jump 其他的跳：all；dive 撲救：all；cheer 得分、lose 失分：all

export const MV_CLIPS={spike:['spike','spike1','spike2'],set:['set','set1','set2'],bump:['bump','bump1'],lose:['lose0','lose1','lose2']};

// 性別底子。男生：肩膀和胸打得開、手肘高、收手甩到身體側邊、腳站得寬、跑步晃肩膀；女生：背弓明顯、手走的弧線圓、軀幹側傾和手腕多、跑步擺髖、手肘收得近
export const MV_SEX={
  m:{loco:{sh:.45,hi:-.4,ar:.12},
    stand:{all:{W:10,TO:4,b:[14,0,-4],eb:[.35,0,0],cu:.12,P:1}},ready:{all:{W:14,KO:.1,P:2,b:[16,-4,0],eb:[.35,.1,0]}},
    walk:{all:{W:5,b:[12,0,0],eb:[.3,0,0]}},run:{all:{W:5,b:[13,-2,0],eb:[.4,.05,0],P:1.5,cu:.2}},
    spike:{appr:{P:2,b:[10,0,-8]},load:{P:4,D:6,b:[14,6,-18]},cock:{T:8,HT:6,P:1,a:[8,10,-16],f:[10,8,4],ea:[.1,.5,-.35]},whip:{T:2,ea:[.1,.35,0]},foll:{P:7,T:-5,HT:-6,a:[34,-24,-28],f:[8,-6,-10]},fall:{P:5,T:-9,HT:-4,a:[-66,-6,-14],f:[22,10,-46],ef:[.35,0,-.2],cu:.15},tip:{P:-2,a:[6,4,6]},land:{P:3,W:6,D:5,b:[14,0,0]}},
    serve:{cock:{T:7,HT:4,a:[6,8,-14],ea:[.1,.4,-.3]},foll:{P:5,T:-4,a:[26,-20,-22]}},
    set:{wait:{W:0,eb:[.25,.1,0],P:1},foll:{b:[6,2,2]}},bump:{wait:{P:2,D:4},foll:{P:1}},
    block:{load:{D:5,b:[12,4,0]},reach:{b:[12,0,2],eb:[.2,0,0],fa:.12,P:2},fall:{b:[14,-6,6],P:3}},
    jump:{all:{b:[12,0,0]}},dive:{all:{LS:6}},cheer:{all:{b:[12,0,0],cu:.35,P:-2}},lose:{all:{W:4,b:[6,0,0]}}},
  f:{loco:{sh:-.2,hi:.7,ar:-.04},
    stand:{all:{W:-4,TO:-2,b:[-4,2,2],cu:-.05}},ready:{all:{W:-3,b:[-5,5,3]}},
    walk:{all:{W:-3,b:[-3,2,0],eb:[-.1,0,0]}},run:{all:{W:-3,b:[-6,6,3],eb:[-.2,-.05,0],cu:-.08}},
    spike:{appr:{b:[4,4,-4]},load:{P:1,b:[6,6,-8]},cock:{P:-6,HZ:6,S:4,a:[10,-4,-2],f:[-2,6,0],ea:[.15,-.2,0]},whip:{S:4,P:-2,a:[16,2,-4]},foll:{S:4,P:-1,a:[-10,6,8],wr:12},fall:{P:3,S:5,T:-7,HT:4,a:[-34,8,-4],f:[24,34,-30],ef:[.25,-.1,-.2],wr:10},tip:{S:3,wr:8,a:[0,6,4]},land:{W:-2,b:[4,4,0]}},
    serve:{cock:{P:-4,S:3,HZ:4,a:[8,-2,0]},foll:{S:3,a:[-8,4,6],wr:10}},
    set:{wait:{eb:[-.1,-.1,0]},foll:{b:[-3,5,0],P:-1.5}},bump:{wait:{HZ:-3},foll:{}},
    block:{load:{b:[-3,0,0]},reach:{b:[-3,2,0],LB:5},fall:{b:[4,4,0]}},
    jump:{all:{}},dive:{all:{LU:6}},cheer:{all:{b:[-4,6,0],LB:5}},lose:{all:{W:-3}}}};

// 體型：重的比較沉、動作大；輕的手腳快收。數字比性別、個性小
const HEAVY={loco:{bo:-.15,li:-.08,ar:.06},fs:.92,al:{am:.8,tp:.88},stand:{all:{D:4,W:4}},ready:{all:{D:4,W:3}},run:{all:{D:4,P:1}},spike:{load:{D:7,P:2,b:[2,4,-10]},cock:{T:3,a:[2,2,-6]},foll:{P:4,a:[6,-8,-6]},land:{D:8,P:3}},serve:{foll:{P:2}},block:{load:{D:6}},bump:{wait:{D:4}}};
const LIGHT={loco:{bo:.18,li:.14,ar:-.03},fs:1.1,al:{am:1.15,tp:1.15},stand:{all:{D:-2,W:-2}},ready:{all:{D:-4,W:-2}},run:{all:{P:2,b:[-2,5,2]}},spike:{load:{D:-3},cock:{a:[-3,-4,6],LU:8},foll:{P:-3,a:[-4,10,6]},land:{D:-4}},block:{reach:{LU:6},fall:{b:[-4,-6,-4]}},bump:{wait:{D:-4}}};
export const MV_BUILD={'重砲型':HEAVY,'高牆型':HEAVY,'力量型':HEAVY,'速攻型':LIGHT,'速度型':LIGHT,'快攻型':LIGHT,'高點型':LIGHT};

// 個性：十二位角色。sex 性別；form 固定用第幾個現成的片段；loco 走跑［sh 肩膀擺幅、hi 髖擺幅、bo 上下彈、li 抬腳、ar 擺臂］的增減幾成；
//   lose 2 是兩手抱頭：動作只做一半手會停在胸前，看起來怪，所以用它的人 sad.amp 要 .9 以上
//   al 等球時身體晃多大（am）、多快（tp），1＝照舊；fs 碰完球收手的快慢；joy、sad＝得分、失分時 amp 動作做幾成、dl＝晚幾秒才反應、kind 做哪一種（見 view/character/moveStyle.js 的 mvEmo；寫兩個＝平常做第一種，偶爾做第二種）
export const MV_WHO={
  // 晴：王牌，大開大合，愛笑，慶祝最用力
  oh1:{sex:'f',form:{spike:0,set:0,bump:0,lose:1},loco:{sh:.35,ar:.2,bo:.1},al:{am:1.25,tp:1.05},joy:{amp:1,dl:0,kind:[0,1]},sad:{amp:.85,dl:.1,kind:[2]},
    stand:{all:{W:7,P:-3,b:[10,2,0],N:-3}},ready:{all:{W:6,b:[12,0,4],P:-2}},walk:{all:{b:[6,0,0]}},run:{all:{P:2,b:[8,2,2]}},
    spike:{appr:{b:[14,4,-14]},load:{P:4,b:[18,14,-24]},cock:{T:9,P:-5,S:2,a:[16,2,-14],f:[14,16,2],ea:[.1,.2,-.2],LS:16},whip:{T:3},foll:{P:6,S:2,a:[18,-14,-14],f:[16,0,-8]},land:{W:8,b:[14,4,0]}},
    serve:{cock:{T:7,P:-4,f:[8,14,4]},foll:{P:5,a:[16,-10,-8]}},set:{wait:{eb:[.25,.1,0],W:4},foll:{b:[14,6,4]}},bump:{wait:{W:0,P:2},foll:{P:-3}},
    block:{load:{b:[10,0,-6]},reach:{b:[12,2,4],fa:.2},fall:{b:[18,0,0]}},jump:{all:{b:[14,8,0],LS:10}},dive:{all:{LS:14,N:-6}},cheer:{all:{b:[18,14,0],P:-6,N:-8}}},
  // 空：滯空型，腿收得高、起跳前後都往上拉，人很輕
  oh2:{sex:'f',form:{spike:2,set:1,bump:1,lose:2},loco:{bo:.25,li:.2,sh:-.1},al:{am:1.1,tp:.95},joy:{amp:.95,dl:.05,kind:[2,0]},sad:{amp:.96,dl:.15,kind:[1,0]},
    stand:{all:{W:-3,N:-6,P:-2,D:-3,b:[4,0,-6]}},ready:{all:{D:-10,N:-4,P:-3}},walk:{all:{N:-3}},run:{all:{P:-3,N:-3,b:[4,8,0]}},
    spike:{appr:{P:-2},load:{P:-2,b:[4,14,-6]},cock:{LU:58,LB:34,P:-5,a:[4,10,-6],f:[6,22,8],N:-4},whip:{LU:30,LB:16},foll:{LU:10,P:-5,a:[4,14,8]},land:{D:-6,P:-3}},
    serve:{cock:{f:[0,20,6],P:-3},foll:{P:-3}},set:{wait:{b:[0,8,-2],P:-2},foll:{b:[2,12,0],P:-4,N:-6}},bump:{wait:{D:-8,P:-3},foll:{b:[0,12,2]}},
    block:{load:{D:-4},reach:{LU:40,LB:26,b:[-4,4,0]},fall:{LU:14,b:[10,16,0]}},jump:{all:{LU:40,LB:24,b:[6,14,0]}},dive:{all:{LU:20,N:-4}},cheer:{all:{LU:20,b:[4,16,0],N:-10}}},
  // 凪：全能、省力，動作小、不多擺，慶祝只是舉一下手
  oh3:{sex:'f',form:{spike:1,set:2,bump:0,lose:0},loco:{sh:-.35,ar:-.24,hi:-.3,bo:-.25,li:-.12},al:{am:.5,tp:.75},fs:1.05,joy:{amp:.55,dl:.2,kind:[3]},sad:{amp:.4,dl:.25,kind:[1]},
    stand:{all:{W:-4,b:[-8,6,6],P:2}},ready:{all:{b:[-12,10,4],W:-5,D:-3}},walk:{all:{b:[-6,4,0]}},run:{all:{b:[-10,2,-2],P:-2}},
    spike:{appr:{b:[-10,-4,14]},load:{P:-3,b:[-10,-10,22]},cock:{T:-9,P:4,S:-3,a:[-10,-6,14],f:[-12,-16,4],LS:-12},whip:{T:-2},foll:{P:-7,S:-3,a:[-10,14,12],f:[-10,0,4]},land:{D:-5,b:[-8,0,0]}},
    serve:{cock:{T:-6,a:[-4,-4,10],f:[-4,-10,0]},foll:{P:-3,a:[-10,8,8]}},set:{wait:{b:[-2,-8,4],eb:[-.25,0,0]},foll:{b:[-8,-16,4],fa:-.1}},bump:{wait:{W:-4,P:-3},foll:{b:[0,-22,-2]}},
    block:{load:{b:[-8,0,6]},reach:{b:[-7,-4,0],fa:-.1},fall:{b:[-10,-10,4]}},jump:{all:{b:[-10,-6,0]}},dive:{all:{LS:-8}},cheer:{all:{b:[-10,-10,0],N:4}}},
  // 岳：高牆，幾乎不晃，站得直、手一直擺在胸口高度
  mb1:{sex:'m',form:{spike:0,set:0,bump:1,lose:0},loco:{sh:-.15,bo:-.3,li:-.2,ar:-.18},al:{am:.22,tp:.6},joy:{amp:.42,dl:.3,kind:[4]},sad:{amp:.35,dl:.35,kind:[2,1]},
    stand:{all:{W:8,P:-4,N:4,D:-2,b:[4,-4,-4]}},ready:{all:{W:6,D:-14,P:-7,b:[8,54,16],eb:[.3,-.2,0]}},walk:{all:{P:-3,b:[6,-6,0]}},run:{all:{P:-6,b:[6,-6,0]}},
    spike:{appr:{P:-3,b:[0,-4,8]},load:{P:-5,b:[0,-6,14]},cock:{T:-4,P:3,a:[6,8,2],f:[6,-10,6],ea:[.1,.2,0]},foll:{P:-3,S:-4,a:[8,-6,0]},land:{D:6,W:6}},
    serve:{cock:{T:-5,P:2},foll:{P:-3}},set:{wait:{P:-3,eb:[.2,0,0]},foll:{b:[4,-10,4]}},bump:{wait:{W:4,D:-6,P:-4},foll:{b:[0,-10,0]}},
    block:{load:{D:4,b:[8,20,8]},reach:{b:[26,8,8],fa:.32,P:4,eb:[.15,0,0],N:5},fall:{b:[20,24,14]}},jump:{all:{b:[10,20,6]}},dive:{all:{P:-3}},cheer:{all:{b:[8,-20,0],N:6}}},
  // 光：速攻，一直在彈，手腳都收得快
  mb2:{sex:'f',form:{spike:1,set:1,bump:1,lose:2},loco:{bo:.45,li:.35,ar:.1,sh:.1},al:{am:1.75,tp:1.45},fs:1.1,joy:{amp:1,dl:0,kind:[0,2]},sad:{amp:.9,dl:.05,kind:[3,0]},
    stand:{all:{W:-6,D:4,P:3,b:[-4,16,14],eb:[.1,0,0]}},ready:{all:{D:-8,b:[0,22,8],W:-4,P:-2}},walk:{all:{b:[-2,12,6]}},run:{all:{P:3,b:[-2,12,6]}},
    spike:{appr:{b:[2,10,0]},load:{D:-6,b:[2,10,4]},cock:{T:-4,a:[-8,-8,16],f:[-4,10,8],LU:30,LB:30,ea:[.2,.1,.1]},whip:{LU:16,LB:16},foll:{P:-6,a:[-10,20,14],f:[4,14,4],wr:12},land:{D:-8}},
    serve:{cock:{a:[-6,-4,8],P:2},foll:{a:[-6,14,8],wr:8}},set:{wait:{D:-4,b:[0,4,2]},foll:{b:[4,10,0],LB:0}},bump:{wait:{W:-2,D:-6,P:3},foll:{b:[0,-4,8]}},
    block:{load:{D:-8,b:[-2,16,4]},reach:{b:[-6,2,4],LU:24,LB:30},fall:{b:[-4,14,2]}},jump:{all:{LU:26,LB:26,b:[0,16,4]}},dive:{all:{LU:14}},cheer:{all:{b:[4,20,6],LB:14,P:-3}}},
  // 嵐：重心低、膝蓋彎，手在身前隨時要出手
  mb3:{sex:'f',form:{spike:2,set:2,bump:0,lose:1},loco:{bo:-.2,sh:.2,li:-.1,hi:.1},al:{am:.85,tp:.9},joy:{amp:.7,dl:.15,kind:[4,1]},sad:{amp:.9,dl:.1,kind:[3]},
    stand:{all:{W:10,D:16,P:4,b:[8,8,8],KO:.1}},ready:{all:{D:20,W:14,P:3,b:[12,-8,8],KO:.15}},walk:{all:{D:8,P:3}},run:{all:{D:14,P:5,b:[6,-6,0]}},
    spike:{appr:{D:10,P:3},load:{D:14,P:5,b:[8,2,-12]},cock:{T:6,S:5,a:[12,-6,-8],f:[10,-6,0],ea:[.1,-.1,-.1]},whip:{S:4},foll:{P:5,T:-4,S:4,a:[14,-16,-10]},land:{D:14,W:10}},
    serve:{cock:{T:4,D:8,S:3},foll:{D:6,a:[8,-8,0]}},set:{wait:{D:12,W:6},foll:{D:8,b:[6,-6,6]}},bump:{wait:{D:14,W:8,P:3},foll:{D:10,b:[0,-12,8]}},
    block:{load:{D:16,b:[14,-6,-4]},reach:{b:[10,2,12],P:5,fa:.15},fall:{b:[12,-4,14],P:4}},jump:{all:{P:3,b:[8,0,4]}},dive:{all:{P:-2,LS:8}},cheer:{all:{D:10,W:8,b:[8,-8,8],cu:.5}}},
  // 茜：速度型，上身一直往前傾，像隨時要起跑
  op1:{sex:'f',form:{spike:0,set:1,bump:1,lose:2},loco:{li:.25,ar:.25,bo:-.05,hi:.1},al:{am:1.2,tp:1.3},fs:1.06,joy:{amp:.9,dl:.05,kind:[1]},sad:{amp:.95,dl:.05,kind:[0,3]},
    stand:{all:{P:8,HP:3,N:-5,ST:16,b:[0,4,-6]}},ready:{all:{P:8,N:-6,ST:14,b:[4,-8,14]}},walk:{all:{P:6,N:-4}},run:{all:{P:9,N:-6,HP:2,b:[2,4,-6]}},
    spike:{appr:{P:7,N:-4,b:[2,2,-10]},load:{P:9,b:[4,16,-16]},cock:{T:4,P:3,S:6,a:[6,-10,-4],f:[4,8,14],LB:24},whip:{S:4},foll:{P:8,S:2,a:[-8,-8,10],f:[4,6,-14]},land:{P:6,ST:12}},
    serve:{cock:{P:3,f:[0,6,10]},foll:{P:7,a:[-6,-6,8]}},set:{wait:{P:4,N:-4},foll:{P:4,b:[0,0,12]}},bump:{wait:{P:7,N:-5,ST:0},foll:{P:5,b:[0,-6,10]}},
    block:{load:{P:5},reach:{P:4,LB:16,b:[0,0,6]},fall:{P:5,b:[4,-8,8]}},jump:{all:{P:4,LB:18}},dive:{all:{N:-6,LS:12}},cheer:{all:{P:4,b:[6,4,12],cu:.4}}},
  // 迅：熱血重砲，肩膀寬、手臂擺很大
  op2:{sex:'m',form:{spike:2,set:0,bump:0,lose:1},loco:{sh:.55,ar:.3,bo:.05},al:{am:1.15,tp:1},joy:{amp:1,dl:.08,kind:[1,4]},sad:{amp:1,dl:.05,kind:[0]},
    stand:{all:{W:6,P:-2,b:[18,4,-2],eb:[.35,.1,0]}},ready:{all:{W:8,P:3,b:[18,2,0],eb:[.3,.15,0]}},walk:{all:{b:[12,2,0],eb:[.2,0,0]}},run:{all:{P:3,b:[14,2,0],eb:[.25,.1,0]}},
    spike:{appr:{P:3,b:[12,6,-14]},load:{P:6,D:6,b:[20,12,-26]},cock:{T:10,HT:5,a:[18,8,-16],f:[20,2,0],ea:[.2,.35,-.25],LS:10},whip:{T:4,a:[6,0,0]},foll:{P:9,T:-6,HT:-5,a:[20,-22,-26],f:[18,-4,-12]},land:{D:8,W:8,b:[18,0,0]}},
    serve:{cock:{T:9,a:[14,8,-14],ea:[.1,.3,-.2]},foll:{P:8,a:[18,-16,-18]}},set:{wait:{eb:[.35,.1,0],W:4},foll:{b:[16,0,6]}},bump:{wait:{W:6,P:4},foll:{P:-4,b:[0,14,4]}},
    block:{load:{b:[18,4,-10],D:4},reach:{b:[16,0,8],fa:.2,P:5},fall:{b:[24,-4,8]}},jump:{all:{b:[18,4,0]}},dive:{all:{LS:14}},cheer:{all:{b:[20,4,0],P:-8,N:-8,cu:.6,W:6}}},
  // 小桃：自由球員，蹲最低、手往前伸得長
  op3:{sex:'f',form:{spike:1,set:2,bump:1,lose:0},loco:{li:.1,bo:.2,sh:-.1,ar:.08},al:{am:1.4,tp:1.25},joy:{amp:1,dl:.02,kind:[2,0]},sad:{amp:1,dl:0,kind:[0,2]},
    stand:{all:{D:12,W:4,P:6,N:-6,b:[-4,4,22]}},ready:{all:{D:24,W:10,P:7,N:-9,b:[-4,-12,34],eb:[-.1,-.2,0]}},walk:{all:{D:6,P:4,b:[0,2,12]}},run:{all:{D:10,P:5,N:-4,b:[-2,-4,8]}},
    spike:{appr:{D:6,P:3},load:{D:10,P:3,b:[2,2,-4]},cock:{P:-8,T:-2,S:-2,a:[-6,-10,4],f:[2,24,12],LB:44,LU:20},whip:{LB:24},foll:{P:6,a:[-14,-6,10],f:[8,10,0],LB:10},land:{D:12,P:5}},
    serve:{cock:{P:-5,f:[0,16,8],D:6},foll:{P:4,D:6,a:[-8,-4,10]}},set:{wait:{D:16,P:-3,N:-6},foll:{b:[-2,10,8],P:-3}},bump:{wait:{D:22,W:10,P:7,N:-8,b:[0,-10,14]},foll:{D:14,P:3,b:[0,-14,18]}},
    block:{load:{D:12,b:[0,-4,4]},reach:{b:[-5,6,-4],LB:36,LU:14,N:-5},fall:{b:[8,18,4]}},jump:{all:{LB:34,LU:14,b:[4,18,4]}},dive:{all:{N:-9,LU:14,LS:10}},cheer:{all:{b:[6,18,4],LB:18,N:-6}}},
  // 澪：直直的、很優雅，手抬得高、幾乎不前傾
  s1:{sex:'f',form:{spike:0,set:0,bump:0,lose:0},loco:{sh:-.3,hi:-.1,ar:-.12,bo:-.2,li:.05},al:{am:.6,tp:.8},fs:.92,joy:{amp:.6,dl:.25,kind:[3,2]},sad:{amp:.45,dl:.3,kind:[2]},
    stand:{all:{P:-6,HP:-2,W:-9,N:2,D:-3,b:[-4,8,10],eb:[-.1,0,0]}},ready:{all:{P:-11,D:-16,W:-8,b:[-4,16,8],N:4}},walk:{all:{P:-5,b:[-4,4,0]}},run:{all:{P:-8,b:[-4,6,2],N:3}},
    spike:{appr:{P:-6},load:{P:-6,b:[0,10,-2]},cock:{T:2,P:-3,S:6,a:[6,12,6],f:[-6,20,2],ea:[.1,.1,.1]},whip:{a:[8,6,0],S:4},foll:{P:-10,S:4,a:[-10,12,14],f:[-4,8,6],wr:8},land:{P:-6,D:-6,W:-6}},
    serve:{cock:{P:-2,f:[-4,22,4]},foll:{P:-6,a:[-6,14,14],wr:6}},set:{wait:{P:-6,b:[-3,10,0],eb:[-.2,.1,0],D:-6},foll:{P:-5,b:[-5,14,-4],wr:0,fa:.18,N:-5}},bump:{wait:{P:-7,D:-10,W:-6},foll:{P:-4,b:[0,4,-4]}},
    block:{load:{P:-4,D:-6},reach:{b:[-7,6,-2],P:-3},fall:{b:[-4,12,0],P:-4}},jump:{all:{P:-4,b:[-4,10,0]}},dive:{all:{LU:4}},cheer:{all:{b:[-10,6,0],P:-4,W:-5}}},
  // 雪：慵懶，一邊的髖頂出去、肩膀垂著，反應慢半拍
  s2:{sex:'f',form:{spike:2,set:1,bump:1,lose:1},loco:{hi:.45,sh:.1,li:-.18,bo:-.12,ar:-.08},al:{am:1.05,tp:.62},fs:.88,joy:{amp:.65,dl:.32,kind:[2,3]},sad:{amp:.55,dl:.4,kind:[1]},
    stand:{all:{P:3,S:5,HT:6,NR:-7,N:3,ST:10,b:[4,-8,-2]}},ready:{all:{D:-10,S:4,NR:-5,b:[6,-14,-6],P:2}},walk:{all:{S:3,NR:-4,b:[4,-6,0]}},run:{all:{P:-2,S:3,NR:-4,b:[8,-14,-4]}},
    spike:{appr:{b:[6,-8,0],P:-2},load:{b:[10,-12,-6]},cock:{S:9,T:3,NR:-6,a:[18,-14,2],f:[8,-16,-6],ea:[.2,-.25,0],LS:12},whip:{S:7,a:[16,-4,0]},foll:{S:8,a:[-14,-14,2],f:[8,-10,-4],wr:16,P:-2},tip:{S:5,wr:14,a:[-6,-8,0]},land:{S:4,D:4}},
    serve:{cock:{S:6,a:[14,-10,2],f:[4,-12,0]},foll:{S:6,a:[-12,-12,0],wr:14}},set:{wait:{S:4,NR:-5,b:[2,-6,0]},foll:{S:5,NR:-6,b:[4,-20,4],cu:.15}},bump:{wait:{S:3,D:-6,P:2},foll:{S:4,b:[0,-20,2]}},
    block:{load:{b:[6,-10,0]},reach:{b:[4,-5,0],fa:-.1,LS:12},fall:{b:[8,-16,0],S:4}},jump:{all:{S:4,b:[8,-10,0],LS:8}},dive:{all:{NR:-5}},cheer:{all:{S:5,b:[0,-14,4],NR:-7}}},
  // 朔：快攻舉球員，手勢俐落、收得乾淨，肩膀打直
  s3:{sex:'m',form:{spike:1,set:2,bump:0,lose:1},loco:{sh:-.25,ar:.05,li:.1,bo:-.08},al:{am:.8,tp:1.3},fs:1.12,joy:{amp:.72,dl:.1,kind:[4,3]},sad:{amp:.6,dl:.12,kind:[2,3]},
    stand:{all:{W:-5,P:-3,HT:-6,b:[-12,14,14],eb:[-.2,0,0]}},ready:{all:{W:-8,D:-6,b:[-10,30,18],P:-3,eb:[-.15,0,0]}},walk:{all:{b:[-10,4,2]}},run:{all:{P:-1,b:[-12,8,4],eb:[-.25,0,0]}},
    spike:{appr:{b:[-8,2,4]},load:{b:[-10,2,8],D:-4},cock:{T:-6,P:-2,a:[-8,8,10],f:[-10,8,10],ea:[0,.1,.15],LU:16},whip:{},foll:{P:-8,T:4,a:[-30,26,24],f:[-10,4,4]},land:{D:-6,b:[-8,4,4],W:-5}},
    serve:{cock:{T:-4,a:[-4,4,8]},foll:{P:-6,a:[-22,20,20]}},set:{wait:{b:[-3,8,3],eb:[-.35,0,.2],D:-5},foll:{b:[-7,8,10],eb:[-.2,0,.1],fa:.25,P:-1}},bump:{wait:{W:-5,P:-3,D:-4},foll:{b:[0,-26,0],P:2}},
    block:{load:{b:[-8,10,6]},reach:{b:[-8,2,4],fa:.1},fall:{b:[-16,-12,2]}},jump:{all:{b:[-10,6,6],LU:10}},dive:{all:{LS:-4}},cheer:{all:{b:[-6,-6,10],cu:.6,P:2}}}};

// 對手王牌：like＝底子借誰的個性、k＝借幾成；sex、build 是自己的（照 ui/aceArt.js 的樣子）；其餘是自己加的
export const MV_ACE={
  '石原 大吾':{sex:'m',build:'重砲型',like:'oh1',k:.8,form:{spike:0},own:{stand:{all:{D:6,P:4}},ready:{all:{P:4}},spike:{cock:{T:3},foll:{P:5}}}},
  '左近 透':{sex:'m',build:'',like:'s2',k:.8,form:{spike:1},own:{ready:{all:{N:4}},spike:{cock:{a:[0,8,-6]}}}},
  '守谷 結':{sex:'f',build:'',like:'op3',k:1,form:{bump:0,spike:2}},
  '早瀨 凜':{sex:'f',build:'',like:'s1',k:.8,form:{spike:1},own:{serve:{cock:{T:6},foll:{P:6}},stand:{all:{b:[0,10,6]}}}},
  '鳶沢 翔':{sex:'m',build:'高點型',like:'oh2',k:1.1,form:{spike:2}},
  '巌 剛志':{sex:'m',build:'高牆型',like:'mb1',k:1,form:{spike:2},own:{ready:{all:{W:8,D:6}},block:{reach:{b:[4,0,4]}}}},
  '北斗 七海':{sex:'f',build:'',like:'s1',k:.8,form:{set:1},own:{set:{foll:{b:[10,4,0],NR:-5}},stand:{all:{NR:-5}}}},
  '疾風 隼':{sex:'m',build:'速攻型',like:'mb2',k:.9,form:{spike:0},own:{stand:{all:{P:5}},run:{all:{P:4}}}},
  '白鳥 雅':{sex:'f',build:'',like:'oh3',k:.8,form:{spike:2},own:{stand:{all:{P:-4,NR:-4}},spike:{cock:{S:6,f:[0,14,0]}}}},
  '鷺宮 千里':{sex:'f',build:'速度型',like:'s2',k:.7,form:{spike:0},own:{spike:{cock:{LU:26,LB:20,P:-4},foll:{a:[-6,10,0]}},jump:{all:{LU:16}}}},
  '鋼田 城':{sex:'m',build:'高牆型',like:'mb1',k:1.15,form:{spike:0}},
  '鐵谷 剛':{sex:'m',build:'重砲型',like:'mb3',k:1,form:{spike:2},own:{block:{reach:{b:[8,0,4]}}}},
  '護國 守':{sex:'m',build:'',like:'op3',k:.8,form:{spike:1,bump:1},own:{stand:{all:{P:-4,D:-6}}}},
  '雷電 豪':{sex:'m',build:'重砲型',like:'op2',k:1.1,form:{spike:0}},
  '轟 烈':{sex:'m',build:'重砲型',like:'oh1',k:1.1,form:{spike:2},own:{spike:{load:{P:5,D:6}},cheer:{all:{D:6,W:8}}}},
  '霹靂 光':{sex:'f',build:'速攻型',like:'mb2',k:.8,form:{set:0},own:{serve:{cock:{P:-5,T:6},foll:{P:6}}}},
  '天野 蒼':{sex:'m',build:'',like:'s2',k:.6,form:{set:0},own:{stand:{all:{P:-4,N:-4}},set:{foll:{b:[0,18,0]}}}},
  '空閑 遥':{sex:'f',build:'高點型',like:'op3',k:.6,form:{spike:0},own:{spike:{cock:{LU:20,NR:-6}},stand:{all:{D:-10,NR:-6}},ready:{all:{D:-14}}}},
  '翼 飛鳥':{sex:'f',build:'高點型',like:'oh2',k:1.15,form:{spike:0},own:{ready:{all:{b:[12,0,-8]}}}},
  '皇 獅王':{sex:'m',build:'重砲型',like:'op2',k:1.15,form:{spike:2},own:{stand:{all:{P:-5,N:-3,W:4}},spike:{cock:{P:-6}}}},
  '左京 院':{sex:'m',build:'',like:'oh3',k:1,form:{spike:2},own:{stand:{all:{P:-5}},spike:{foll:{a:[20,-20,-14]}}}},
  '城之內 塔':{sex:'m',build:'高牆型',like:'mb1',k:.8,form:{spike:1},own:{stand:{all:{b:[8,4,0],N:-4}},block:{reach:{LU:16}}}},
  '帝 司':{sex:'m',build:'快攻型',like:'s1',k:1,form:{set:2,spike:0},own:{stand:{all:{HT:5}},set:{foll:{b:[6,-4,8]}}}}};

// 同一個人每次做同一個動作差多少（標準差）；要明顯小於人跟人的差
export const MV_REP={P:1.1,S:1,T:1.5,HT:.8,N:1.2,NR:1,D:2.5,a:[3,3,3.5],f:[3.5,3.5,3.5],ea:[.04,.04,.04],ef:[.04,.04,.04],LU:4,LB:4,LS:3,cu:.03,fa:.03};
