import sys, json, threading, http.server, socketserver, functools, os
from playwright.sync_api import sync_playwright
root=sys.argv[1]; shots=sys.argv[2] if len(sys.argv)>2 else None
H=functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
class Q(socketserver.TCPServer): allow_reuse_address=True
srv=Q(("127.0.0.1",0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
url="http://127.0.0.1:%d/index.html"%srv.server_address[1]
# Dec 2026: 21 Mon worked, 22 Tue PGP/CWOG Day, 23 Wed PGP/CWOG Night, 24 Thu PGP Day+Night
WORK={"id":"w1","date":"2026-12-21","pier":"Pier 5","employer":"","vessel":"","job":"Holdman","shift":"1st","hours":8,"ot":0,"rate":"50.00","otRate":"75.00","note":""}
PGP=[{"id":"p1","date":"2026-12-22","sh":"day","note":"","at":""},{"id":"p2","date":"2026-12-23","sh":"night","note":"","at":""},{"id":"p3","date":"2026-12-24","sh":"day","note":"","at":""},{"id":"p4","date":"2026-12-24","sh":"night","note":"","at":""}]
def cw(i,d,sh): return {"id":i,"date":d,"pier":"","employer":"","vessel":"","job":"CWOG (10-hr guarantee)","shift":sh,"hours":10,"ot":0,"rate":"65.15","otRate":"73.29","note":"CWOG: no work provided"}
def dismiss(pg):
    pg.wait_for_timeout(4500)
    for _ in range(3):
        pg.mouse.click(200,400); pg.wait_for_timeout(500)
    pg.evaluate("()=>{document.querySelectorAll('#tour,#setup').forEach(e=>e.remove());document.querySelectorAll('[inert]').forEach(e=>e.removeAttribute('inert'));}")
def run(br,local,w,entries=None,pgp=None,scheme="light"):
    ctx=br.new_context(viewport={"width":w,"height":900},service_workers="block",color_scheme=scheme)
    seed={"l19.setupDone":"1","l19.local":local}
    if entries is not None: seed["l19hours.v1"]=json.dumps(entries)
    if pgp is not None: seed["l19.pgp"]=json.dumps(pgp)
    ctx.add_init_script("try{"+"".join("localStorage.setItem(%s,%s);"%(json.dumps(k),json.dumps(v)) for k,v in seed.items())+"}catch(e){}")
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("dialog",lambda d: d.accept())
    pg.goto(url); dismiss(pg)
    return ctx,pg,errs
CELLJS="""(a)=>{const [scope,attr,d]=a;const root=scope==='pop'?document.querySelector('.cpop'):document.getElementById('v-hist');const b=root&&root.querySelector('['+attr+'="'+d+'"]');if(!b)return null;
 const tags=[...b.querySelectorAll('.avs')].map(t=>{const r=t.getBoundingClientRect(),c=b.getBoundingClientRect(),s=getComputedStyle(t);return {txt:t.textContent,cls:t.className,bg:s.backgroundColor,color:s.color,over:t.scrollWidth>t.clientWidth+1||r.left<c.left-0.5||r.right>c.right+0.5,wrap:r.height>parseFloat(s.fontSize)*2.2}});
 const dot=b.querySelector('.dot');return {cls:b.className,label:b.getAttribute('aria-label'),txt:b.innerText,tags,dot:dot?getComputedStyle(dot).backgroundColor:null,cellOver:b.scrollWidth>b.clientWidth+1,w:b.getBoundingClientRect().width}}"""
def cell(pg,scope,d):
    return pg.evaluate(CELLJS,[scope,'data-pd' if scope=='pop' else 'data-cd',d])
def open_pop(pg,date):
    pg.evaluate("d=>{document.getElementById('date').value=d;document.getElementById('dcal').click();}",date); pg.wait_for_timeout(700)
def pick_pop(pg,d):
    pg.evaluate("d=>{const b=document.querySelector('.cpop [data-pd=\"'+d+'\"]');if(b)b.click();}",d); pg.wait_for_timeout(500)
def pop_text(pg): return pg.evaluate("()=>{const p=document.querySelector('.cpop');return p?p.innerText:''}")
def key_info(pg,scope):
    return pg.evaluate("""s=>{const root=s==='pop'?document.querySelector('.cpop'):document.getElementById('v-hist');const k=root&&root.querySelector('.cwl');const n=root&&root.querySelector('.halln');
     const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'};
     return {key:k?k.innerText:'',keyHtml:k?k.innerHTML:'',note:n?n.innerText:'',noteVisible:vis(n),noteAfterKey:!!(k&&n&&(k.compareDocumentPosition(n)&4)),noteOver:n?n.scrollWidth>n.clientWidth+1:null,docOver:document.documentElement.scrollWidth>window.innerWidth+1}}""",scope)
def hist_cal(pg,d=None):
    pg.evaluate("()=>{document.querySelector('[data-v=\"hist\"]').click();}"); pg.wait_for_timeout(400)
    pg.evaluate("()=>{const b=document.querySelector('#hv button[data-hv=\"cal\"]');if(b)b.click();}"); pg.wait_for_timeout(500)
    if d:
        pg.evaluate("d=>{const b=document.querySelector('#v-hist [data-cd=\"'+d+'\"]');if(b)b.click();}",d); pg.wait_for_timeout(500)
out=[]
DATES=["2026-12-21","2026-12-22","2026-12-23","2026-12-24"]
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    for w in [390,320]:
      for scheme in (["light","dark"] if w==390 else ["light"]):
        # non-clerk Local 19
        ctx,pg,errs=run(br,"19",w,[WORK],PGP,scheme); r={"kind":"pgp","local":"19","w":w,"scheme":scheme,"errors":errs}
        open_pop(pg,"2026-12-22")
        r["popCells"]={d:cell(pg,"pop",d) for d in DATES}
        r["popKey"]=key_info(pg,"pop")
        r["popDay"]={}
        for d in DATES[1:]:
            pick_pop(pg,d); r["popDay"][d]=pop_text(pg)
        if shots and w==390 and scheme=="light":
            pick_pop(pg,"2026-12-23")
            os.makedirs(shots,exist_ok=True)
            pg.evaluate("()=>{const p=document.querySelector('.cpop>div');p.scrollTop=0;}")
            pg.locator(".cpop > div").screenshot(path=os.path.join(shots,"cal-popup-day-night.png"))
        pg.evaluate("()=>{const b=document.getElementById('pX');if(b)b.click();}"); pg.wait_for_timeout(300)
        hist_cal(pg)
        r["histCells"]={d:cell(pg,"hist",d) for d in DATES}
        r["histKey"]=key_info(pg,"hist")
        r["histDay"]={}
        for d in DATES[1:]:
            hist_cal(pg,d); r["histDay"][d]=pg.evaluate("()=>document.getElementById('v-hist').innerText")
        if shots and w==390 and scheme=="light":
            hist_cal(pg,"2026-12-22")
            pg.screenshot(path=os.path.join(shots,"history-cal-day-night.png"),full_page=True)
        # mark Night on an unmarked weekday from the popup, then check the cell
        pg.evaluate("()=>{document.querySelector('[data-v=\"add\"]').click();}"); pg.wait_for_timeout(300)
        open_pop(pg,"2026-12-29")
        pg.evaluate("()=>{const b=document.querySelector('.cpop [data-pga=\"night\"]');if(b)b.click();}"); pg.wait_for_timeout(600)
        r["markedNight"]=cell(pg,"pop","2026-12-29"); r["markedNightDay"]=pop_text(pg)
        ctx.close(); out.append(r)
        # clerk Local 52
        ctx,pg,errs=run(br,"52",w,[WORK,cw("c1","2026-12-22","1st"),cw("c2","2026-12-23","2nd")],None,scheme); r={"kind":"cwog","local":"52","w":w,"scheme":scheme,"errors":errs}
        open_pop(pg,"2026-12-22")
        r["popCells"]={d:cell(pg,"pop",d) for d in DATES[:3]}
        r["popKey"]=key_info(pg,"pop")
        r["popDay"]={}
        for d in DATES[1:3]:
            pick_pop(pg,d); r["popDay"][d]=pop_text(pg)
        if shots and w==390 and scheme=="light":
            pick_pop(pg,"2026-12-23")
            pg.locator(".cpop > div").screenshot(path=os.path.join(shots,"cal-popup-cwog-local52.png"))
        pg.evaluate("()=>{const b=document.getElementById('pX');if(b)b.click();}"); pg.wait_for_timeout(300)
        hist_cal(pg)
        r["histCells"]={d:cell(pg,"hist",d) for d in DATES[:3]}
        r["histKey"]=key_info(pg,"hist")
        r["histDay"]={}
        for d in DATES[1:3]:
            hist_cal(pg,d); r["histDay"][d]=pg.evaluate("()=>document.getElementById('v-hist').innerText")
        pg.evaluate("()=>{document.querySelector('[data-v=\"add\"]').click();}"); pg.wait_for_timeout(300)
        open_pop(pg,"2026-12-29")
        pg.evaluate("()=>{const b=document.querySelector('.cpop [data-cwa=\"2nd\"]');if(b)b.click();}"); pg.wait_for_timeout(600)
        r["markedNight"]=cell(pg,"pop","2026-12-29"); r["markedNightDay"]=pop_text(pg)
        r["popText29"]=pop_text(pg)
        ctx.close(); out.append(r)
    br.close()
print("RESULT"+json.dumps(out))
