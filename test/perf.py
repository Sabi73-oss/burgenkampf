import asyncio,functools,http.server,threading,subprocess,time
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='docs'); H.func.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8125),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
brk=subprocess.Popen(['node','test/broker.mjs','9003'])
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        c=await b.new_context(viewport={'width':390,'height':750},has_touch=True); a=await c.new_page(); errs=[]
        a.on('pageerror',lambda e:errs.append(str(e)))
        await a.goto('http://127.0.0.1:8125/index.html?broker=ws://127.0.0.1:9003&bau=5&stats=1')
        await asyncio.sleep(2); await a.screenshot(path='test/a.png')
        await a.click('#create'); await a.wait_for_selector('#lobby:not([hidden])'); await a.screenshot(path='test/b.png')
        await a.select_option('#bots','5'); await a.click('#go'); await asyncio.sleep(3); await a.screenshot(path='test/c.png')
        print('stats',await a.evaluate('window.__stats && window.__stats()'))
        await asyncio.sleep(14); await a.screenshot(path='test/d.png'); print('errors',errs); await b.close()
try: asyncio.run(main())
finally: brk.kill()
