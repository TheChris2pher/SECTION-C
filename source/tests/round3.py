import asyncio, json
from playwright.async_api import async_playwright
INIT = """window.__pad = { axes: [0,0,0,0], buttons: Array.from({length:17}, () => ({pressed:false, value:0})) };
navigator.getGamepads = () => [{ id: 'Emulated Xbox', index: 0, connected: true, mapping: 'standard', axes: window.__pad.axes, buttons: window.__pad.buttons }];
window.__press = (i, on) => { window.__pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); await pg.add_init_script(INIT); errs=[]; r={}
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(2500)
        ev = lambda js: pg.evaluate("() => { const G = window.SECTION_C, D = window.SECTION_C_DEBUG, me = G.actors[G.localId]; " + js + " }")
        async def tap(i):
            await pg.evaluate(f"() => window.__press({i}, true)"); await pg.wait_for_timeout(300); await pg.evaluate(f"() => window.__press({i}, false)"); await pg.wait_for_timeout(400)
        r['team_together_m'] = await ev("return Object.values(G.actors).map(a => Math.round(a.pos.distanceTo(me.pos)))")
        r['teamcar_near_m'] = await ev("const v = G.vehicles.find(v => v.id === 'teamcar'); return [v.def.seats, Math.round(v.pos.distanceTo(me.pos))]")
        # Y enters, Y exits (and must stay out)
        await ev("const v = G.vehicles.find(v => v.id === 'teamcar'); me.place(v.pos.x + 2.2, v.pos.z);")
        await tap(3); r['in_after_Y'] = await ev("return !!me.vehicle")
        await pg.wait_for_timeout(1500); r['team_boarded'] = await ev("return Object.values(G.actors).filter(a => a.vehicle).length")
        await tap(3); await pg.wait_for_timeout(500); r['out_after_Y'] = await ev("return !me.vehicle")
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(400); r['in_after_F'] = await ev("return !!me.vehicle")
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(600); r['out_after_E'] = await ev("return !me.vehicle")
        # driverless bike stops
        r['bike_stops'] = await ev("const v = G.vehicles.find(v => v.type === 'bike'); v.speed = 15; return new Promise(res => setTimeout(() => res(Math.abs(v.speed).toFixed(2)), 2500))")
        # tea at the tea shop: go to counter, act
        await ev("const p = window.SECTION_C_DEBUG.UI && null; const P = G.world.interiors.find(i => i.poi === 'teashop'); me.place((P.x0+P.x1)/2, P.z1 - 2.5);")
        await pg.wait_for_timeout(1000)
        r['tea'] = await ev("const it = [...D.Interact.list.values()].filter(o => o.label && String(o.label).startsWith('Order chiya')).sort((x, y) => Math.hypot(x.x - me.pos.x, x.z - me.pos.z) - Math.hypot(y.x - me.pos.x, y.z - me.pos.z))[0]; if (!it) return 'no counter'; it.act(me); return me.activity ? me.activity.type : 'none'")
        await pg.wait_for_timeout(5000)
        r['team_drinking'] = await ev("return Object.values(G.actors).filter(a => a.activity).map(a => a.id + ':' + a.activity.type)")
        r['ambient_npcs'] = await ev("return G.npcs.ambient.length + ' ambient, ' + G.npcs.peds.length + ' walking'")
        await ev("D.Cam.yaw = Math.PI * 0.9; D.Cam.pitch = 0.35; D.Cam.init = false;"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/shots/r3_tea.jpg', type='jpeg', quality=75)
        # talk to a passer-by
        await pg.keyboard.press('KeyW'); await pg.wait_for_timeout(300)
        r['talk'] = await ev("const p = G.npcs.peds[0]; me.activity = null; me.place(p.pos.x + 1.2, p.pos.z); return new Promise(res => setTimeout(() => { const it = D.Interact.list.get('npctalk'); if (!it.can(me)) return res('cannot'); it.act(me); setTimeout(() => res(document.querySelector('#subs').innerText.slice(0, 60)), 400); }, 300))")
        # car hits a pedestrian
        r['knockdown'] = await ev("const p = G.npcs.peds.slice().sort((a, b) => a.pos.distanceTo(me.pos) - b.pos.distanceTo(me.pos))[1]; const v = G.vehicles.find(v => v.id === 'teamcar'); v.pos.set(p.pos.x, v.pos.y, p.pos.z - 2); v.yaw = 0; v.speed = 12; return new Promise(res => setTimeout(() => res({ down: p.down > 0, carHp: Math.round(v.health) }), 400))")
        # AI waits for the player at a far task
        r['ai_waits'] = await ev("const a = G.actors.kushal; let done = false; a.task = { x: me.pos.x + 300, z: me.pos.z, dur: 3, done: () => done = true }; a.place(me.pos.x + 300, me.pos.z + 1); return new Promise(res => setTimeout(() => res({ arrived: !!a.task?.arrived, waiting: !!a.task?.waiting, done }), 4000))")
        await ev("G.sky.setTime(11*60); D.UI.open('map')"); await pg.wait_for_timeout(1200); await pg.screenshot(path='/home/claude/shots/r3_map.jpg', type='jpeg', quality=75)
        await ev("D.UI.back()"); await ev("me.place(380, -420); D.Cam.yaw = 0.6; D.Cam.pitch = 0.2; D.Cam.init = false;"); await pg.wait_for_timeout(4000)
        await pg.screenshot(path='/home/claude/shots/r3_oldtown.jpg', type='jpeg', quality=75)
        print(json.dumps(r, indent=1)); print('errors', errs[:8]); await b.close()
asyncio.run(main())
