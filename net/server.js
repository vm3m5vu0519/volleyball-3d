// 躍空王牌 多人連線伺服器（不需要安裝任何套件，Node.js 18 以上直接執行）
//   node server.js            → http://localhost:8787
//   cloudflared tunnel --url http://localhost:8787   → 給朋友 https://xxxx.trycloudflare.com
// 這個伺服器做三件事：
//   1. 提供遊戲網頁（同一個資料夾的 index.html、lib/）
//   2. WebSocket 轉送（/ws）：房主的瀏覽器負責跑整場比賽，其他人只送按鍵、收畫面狀態
//   3. 帳號和存檔（/api，SQLite 存在 save/，見 savedb.js；需要 Node.js 22.13 以上，舊版只是沒有存檔功能）
//   4. 多人連線紀錄（save/netlog/日期.jsonl）：開房、加入、開賽、結束、每個人每 10 秒回報的格數／記憶體／網路狀況
//   node server.js log [幾場]        → 印出最近幾場的摘要（預設 10 場）
//   node server.js code 09xxxxxxxx   → 管理者幫玩家產生連結碼（玩家原本的電腦都不見時）
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=__dirname;
if(process.argv[2]==='code'){const r=require('./savedb.js').create(ROOT).adminCode(process.argv[3]);console.log(r||'沒有存檔資料庫');process.exit(0);}
// ---------- 多人連線紀錄 ----------
// 每一行一筆 JSON：ev＝create／join／start／end／diag／leave／close；diag 是每個人自己每 10 秒回報的狀況（src/net/diag.js）
const LOGDIR=path.join(ROOT,'save','netlog');
function netlog(r,c,ev,x){try{fs.mkdirSync(LOGDIR,{recursive:true});const d=new Date(),day=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  fs.appendFile(path.join(LOGDIR,day+'.jsonl'),JSON.stringify({ts:d.toISOString(),room:r.code+'-'+r.at,match:r.matchN|0,ev,id:c.id,name:c.name,host:r.host===c?1:0,...x})+'\n',()=>{});}catch(e){}}
if(process.argv[2]==='log'){const N=+process.argv[3]||10,L=[];try{for(const f of fs.readdirSync(LOGDIR).sort())for(const l of fs.readFileSync(path.join(LOGDIR,f),'utf8').split('\n'))if(l)try{L.push(JSON.parse(l));}catch(e){}}catch(e){}
  const M=new Map();for(const x of L){if(!x.match)continue;const k=x.room+'#'+x.match;if(!M.has(k))M.set(k,[]);M.get(k).push(x);}
  const avg=a=>a.length?a.reduce((p,q)=>p+q,0)/a.length:0,mx=a=>a.length?Math.max(...a):0,sum=a=>a.reduce((p,q)=>p+q,0);
  for(const [k,R] of [...M].slice(-N)){const st=R.find(x=>x.ev==='start'),D=R.filter(x=>x.ev==='diag'),en=D[D.length-1];
    console.log('\n■ '+(st?st.ts:R[0].ts).replace('T',' ').slice(0,19)+'（UTC）　房間 '+k.split('-')[0]+'　第 '+R[0].match+' 場'+(en&&en.d.sc?'　最後比分 '+en.d.sc:''));
    for(const id of [...new Set(D.map(x=>x.id))]){const P=D.filter(x=>x.id===id),d=P.map(x=>x.d),dvr=L.find(x=>x.room===R[0].room&&x.id===id&&x.d&&x.d.dv),dv=dvr&&dvr.d.dv,g=q=>d.map(x=>+x[q]||0),a=d[0],z=d[d.length-1];
      console.log('  '+(P[0].host?'房主':'成員')+' '+P[0].name+'（'+P.length*10+' 秒'+(dv?'；'+(dv.touch?'觸控':'電腦')+' '+dv.w+'x'+dv.h+'　記憶體 '+(dv.mem||'?')+'GB　'+dv.cpu+' 核　'+(dv.gl||''):'')+'）');
      console.log('    每格 平均 '+avg(g('ms')).toFixed(1)+'ms　最慢 '+mx(g('mx'))+'ms　超過 50ms 的 '+sum(g('slow'))+' 格｜JS 記憶體 '+(a.heap??'?')+'→'+(z.heap??'?')+'MB｜貼圖 '+a.tex+'→'+z.tex+'｜畫質 '+a.gfx+'→'+z.gfx+(g('hid').some(Boolean)?'｜曾經切到背景':''));
      if(z.ice)console.log('    沒連成直連：'+z.ice);
      if(!P[0].host)console.log('    '+(z.rtc?'直連':'經伺服器')+'｜畫面延遲 平均 '+avg(g('buf')).toFixed(0)+'ms｜抖動 平均 '+avg(g('dev')).toFixed(0)+'　最大 '+mx(g('dev'))+'ms｜積快照 最多 '+mx(g('q'))+'｜走位誤差 平均 '+avg(g('pe')).toFixed(2)+'　最大 '+mx(g('pm')).toFixed(2)+' 公尺，被直接拉回 '+sum(g('pk'))+' 次');}
    for(const x of R.filter(x=>x.ev==='leave'))console.log('  '+x.ts.slice(11,19)+' '+x.name+' 離開');}
  if(!M.size)console.log('還沒有紀錄');process.exit(0);}
