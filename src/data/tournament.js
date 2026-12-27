// 全國大賽：三層、十所學校（docs/tournament-design.md §4）
//   這份是資料檔：之後的關卡編輯器直接讀寫同樣的格式
//   學校：name 名字、theme 主題、col 代表色、bonus 一般球員能力加成、lv 對手技能等級、win 每局分數、sets 幾局（1 或 3＝三局兩勝，第三局 15 分）
//   stars：特殊敵人（王牌）：role 位置、name 名字、look 外型（角色模板 id）、traits 特質、title 稱號、quote 台詞
export const TIERS=[
  {id:'local',name:'地區預賽',schools:['hedi','nanmen','qingshan']},
  {id:'city',name:'縣市決賽',schools:['gangdu','beichen','bailu']},
  {id:'nation',name:'全國大賽',schools:['tiebi','leiting','cangqiong','wangzhe'],rounds:['16 強','8 強','4 強','決賽']}];
export const SCHOOLS={
  // kit＝球衣：shirt 主色、dark 褲子和深色塊（畫面用，view/character/rig.js）
  hedi:{name:'河堤高中',theme:'新手教學',col:'#6ac46a',kit:{shirt:'#2f9a50',dark:'#123a20'},bonus:-1,lv:1,win:15,sets:1,note:'第一場。只有一位力氣很大的左攻，先熟悉怎麼接重球。',
    stars:[{role:'oh',name:'石原 大吾',look:'oh1',traits:['power'],title:'河堤的大砲',quote:'接得住就接接看啊！'}]},
  nanmen:{name:'南門商工',theme:'左撇子',col:'#ff7ad9',kit:{shirt:'#c93a9c',dark:'#43103a'},bonus:-1.1,lv:2,win:15,sets:1,note:'右攻是左撇子，攔網看他的肩膀會猜錯邊。',
    stars:[{role:'op',name:'左近 透',look:'op2',traits:['lefty'],title:'左手的死神',quote:'你攔的方向，一直都是錯的。'}]},
  qingshan:{name:'青山高中',theme:'防守',col:'#3ee0a0',kit:{shirt:'#12a37c',dark:'#0b3f33'},bonus:-1.4,lv:3,win:15,sets:1,note:'怎麼打都被救起來，發球又專挑一傳差的人。',
    stars:[{role:'op',name:'守谷 結',look:'op3',traits:['libero'],title:'不落地的守護神',quote:'這球，不會讓它落地。'},
           {role:'oh',name:'早瀨 凜',look:'oh3',traits:['server'],title:'發球機器',quote:'一傳最差的是誰呢？'}]},
  gangdu:{name:'港都海事',theme:'高度',col:'#5ad1ff',kit:{shirt:'#1d9ae0',dark:'#f2f6fa'},bonus:-0.7,lv:4,win:21,sets:1,note:'中間跳得超高，攔網又是一座牆。',
    stars:[{role:'mb',name:'鳶沢 翔',look:'mb2',traits:['spring'],title:'海港之鷹',quote:'網子？那是我腳下的東西。'},
           {role:'op',name:'巌 剛志',look:'op2',traits:['tower'],title:'防波堤',quote:'一球都過不去。'}]},
  beichen:{name:'北辰學園',theme:'速攻',col:'#ffd23f',kit:{shirt:'#e6a900',dark:'#2b2440'},bonus:0.7,lv:5,win:21,sets:1,note:'舉球員什麼球路都會，配上會飛的中間手。',
    stars:[{role:'set',name:'北斗 七海',look:'s3',traits:['magic'],title:'星之指揮家',quote:'下一球給誰，你猜得到嗎？'},
           {role:'mb',name:'疾風 隼',look:'mb2',traits:['spring'],title:'閃電快攻',quote:'你還沒跳，我已經打完了。'}]},
  bailu:{name:'白鷺高中',theme:'技巧',col:'#c89bff',kit:{shirt:'#8b5bd6',dark:'#f4f1fa'},bonus:0.9,lv:6,win:21,sets:1,note:'兩位攻手都會吊、會打手、會改線路，專打你的空檔。',
    stars:[{role:'oh',name:'白鳥 雅',look:'oh2',traits:['shadow'],title:'你的影子',quote:'你的球，我都看過了。'}   /* 2026-12-04 暫時：原本是百變攻手「千變的白鷺」，改成學出來的影子王牌 */,
           {role:'op',name:'鷺宮 千里',look:'op1',traits:['mirror','lefty'],title:'鏡之舞者',quote:'看清楚了嗎？這是你自己的球路。'}   /* 2026-12-05 暫時：原本是 multi＋lefty，改成「學你」的倒影（落點照你的習慣） */]},
  tiebi:{name:'鐵壁工專',theme:'攔網',col:'#9ab0ff',kit:{shirt:'#dfe4ee',dark:'#3a4a80'},bonus:-0.2,lv:7,win:25,sets:1,note:'網前兩座塔，後面還有接球鐵壁。要打手出界、要打快。',
    stars:[{role:'mb',name:'鋼田 城',look:'mb1',traits:['tower'],title:'鋼鐵城牆',quote:'這裡是死路。'},
           {role:'op',name:'鐵谷 剛',look:'op2',traits:['tower','power'],title:'重機',quote:'攔下來，再打回去。'},
           {role:'oh',name:'護國 守',look:'oh3',traits:['libero'],title:'後衛之盾',quote:'攔不到的，我來。'}]},
  leiting:{name:'雷霆學院',theme:'火力',col:'#ff6b3d',kit:{shirt:'#e2491a',dark:'#33120c'},bonus:-0.3,lv:8,win:25,sets:1,note:'全隊火力，左手的怪力右攻最危險，發球也很兇。',
    stars:[{role:'op',name:'雷電 豪',look:'op2',traits:['power','lefty'],title:'左手的雷神',quote:'這一球，會很痛。'},
           {role:'oh',name:'轟 烈',look:'oh1',traits:['power'],title:'轟炸機',quote:'全部打碎！'},
           {role:'set',name:'霹靂 光',look:'s2',traits:['server'],title:'雷擊發球',quote:'第一球就讓你接不起來。'}]},
  cangqiong:{name:'蒼穹大附',theme:'全能',col:'#7ad7ff',kit:{shirt:'#f3f8fc',dark:'#2f9fd8'},bonus:2.6,lv:9,win:25,sets:1,note:'魔術舉球配上百變攻手和會飛的中間，什麼都會。',
    stars:[{role:'set',name:'天野 蒼',look:'s1',traits:['magic'],title:'蒼穹的大腦',quote:'這場比賽，我已經看完了。'},
           {role:'oh',name:'空閑 遥',look:'oh2',traits:['multi'],title:'雲上的魔術師',quote:'接下來要打哪裡呢？'},
           {role:'mb',name:'翼 飛鳥',look:'mb3',traits:['spring'],title:'蒼穹之翼',quote:'再高一點也沒問題。'}]},
  wangzhe:{name:'王者學園',theme:'魔王',col:'#ffb000',kit:{shirt:'#26222c',dark:'#c9921c'},bonus:1.3,lv:10,win:25,sets:3,note:'衛冕冠軍。每個位置都是王牌，三局兩勝。',
    stars:[{role:'oh',name:'皇 獅王',look:'oh1',traits:['power','spring'],title:'百獸之王',quote:'冠軍只有一個。'},
           {role:'op',name:'左京 院',look:'op1',traits:['lefty','multi'],title:'左手的魔王',quote:'你們的努力，到此為止。'},
           {role:'mb',name:'城之內 塔',look:'mb1',traits:['tower','spring'],title:'王座的城牆',quote:'從這裡過去？不可能。'},
           {role:'set',name:'帝 司',look:'s3',traits:['magic','server'],title:'王的指揮',quote:'我的球，就是勝利。'}]}};
