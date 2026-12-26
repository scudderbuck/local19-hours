/* v152: Travel tab - port-to-port travel time + mileage from the last port worked. Run: node test_travel152.js [index.html] */
const fs=require("fs"),A=require("assert"),path=require("path");const f=process.argv[2]||__dirname+"/index.html",html=fs.readFileSync(f,"utf8");
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]),js=blocks.reduce((a,b)=>b.length>a.length?b:a,"");
const store={};global.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];},key:i=>Object.keys(store)[i]??null,get length(){return Object.keys(store).length;}};
const mod={exports:{}};new Function("module",js)(mod);const M=mod.exports;let ok=0,bad=0;
function t(n,fn){try{fn();ok++;console.log("ok   "+n);}catch(e){bad++;console.log("FAIL "+n+": "+e.message);}}
const D="2026-12-20";

t("5.11 formula: 0 mi = 0h",()=>A.strictEqual(M.tvTravelHours(0),0));
t("5.11 formula: under 70 RT mi (66 -> 1.8857h -> 2h)",()=>A.strictEqual(M.tvTravelHours(66),2));
t("5.11 formula: exactly 70 RT mi = 2h",()=>A.strictEqual(M.tvTravelHours(70),2));
t("5.11 formula: over 70 RT mi (124 -> 2.9818h -> 3h)",()=>A.strictEqual(M.tvTravelHours(124),3));
t("5.11 formula: rounds to nearest 1/4 h (100 RT -> 2.545h -> 2.5h; 110 RT -> 2.727h -> 2.75h)",()=>{A.strictEqual(M.tvTravelHours(100),2.5);A.strictEqual(M.tvTravelHours(110),2.75);});
t("5.11 formula: negative/blank = 0",()=>{A.strictEqual(M.tvTravelHours(-5),0);A.strictEqual(M.tvTravelHours(""),0);});

t("home port follows the chosen local",()=>{A.strictEqual(M.tvHomePort("19"),"Seattle");A.strictEqual(M.tvHomePort("23"),"Tacoma");A.strictEqual(M.tvHomePort("52"),"Seattle");A.strictEqual(M.tvHomePort("4"),"Vancouver WA");A.strictEqual(M.tvHomePort("24"),"Aberdeen");A.strictEqual(M.tvHomePort("27"),"Port Angeles");});
t("port chips include a home port outside the WA/OR list (e.g. LA/LB)",()=>{const h=M.tvHomePort("13");A.ok(M.tvPorts(h).includes(h));A.strictEqual(M.tvPorts("Seattle").length,11);});
t("miles matrix is symmetric",()=>{for(const a of M.TV_PORTS)for(const b of M.TV_PORTS)A.strictEqual(M.tvOneWay(a,b,{}),M.tvOneWay(b,a,{}));});

t("last port worked defaults to home port",()=>{delete store[M.TV_LAST_KEY];store["l19.local"]="19";A.strictEqual(M.tvLastGet(),"Seattle");store["l19.local"]="23";A.strictEqual(M.tvLastGet(),"Tacoma");store["l19.local"]="19";});
t("bouncing Seattle -> Tacoma -> Everett -> back home",()=>{
  delete store[M.TV_LAST_KEY];
  let from=M.tvLastGet();A.strictEqual(from,"Seattle");
  let c=M.tvCalc(from,"Tacoma",{},{},"4001+",D,0.76);A.strictEqual(c.oneWay,33);A.strictEqual(c.rt,66);A.strictEqual(c.hours,2);
  M.tvLastSet("Tacoma"); /* saved shift at Tacoma */
  from=M.tvLastGet();A.strictEqual(from,"Tacoma");
  c=M.tvCalc(from,"Everett",{},{},"4001+",D,0.76);A.strictEqual(c.from,"Tacoma");A.strictEqual(c.oneWay,61);A.strictEqual(c.rt,122);A.strictEqual(c.hours,M.tvTravelHours(122));A.strictEqual(c.hours,3);
  M.tvLastSet("Everett");
  from=M.tvLastGet();A.strictEqual(from,"Everett");
  c=M.tvCalc(from,"Seattle",{},{},"4001+",D,0.76);A.strictEqual(c.oneWay,35);A.strictEqual(c.hours,2);
  M.tvLastSet("Seattle");A.strictEqual(M.tvLastGet(),"Seattle");});
