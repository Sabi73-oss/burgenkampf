exec(open('test/shots.py').read().split("async def main():")[0].replace('8124','8127').replace('9002','9005'))
async def main():
    time.sleep(1.5)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        c=await b.new_context(viewport={'width':390,'height':760},has_touch=True,device_scale_factor=1.5); a=await c.new_page()
        a.on('pageerror',lambda e:errs.append(str(e)))
        await a.goto('http://127.0.0.1:8127/index.html?broker=ws://127.0.0.1:9005&bau=8')
        await asyncio.sleep(2); await a.click('#howbtn'); await asyncio.sleep(1); await a.screenshot(path='test/a.png')
        await a.click('#create'); await a.wait_for_selector('#lobby:not([hidden])'); await a.click('#qrbtn'); await asyncio.sleep(0.5); await a.screenshot(path='test/b.png'); await a.click('#qrbtn')
        await a.select_option('#bots','5'); await a.click('#go'); await asyncio.sleep(4); await a.screenshot(path='test/c.png')
        await a.click('#buy'); await asyncio.sleep(1); await a.screenshot(path='test/d.png'); await a.click('#buy')
        await a.evaluate("""()=>{document.querySelector('#over').hidden=false;document.querySelector('#winner').textContent='Anna gewinnt!';
          document.querySelector('#score').innerHTML='<li class="award">⚔️ Bester Kämpfer: Anna</li><li class="award">🥚 Eierknacker: Kunibert 🤖</li>'+[1,2,3,4,5,6].map(i=>'<li>'+i+'. Spieler · <b>40</b> Punkte<small>3 besiegt · 1× gefallen · 200 Ei-Schaden</small></li>').join('')}""")
        await asyncio.sleep(0.5); await a.screenshot(path='test/e.png')
        print('errors',errs[:5]); await b.close()
try: asyncio.run(main())
finally: brk.kill()
