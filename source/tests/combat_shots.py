import asyncio, sys, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'
OUT = '/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        errs=[]
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type in ('error',) else None)
        pg.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
        await pg.goto(URL)
        await pg.wait_for_selector('.mm', timeout=180000)
        await pg.evaluate("() => { const G = window.MAHANAGAR; G.settings.preset='high'; G.settings.realChars=true; }")
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT+'01_menu.png')
        await pg.click('button[data-a=new]')
        await pg.wait_for_selector('[data-pick=krish]')
        await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=OUT+'02_start.png')
        # give guns, spawn a gang fight in front of the crew
        await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors[G.localId];
          C.give('rifle', 120); C.give('pistol', 48); me.weapon = 'rifle'; G.sky.setTime(16*60);
          const f = {x: Math.sin(me.yaw), z: Math.cos(me.yaw)};
          C.squad({x: me.pos.x + f.x*18, z: me.pos.z + f.z*18}, {faction:'baagh', n:4, tag:'t', radius:4});
          G.Cam.yaw = me.yaw + Math.PI; G.Cam.pitch = 0.12; }""")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT+'03_fight.png')
        # aim & shoot via the API (pointer lock is not available headless)
        for i in range(12):
            await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors[G.localId]; C.aiming = true; const e = C.enemies.find(e=>!e.dead); if (e) { const d = e.pos.clone().sub(me.pos); G.Cam.yaw = Math.atan2(-d.x, -d.z); G.Cam.pitch = 0.05; } me.clip.rifle = me.clip.rifle || 30; C.fireLocal(me, C.constructor === Object ? window.MAHANAGAR.Combat && {...{}} : null) }""") if False else None
            await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors[G.localId]; const e = C.enemies.find(e=>!e.dead); if (!e) return; const d = e.pos.clone().sub(me.pos); G.Cam.yaw = Math.atan2(-d.x, -d.z); G.Cam.pitch = 0.08; me.aimK = 1; }""")
            await pg.wait_for_timeout(150)
            await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors[G.localId]; import('data:text/javascript,').catch(()=>{}); const W = {name:'Assault Rifle', dmg:30, rate:0.12, mag:30, spread:0.016, range:140, snd:'rifle', len:0.8}; C.fireLocal(me, W); }""")
            await pg.wait_for_timeout(250)
            if i == 3: await pg.screenshot(path=OUT+'04_shooting.png')
        await pg.wait_for_timeout(2000)
        await pg.screenshot(path=OUT+'05_after.png')
        info = await pg.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat; return { enemies: C.enemies.map(e=>[e.faction, e.dead, Math.round(e.hp)]), hp: Object.values(G.actors).map(a=>[a.id, Math.round(a.hp), a.weapon]), wanted: C.wanted, t: G.t } }""")
        print(json.dumps(info))
        print('\n'.join(errs[:30]))
        await b.close()
asyncio.run(main())
