// 場館：一座一筆。只有顏色和光，沒有觀眾、招牌、雜物（使用者指定素面、木地板）
//   要加新場館：在 ARENAS 加一筆，再到 arenaOf() 決定什麼時候用。畫法在 view/arena.js，這裡不碰畫面
//   欄位：pad/pad2 防撞墊兩色　rail 墊子上緣的細邊　w1→w3 牆由下到上　ceil/beam 天花板　lamp 燈　fog 遠處的空氣色
//         slant 牆上斜光的濃度　court/floor 球場內／外的木色（乘在木紋上，#ffffff＝原色）　post 網柱軟墊　ring 網柱飾帶　sky/gnd/sun 三種光　hall 牆角壓暗（1＝不壓）
export const ARENAS={
 // 平常的體育館：白天、冷色牆，球和木地板最清楚
 home:{n:'學校體育館',pad:'#44689f',pad2:'#3e6197',rail:'#dfe8f4',w1:'#879fc2',w2:'#97adcd',w3:'#a8bbd8',ceil:'#6a86b2',beam:'#5e79a5',lamp:'#fffdf4',fog:'#b4c8e4',slant:.075,court:'#ffffff',floor:'#ffffff',post:'#3566b0',ring:'#ff8a3d',sky:'#ffffff',gnd:'#b9a898',sun:'#fff8ec',hall:.78},
 // 地區預賽：市立體育館，青綠色墊子、偏暖的灰白牆
 local:{n:'市立體育館',pad:'#2f7d78',pad2:'#2a736f',rail:'#eef5ee',w1:'#9db8b4',w2:'#b0c7c2',w3:'#c3d5cf',ceil:'#7d9e9a',beam:'#6f918d',lamp:'#fffdf4',fog:'#c6dad5',slant:.09,court:'#fffaf8',floor:'#fffafa',post:'#256f6b',ring:'#ffd24a',sky:'#ffffff',gnd:'#b9a898',sun:'#fff8ec',hall:.8},
 // 縣市大賽：傍晚的陽光斜斜照進來，牆是暖米色、墊子深酒紅
 city:{n:'縣立體育館',pad:'#8a4350',pad2:'#813d4a',rail:'#fbeedd',w1:'#c0a596',w2:'#d0b7a4',w3:'#dfc8b1',ceil:'#a58a7e',beam:'#967c71',lamp:'#fff4de',fog:'#e2cdb8',slant:.15,court:'#efe6ea',floor:'#f3ecec',post:'#7c3644',ring:'#ffc46b',sky:'#ffffff',gnd:'#bda795',sun:'#fff0da',hall:.76},
 // 全國大賽：大館，四周暗下來、燈集中在球場上
 nation:{n:'中央體育館',pad:'#2a3a6e',pad2:'#263565',rail:'#c9d6ff',w1:'#36477d',w2:'#2f3f72',w3:'#283767',ceil:'#212d57',beam:'#2b3866',lamp:'#ffffff',fog:'#33427a',slant:.05,court:'#fff7ee',floor:'#c4c6dc',post:'#26407f',ring:'#ffd24a',sky:'#ffffff',gnd:'#a89fae',sun:'#fffaf2',hall:.7},
};
// 這場比賽在哪一座打：全國大賽照那所學校在第幾層，其他都在學校體育館
export const arenaOf=(mode,tier)=>mode==='tour'&&ARENAS[tier]?tier:'home';
