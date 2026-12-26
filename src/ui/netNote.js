// 多人連線的小提示條（上方置中，不擋畫面、不擋滑鼠）：等待房主、重新連線中。空字串＝收起來
let nnEl=null,nnTx='';
export function netNote(tx){tx=tx||'';if(tx===nnTx)return;nnTx=tx;
  if(!nnEl){if(!tx)return;nnEl=document.createElement('div');nnEl.id='netNote';nnEl.setAttribute('role','status');
    nnEl.style.cssText='position:fixed;top:22%;left:50%;transform:translateX(-50%);z-index:40;background:rgba(11,26,34,.9);color:#fff;border-left:5px solid #ff8a2a;border-radius:6px;font:700 18px/1.4 "Noto Sans TC",sans-serif;padding:9px 22px;pointer-events:none;white-space:nowrap';document.body.appendChild(nnEl);}
  nnEl.hidden=!tx;if(tx)nnEl.textContent=tx;}