const PORT=+(process.env.PORT||process.argv[2]||8787),SAVE=require('./savedb.js').create(ROOT);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.glb':'model/gltf-binary','.vrm':'model/gltf-binary','.wasm':'application/wasm'};

// ---------- 靜態檔案 ----------
const server=http.createServer((req,res)=>{
  if((req.url||'').startsWith('/api/'))return SAVE.handle(req,res);
  // 目前開著的房間（大廳直接列出來讓大家加入，不用輸入代碼）
  if((req.url||'').split('?')[0]==='/rooms'){res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'});
    return res.end(JSON.stringify([...rooms.values()].map(r=>({code:r.code,name:r.host.name,n:1+r.peers.size,max:8,playing:!!r.locked,team:r.meta&&r.meta.team||4,seats:r.meta&&r.meta.seats||1,at:r.at}))));}
  let u;try{u=decodeURIComponent((req.url||'/').split('?')[0]);}catch(e){res.writeHead(400);return res.end();}   // 壞掉的網址不能讓伺服器當掉
  if(u==='/')u='/index.html';else if(u==='/studio'||u==='/studio/')u='/studio.html';
  const f=path.normalize(path.join(ROOT,u));
  if(!f.startsWith(ROOT+path.sep)&&f!==ROOT){res.writeHead(403);return res.end();}
  // 只放行遊戲用得到的東西。不能用「擋 save」的寫法：Windows 不分大小寫，/SAVE/ 會繞過去拿到存檔和金鑰
  if(!['index.html','studio.html','m.html','lib','skins','sound','pose','data','view'].includes(path.relative(ROOT,f).split(path.sep)[0])){res.writeHead(404);return res.end();}
  fs.stat(f,(e,st)=>{if(e||!st.isFile()){res.writeHead(404,{'content-type':'text/plain; charset=utf-8'});return res.end('找不到檔案');}
    const lm=new Date(Math.floor(st.mtimeMs/1000)*1000).toUTCString();   // 大檔（角色模型）沒變就回 304，不用每次重新下載
    if(req.headers['if-modified-since']===lm){res.writeHead(304,{'last-modified':lm,'cache-control':'no-cache'});return res.end();}
    const H={'content-type':MIME[path.extname(f).toLowerCase()]||'application/octet-stream','cache-control':'no-cache','last-modified':lm,'accept-ranges':'bytes'};
    // 分段讀取（Range）：Safari 用 <audio>／<video> 放檔案時一定要有；只處理單一段，寫法看不懂的就照規定送整個檔。檔案換過（If-Range 對不上）也送整個檔
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(m&&(m[1]||m[2])&&(!req.headers['if-range']||req.headers['if-range']===lm)){const a=m[1]?+m[1]:Math.max(0,st.size-+m[2]),z=m[1]&&m[2]?Math.min(+m[2],st.size-1):st.size-1;
      if(m[1]&&m[2]&&+m[1]>+m[2]);   // 頭比尾大：這不是合法的範圍，當作沒寫
      else if(a>=st.size||!m[1]&&!+m[2]){res.writeHead(416,{'content-range':'bytes */'+st.size});return res.end();}
      else{res.writeHead(206,{...H,'content-range':`bytes ${a}-${z}/${st.size}`,'content-length':z-a+1});return fs.createReadStream(f,{start:a,end:z}).pipe(res);}}
    res.writeHead(200,{...H,'content-length':st.size});fs.createReadStream(f).pipe(res);});
});

