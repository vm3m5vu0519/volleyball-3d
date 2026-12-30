// 超能力排球（暫時版）的資料：四種超能力、三種場地事件、所有數字。計算在 sim/modes/power.js 和 sim/ai/powerAI.js，畫面在 view/fx/power.js
//   name 名字　col 代表色　ic 圖示（24×24 的路徑）　t 選到時的說明　b 怎麼破解
export const PW_ON=false;   // 2026-12-30 使用者：先隱藏、先不做。改成 true，出賽頁就會再出現「一般／超能力」切換
export const PWR={
  fire: {name:'火球',    col:'#ff6a1a',ic:'M12.5 1.5c.6 4.2 6.5 6.3 6.5 13a7 7 0 0 1-14 0c0-3.2 2-4.7 2.3-7.8 1.9 1 3 2.6 3.2 4.6 1.7-2.3 2.5-5.5 2-9.8z',t:'下一次扣球變火球，把接球的人往後推',b:'兩個人站一起接就推不動'},
  blink:{name:'瞬間移動',col:'#22c3e6',ic:'M14 1.5 4.5 13.5H11L9.5 22.5 19.5 10H13z',t:'馬上閃到球要掉下來的地方',        b:'閃完會停一下，趁機打別的地方'},
  ice:  {name:'冰牆',    col:'#4ab4f0',ic:'M1.5 22.5 3 10 5.5 6 8 11 11 1.5 14.5 10 17 5.5 20.5 11 22.5 22.5z',t:'網上長出一面冰牆，擋住平的扣球',  b:'重扣兩次或火球打碎，或吊過去、打旁邊'},
  clone:{name:'分身球',  col:'#a05cf5',ic:'M12 1.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM6 13a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM18 13a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z',t:'下一次扣球過網後變成三顆',        b:'只有真的那顆有影子'},
};
export const PWR_IDS=Object.keys(PWR);
// 場地事件：兩隊加起來每 PWC.evN 分抽一次，到下一次抽才換
export const PWE={
  low:{name:'低重力',  col:'#9fb4ff',ic:'M12 1.5 19.5 9.5H15V17H9V9.5H4.5zM4 19.5H20V22.5H4z'},
  big:{name:'巨大球',  col:'#ffb02e'},
  dbl:{name:'一球兩分',col:'#ffd23f',tx:'×2'},
};
export const PWE_IDS=Object.keys(PWE);
export const PWC={
  full:100,gain:40,point:8,        // 能量：滿格、每碰一次球、每一分打完大家都有的
  evN:5,pts:2,                     // 幾分抽一次事件、「一球兩分」給幾分
  grav:.58,pgrav:.6,jump:1.5,      // 低重力：球和人的重力倍率、起跳高度倍率
  ballK:2.3,reach:.35,miss:.4,blkW:.22,blkH:.2, // 巨大球：畫多大、接球多搆多遠、失誤率倍率、攔網多寬多高
  fireSpd:1.3,firePow:8,pair:1.5,push:9,burnT:.75,popV:[1.5,3.5],popY:[5,2],popZ:6, // 火球：球速、攻擊力、多近算兩個人一起接、推多快、推多久、球被彈多快（往後、往上：最少＋隨機；左右）
  hold:.35,                        // 瞬間移動之後停多久
  iceT:5,iceW:2.4,iceTop:3.65,iceBack:[1,-3],iceNumb:.7,iceUp:7,iceHeavy:22,iceHp:2,icePass:.45,fireIce:.52, // 冰牆：幾秒、半寬、頂端高度、彈回去的球往上多快（平常、重扣：負的＝往下砸）、扣到冰牆的人手震麻幾秒（這段時間碰不到球）、長出來的速度、多快算重扣、幾下會碎、打碎之後球剩多少速度（一般、火球）
  cloneGap:2.3,cloneFool:.95,       // 分身球：三顆的落點至少隔多遠、電腦被騙的機率（接球能力越好越低）
};
