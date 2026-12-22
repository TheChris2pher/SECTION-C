import asyncio, json
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:9000/'
SET = "(n) => { const s = window.MAHANAGAR.settings; Object.assign(s, {playerName:n, npcs:0, shadows:false, pixelRatio:0.3, viewDist:200, traffic:2, preset:'low'}); window.MAHANAGAR.events.emit('settings'); }"
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pages = []
        for name in ['Host', 'P2']:
            ctx = await b.new_context(viewport={'width':480,'height':300}); pg = await ctx.new_page()
            pg.on('pageerror', lambda e, nm=name: errs.append(f'{nm}: {e}'))
            await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=180000); await pg.evaluate(SET, name); pages.append(pg)
        h, c = pages
        await h.click('button[data-a=private]'); await h.wait_for_selector('[data-copy]', timeout=30000)
        code = await h.evaluate("() => window.MAHANAGAR.net.code")
        await c.click('button[data-a=mp]'); await c.click('button[data-a=join]'); await c.fill('#code', code); await c.click('[data-j]')
        await c.wait_for_selector('[data-ready]', timeout=40000); await c.click('[data-ready]'); await h.wait_for_timeout(1500)
        await h.click('[data-start]'); await c.wait_for_function("() => window.MAHANAGAR.running", timeout=40000); await h.wait_for_timeout(2500)
        await h.evaluate("() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors.aalok; for (const a of Object.values(G.actors)) a.god = true; C.squad({x: me.pos.x + 12, z: me.pos.z}, {faction:'baagh', n:2, tag:'t', radius:2, passive:true, weapon:'pistol'}); }")
        await c.wait_for_function("() => window.MAHANAGAR.Combat.enemies.length >= 2", timeout=20000)
        r = {}
        r['client_sees_enemies'] = await c.evaluate("() => window.MAHANAGAR.Combat.enemies.length")
        await c.evaluate("() => { const G = window.MAHANAGAR, C = G.Combat; C.give('pistol', 60); }")
        for i in range(12):
            await c.evaluate("""() => { const G = window.MAHANAGAR, C = G.Combat, me = G.actors[G.localId]; const e = C.enemies.find(e => !e.dead); if (!e) return; const d = e.pos.clone().sub(me.pos); G.Cam.yaw = Math.atan2(-d.x, -d.z); G.Cam.pitch = 0.0; G.camera.position.set(me.pos.x, me.pos.y + 1.4, me.pos.z); G.camera.lookAt(e.pos.x, e.pos.y + 1.2, e.pos.z); me.weapon = 'pistol'; C.fireLocal(me, {name:'Pistol', dmg:26, rate:0.26, mag:12, spread:0.0, range:90, snd:'pistol', len:0.22}); }""")
            await c.wait_for_timeout(350)
        await h.wait_for_timeout(1500)
        r['host_enemy_hp'] = await h.evaluate("() => window.MAHANAGAR.Combat.enemies.map(e => [Math.round(e.hp), e.dead])")
        r['client_enemy_dead'] = await c.evaluate("() => window.MAHANAGAR.Combat.enemies.map(e => e.dead)")
        # enemies shoot the client: host makes them hostile; client hp should change via snapshot
        await h.evaluate("() => { const G = window.MAHANAGAR; G.actors.aalok.god = false; for (const e of G.Combat.enemies) { e.alert = true; e.passive = false; e.acc = 1; } G.Combat.squad({x: G.actors.aalok.pos.x - 10, z: G.actors.aalok.pos.z}, {faction:'baagh', n:2, tag:'t2', radius:2, weapon:'smg', acc: 1}); }")
        await h.wait_for_timeout(6000)
        r['client_hp'] = await c.evaluate("() => Math.round(window.MAHANAGAR.actors[window.MAHANAGAR.localId].hp)")
        r['wanted_sync'] = [await h.evaluate("() => window.MAHANAGAR.Combat.wanted"), await c.evaluate("() => window.MAHANAGAR.Combat.wanted")]
        print(json.dumps(r)); print('errors', errs[:8])
        await b.close()
asyncio.run(main())
