import asyncio
from playwright.async_api import async_playwright
OUT='/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        await pg.goto('file:///home/claude/mahanagar/dist/index.html'); await pg.wait_for_selector('.mm', timeout=240000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'high'}); }")
        await pg.click('button[data-a=new]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { const G = window.MAHANAGAR, me = G.actors.krish; G.sky.setTime(16*60+30); me.place(-1500+12, -3000+40, Math.PI); G.Cam.yaw = 0.5; G.Cam.pitch = 0.12; G.Cam.init = false; for (const a of Object.values(G.actors)) if (a !== me) a.place(me.pos.x + 3, me.pos.z + 3); }")
        await pg.wait_for_timeout(5000)
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT+'walk1.png')
        await pg.keyboard.down('ShiftLeft'); await pg.wait_for_timeout(1800); await pg.screenshot(path=OUT+'walk2.png')
        await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW')
        await b.close()
asyncio.run(main())
