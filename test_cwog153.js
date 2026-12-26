/* v154: calendar shows CWOG for clerk locals and PGP (instead of CWOG) for non-clerk locals.
   Run: node test_cwog153.js [index.html]   (browser checks use python3 + Playwright + /usr/bin/google-chrome) */
const fs=require("fs"),A=require("assert"),path=require("path"),cp=require("child_process");
const f=path.resolve(process.argv[2]||__dirname+"/index.html"),root=path.dirname(f),html=fs.readFileSync(f,"utf8");
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]),js=blocks.reduce((a,b)=>b.length>a.length?b:a,"");
const store={};global.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];},key:i=>Object.keys(store)[i]??null,get length(){return Object.keys(store).length;}};
const mod={exports:{}};new Function("module",js+";module.exports.__job=jobSelectHtml;module.exports.__x=1;")(mod);const M=mod.exports;
let ok=0,bad=0;
function cwogOnT(){const src=(html.match(/function cwogOn\(\)\{[^}]*\}/)||[""])[0];if(!src)throw new Error("cwogOn source not found");const f=new Function("curLocal","isClerkLocal","entries","isCwog","isClerkJob",src+";return cwogOn();") ;return f(()=>store["l19.local"],M.isClerkLocal,[],M.isCwog,()=>false);}
function t(n,fn){try{fn();ok++;console.log("ok   "+n);}catch(e){bad++;console.log("FAIL "+n+": "+e.message);}}
const CLERK=["52","40","63","34"],NONCLERK=Object.keys(M.LOCALS).filter(n=>!CLERK.includes(n));
t("version is v154 and the service worker cache name matches",()=>{
  A.ok(html.includes('var L19_BOOT_VER="v154"'));A.ok(html.includes('APP_VERSION="v154",CACHE_VERSION="l19hours-v154"'));
  A.ok(fs.readFileSync(path.join(root,"sw.js"),"utf8").includes('const C="l19hours-v154"'));});
t("clerk locals are exactly the kind clerk locals (52, 40, 63, 34)",()=>{
  A.deepStrictEqual(Object.keys(M.LOCALS).filter(n=>M.LOCALS[n].kind==="clerk").sort(),CLERK.slice().sort());});