// ---------- 最小的 WebSocket 實作（RFC 6455，只用文字訊息） ----------
function wsAccept(key){return crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');}
function frame(op,buf){const n=buf.length;let h;
  if(n<126){h=Buffer.alloc(2);h[1]=n;}else if(n<65536){h=Buffer.alloc(4);h[1]=126;h.writeUInt16BE(n,2);}else{h=Buffer.alloc(10);h[1]=127;h.writeBigUInt64BE(BigInt(n),2);}
  h[0]=0x80|op;return Buffer.concat([h,buf]);}
class Conn{
  constructor(sock){this.sock=sock;this.buf=Buffer.alloc(0);this.frag=null;this.open=true;this.onmsg=()=>{};this.onclose=()=>{};
    sock.setNoDelay(true);
    sock.on('data',d=>{this.buf=Buffer.concat([this.buf,d]);this.parse();});
    sock.on('close',()=>this.end());sock.on('error',()=>this.end());}
  parse(){for(;;){const b=this.buf;if(b.length<2)return;const fin=b[0]&0x80,op=b[0]&15,masked=b[1]&0x80;let len=b[1]&127,o=2;
    if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);o=4;}else if(len===127){if(b.length<10)return;len=Number(b.readBigUInt64BE(2));o=10;}
    if(len>4*1024*1024){this.close();return;}
    const mo=o;if(masked)o+=4;if(b.length<o+len)return;let p=b.subarray(o,o+len);
    if(masked){const m=b.subarray(mo,mo+4);p=Buffer.from(p);for(let i=0;i<p.length;i++)p[i]^=m[i&3];}
    this.buf=b.subarray(o+len);
    if(op===8){this.close();return;}
    if(op===9){this.raw(10,p);continue;}
    if(op===10)continue;
    if(op===0){if(this.frag){this.frag.push(p);if(fin){const all=Buffer.concat(this.frag);this.frag=null;this.onmsg(all.toString('utf8'));}}continue;}
    if(op===1||op===2){if(fin)this.onmsg(p.toString('utf8'));else this.frag=[p];}}}
  raw(op,p){if(!this.open)return;try{this.sock.write(frame(op,p));}catch(e){this.end();}}
  send(s){this.raw(1,Buffer.from(s,'utf8'));}
  close(){if(this.open){this.raw(8,Buffer.alloc(0));}this.end();}
  end(){if(!this.open)return;this.open=false;try{this.sock.destroy();}catch(e){}this.onclose();}}

// ---------- 房間 ----------
// 訊息都是 JSON：{t:'create'|'join', name, code}；之後房主送的訊息帶 to＝某個人，不帶 to＝全部人；其他人送的訊息一律轉給房主（加上 from）
const rooms=new Map();let NID=1;
// 比賽中斷線可以回到原位：加入房間時每人發一組只有自己知道的隨機碼（tok），斷線後 AWAY_MS 內拿同一組碼就回到原本的編號和位子（訊息 rejoin）。
//   這組碼只送給本人，不會出現在給別人的訊息裡，別人拿不到就不能冒用；自己按離開（bye）、時間到、換房間就作廢
const SYS_T=new Set(['room','err','closed','peer+','peer-','rejoin','create','join','lock','meta']);
const AWAY_MS=+process.env.AWAY_MS||60000/* 環境變數只給測試縮短用 */,newTok=()=>crypto.randomBytes(16).toString('hex');
const goneNow=(r,id)=>{const a=r.away.get(id);if(!a)return;clearTimeout(a.timer);r.away.delete(id);r.host.send(JSON.stringify({t:'peer-',id,name:a.name}));log('沒有回來',r.code,a.name);};
function rejoin(c,m){const r=rooms.get(String(m.code||'').toUpperCase()),tok=typeof m.tok==='string'&&m.tok.length===32?m.tok:'',no=()=>c.send(JSON.stringify({t:'err',gone:1,msg:'原本的房間已經關閉，或離開太久了'}));
  if(!r||!tok)return no();
  let id=0,name='';for(const [k,a] of r.away)if(a.tok===tok){id=k;name=a.name;clearTimeout(a.timer);r.away.delete(k);break;}
  if(!id)for(const [k,p] of r.peers)if(p.tok===tok){id=k;name=p.name;p.room=null;p.send(JSON.stringify({t:'closed',why:'taken'}));p.close();break;}   // 舊的連線其實斷了但伺服器還不知道：同一組碼就換成新的這條
  if(!id)return no();
  c.room=r;c.id=id;c.name=name;c.tok=tok;r.peers.set(id,c);c.send(JSON.stringify({t:'room',code:r.code,id,host:false,hostId:r.host.id,tok,re:1}));
  r.host.send(JSON.stringify({t:'peer+',id,name,re:1}));log('回到房間',r.code,name);netlog(r,c,'back',{});}