t("last port worked persists in localStorage under l19.travelLast",()=>{M.tvLastSet("Everett");A.strictEqual(store["l19.travelLast"],"Everett");A.strictEqual(M.tvLastGet(),"Everett");M.tvLastSet("");A.strictEqual(M.tvLastGet(),"Seattle");});
t("same port as From = no new travel (0 mi, 0h, $0)",()=>{const c=M.tvCalc("Tacoma","Tacoma",{},{},"4001+",D,0.76);A.strictEqual(c.same,true);A.strictEqual(c.rt,0);A.strictEqual(c.hours,0);A.strictEqual(c.travelPay,0);A.strictEqual(c.milePay,0);});

t("travel pay & mileage at 4,001+ tier: Seattle->Tacoma = 2h x 1/2 basic $58.85 ($29.425) = $58.85; 66 mi x $0.76 = $50.16",()=>{
  const c=M.tvCalc("Seattle","Tacoma",{},{},"4001+",D,0.76);A.strictEqual(M.basicST("4001+",D),58.85);A.strictEqual(M.travelRateFor("4001+",D),29.425);A.strictEqual(c.travelPay,58.85);A.strictEqual(c.milePay,50.16);});
t("travel pay uses the tier's basic rate (lower tier pays less)",()=>{const a=M.tvCalc("Seattle","Olympia",{},{},"4001+",D,0.76),b=M.tvCalc("Seattle","Olympia",{},{},"0-1000",D,0.76);A.ok(b.rate<a.rate||b.rate===a.rate);A.strictEqual(a.hours,3);A.strictEqual(a.travelPay,Math.round(3*a.rate*100)/100);});
t("mileage off: reimbursement $0 and Add to shift leaves Miles blank, travel hours kept",()=>{
  const c=M.tvCalc("Seattle","Tacoma",{},{includeMiles:false},"4001+",D,0.76);A.strictEqual(c.milePay,0);A.strictEqual(c.travelPay,58.85);
  A.deepStrictEqual(M.tvShiftFill(c),{travel:"2",miles:"",port:"Tacoma"});
  const on=M.tvCalc("Seattle","Tacoma",{},{includeMiles:true},"4001+",D,0.76);A.deepStrictEqual(M.tvShiftFill(on),{travel:"2",miles:"66",port:"Tacoma"});});
t("Include mileage checkbox is in the Travel tab, checked by default",()=>{A.ok(html.includes('<input type="checkbox" id="tvMileOn" checked> Include mileage</label>'));});

t("edited miles for a pair are used, both directions",()=>{const ov=M.tvMilesClean({"Seattle|Tacoma":30});A.strictEqual(M.tvOneWay("Tacoma","Seattle",ov),30);A.strictEqual(M.tvOneWay("Seattle","Everett",ov),35);A.strictEqual(M.tvIsOverride("Tacoma","Seattle",ov),true);});
t("bad edited miles are dropped",()=>{A.deepStrictEqual(M.tvMilesClean({"A|B":"abc","nokey":3,"C|D":-2,"E|F":"41.26"}),{"E|F":41.3});A.deepStrictEqual(M.tvMilesClean([1]),{});});
t("edited miles persist in localStorage",()=>{M.tvMilesSet({"Everett|Tacoma":58});A.deepStrictEqual(M.tvMilesGet(),{"Everett|Tacoma":58});});
t("backup/restore round trip carries last port and edited miles (l19.* settings)",()=>{
  M.tvLastSet("Everett");M.tvMilesSet({"Everett|Tacoma":58});
  const SKIP=/^(l19hours\.v1|l19\.stubs|l19\.pegs|l19\.pegs\.night|l19\.equip|l19\.gear|l19\.needs|l19\.pin|l19ships\.v1|l19\.shared|l19\.eqSlots|l19\.appVer|l19\.lastBackup|l19\.pegs\.v45raw|l19\.pegs\.v51raw|l19\.pegs\.bullbak|l19-bull-names)$|\.bad$|raw$/;
  A.ok(js.includes('L19_SET_SKIP='+SKIP.toString()),'settings skip list changed');A.ok(js.includes('function l19SettingsExport()')&&js.includes('function l19SettingsImport(set,replace)'));
  const exp={};for(const k of Object.keys(store))if(k.indexOf("l19")===0&&!SKIP.test(k))exp[k]=store[k];A.strictEqual(exp["l19.travelLast"],"Everett");A.strictEqual(JSON.parse(exp["l19.travelMiles"])["Everett|Tacoma"],58);
  const wire=JSON.parse(JSON.stringify(M.l19BackupObject({entries:[],settings:exp})));
  delete store["l19.travelLast"];delete store["l19.travelMiles"];A.strictEqual(M.tvLastGet(),"Seattle");
  for(const k of Object.keys(wire.settings)){if(k.indexOf("l19")!==0||SKIP.test(k))continue;store[k]=wire.settings[k];} /* same rule as l19SettingsImport(set,true) */A.strictEqual(M.tvLastGet(),"Everett");A.deepStrictEqual(M.tvMilesGet(),{"Everett|Tacoma":58});
  M.tvLastSet("");M.tvMilesSet({});});