for(const n of CLERK)t("Local "+n+" (clerk): CWOG on, PGP off",()=>{store["l19.local"]=n;A.strictEqual(M.isClerkLocal(n),true);A.strictEqual(cwogOnT(),true);A.strictEqual(M.pgpOn(n),false);});
for(const n of NONCLERK)t("Local "+n+" ("+M.LOCALS[n].kind+", non-clerk): CWOG off, PGP on",()=>{store["l19.local"]=n;A.strictEqual(M.isClerkLocal(n),false);A.strictEqual(cwogOnT(),false);A.strictEqual(M.pgpOn(n),true);});
t("non-clerk set includes 19, 23, 98 and the mixed longshore/clerk locals 14, 29, 46",()=>{for(const n of ["19","23","98","14","29","46"])A.ok(NONCLERK.includes(n),n);});
t("CWOG no longer turns on just because clerk jobs or CWOG entries were logged",()=>{
  A.ok(!/function cwogOn\(\)\{return curLocal\(\)==="52"\|\|entries\.some/.test(html));});
t("CWOG job option in Add: clerk locals only",()=>{
  for(const n of CLERK)A.ok(M.__job(n).includes("CWOG"),"Local "+n);
  for(const n of NONCLERK)A.ok(!M.__job(n).includes("CWOG"),"Local "+n);});
t("calendar markup routes through the v154 clerk/PGP helpers",()=>{
  A.strictEqual((html.match(/pg=calPgpSet\(\),cells=/g)||[]).length,2);
  A.ok(html.includes("calDayHtml(pd,pgpOn(curLocal()))"));A.ok(html.includes("+calDayHtml(cd,false)+")||html.includes("${calDayHtml(cd,false)}</div>"));/* v154: History panel wrapped in a card */
  A.ok((html.match(/calMonthHtml\(/g)||[]).length>=3);});
store["l19.local"]="19";
const PY=fs.readFileSync(path.join(__dirname,"test_cwog153_browser.py"),"utf8");
let R=[];
try{const o=cp.execFileSync("python3",["-",root],{input:PY,encoding:"utf8",timeout:900000,maxBuffer:64*1024*1024});R=JSON.parse(o.slice(o.lastIndexOf("RESULT")+6));}
catch(e){bad++;console.log("FAIL browser run: "+String(e.stderr||e.message).slice(-1500));}
const cnt=(s,w)=>(String(s).match(new RegExp(w,"g"))||[]).length;
for(const r of R.filter(x=>x.kind==="clerk")){
  t("browser Local "+r.local+" clerk: no page errors",()=>A.deepStrictEqual(r.errors,[]));
  t("browser Local "+r.local+" clerk: calendar popup shows CWOG and not PGP",()=>{A.ok(/CWOG/.test(r.pop),r.pop.slice(-400));A.ok(!/PGP/.test(r.pop),r.pop.slice(-400));A.strictEqual(r.popHtmlHasPga,false);});
  t("browser Local "+r.local+" clerk: Mark Day saves a CWOG entry and the day gets the C marker",()=>{A.strictEqual(r.savedCwog,1);A.ok(/Remove CWOG day/.test(r.afterMark),r.afterMark.slice(-300));A.ok(r.cell&&/\bcw\b/.test(r.cell.cls),JSON.stringify(r.cell));A.ok(/CWOG/.test(r.cell.label));});
  t("browser Local "+r.local+" clerk: History calendar key shows CWOG, not PGP",()=>{A.ok(/CWOG/.test(r.hist),r.hist.slice(0,400));A.ok(!/PGP/.test(r.hist),r.hist.slice(0,400));});
  t("browser Local "+r.local+" clerk: Add form shows the CWOG button, no PGP button",()=>{A.strictEqual(r.addCwog,true);A.strictEqual(r.addPgp,false);});
}
for(const r of R.filter(x=>x.kind==="nonclerk")){
  t("browser Local "+r.local+" non-clerk: no page errors",()=>A.deepStrictEqual(r.errors,[]));
  t("browser Local "+r.local+" non-clerk: calendar popup shows PGP instead of CWOG",()=>{A.ok(/PGP/.test(r.pop),r.pop.slice(-400));A.ok(!/CWOG/.test(r.pop),r.pop.slice(-400));A.ok(/PGP: available, no job/.test(r.pop));A.ok(/data-pga="day"/.test(r.popHtml));A.ok(!/data-cwa/.test(r.popHtml));});
  t("browser Local "+r.local+" non-clerk: Mark Day saves a PGP marker (not a shift) and the day gets the P marker",()=>{
    A.strictEqual(r.savedPgp.length,1);A.strictEqual(r.savedPgp[0].date,"2026-12-22");A.strictEqual(r.savedPgp[0].sh,"day");A.strictEqual(r.savedEntries,0);
    A.ok(r.cell&&/\bcw\b/.test(r.cell.cls),JSON.stringify(r.cell));A.ok(/PGP day/.test(r.cell.label),JSON.stringify(r.cell));A.ok(/P/.test(r.cell.txt),JSON.stringify(r.cell));});
  t("browser Local "+r.local+" non-clerk: popup lists the saved PGP day only once (no duplicate PGP)",()=>{
    A.strictEqual(cnt(r.afterMarkHtml,'class="badge pgqg"'),1,r.afterMark.slice(-400));A.ok(/Remove PGP/.test(r.afterMark));A.ok(!/CWOG/.test(r.afterMark));});
  t("browser Local "+r.local+" non-clerk: weekend says PGP isn't given on weekends",()=>{A.ok(/PGP isn't given on weekends/.test(r.weekend),r.weekend.slice(-300));A.ok(!/CWOG/.test(r.weekend));});
  t("browser Local "+r.local+" non-clerk: History calendar key shows PGP once, no CWOG",()=>{
    const key=(r.histHtml.match(/<div class="cwl"[\s\S]*?<\/div>/)||[""])[0];A.ok(key,"no key");
    A.ok(key.includes("PGP Day shift")&&key.includes("PGP Night shift"),key);/* v154: key lists PGP Day/Night shift */A.ok(!/CWOG/.test(key),key);A.ok(!/CWOG/.test(r.hist),r.hist.slice(0,500));});
  t("browser Local "+r.local+" non-clerk: History calendar day shows the PGP marker once with remove",()=>{
    A.ok(/Remove PGP day/.test(r.histDay),r.histDay.slice(-400));A.ok(!/CWOG/.test(r.histDay));
    A.strictEqual(cnt(r.histDay,"Available, no job"),1,r.histDay.slice(-500));});
  t("browser Local "+r.local+" non-clerk: Add form has PGP, no CWOG button; Week shows the PGP card",()=>{
    A.strictEqual(r.addCwog,false);A.strictEqual(r.addPgp,true);A.strictEqual(r.weekPgpCard,true);});
}
for(const r of R.filter(x=>x.kind==="savedcwog")){
  t("browser Local 19 with a CWOG entry saved earlier: entry is kept unchanged",()=>{A.strictEqual(r.savedEntries.length,1);A.strictEqual(r.savedEntries[0].job,"CWOG (10-hr guarantee)");A.strictEqual(r.savedEntries[0].id,"cwx1");});
  t("browser Local 19 with a saved CWOG entry: day keeps its C marker, no CWOG mark/remove controls offered",()=>{
    A.ok(r.cell&&/\bcw\b/.test(r.cell.cls),JSON.stringify(r.cell));A.ok(!/data-cwa|data-cwx/.test(r.popHtml));A.ok(/PGP/.test(r.pop));});
}
for(const r of R.filter(x=>x.kind==="clerkpgp")){
  t("browser Local 52 clerk with a PGP marker saved earlier: calendar shows CWOG, no PGP marker; marker kept",()=>{
    A.ok(/CWOG/.test(r.pop));A.ok(!/PGP/.test(r.pop),r.pop.slice(-300));A.ok(r.cell&&!/PGP/.test(r.cell.label));A.strictEqual(r.savedPgp,1);});
}
console.log("\n"+ok+" passed, "+bad+" failed");process.exit(bad?1:0);
