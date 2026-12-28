exec(open('test/shots.py').read().split("async def main():")[0].replace('8124','8128').replace('9002','9006'))
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        c=await b.new_context(viewport={'width':390,'height':760},has_touch=True); a=await c.new_page()
        a.on('pageerror',lambda e:errs.append(str(e))); a.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await a.goto('http://127.0.0.1:8128/index.html?broker=ws://127.0.0.1:9006&bau=3&stats=1')
        await a.click('#create'); await a.wait_for_selector('#lobby:not([hidden])')
        await a.select_option('#bots','9'); await a.select_option('#len','180'); await a.click('#go')
        shot=False
        for i in range(60):
            await asyncio.sleep(8)
            st=await a.evaluate("[JSON.stringify(window.__stats()),document.querySelector('#next').hidden,document.querySelector('#over').hidden,document.querySelector('#dead').textContent]")
            if i%5==0 or not st[2]: print(st, flush=True)
            if not st[1] and not shot: shot=True; await asyncio.sleep(2); await a.screenshot(path='test/spec.png'); await a.click('#next'); await asyncio.sleep(1)
            if not st[2]: await a.screenshot(path='test/end.png'); break
        print('spectated',shot,'errors',errs[:5]); await b.close()
try: asyncio.run(main())
finally: brk.kill()
