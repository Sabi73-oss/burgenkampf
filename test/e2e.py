import subprocess,time,asyncio,functools,http.server,threading
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='docs')
H.func.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
brk=subprocess.Popen(['node','test/broker.mjs','9001'])
async def main():
    time.sleep(2)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        async def page(vp,url):
            c=await b.new_context(viewport=vp,has_touch=True); pg=await c.new_page()
            pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto(url); return pg
        # erster Server absichtlich tot: Ausweichserver muss greifen
        u='http://127.0.0.1:8123/index.html?broker=ws://127.0.0.1:9999,ws://127.0.0.1:9001&bau=12'
        a=await page({'width':390,'height':750},u)
        await a.fill('#name','Sabi'); await a.click('#create')
        await a.wait_for_selector('#lobby:not([hidden])',timeout=15000)
        code=await a.text_content('#roomcode')
        c=await page({'width':750,'height':390},u+'&raum='+code)
        await c.fill('#name','Kollege'); await c.click('#join')
        await c.wait_for_selector('#lobby:not([hidden])',timeout=15000)
        print('lobby',await a.text_content('#players'))
        await a.click('#go'); await asyncio.sleep(4)
        await c.wait_for_selector('#hud:not([hidden])',state='attached',timeout=15000)
        await a.screenshot(path='test/3.png'); await c.screenshot(path='test/4.png')
        await c.keyboard.down('w'); await asyncio.sleep(1.2); await c.keyboard.up('w')
        for k in 'lhj': await c.keyboard.press(k)
        await asyncio.sleep(1); await c.screenshot(path='test/5.png')
        print('client',await c.text_content('#info'))
        await asyncio.sleep(0.5); await c.click('#talk'); await c.click('#emotes button >> nth=4')
        await a.wait_for_function("document.querySelector('#feed').textContent.includes('Hilfe')",timeout=8000)
        print('emote ok'); await asyncio.sleep(0.3); await a.screenshot(path='test/3.png')
        # Seite neu laden = Wiedereinstieg in die laufende Runde
        await c.reload(); await c.fill('#name','Kollege'); await c.click('#join')
        await c.wait_for_selector('#hud:not([hidden])',state='attached',timeout=15000); await asyncio.sleep(2)
        print('rejoin ok',await c.text_content('#info'))
        await c.click('#eye'); await asyncio.sleep(1); await c.screenshot(path='test/6.png')
        print('errors',errs); await b.close()
try: asyncio.run(main())
finally: brk.kill()
