import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        r = {}; errs = []
        for ch in ['krish', 'niraj']:
            pg = await b.new_page(viewport={'width':900,'height':500}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
            await pg.click('button[data-a=new]'); await pg.click(f'[data-pick={ch}]'); await pg.wait_for_timeout(2000)
            await pg.evaluate("() => { const G = window.SECTION_C, me = G.actors[G.localId]; const o = Object.values(G.actors).find(a => a !== me); o.place(me.pos.x + 1, me.pos.z); window.__t = o.id; }")
            await pg.keyboard.press('KeyR'); await pg.wait_for_timeout(500)
            r[ch] = await pg.evaluate("() => { const G = window.SECTION_C; return { slapper: G.actors[G.localId].slapT > 0 || G.actors[G.localId].slapT === 0 && !!G.__slapped, targetHit: G.actors[window.__t].hitT > 0, bark: document.querySelector('#bark').innerText } }")
            await pg.close()
        print(r); print('errors', errs); await b.close()
asyncio.run(main())
