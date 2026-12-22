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
        await pg.wait_for_timeout(2500)
        await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors.krish; G.sky.setTime(16*60); G.campaign.mission = 30; C.give('rifle', 200); me.weapon = 'rifle'; me.god = true;
          for (const a of Object.values(G.actors)) a.god = true;
          const f = {x: Math.sin(me.yaw), z: Math.cos(me.yaw)};
          C.squad({x: me.pos.x + f.x*22, z: me.pos.z + f.z*22}, {faction:'baagh', n:5, tag:'t', radius:6});
          G.Cam.yaw = me.yaw + Math.PI + 0.9; G.Cam.pitch = 0.1; }""")
        for i in range(25):
            await pg.evaluate("() => { const G = window.MAHANAGAR, me = G.actors.krish; G.Combat.aiming = true; me.aimK = 1; }"); await pg.wait_for_timeout(120)
        await pg.screenshot(path=OUT+'battle1.png')
        await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { const G = window.MAHANAGAR, me = G.actors.krish; G.Combat.aiming=false; const e = G.Combat.enemies.find(e=>!e.dead); G.mapCam = { tx: (me.pos.x+ (e?e.pos.x:me.pos.x))/2, tz: (me.pos.z+(e?e.pos.z:me.pos.z))/2, yaw: me.yaw + 1.57, pitch: 0.25, dist: 22, ty: 1 }; }")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'battle2.png')
        info = await pg.evaluate("() => { const G = window.MAHANAGAR; return { e: G.Combat.enemies.map(e=>[e.dead, Math.round(e.hp)]), a: Object.values(G.actors).map(a=>[a.id, a.weapon, Math.round(a.hp), !!a.combatTarget]) } }")
        print(info, errs[:6]); await b.close()
asyncio.run(main())