const code4=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s;do{s='';for(let i=0;i<4;i++)s+=A[Math.random()*A.length|0];}while(rooms.has(s));return s;};
server.on('upgrade',(req,sock)=>{
  if((req.url||'').split('?')[0]!=='/ws'||(req.headers.upgrade||'').toLowerCase()!=='websocket'){sock.destroy();return;}
  const key=req.headers['sec-websocket-key'];if(!key){sock.destroy();return;}
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+wsAccept(key)+'\r\n\r\n');
  const c=new Conn(sock);c.id=NID++;c.room=null;
  const ka=setInterval(()=>c.raw(9,Buffer.alloc(0)),20000); // 保持連線（cloudflared 閒置會斷）
  c.onmsg=s=>{try{onMsg(s);}catch(e){log('不合規矩的訊息，已丟掉',e.message);}};   // 一則壞訊息不能讓整台伺服器停掉
  const onMsg=s=>{let m;try{m=JSON.parse(s);}catch(e){return;}if(!m||typeof m!=='object')return;   // 內容是 null、數字、字串的訊息直接丟掉，以前會讓整台伺服器停掉
    if(!c.room){
      if(m.t==='create'){const code=code4(),r={code,host:c,peers:new Map(),away:new Map(),at:Date.now()};rooms.set(code,r);c.room=r;c.name=String(m.name||'房主').slice(0,16);
        c.send(JSON.stringify({t:'room',code,id:c.id,host:true}));log('建立房間',code,c.name);netlog(r,c,'create',{ua:String(req.headers['user-agent']||'').slice(0,200),via:String(req.headers.host||'').slice(0,80)});}
      else if(m.t==='join'){const r=rooms.get(String(m.code||'').toUpperCase());
        if(!r){c.send(JSON.stringify({t:'err',msg:'找不到這個房間代碼'}));return;}
        if(r.peers.size+r.away.size>=7){c.send(JSON.stringify({t:'err',msg:'房間已滿（最多 8 人）'}));return;}
        if(r.locked){c.send(JSON.stringify({t:'err',msg:'比賽已經開始，等這場打完再加入'}));return;}
        c.room=r;c.name=String(m.name||'玩家').slice(0,16);c.tok=newTok();r.peers.set(c.id,c);
        c.send(JSON.stringify({t:'room',code:r.code,id:c.id,host:false,hostId:r.host.id,tok:c.tok}));
        r.host.send(JSON.stringify({t:'peer+',id:c.id,name:c.name}));log('加入房間',r.code,c.name);netlog(r,c,'join',{ua:String(req.headers['user-agent']||'').slice(0,200),via:String(req.headers.host||'').slice(0,80)});}
      else if(m.t==='rejoin')rejoin(c,m);
      return;}
    const r=c.room;
    if(m.t==='diag'){const now=Date.now();if(now-(c.diagAt||0)<3000||!m.d||typeof m.d!=='object'||s.length>1500)return;c.diagAt=now;netlog(r,c,'diag',{d:m.d});return;} /* 每個人自己回報的狀況：只記錄，不轉送 */
    if(c===r.host){
      if(m.t==='lock'){r.locked=!!m.v;if(m.v)r.matchN=(r.matchN|0)+1;netlog(r,c,m.v?'start':'end',{n:1+r.peers.size});return;}
      if(m.t==='bye'){c.bye=true;c.close();return;}   /* 房主自己按離開（跟斷線分開，成員看到的說明不一樣） */
      if(m.t==='meta'){r.meta={team:m.team===6?6:4,seats:Math.max(1,Math.min(12,m.seats|0))};return;} /* 房間列表顯示用：幾人制、幾個位置有真人 */
      if(m.to!==undefined){const p=r.peers.get(m.to);if(p)p.send(s);}
      else for(const p of r.peers.values())p.send(s);}
    else if(m.t==='bye'){c.bye=true;c.close();}   /* 自己按離開：不保留位子 */
    else if(SYS_T.has(m.t))return;   /* 這些只能由伺服器或房主發；成員送的不轉送，不然可以假裝別人離線或回來 */
    else{m.from=c.id;r.host.send(JSON.stringify(m));}};
  c.onclose=()=>{clearInterval(ka);const r=c.room;if(!r)return;
    if(r.host===c){for(const p of r.peers.values()){p.send(JSON.stringify({t:'closed',why:c.bye?'left':'lost'}));p.close();}for(const a of r.away.values())clearTimeout(a.timer);rooms.delete(r.code);log('房間關閉',r.code);netlog(r,c,'close',{});}
    else{r.peers.delete(c.id);const keep=!!r.locked&&!c.bye;   // 比賽中斷線：位子先留著，房主那邊由電腦代打
      if(keep)r.away.set(c.id,{tok:c.tok,name:c.name,timer:setTimeout(()=>goneNow(r,c.id),AWAY_MS)});
      r.host.send(JSON.stringify(keep?{t:'peer-',id:c.id,name:c.name,away:1}:{t:'peer-',id:c.id,name:c.name}));log('離開房間',r.code,c.name);netlog(r,c,'leave',{});}};
});
function log(...a){console.log(new Date().toLocaleTimeString(),...a);}
server.listen(PORT,()=>{
  console.log(`\n躍空王牌 多人連線伺服器已啟動： http://localhost:${PORT}`);
  console.log('給朋友連：另開一個視窗執行  cloudflared tunnel --url http://localhost:'+PORT);
  console.log('         然後把出現的 https://xxxx.trycloudflare.com 網址傳給朋友\n');});
