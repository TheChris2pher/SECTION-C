import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const G = window.SECTION_C, D = window.SECTION_C_DEBUG; G.sky.setTime(10*60); G.missions.start('s01'); }")
        for _ in range(20):
            await pg.evaluate("() => { const G = window.SECTION_C, D = window.SECTION_C_DEBUG, me = G.actors[G.localId]; if (D.Dialogue.cur) D.Dialogue.next(); const it = [...D.Interact.list.values()].find(o => o.owner === 'mission' && String(o.label).startsWith('Talk')); if (it) { const p = it.pos(); me.place(p.x + 1, p.z); it.act(me); } }")
            await pg.wait_for_timeout(300)
            st = await pg.evaluate("() => window.SECTION_C.missions.stepIdx")
            if st >= 1: break
        r = await pg.evaluate("() => { const G = window.SECTION_C, v = G.missions.view(); return { step: v.step, text: v.text, markers: v.markers } }")
        await pg.evaluate("() => window.SECTION_C_DEBUG.UI.open('map')"); await pg.wait_for_timeout(1000)
        await pg.screenshot(path='/home/claude/shots/bhote_map.jpg', type='jpeg', quality=80)
        await pg.evaluate("() => window.SECTION_C_DEBUG.UI.back()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/shots/bhote_game.jpg', type='jpeg', quality=80)
        print(json.dumps(r)); print('errors', errs); await b.close()
asyncio.run(main())
