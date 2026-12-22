# Side-view frames of a character walking and running, to judge the gait (feet, arms, sliding).
import asyncio, sys
from playwright.async_api import async_playwright
OUT='/home/claude/shots/anim/'
CH = sys.argv[1] if len(sys.argv) > 1 else 'krish'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':900,'height':600})
        await pg.goto('file:///home/claude/mahanagar/dist/index.html'); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'medium'}); }")
        await pg.click('button[data-a=new]'); await pg.click('button[data-s="slot3"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.click(f'[data-pick={CH}]'); await pg.wait_for_timeout(3000)
        # open flat road, side camera that follows the player
        await pg.evaluate("""() => { const G=window.MAHANAGAR, me=G.actors[G.localId]; G.sky.setTime(13*60); const sp=G.world.freeSpot(-300, 640); me.place(sp.x, sp.z, Math.PI/2);
          for (const a of Object.values(G.actors)) if (a!==me) a.place(a.pos.x+400, a.pos.z);
          window.__follow = setInterval(()=>{ G.mapCam = { tx: me.pos.x, tz: me.pos.z, ty: 0.95, yaw: me.yaw + Math.PI/2, pitch: 0.02, dist: 4.2 }; }, 16); }""")
        await pg.wait_for_timeout(1500)
        for mode, keys in [('walk', ['KeyW']), ('run', ['KeyW','ShiftLeft'])]:
            for k in keys: await pg.keyboard.down(k)
            await pg.wait_for_timeout(1800)
            info = await pg.evaluate("() => { const G=window.MAHANAGAR, me=G.actors[G.localId]; return [me.state, +me.speed.toFixed(2), me.model.cur, +me.model.actions[me.model.cur]?.timeScale.toFixed(2)]; }")
            print(mode, info)
            for i in range(8):
                await pg.screenshot(path=f'{OUT}{CH}_{mode}_{i}.png', clip={'x':300,'y':120,'width':300,'height':420})
                print('  ', await pg.evaluate("() => { const G=window.MAHANAGAR, me=G.actors[G.localId], m=me.model; const w=Object.entries(m.actions).filter(([k,x])=>x.getEffectiveWeight()>0.02).map(([k,x])=>k+'='+x.getEffectiveWeight().toFixed(2)+'@'+x.timeScale.toFixed(2)).join(','); return [me.state, +me.pos.y.toFixed(2), +G.world.height(me.pos.x,me.pos.z).toFixed(2), me.onGround, +(me.vy||0).toFixed(2), +m.root.position.y.toFixed(2), +m.model.position.y.toFixed(2), w]; }"))
                await pg.wait_for_timeout(110)
            for k in keys: await pg.keyboard.up(k)
            await pg.wait_for_timeout(1200)
        await b.close()
asyncio.run(main())
