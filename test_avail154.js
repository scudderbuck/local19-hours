/* v154: calendar shows Day vs Night shift for PGP (non-clerk locals) and CWOG (clerk locals) availability,
   in violet tags distinct from the worked-shift dot, plus a "Must sign in at hall" note under the calendar key.
   Run: node test_avail154.js [index.html]   (browser checks use python3 + Playwright + /usr/bin/google-chrome) */
const fs=require("fs"),A=require("assert"),path=require("path"),cp=require("child_process");
const f=path.resolve(process.argv[2]||__dirname+"/index.html"),root=path.dirname(f),html=fs.readFileSync(f,"utf8");
let ok=0,bad=0;
function t(n,fn){try{fn();ok++;console.log("ok   "+n);}catch(e){bad++;console.log("FAIL "+n+": "+e.message);}}
const shots=process.env.V154_SHOTS||"";
t("version is v154 and the service worker cache name matches",()=>{
  A.ok(html.includes('var L19_BOOT_VER="v154"'));A.ok(html.includes('APP_VERSION="v154",CACHE_VERSION="l19hours-v154"'));
  A.ok(fs.readFileSync(path.join(root,"sw.js"),"utf8").includes('const C="l19hours-v154"'));});
t("calendar cells (popup + History) draw the availability tag on its own line",()=>{
  A.strictEqual((html.match(/<\/span>\$\{calCwBadge\(c\.date,cw,pg\)\}/g)||[]).length,2);
  A.ok(!html.includes("${c.day}${calCwBadge(c.date,cw,pg)}"));});
