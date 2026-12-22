import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT = '/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=300000)
        await pg.evaluate("() => { const G = window.MAHANAGAR; Object.assign(G.settings, {preset:'medium', lang:'ne'}); }")
        await pg.click('button[data-a=new]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(4000)
        await pg.evaluate("""() => { const D = window.MAHANAGAR_DEBUG.Dialogue; D.play([['krish','Ten years ago we were four boys drinking chiya in Galli No. 7.'],['niraj','…And momo? Who is buying the momo?']], null); }""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'dlg_ne.png')
        t = await pg.evaluate("() => document.body.innerText.match(/Das barsa[^\\n]*/)?.[0] || 'NOT FOUND'")
        print('dialogue text:', t)
        await pg.evaluate("() => { const G = window.MAHANAGAR; G.events.emit('bark','aalok','Then we go to the palace.'); }")
        await pg.wait_for_timeout(600)
        t2 = await pg.evaluate("() => document.body.innerText.match(/durbar janchhau[^\\n]*/)?.[0] || 'NOT FOUND'")
        print('bark text:', t2)
        r = await pg.evaluate("() => { const G=window.MAHANAGAR, C=G.Combat, me=G.actors.krish; me.weapon='sniper'; return C.weaponDef(me)?.zoom; }")
        print('sniper zoom', r); print('errors', errs[:6]); await b.close()
asyncio.run(main())