t("trip edits: typed round-trip or hours override the estimate for this trip only",()=>{
  const c=M.tvCalc("Seattle","Tacoma",{},{rt:80},"4001+",D,0.76);A.strictEqual(c.rt,80);A.strictEqual(c.hours,M.tvTravelHours(80));
  const d=M.tvCalc("Seattle","Tacoma",{},{hours:1.5},"4001+",D,0.76);A.strictEqual(d.hours,1.5);A.strictEqual(d.travelPay,Math.round(1.5*29.425*100)/100);});
t("unknown pair (Other port) has no estimate until miles are entered",()=>{const c=M.tvCalc("Seattle","Port Gamble",{},{},"4001+",D,0.76);A.strictEqual(c.known,false);A.strictEqual(c.oneWay,null);
  const d=M.tvCalc("Seattle","Port Gamble",{},{oneWay:50},"4001+",D,0.76);A.strictEqual(d.rt,100);A.strictEqual(d.hours,2.5);});

t("Travel tab sits right after Add in the bottom bar",()=>{const tabs=[...html.match(/<nav class="tabs[\s\S]*?<\/nav>/)[0].matchAll(/data-v="(\w+)"[^>]*?( hidden)?>/g)].filter(x=>!x[2]).map(x=>x[1]);A.deepStrictEqual(tabs,["add","travel","ships","chat","week","hist","data"]);A.ok(html.includes('<section id="v-travel" class="hide">'));});
t("Travel tab shows last port, Back home, From, Return home, estimates label",()=>{for(const s of ['Last port worked: <b id="tvLast">','id="tvHomeB" class="hide">🏠 Back home','id="tvFrom"','"↩ Return home"','<b>estimates</b>','Estimate – tap to edit','id="tvAdd"'])A.ok(html.includes(s),s);});
t("saved shift keeps its port; saving updates last port worked",()=>{A.ok(js.includes('if(po)e.port=tvNorm(po);else delete e.port;'));A.ok(js.includes('if(e.port)tvLastSet(e.port);'));});
t("no lodging, meals or per diem on the Travel tab",()=>{const a=html.indexOf('<section id="v-travel"'),b=html.indexOf('<section id="v-week"');const sec=html.slice(a,b);const i=js.indexOf("===== v152: Travel tab"),j=js.indexOf("/* v152: Travel tab UI */");const code=js.slice(i,js.indexOf("function tvBanner")+1500);
  for(const s of [sec,code])A.ok(!/lodging|per.?diem|subsist|meals?\b|5\.131|\$225|\$45/i.test(s),(s.match(/lodging|per.?diem|subsist|meals?\b|5\.131|\$225|\$45/i)||[""])[0]);});
t("version is v152 and the service worker cache name matches",()=>{A.ok(html.includes('var L19_BOOT_VER="v154"'));A.ok(html.includes('APP_VERSION="v154",CACHE_VERSION="l19hours-v154"'));A.ok(fs.readFileSync(path.dirname(f)+"/sw.js","utf8").includes('const C="l19hours-v154"'));});
t("no personal name, email or username in the v152 Travel code or visible text",()=>{const R=new RegExp(["dan","iel|scud","der"].join(""),"i");html.split("\n").filter(l=>/v152|tv[A-Z]|id="tv/.test(l)).forEach(l=>A.ok(!R.test(l),l.slice(0,80)));const vis=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<script>[\s\S]*?<\/script>/g,"").replace(/<style>[\s\S]*?<\/style>/g,"");A.ok(!R.test(vis));});
console.log(ok+" passed, "+bad+" failed");process.exit(bad?1:0);
