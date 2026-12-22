import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT = '/home/claude/shots/mh/'
SPOTS = [('cbd', 2400+20, -2400+60, 3.4, 0.05), ('airport', 3600+20, 100, 1.6, 0.12), ('lake', -2400-20, 300, -1.57, 0.1), ('army', 30, 1500+20, 3.14, 0.15), ('farms', -1500+20, 3000, 0, 0.12)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'high', viewDist: 1000}); }")
        await pg.click('button[data-a=new]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(3000)
        for name, x, z, yaw, pitch in SPOTS:
            await pg.evaluate(f"() => {{ const G = window.MAHANAGAR, me = G.actors.krish; G.sky.setTime(14*60); me.place({x}, {z}, {yaw}); G.Cam.yaw = {yaw} + Math.PI; G.Cam.pitch = {pitch}; G.Cam.init = false; for (const a of Object.values(G.actors)) if (a !== me) a.place({x}+3, {z}+3); }}")
            await pg.wait_for_timeout(6000)
            await pg.screenshot(path=OUT+f'region_{name}.png')
        t = await pg.evaluate("() => { const G = window.MAHANAGAR; return [G.world.nodes.length, G.world.colliders.length, [...G.world.outer.chunks.values()].filter(c=>c.mesh).length] }")
        await pg.evaluate("() => window.MAHANAGAR_DEBUG.UI.open('map')"); await pg.wait_for_timeout(800)
        await pg.evaluate("() => { const b=[...document.querySelectorAll('[data-z]')].find(b=>b.dataset.z==='-1'); for(let i=0;i<7;i++) b.click(); }"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT+'region_map.png')
        print(t, errs[:6]); await b.close()
asyncio.run(main())
