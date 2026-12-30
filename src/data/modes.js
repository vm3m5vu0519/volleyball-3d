// 比賽模式的規則：一個模式一行。程式要問的是「這場算不算數據」「用不用我的角色檔案」，不要問「是不是訓練模式」——加新模式時才不會每個地方都要改。
//   問的函式在 sim/modes/config.js：realMatch()、ownProf()、soloMatch()、modeRule(欄位)；大賽的學校資料用 sim/modes/tour.js 的 school()
//     name  顯示用的名稱
//     real  真的比賽：記數據、氣勢、場上解鎖、背水一戰、比賽演出（練習和教學不算）
//     own   用玩家自己的角色檔案、隊友編成和戰術（連線是照每個座位帶來的）
//     pts   一局打幾分：'set' 玩家在出賽畫面選的、'school' 照學校（決勝局 15）、'room' 照房間設定，或直接寫數字
//
// 加新模式：這裡加一行、入口按鈕把 MATCH.mode 設成它；再看下面還沒收進來的地方（這些每個模式的做法真的不一樣，不是同一個問題）：
//   sim/modes/match.js   對手強度和局數（matchSetup）、王牌人數和特質（aceCount、pickAces、godStats）、結束後記到哪裡（endMatch）、生涯的能力加成（applyBoost）
//   sim/modes/roster.js  對手的戰術、專精、技能等級（applyStyles、starSpec、oppVary、oppLevel）　sim/skills/team.js 電腦多久一次全員進攻（syncEvery）
//   sim/modes/training.js、sim/rules/rally.js 的 setupServe、ui/tutorial.js　訓練和教學每一球怎麼開始
//   ui/：results.js（結束畫面的按鈕）、pause.js（重來、下一場）、prep.js（出賽畫面）、menu.js、tour.js、career.js、stage.js（入口）、entrance.js 和 cutinWatch.js（王牌登場只有大賽有）
//   view/hud/msg.js（練習的進度條）、view/arena.js（場館）、view/trajectory.js（修羅的隱藏）
export const MODE_RULE={
  free: {name:'快速比賽',  real:1,own:1,pts:'set'},
  tour: {name:'全國大賽',  real:1,own:1,pts:'school'},   // 生涯模式的比賽也是這一行，另外看 MATCH.career
  power:{name:'超能力排球',real:1,own:1,pts:11},         // 暫時版：規則在 sim/modes/power.js、資料在 data/powers.js
  net:  {name:'多人連線',  real:1,own:0,pts:'room'},
  train:{name:'訓練・教學',real:0,own:1,pts:999},        // 首次遊玩教學另外看 MATCH.tut
};
