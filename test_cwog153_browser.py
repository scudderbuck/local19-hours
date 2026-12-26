import sys, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
root=sys.argv[1]
H=functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
class Q(socketserver.TCPServer): allow_reuse_address=True
srv=Q(("127.0.0.1",0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
url="http://127.0.0.1:%d/index.html"%srv.server_address[1]
WD="2026-12-22"
out=[]
def dismiss(pg):
    pg.wait_for_timeout(4500)
    for _ in range(3):
        pg.mouse.click(200,400); pg.wait_for_timeout(500)
    pg.evaluate("()=>{document.querySelectorAll('#tour,#setup').forEach(e=>e.remove());document.querySelectorAll('[inert]').forEach(e=>e.removeAttribute('inert'));}")
def run(br,local,entries=None,pgp=None):
    ctx=br.new_context(viewport={"width":390,"height":844},service_workers="block")
    seed={"l19.setupDone":"1","l19.local":local}
    if entries is not None: seed["l19hours.v1"]=json.dumps(entries)
    if pgp is not None: seed["l19.pgp"]=json.dumps(pgp)
    ctx.add_init_script("try{"+"".join("localStorage.setItem(%s,%s);"%(json.dumps(k),json.dumps(v)) for k,v in seed.items())+"}catch(e){}")
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("dialog",lambda d: d.accept())
    pg.goto(url); dismiss(pg)
    return ctx,pg,errs
def open_pop(pg,date):
    pg.evaluate("d=>{document.getElementById('date').value=d;document.getElementById('dcal').click();}",date); pg.wait_for_timeout(600)
def pop_text(pg): return pg.evaluate("()=>{const p=document.querySelector('.cpop');return p?p.innerText:''}")
def pop_html(pg): return pg.evaluate("()=>{const p=document.querySelector('.cpop');return p?p.innerHTML:''}")
def cell(pg,date):
    return pg.evaluate("d=>{const p=document.querySelector('.cpop');const b=p&&p.querySelector('[data-pd=\"'+d+'\"]');return b?{cls:b.className,label:b.getAttribute('aria-label'),txt:b.innerText}:null}",date)
def add_state(pg):
    pg.evaluate("()=>{document.querySelector('[data-v=\"add\"]').click();}"); pg.wait_for_timeout(300)
    return pg.evaluate("()=>{const b=document.getElementById('cwogB'),w=document.getElementById('pgpW');return [!!b&&!b.classList.contains('hide'),!!w&&!w.classList.contains('hide')]}")
def hist_cal(pg):
    pg.evaluate("()=>{document.querySelector('[data-v=\"hist\"]').click();}"); pg.wait_for_timeout(400)
    pg.evaluate("()=>{const b=document.querySelector('#hv button[data-hv=\"cal\"]');if(b)b.click();}"); pg.wait_for_timeout(500)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    for local in ["52","40","63","34"]:
        ctx,pg,errs=run(br,local); r={"local":local,"kind":"clerk","errors":errs}
        r["addCwog"],r["addPgp"]=add_state(pg)
        open_pop(pg,WD); r["pop"]=pop_text(pg); r["popHtmlHasPga"]="data-pga" in pop_html(pg)
        pg.evaluate("()=>{const b=document.querySelector('.cpop [data-cwa=\"1st\"]');if(b)b.click();}"); pg.wait_for_timeout(500)
        r["afterMark"]=pop_text(pg); r["cell"]=cell(pg,WD)
        r["savedCwog"]=pg.evaluate("()=>JSON.parse(localStorage.getItem('l19hours.v1')||'[]').filter(e=>e.job==='CWOG (10-hr guarantee)').length")
        pg.evaluate("()=>{const b=document.getElementById('pX');if(b)b.click();}"); pg.wait_for_timeout(300)
        hist_cal(pg); r["hist"]=pg.evaluate("()=>document.getElementById('v-hist').innerText")
        ctx.close(); out.append(r)
    for local in ["19","23","98","46"]:
        ctx,pg,errs=run(br,local); r={"local":local,"kind":"nonclerk","errors":errs}
        r["addCwog"],r["addPgp"]=add_state(pg)
        open_pop(pg,WD); r["pop"]=pop_text(pg); r["popHtml"]=pop_html(pg)
        pg.evaluate("()=>{const b=document.querySelector('.cpop [data-pga=\"day\"]');if(b)b.click();}"); pg.wait_for_timeout(600)
        r["afterMark"]=pop_text(pg); r["afterMarkHtml"]=pop_html(pg); r["cell"]=cell(pg,WD)
        r["savedPgp"]=pg.evaluate("()=>JSON.parse(localStorage.getItem('l19.pgp')||'[]')")
        r["savedEntries"]=pg.evaluate("()=>JSON.parse(localStorage.getItem('l19hours.v1')||'[]').length")
        pg.evaluate("()=>{const p=document.querySelector('.cpop');const b=p&&p.querySelector('[data-pd=\"2026-12-26\"]');if(b)b.click();}"); pg.wait_for_timeout(400)
        r["weekend"]=pop_text(pg)
        pg.evaluate("()=>{const b=document.getElementById('pX');if(b)b.click();}"); pg.wait_for_timeout(300)
        hist_cal(pg)
        r["hist"]=pg.evaluate("()=>document.getElementById('v-hist').innerText")
        r["histHtml"]=pg.evaluate("()=>document.getElementById('v-hist').innerHTML")
        pg.evaluate("()=>{const b=document.querySelector('#v-hist [data-cd=\"2026-12-22\"]');if(b)b.click();}"); pg.wait_for_timeout(400)
        r["histDay"]=pg.evaluate("()=>document.getElementById('v-hist').innerText")
        pg.evaluate("()=>{document.querySelector('[data-v=\"week\"]').click();}"); pg.wait_for_timeout(400)
        r["weekPgpCard"]=pg.evaluate("()=>!!document.getElementById('pgpWk')")
        ctx.close(); out.append(r)
    cw=[{"id":"cwx1","date":WD,"pier":"","employer":"","vessel":"","job":"CWOG (10-hr guarantee)","shift":"1st","hours":10,"ot":0,"rate":"65.15","otRate":"73.29","note":"CWOG: no work provided"}]
    ctx,pg,errs=run(br,"19",entries=cw); r={"local":"19","kind":"savedcwog","errors":errs}
    open_pop(pg,WD); r["pop"]=pop_text(pg); r["popHtml"]=pop_html(pg); r["cell"]=cell(pg,WD)
    r["savedEntries"]=pg.evaluate("()=>JSON.parse(localStorage.getItem('l19hours.v1')||'[]')")
    ctx.close(); out.append(r)
    ctx,pg,errs=run(br,"52",pgp=[{"id":"pg1","date":WD,"sh":"day","note":"","at":""}]); r={"local":"52","kind":"clerkpgp","errors":errs}
    open_pop(pg,WD); r["pop"]=pop_text(pg); r["cell"]=cell(pg,WD)
    r["savedPgp"]=pg.evaluate("()=>JSON.parse(localStorage.getItem('l19.pgp')||'[]').length")
    ctx.close(); out.append(r)
    br.close()
print("RESULT"+json.dumps(out))
