// 12 名角色的身分與基礎屬性


export const STAT={pow:'力量',jmp:'彈跳',spd:'速度',rcv:'接球',set:'舉球',blk:'攔網'};
export const CHARS={
 // 外攻手 Outside Hitter
 oh:[{id:'oh1',name:'外攻一',hair:'#3a2418',style:'spiky',type:'重砲型',st:{pow:9,jmp:7,spd:6,rcv:4,set:3,blk:5},note:'扣球最重'},
     {id:'oh2',name:'外攻二',hair:'#26324e',style:'spiky',type:'高點型',st:{pow:7,jmp:9,spd:6,rcv:4,set:3,blk:6},note:'跳得最高，能從攔網上面打'},
     {id:'oh3',name:'外攻三',hair:'#4a3214',style:'short',type:'全能型',st:{pow:7,jmp:7,spd:7,rcv:6,set:4,blk:5},note:'接球也穩'}],
 mb:[{id:'mb1',name:'中柱一',hair:'#3a3a28',style:'short',type:'高牆型',st:{pow:6,jmp:7,spd:5,rcv:3,set:3,blk:9},note:'攔網最強'},
     {id:'mb2',name:'中柱二',hair:'#e8c040',style:'spiky',type:'速攻型',st:{pow:6,jmp:8,spd:9,rcv:3,set:2,blk:5},note:'起跳最快，快攻幾乎接不到'},
     {id:'mb3',name:'中柱三',hair:'#7a3a7a',style:'pony',type:'平衡型',st:{pow:6,jmp:7,spd:7,rcv:5,set:4,blk:7},note:'快攻和攔網都穩'}],
 op:[{id:'op1',name:'對角一',hair:'#e09a3a',style:'pony',type:'速度型',st:{pow:6,jmp:6,spd:9,rcv:7,set:4,blk:4},note:'跑得最快，防守範圍大'},
     {id:'op2',name:'對角二',hair:'#2a2a33',style:'short',type:'力量型',st:{pow:8,jmp:6,spd:5,rcv:6,set:3,blk:7},note:'右邊重砲，也很會攔'},
     {id:'op3',name:'對角三',hair:'#7a4a22',style:'bowl',type:'防守型',st:{pow:5,jmp:5,spd:7,rcv:9,set:5,blk:4},note:'一傳最穩'}],
 set:[{id:'s1',name:'舉球一',hair:'#f07aa0',style:'buns',type:'精準型',st:{pow:3,jmp:5,spd:7,rcv:5,set:9,blk:4},note:'托球最準'},
     {id:'s2',name:'舉球二',hair:'#c9c2ff',style:'pony',type:'攻擊型',st:{pow:5,jmp:6,spd:6,rcv:5,set:7,blk:6},note:'偶爾自己二次吊球'},
     {id:'s3',name:'舉球三',hair:'#5a3a20',style:'bowl',type:'快攻型',st:{pow:3,jmp:5,spd:8,rcv:5,set:8,blk:4},note:'節奏快，愛打快攻'}]};
