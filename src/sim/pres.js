// 表現狀態 PRES（模擬寫、畫面讀；不影響判定）：子彈時間、hitstop、震動、閃光、訊息、粒子、內插 ALPHA、模型來源…（只影響畫面，不影響判定）


export const PRES={paused:false,slowT:0,hitstop:0,shake:0,msgs:[],flash:0,parts:[],bulletT:0,ballPop:0,fovKick:0,camKick:0,GLBSRC:null,ALPHA:1,bounceSnd:0};
