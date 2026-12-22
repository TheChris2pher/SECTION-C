import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT='/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=300000)
        ev = pg.evaluate; R=[]
        async def menu(): await pg.wait_for_selector('.mm button[data-a=new]', timeout=60000)
        async def newgame(slotidx, money):
            await pg.click('.mm button[data-a=new]'); await pg.click(f'button[data-s="{["private","slot2","slot3","slot4","slot5"][slotidx]}"]')
            if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
            await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(2500)
            r = await ev(f"() => {{ const G=window.MAHANAGAR; const before=G.profile.money; G.profile.money={money}; G.campaign.mission={slotidx*3}; return [G.slot, before]; }}")
            await ev("() => { window.MAHANAGAR_DEBUG.endSession(); }"); await menu(); return r
        R.append(('new save1', await newgame(0, 9999)))
        R.append(('new save2', await newgame(1, 1234)))
        await pg.click('.mm button[data-a=load]'); await pg.wait_for_timeout(300)
        R.append(('load list', await ev("() => [...document.querySelectorAll('button[data-s]')].map(b=>b.innerText)")))
        await pg.screenshot(path=OUT+'slots.png')
        await pg.click('button[data-s=private]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(2500)
        R.append(('loaded save1', await ev("() => [window.MAHANAGAR.slot, window.MAHANAGAR.profile.money, window.MAHANAGAR.campaign.mission]")))
        await ev("() => { window.MAHANAGAR_DEBUG.endSession(); }"); await menu()
        R.append(('dev before', await ev("() => !!document.querySelector('.mm button[data-a=dev]')")))
        await pg.click('.mm button[data-a=settings]'); await pg.click('button[data-t=gameplay]')
        await pg.fill('#rcode','wrong'); await pg.click('button[data-rc]'); R.append(('wrong code', await ev("() => localStorage.getItem('mahanagar_dev')")))
        await pg.fill('#rcode','CHAARBHAI-KRISH-7'); await pg.click('button[data-rc]'); R.append(('right code', await ev("() => !!localStorage.getItem('mahanagar_dev')")))
        await ev("() => window.MAHANAGAR_DEBUG.UI.mainMenu()"); await menu()
        R.append(('dev after', await ev("() => !!document.querySelector('.mm button[data-a=dev]')")))
        await pg.click('.mm button[data-a=dev]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'msel.png')
        await pg.click('button[data-m=m050]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(4000)
        R.append(('jump', await ev("() => { const G=window.MAHANAGAR; return [G.campaign.mission, G.campaign.completed.length, G.missions.nextMain()?.id, Math.round(G.actors.krish.pos.x), Math.round(G.actors.krish.pos.z)]; }")))
        R.append(('skip', await ev("""() => { const G=window.MAHANAGAR, M=G.missions; M.start(M.nextMain().id); const r=[M.canSkip()]; for (let i=0;i<3;i++){ M.failT=0; M.failNow('test'); M.failT=0; } r.push(M.fails, M.canSkip()); M.skip(); r.push(!!M.active, G.campaign.mission); return r; }""")))
        print('\n'.join(map(str,R))); print('errors', errs[:5]); await b.close()
asyncio.run(main())
