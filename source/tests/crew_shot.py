import asyncio, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT = '/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { const G = window.MAHANAGAR; Object.assign(G.settings, {preset:'high'}); }")
        await pg.click('button[data-a=new]'); await pg.click('button[data-s=slot4]'); (await pg.query_selector('[data-y]')) and await pg.click('[data-y]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(3000)
        await pg.evaluate("""() => { const G = window.MAHANAGAR; G.sky.setTime(15*60); const ids=['krish','aalok','kushal','niraj']; const me=G.actors.krish; const x=me.pos.x, z=me.pos.z;
          ids.forEach((id,i)=>{ const a=G.actors[id]; a.control = id==='krish'?'local':'ai'; a.place(x + (i-1.5)*1.3, z, Math.PI); a.task={x:a.pos.x,z:a.pos.z,stay:true}; });
          }""")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { window.MAHANAGAR.timeScale = 0.0001; }")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const G = window.MAHANAGAR; const me=G.actors.krish; G.mapCam = { tx: me.pos.x + 1.9, tz: me.pos.z, yaw: Math.PI, pitch: 0.05, dist: 5.2, ty: 1.0 }; }""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'crew.png')
        await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me=G.actors.krish; G.mapCam=null; G.timeScale=1; C.squad({x: me.pos.x, z: me.pos.z - 9}, {faction:'baagh', n:2, tag:'t', radius:3, passive:true}); C.squad({x: me.pos.x+5, z: me.pos.z - 9}, {faction:'army', n:2, tag:'t', radius:2, passive:true}); C.squad({x: me.pos.x-5, z: me.pos.z - 9}, {faction:'police', n:2, tag:'t', radius:2, passive:true}); }""")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""() => { const G = window.MAHANAGAR, me=G.actors.krish; G.timeScale=0.0001; G.mapCam = { tx: me.pos.x, tz: me.pos.z - 9, yaw: 0, pitch: 0.08, dist: 9, ty: 1.0 }; }""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'enemies.png')
        print(errs[:8]); await b.close()
asyncio.run(main())
