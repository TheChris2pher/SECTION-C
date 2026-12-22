import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT = '/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'high'}); }")
        await pg.click('button[data-a=new]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(3000)
        await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors.krish; G.sky.setTime(15*60); C.give('rifle', 90); me.weapon='rifle'; C.aiming = true; me.aimK = 1; G.Cam.yaw = me.yaw + Math.PI + 0.6; G.Cam.pitch = 0.1; }""")
        for i in range(10):
            await pg.evaluate("() => { const G = window.MAHANAGAR; G.Combat.aiming = true; G.actors.krish.aimK = 1; }"); await pg.wait_for_timeout(150)
        await pg.screenshot(path=OUT+'aim.png')
        await pg.evaluate("""() => { const G = window.MAHANAGAR, me = G.actors.krish; G.Combat.aiming=false; const v = G.vehicles.filter(v=>v.model.glb).sort((a,b)=>a.pos.distanceTo(me.pos)-b.pos.distanceTo(me.pos))[0]; if (v) { G.mapCam = { tx: v.pos.x, tz: v.pos.z, yaw: v.yaw + 0.8, pitch: 0.25, dist: 9, ty: 0.6 }; } }""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'car.png')
        info = await pg.evaluate("() => { const G = window.MAHANAGAR; return [G.vehicles.filter(v=>v.model.glb).length, G.vehicles.length, G.traffic.cars.filter(v=>v.model.glb).length] }")
        print(info, errs[:8]); await b.close()
asyncio.run(main())
