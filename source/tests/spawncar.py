import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        out = {}; errs = []
        for ch in ['krish', 'aalok', 'kushal', 'niraj']:
            pg = await b.new_page(viewport={'width':1280,'height':720}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
            await pg.click('button[data-a=new]'); await pg.click(f'[data-pick={ch}]'); await pg.wait_for_timeout(1500)
            r = await pg.evaluate("""() => { const G = window.SECTION_C, me = G.actors[G.localId]; const v = G.vehicles.find(v => v.id === 'teamcar');
              const sig = G.vehicles.filter(v => v.id.startsWith('sig_')).map(v => G.world.onRoad(v.pos.x, v.pos.z, 0.5));
              return { onRoad: G.world.onRoad(v.pos.x, v.pos.z, 0.5), blocked: G.world.query(v.pos.x, v.pos.z, 3).size, dist: Math.round(v.pos.distanceTo(me.pos)), sigOnRoad: sig, start: [v.pos.x, v.pos.z] } }""")
            await pg.evaluate("() => { const G = window.SECTION_C, me = G.actors[G.localId]; const v = G.vehicles.find(v => v.id === 'teamcar'); me.place(v.pos.x + 2.5, v.pos.z); }")
            await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(1500)
            await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(3500); await pg.keyboard.up('KeyW')
            r['moved_m'] = await pg.evaluate("(s) => { const v = window.SECTION_C.vehicles.find(v => v.id === 'teamcar'); return Math.round(Math.hypot(v.pos.x - s[0], v.pos.z - s[1])); }", r['start'])
            if ch == 'krish': await pg.screenshot(path='/home/claude/shots/spawn_car.jpg', type='jpeg', quality=75)
            out[ch] = {k: v for k, v in r.items() if k != 'start'}; await pg.close()
        print(json.dumps(out)); print('errors', errs); await b.close()
asyncio.run(main())
