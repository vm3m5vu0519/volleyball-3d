// 對手王牌的立繪（2026-12-27，暫時版，使用者看過說可以才算正式）。沒列在這裡、或圖載不到的人，用 ui/aceArt.js 程式畫的那張
//   名字 → [檔名, 圖寬, 臉中心 x, 臉中心 y]（都是像素，圖高一律 1600）。檔案：skins/_temp/art/ace/<檔名>.webp；頭像 ace/face/<檔名>.webp 由 tools/chara/ace-face.py 切
//   來源：Animagine XL 4.0 產生（CreativeML Open RAIL++-M），部分用 Qwen-Image-Edit-2511（Apache-2.0）修圖；原創角色
export const ACE_ART={
  '石原 大吾':['ishihara',697,330,144],
  '左近 透':['sakon',849,402,113],
  '守谷 結':['moriya',642,349,160],
  '鳶沢 翔':['tobisawa',959,430,125],
  '北斗 七海':['hokuto',827,345,193],
  '白鳥 雅':['shiratori',997,475,149],
  '鋼田 城':['kouda',495,267,124],
  '雷電 豪':['raiden',698,345,160],
  '天野 蒼':['amano',658,314,143],
  '皇 獅王':['sumeragi',934,485,150],
  '早瀨 凜':['hayase',621,296,178],
  '巌 剛志':['iwao',515,257,137],
  '疾風 隼':['hayate',595,341,139],
  '鷺宮 千里':['sagimiya',593,287,188],
  '鐵谷 剛':['tetsuya',645,322,140],
  '護國 守':['gokoku',576,361,134],
  '轟 烈':['todoroki',718,460,150],
  '霹靂 光':['hekireki',593,310,178],
  '空閑 遥':['sorama',641,335,171],
  '翼 飛鳥':['tsubasa',581,302,172],
  '左京 院':['sakyo',596,347,140],
  '城之內 塔':['jonouchi',553,313,143],
  '帝 司':['mikado',657,358,143],
};
const AD='skins/_temp/art/ace/';
export const aceArtOf=name=>{const a=ACE_ART[name];return a?{url:AD+a[0]+'.webp',face:AD+'face/'+a[0]+'.webp',w:a[1],h:1600,x:a[2],y:a[3]}:null;};
