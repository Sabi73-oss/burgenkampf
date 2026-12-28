import asyncio,functools,http.server,threading,subprocess,time
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='docs'); H.func.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8124),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
brk=subprocess.Popen(['node','test/broker.mjs','9002'])
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        c=await b.new_context(viewport={'width':844,'height':390},has_touch=True,device_scale_factor=1.5); a=await c.new_page()
        a.on('pageerror',lambda e:errs.append(str(e))); a.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await a.goto('http://127.0.0.1:8124/index.html?broker=ws://127.0.0.1:9002&bau=8')
        await asyncio.sleep(3); await a.screenshot(path='test/a.png')
        await a.click('#create'); await a.wait_for_selector('#lobby:not([hidden])')
        await a.select_option('#bots','3'); await a.click('#go'); await asyncio.sleep(4)
        await a.screenshot(path='test/b.png')
        await a.keyboard.down('w'); await asyncio.sleep(0.9); await a.keyboard.up('w')
        await a.click('#buy'); await asyncio.sleep(0.6); await a.screenshot(path='test/c.png'); await a.click('#buy')
        await a.keyboard.press('h'); await a.keyboard.down('w'); await asyncio.sleep(2.5); await a.keyboard.up('w'); await asyncio.sleep(3); await a.screenshot(path='test/d.png')
        await a.click('#eye'); await asyncio.sleep(2); await a.screenshot(path='test/e.png')
        print('errors',errs[:5]); await b.close()
try: asyncio.run(main())
finally: brk.kill()
