// IndexedDB 讀寫（自訂角色模型）；存／刪之後同步到伺服器存檔（見 core/cloud.js）
import { cloudFile, cloudFileDel } from './cloud.js';

export let skinDB=null;
export function idb(){return new Promise((ok,no)=>{if(skinDB)return ok(skinDB);try{const r=indexedDB.open('vb-skins',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('skins',{keyPath:'id'});r.onsuccess=()=>{skinDB=r.result;ok(skinDB);};r.onerror=()=>no(r.error);}catch(e){no(e);}});}
export function idbAll(){return idb().then(db=>new Promise((ok,no)=>{const q=db.transaction('skins').objectStore('skins').getAll();q.onsuccess=()=>ok(q.result||[]);q.onerror=()=>no(q.error);}));}
export function idbPut(rec){return idb().then(db=>new Promise((ok,no)=>{const t=db.transaction('skins','readwrite');t.objectStore('skins').put(rec);t.oncomplete=()=>{cloudFile('skins',rec);ok();};t.onerror=()=>no(t.error);}));}
export function idbDel(id){return idb().then(db=>new Promise((ok,no)=>{const t=db.transaction('skins','readwrite');t.objectStore('skins').delete(id);t.oncomplete=()=>{cloudFileDel('skins',id);ok();};t.onerror=()=>no(t.error);}));}
