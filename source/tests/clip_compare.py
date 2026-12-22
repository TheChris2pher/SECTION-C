import asyncio, sys
from playwright.async_api import async_playwright
OUT='/home/claude/shots/anim/'
CLIPS = sys.argv[1].split(',')
TAG = sys.argv[2] if len(sys.argv) > 2 else 'cmp'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1100,'height':520})
        await pg.goto('file:///home/claude/mahanagar/dist/index.html'); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'medium'}); }")
        await pg.click('button[data-a=new]'); await pg.click('button[data-s="slot3"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(3000)
        await pg.evaluate("""(clips) => { const G=window.MAHANAGAR; G.sky.setTime(13*60); const sp=G.world.freeSpot(-300, 640); const ids=['krish','aalok','kushal','niraj'];
          ids.forEach((id,i)=>{ const a=G.actors[id]; a.place(sp.x + i*1.6, sp.z, Math.PI/2); a.task={x:a.pos.x,z:a.pos.z,stay:true,solo:true}; const m=a.model; m.animate=function(){}; Object.values(m.actions).forEach(x=>x.stop()); const act=m.actions[clips[i]]; if (act) { act.reset().setEffectiveWeight(1).play(); act.timeScale=0; } a.__clip=clips[i]; });
          window.__setT = (t) => ids.forEach(id => { const m=G.actors[id].model, act=m.actions[G.actors[id].__clip]; if (act) { act.time = t * act.getClip().duration; m.mixer.update(0); } });
          G.mapCam = { tx: sp.x + 2.4, tz: sp.z, ty: 0.9, yaw: 0, pitch: 0.0, dist: 7.5 }; }""", CLIPS)
        await pg.wait_for_timeout(1500)
        for i, t in enumerate([0.0, 0.25, 0.5, 0.75]):
            await pg.evaluate("(t) => window.__setT(t)", t); await pg.wait_for_timeout(900)
            await pg.screenshot(path=f'{OUT}{TAG}_{i}.png')
        await b.close()
asyncio.run(main())
