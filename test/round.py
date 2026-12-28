import asyncio,functools,http.server,threading,subprocess,time
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='docs'); H.func.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8126),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
brk=subprocess.Popen(['node','test/broker.mjs','9004'])
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']); errs=[]
        async def page(name,url):
            c=await b.new_context(viewport={'width':740,'height':360},has_touch=True); pg=await c.new_page()
            pg.on('pageerror',lambda e:errs.append(name+': '+str(e))); await pg.goto(url); await pg.fill('#name',name); return pg
        u='http://127.0.0.1:8126/index.html?broker=ws://127.0.0.1:9004&bau=2&norender=1'
        h=await page('Host',u); await h.click('#create'); await h.wait_for_selector('#lobby:not([hidden])')
        code=await h.text_content('#roomcode')
        cl=[await page(n,u+'&raum='+code) for n in ('Anna','Ben','Cem')]
        for c in cl: await c.click('#join')
        for c in cl: await c.wait_for_selector('#lobby:not([hidden])',timeout=20000)
        await h.click('#mode'); await h.select_option('#bots','0'); await h.select_option('#len','180')
        await asyncio.sleep(2); print('lobby',await cl[0].text_content('#players'))
        await h.click('#go')
        t0=time.time()
        while await h.is_hidden('#over') and time.time()-t0<360: await asyncio.sleep(30); print(await h.text_content('#info'))
        print('over after',int(time.time()-t0),'s',await h.text_content('#winner'),'|',await h.text_content('#score'))
        await asyncio.sleep(2)
        for c in cl: print('client over visible',await c.is_visible('#winner'),await c.text_content('#winner'))
        await h.screenshot(path='test/a.png')
        await h.click('#again'); await asyncio.sleep(3)
        for c in cl: print('client back in lobby',await c.is_visible('#lobby'))
        await h.click('#go'); await asyncio.sleep(4)
        for c in cl: print('round2',await c.text_content('#info'), await c.is_hidden('#over'))
        await cl[0].screenshot(path='test/b.png')
        print('errors',errs); await b.close()
try: asyncio.run(main())
finally: brk.kill()
