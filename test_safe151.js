/* v152: safety copies trimmed to the newest 3; automatic copies at most every 30 min. Run: node test_safe151.js [index.html] */
const fs=require("fs"),A=require("assert");const f=process.argv[2]||__dirname+"/index.html",html=fs.readFileSync(f,"utf8");
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]),js=blocks.reduce((a,b)=>b.length>a.length?b:a,"");
const mod={exports:{}};new Function("module",js)(mod);const M=mod.exports;let ok=0,bad=0;
function t(n,fn){try{fn();ok++;console.log("ok  "+n);}catch(e){bad++;console.log("FAIL "+n+": "+e.message);}}
const kinds=["auto","daily","update","manual","before restore","recovered","before import"];
const seed=(n,extra=[])=>Array.from({length:n},(_,i)=>({id:i+1,why:kinds[i%kinds.length]})).concat(extra);
t("cap is 3",()=>A.strictEqual(M.L19_SAFE_MAX,3));
t("auto gap is 30 min",()=>A.strictEqual(M.L19_AUTO_GAP,30*60*1000));
t("15 copies -> newest 3 kept",()=>{const r=M.l19PruneList(seed(15));A.deepStrictEqual(r.keep.map(x=>x.id),[15,14,13]);A.strictEqual(r.drop.length,12);});
t("3 or fewer untouched",()=>{A.strictEqual(M.l19PruneList(seed(3)).drop.length,0);A.strictEqual(M.l19PruneList([]).drop.length,0);});
t("unreadable records are not pushed out by newer copies",()=>{const r=M.l19PruneList(seed(15,[{id:2.5,why:"unreadable"}]));A.ok(r.keep.some(x=>x.why==="unreadable"));A.strictEqual(r.keep.filter(x=>x.why!=="unreadable").length,3);});
t("unreadable capped at 3",()=>{const r=M.l19PruneList([1,2,3,4,5].map(i=>({id:i,why:"unreadable"})));A.deepStrictEqual(r.keep.map(x=>x.id),[5,4,3]);});
t("no per-kind 30/14 retention left",()=>{A.ok(!/auto:30,daily:14/.test(html));A.ok(!/l19SafePut\(sn\.data,L19_BOOT_VER,"daily"/.test(html));});
t("newest copy with shifts survives when the 3 newest are empty",()=>{const sh=k=>({"l19hours.v1":JSON.stringify(Array.from({length:k},(_,i)=>({id:"a"+i})))});
 const l=[{id:1,why:"auto",data:sh(5)},{id:2,why:"auto",data:sh(7)},{id:3,why:"recovered",data:sh(0)},{id:4,why:"recovered",data:sh(0)},{id:5,why:"recovered",data:sh(0)}];
 const r=M.l19PruneList(l);A.deepStrictEqual(r.keep.map(x=>x.id),[5,4,3,2]);A.deepStrictEqual(r.drop.map(x=>x.id),[1]);
 const r2=M.l19PruneList(l.concat([{id:6,why:"auto",data:sh(1)}]));A.deepStrictEqual(r2.keep.map(x=>x.id),[6,5,4]);});
t("form draft key does not count as a data change",()=>A.ok(/l19\\.needDraft\)\$\//.test(html)));
t("prune on start",()=>A.ok(/l19SafePrune\(\)\.catch/.test(html)));
t("version is v153",()=>{A.ok(html.includes('var L19_BOOT_VER="v153"'));A.ok(html.includes('APP_VERSION="v153",CACHE_VERSION="l19hours-v153"'));A.ok(fs.readFileSync(require("path").dirname(f)+"/sw.js","utf8").includes('const C="l19hours-v153"'));});
t("no personal name in v152 code",()=>{const R=new RegExp(["dan","iel|scud","der"].join(""),"i");html.split("\n").filter(l=>/v152/.test(l)).forEach(l=>A.ok(!R.test(l),l.slice(0,80)));});
console.log(ok+" passed, "+bad+" failed");process.exit(bad?1:0);
