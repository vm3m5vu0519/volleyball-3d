// localStorage 讀寫（JSON）；寫入後同步到伺服器存檔（只有從遊戲伺服器開的網頁才會同步，見 core/cloud.js）
import { cloudKv } from './cloud.js';

export function load(k,d){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d;}catch(e){return d;}}
export function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}cloudKv();}