export const SCHOOL_ORDER=TIERS.flatMap(t=>t.schools);
export const tierOf=id=>TIERS.find(t=>t.schools.includes(id));
// 球探報告（2026-11-29 使用者：關卡完全看不出對面特色、沒有打全國賽的感覺）
//   slogan 看台布條和口號、rec 去年成績、rate 五項強弱 1～5（照 RATE_N 的順序）、tac 這一隊固定的戰術（data/playstyles.js，比賽真的照這個打）、tips 怎麼贏
export const RATE_N=['進攻','發球','攔網','速度','防守'];
export const SCOUT={
  hedi:{slogan:'一球入魂',rec:'去年地區預賽第一輪',rate:[3,1,1,1,1],tac:{off:'ace',srv:'bal',def:'bal'},tips:['球幾乎都給石原：看到球舉給他就準備接重球','其他人威脅不大，發球不用怕','攔網站在他的斜線上']},
  nanmen:{slogan:'左手開路',rec:'去年地區預賽 4 強',rate:[2,2,2,2,2],tac:{off:'ace',srv:'short',def:'bal'},tips:['攔左近不要看肩膀：他是左手，往另一邊站','他們愛發網前短球，接發球站前面一點','球多半給左近，其他人可以放']},
  qingshan:{slogan:'球不落地',rec:'去年地區預賽冠軍',rate:[2,4,2,2,5],tac:{off:'bal',srv:'hunt',def:'up'},tips:['攔網後面有人補：吊球沒用，用力打深','發球會追一傳最差的人，接發球要穩','進攻不強：把球接起來就有機會']},
  gangdu:{slogan:'制空權',rec:'去年縣市決賽 4 強',rate:[4,2,5,3,2],tac:{off:'quick',srv:'bal',def:'bal'},tips:['一傳好就打中間快攻：攔網先盯中間','不要硬扣巌剛志那一邊，打手出界或吊球','發球壓深，他們就打不了快攻']},
  beichen:{slogan:'比你快一步',rec:'去年縣市決賽亞軍',rate:[4,3,2,5,3],tac:{off:'quick',srv:'short',def:'bal'},tips:['舉球員會騙攔網：不要太早跳','發球破壞一傳，快攻就打不出來','他們攔網普通，放心扣']},
  bailu:{slogan:'打你沒站的地方',rec:'去年縣市決賽冠軍',rate:[4,3,3,3,4],tac:{off:'wide',srv:'deep',def:'up'},tips:['白鳥雅是影子：她學過你的打法，會專挑你沒站的地方，不要一直站同一個位置','球多半給白鳥雅：看到舉給她就準備','鷺宮是左手的倒影：她的落點是照你的習慣打的，想想你自己最愛打哪裡，就守那裡']},
  tiebi:{slogan:'此路不通',rec:'去年全國 16 強',rate:[3,3,5,2,4],tac:{off:'bal',srv:'deep',def:'deep'},tips:['後排站得深：多吊球、打短的','對著攔網手的外側打，打手出界','打快一點，攔網來不及站好']},
  leiting:{slogan:'全部打碎',rec:'去年全國 4 強',rate:[5,5,3,3,2],tac:{off:'ace',srv:'bomb',def:'deep'},tips:['他們站得深：多吊球、打短的','攔雷電要往他的左手那一邊站','跳發很兇但失誤多，一傳穩住就有分']},
  cangqiong:{slogan:'天空沒有極限',rec:'去年全國亞軍',rate:[4,4,4,5,4],tac:{off:'quick',srv:'hunt',def:'bal'},tips:['什麼都會，沒有明顯弱點：少失誤最重要','發球會追一傳最差的人','一傳到位他們就打快攻，發球要有威脅']},
  wangzhe:{slogan:'王者無敵',rec:'衛冕冠軍・三連霸',rate:[5,5,5,4,4],tac:{off:'ace',srv:'bomb',def:'up'},tips:['三局兩勝：技能留到關鍵分','攔網後面有人補，吊球少用，打深的','跳發失誤多，穩穩接起來打自己的進攻']}};
export const roundOf=id=>{const t=tierOf(id),i=t.schools.indexOf(id);return t.rounds?t.rounds[i]:`第 ${i+1} 場`;};
