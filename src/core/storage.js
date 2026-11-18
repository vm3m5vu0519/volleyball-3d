// localStorage 讀寫（JSON）


export function load(k,d){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d;}catch(e){return d;}}
export function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
