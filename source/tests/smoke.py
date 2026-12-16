import asyncio, sys, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/sectionc/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        errs=[]
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
        await pg.goto(URL)
        await pg.wait_for_selector('.mm', timeout=120000)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/shots/01_menu.png')
        await pg.click('button[data-a=new]')
        await pg.wait_for_selector('[data-pick=krish]')
        await pg.screenshot(path='/home/claude/shots/02_chars.png')
        await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/shots/03_game.png')
        info = await pg.evaluate("""() => { const G = window.SECTION_C; const a = G.actors[G.localId]; return {local: G.localId, pos: [a.pos.x, a.pos.y, a.pos.z], actors: Object.keys(G.actors), veh: G.vehicles.length, traffic: G.traffic.cars.length, coll: G.world.colliders.length, mission: G.missions.view().text } }""")
        print(json.dumps(info))
        # walk forward
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1500); await pg.keyboard.up('KeyW')
        await pg.screenshot(path='/home/claude/shots/04_walk.png')
        print('\n'.join(errs[:40]))
        await b.close()
asyncio.run(main())