t("availability tags use violet, not the worked-shift dot color",()=>{
  A.ok(/\.cal button\.cd \.avs[^}]*background:#6d28d9/.test(html));A.ok(html.includes("Must sign in at hall"));});
t("no personal name, email or username in the v154 code",()=>{const R=new RegExp(["dan","iel|scud","der"].join(""),"i");
  html.split("\n").filter(l=>/v154/.test(l)).forEach(l=>A.ok(!R.test(l),l.slice(0,80)));});
const PY=fs.readFileSync(path.join(__dirname,"test_avail154_browser.py"),"utf8");
let R=[];
try{const o=cp.execFileSync("python3",["-",root,shots],{input:PY,encoding:"utf8",timeout:900000,maxBuffer:64*1024*1024});R=JSON.parse(o.slice(o.lastIndexOf("RESULT")+6));}
catch(e){bad++;console.log("FAIL browser run: "+String(e.stderr||e.message).slice(-1500));}
const tag=(c,s)=>c&&c.tags.length===1&&c.tags[0].txt===s;
const lum=rgb=>{const m=String(rgb).match(/\d+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
for(const r of R){
  const W=r.w+"px "+r.scheme, L="Local "+r.local;
  t(W+" "+L+": no page errors",()=>A.deepStrictEqual(r.errors,[]));
  for(const sc of ["pop","hist"]){
    const nm=sc==="pop"?"calendar popup":"History calendar", C=r[sc+"Cells"], K=r[sc+"Key"];
    if(r.kind==="pgp"){
      t(W+" "+L+" "+nm+": PGP Day shows PD, PGP Night shows PN, both shows PD/N",()=>{
        A.ok(tag(C["2026-12-22"],"PD"),JSON.stringify(C["2026-12-22"]));A.ok(/\bavd\b/.test(C["2026-12-22"].cls));
        A.ok(tag(C["2026-12-23"],"PN"),JSON.stringify(C["2026-12-23"]));A.ok(/\bavn\b/.test(C["2026-12-23"].cls));
        A.ok(tag(C["2026-12-24"],"PD/N"),JSON.stringify(C["2026-12-24"]));A.ok(/\bavb\b/.test(C["2026-12-24"].cls));
        A.notStrictEqual(C["2026-12-22"].tags[0].bg+C["2026-12-22"].tags[0].color,C["2026-12-23"].tags[0].bg+C["2026-12-23"].tags[0].color,"day and night tags look the same");});
      t(W+" "+L+" "+nm+": screen reader labels say PGP day shift / night shift",()=>{
        A.ok(/PGP day shift/.test(C["2026-12-22"].label),C["2026-12-22"].label);
        A.ok(/PGP night shift/.test(C["2026-12-23"].label),C["2026-12-23"].label);
        A.ok(/PGP day and night shift/.test(C["2026-12-24"].label),C["2026-12-24"].label);});
      t(W+" "+L+" "+nm+": key explains PD / PN / PD/N",()=>{
        A.ok(K.key.includes("PGP Day shift")&&K.key.includes("PGP Night shift")&&K.key.includes("Day & Night"),K.key);A.ok(!/CWOG/.test(K.key),K.key);});
    }else{
      t(W+" "+L+" clerk "+nm+": CWOG Day shows CD, CWOG Night shows CN",()=>{
        A.ok(tag(C["2026-12-22"],"CD"),JSON.stringify(C["2026-12-22"]));A.ok(/\bavd\b/.test(C["2026-12-22"].cls));
        A.ok(tag(C["2026-12-23"],"CN"),JSON.stringify(C["2026-12-23"]));A.ok(/\bavn\b/.test(C["2026-12-23"].cls));
        A.ok(/CWOG day shift/.test(C["2026-12-22"].label),C["2026-12-22"].label);A.ok(/CWOG night shift/.test(C["2026-12-23"].label),C["2026-12-23"].label);});
      t(W+" "+L+" clerk "+nm+": key explains CD / CN and keeps CWOG (no PGP)",()=>{
        A.ok(K.key.includes("CWOG Day shift")&&K.key.includes("CWOG Night shift"),K.key);A.ok(!/PGP/.test(K.key),K.key);});
    }
    t(W+" "+L+" "+nm+": availability tags are a different color from the worked-shift dot",()=>{
      const dot=C["2026-12-21"].dot;A.ok(dot,"no worked dot on 12/21");A.strictEqual(C["2026-12-21"].tags.length,0);
      for(const d of Object.keys(C))for(const g of C[d].tags){A.notStrictEqual(g.bg,dot,d+" tag bg equals worked dot");
        if(!/rgba\(0, 0, 0, 0\)/.test(g.bg))A.ok(contrast(g.bg,g.color)>=4.5,d+" tag contrast "+contrast(g.bg,g.color).toFixed(2));}});
    t(W+" "+L+" "+nm+": tags fit inside the day cell (no overflow or wrap)",()=>{
      for(const d of Object.keys(C)){A.ok(!C[d].cellOver,d+" cell overflow");for(const g of C[d].tags)A.ok(!g.over&&!g.wrap,d+" tag "+g.txt+" overflow/wrap");}
      A.ok(!K.docOver,"page wider than screen");A.ok(!K.noteOver,"note overflow");});
    t(W+" "+L+" "+nm+": \"Must sign in at hall\" note is visible right under the calendar key",()=>{
      A.strictEqual(K.note,"Must sign in at hall");A.ok(K.noteVisible);A.ok(K.noteAfterKey);});
  }
  if(r.kind==="pgp"){
    t(W+" "+L+": popup selected-day panel says Day shift / Night shift and can remove each",()=>{
      A.ok(/PGP Day shift: available, no job/.test(r.popDay["2026-12-22"]));A.ok(/Remove PGP Day shift/.test(r.popDay["2026-12-22"]));
      A.ok(/PGP Night shift: available, no job/.test(r.popDay["2026-12-23"]));A.ok(/Remove PGP Night shift/.test(r.popDay["2026-12-23"]));
      A.ok(/Remove PGP Day shift/.test(r.popDay["2026-12-24"])&&/Remove PGP Night shift/.test(r.popDay["2026-12-24"]));});
    t(W+" "+L+": History selected-day panel says Day shift / Night shift with remove",()=>{
      A.ok(/Available, no job · Day shift/.test(r.histDay["2026-12-22"]));A.ok(/Remove PGP day/.test(r.histDay["2026-12-22"]));
      A.ok(/Available, no job · Night shift/.test(r.histDay["2026-12-23"]));});
    t(W+" "+L+": marking Night from the popup gives that day a PN tag",()=>{
      A.ok(tag(r.markedNight,"PN"),JSON.stringify(r.markedNight));A.ok(/PGP night shift/.test(r.markedNight.label));A.ok(/PGP Night shift: available, no job/.test(r.markedNightDay));});
  }else{
    t(W+" "+L+" clerk: selected-day panel says CWOG Day shift / Night shift",()=>{
      A.ok(/No work provided · Day shift/.test(r.popDay["2026-12-22"]));A.ok(/No work provided · Night shift/.test(r.popDay["2026-12-23"]));
      A.ok(/No work provided · Day shift/.test(r.histDay["2026-12-22"]));A.ok(/No work provided · Night shift/.test(r.histDay["2026-12-23"]));
      A.ok(/Remove CWOG day/.test(r.popDay["2026-12-23"]));});
    t(W+" "+L+" clerk: marking Night from the popup gives that day a CN tag",()=>{
      A.ok(tag(r.markedNight,"CN"),JSON.stringify(r.markedNight));A.ok(/CWOG night shift/.test(r.markedNight.label));A.ok(!/PGP/.test(r.popText29));});
  }
}
t("browser covered Local 19 and Local 52 at 390px (light + dark) and 320px",()=>A.strictEqual(R.length,6));
console.log("\n"+ok+" passed, "+bad+" failed");process.exit(bad?1:0);
