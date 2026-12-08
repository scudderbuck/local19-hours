/* v150: UT man = Skill 1 pay (same as Sweeper), 8 h default; one-time fill of blank-rate saved UT man shifts. Run: node test_utman150.js [index.html] */
const fs=require("fs"),A=require("assert"),path=require("path");
const file=process.argv[2]||path.join(__dirname,"index.html"),dir=path.dirname(file);
const html=fs.readFileSync(file,"utf8"),sw=fs.readFileSync(path.join(dir,"sw.js"),"utf8");
const js=(html.match(/<script>([\s\S]*?)<\/script>/g)||[]).map(s=>s.replace(/^<script>/,"").replace(/<\/script>$/,"")).sort((a,b)=>b.length-a.length)[0];
function mem(){const s={};return{getItem(k){return Object.prototype.hasOwnProperty.call(s,k)?s[k]:null;},setItem(k,v){s[k]=String(v);},removeItem(k){delete s[k];},_s:s};}
global.localStorage=mem();
const m={exports:{}};new Function("module",js)(m);const L=m.exports;
let pass=0,fail=0;function t(n,f){try{f();pass++;console.log("PASS "+n);}catch(e){fail++;console.log("FAIL "+n+" :: "+e.message);}}
t("version is v150 and the service worker cache name matches",()=>{A.strictEqual(L.APP_VERSION,"v150");A.strictEqual(L.L19_BOOT_VER,"v150");A.strictEqual(L.CACHE_VERSION,"l19hours-v150");A.ok(sw.includes('const C="l19hours-v150"'));});
t("UT man is Skill 1, same rates as Sweeper",()=>{A.strictEqual(L.jobClass("UT man"),"Skill 1");for(const sh of["1st","2nd","3rd"])A.deepStrictEqual(L.defaultRates("UT man",sh,"4001+","2026-12-07"),L.defaultRates("Sweeper",sh,"4001+","2026-12-07"));});
t("UT man defaults to 8 h (not a 10-h job); Sweeper stays 10 h",()=>{A.strictEqual(L.jobDefHours("UT man","1st"),8);A.ok(!L.DEFH_10.includes("UT man"));A.strictEqual(L.jobDefHours("Sweeper","1st"),10);});
t("weekday 1st 8 h at 4,001+ pays $490.00",()=>{const d=L.defaultRates("UT man","1st","4001+","2026-12-07");A.strictEqual(L.entryPay({job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:d.rate.toFixed(2),otRate:d.otRate.toFixed(2)}),490);});
t("migration fills blank UT man rates by date/shift/tier and leaves other entries alone",()=>{
 const l=[{id:"a",job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:"",otRate:""},{id:"b",job:"UT man",shift:"2nd",date:"2025-12-08",hours:8},
  {id:"c",job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:"55.00",otRate:""},{id:"d",job:"Stevedore",shift:"1st",date:"2026-12-07",hours:8,rate:""},
  {id:"e",job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:"",otRate:"99.00"}];
 const before=JSON.stringify([l[2],l[3]]);
 A.strictEqual(L.utRateMigrate(l,"4001+"),3);
 A.strictEqual(l[0].rate,"61.25");A.strictEqual(l[0].otRate,"91.88");A.strictEqual(l[0].utRate150,"v150");
 A.strictEqual(l[1].rate,"79.00");A.strictEqual(l[1].otRate,"88.88"); /* 2025-26 Skill 1 2nd shift */
 A.strictEqual(JSON.stringify([l[2],l[3]]),before);
 A.strictEqual(l[4].rate,"61.25");A.strictEqual(l[4].otRate,"99.00");});
t("migration is idempotent and never refills a rate the user cleared",()=>{const l=[{job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:""}];L.utRateMigrate(l,"4001+");l[0].rate="";A.strictEqual(L.utRateMigrate(l,"4001+"),0);A.strictEqual(l[0].rate,"");});
t("load migration runs once (flag l19.utRate150)",()=>{localStorage.removeItem(L.UT_RATE_FLAG);const l=[{job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:""}];A.strictEqual(L.utRateLoadMigrate(l),1);A.strictEqual(localStorage.getItem(L.UT_RATE_FLAG),"1");const l2=[{job:"UT man",shift:"1st",date:"2026-12-07",hours:8,rate:""}];A.strictEqual(L.utRateLoadMigrate(l2),0);A.strictEqual(l2[0].rate,"");});
t("tier follows the app rule: manual tier, or auto from starting + logged hours",()=>{localStorage.setItem("l19.tierMode","manual");localStorage.setItem("l19hours.tier","0-1000");A.strictEqual(L.utRateTier([]),"0-1000");
 localStorage.setItem("l19.tierMode","auto");localStorage.setItem("l19.startHrs","3990");A.strictEqual(L.utRateTier([{hours:8}]),"2001-4000");A.strictEqual(L.utRateTier([{hours:11}]),"4001+");
 localStorage.removeItem("l19.tierMode");localStorage.removeItem("l19hours.tier");A.strictEqual(L.utRateTier([]),"4001+");});
t("v150 code has no personal name",()=>{const i=js.indexOf("/* v150: UT man pay fix");const k=js.indexOf("if(typeof document!==\"undefined\"){\nconst $");A.ok(i>0&&k>i);A.ok(!new RegExp(["dan","iel"].join("")+"|"+["scud","der"].join(""),"i").test(js.slice(i,k)));const u=js.slice(js.indexOf('["UT man"'),js.indexOf('["Heavy bull"'));A.ok(!new RegExp(["dan","iel"].join("")+"|"+["scud","der"].join(""),"i").test(u));});
console.log(pass+" passed, "+fail+" failed");process.exitCode=fail?1:0;
