exec(open('test/shots.py').read().split("async def main():")[0].replace('8124','8129').replace('9002','9007'))
brk2=subprocess.Popen(['node','test/broker.mjs','9008'])
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        u='http://127.0.0.1:8129/index.html?broker=ws://127.0.0.1:9007,ws://127.0.0.1:9008&bau=60&norender=1'
        a=await (await b.new_context()).new_page(); c=await (await b.new_context()).new_page()
        await a.goto(u); await a.click('#create'); await a.wait_for_selector('#lobby:not([hidden])')
        room=(await a.inner_text('#roomcode')).replace(' ','')
        await c.goto(u); await c.fill('#code','ZZZZ'); await c.click('#join'); await c.wait_for_function("!document.querySelector('#join').disabled",timeout=15000); print('retry after wrong code ok')
        await c.fill('#code',room); await c.click('#join'); await c.wait_for_selector('#lobby:not([hidden])',timeout=15000)
        await a.click('#go'); await c.wait_for_selector('#hud',state='attached'); await asyncio.sleep(4)
        t1=await c.inner_text('#info'); brk.kill(); await asyncio.sleep(9); t2=await c.inner_text('#info')
        print('before',t1,'after',t2); assert t1!=t2; print('failover ok'); await b.close()
try: asyncio.run(main())
finally: brk.kill(); brk2.kill()
