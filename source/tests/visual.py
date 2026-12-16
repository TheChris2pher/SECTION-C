import asyncio
from playwright.async_api import async_playwright
SHOTS = [
 ('v_oldtown_day', "G.sky.setTime(10*60); G.sky.setWeather('clear',true); me.place(350, -300, Math.PI); D.Cam.yaw = 0.3; D.Cam.pitch = 0.15"),
 ('v_drive', "G.sky.setTime(16*60); const v = G.vehicles.find(v=>v.type==='sedan'); v.pos.set(-250+6, 0, 40); v.yaw = Math.PI; G.vehicleEnter(me, v, 0); D.Cam.yaw = 0;"),
 ('v_night_ent', "if (me.vehicle) G.vehicleExit(me); G.sky.setTime(22*60); me.place(-100, -320, 0); D.Cam.yaw = Math.PI; D.Cam.pitch=0.1"),
 ('v_rain', "G.sky.setTime(13*60); G.sky.setWeather('rain',true); G.sky.wet=1; G.sky.fogK=0.4; G.sky.cloud=1; me.place(0, 40, 0); D.Cam.yaw = 0;"),
 ('v_lab_inside', "G.sky.setWeather('clear',true); G.sky.wet=0; G.sky.fogK=0; G.sky.cloud=0; G.sky.setTime(11*60); me.place(-6, -100, 0); D.Cam.yaw = 0.8; D.Cam.pitch = 0.2"),
 ('v_mountain', "G.sky.setTime(17*60+30); const p = window.SECTION_C_DEBUG.MAIN; me.place(60, 1215, 0); D.Cam.yaw = Math.PI; D.Cam.pitch = 0.05"),
]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.evaluate("() => { const s = window.SECTION_C.settings; Object.assign(s, {preset:'high', shadows:true, pixelRatio:1, viewDist:900, post:true}); window.SECTION_C.events.emit('settings'); }")
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1500)
        for name, js in SHOTS:
            await pg.evaluate("() => { const G = window.SECTION_C, D = window.SECTION_C_DEBUG, me = G.actors[G.localId]; D.Cam.init = false; " + js + " }")
            await pg.wait_for_timeout(3500)
            await pg.screenshot(path=f'/home/claude/shots/{name}.png', type='jpeg', quality=70)
        # phone layout with touch controls
        m = await b.new_page(viewport={'width':844,'height':390}, has_touch=True, is_mobile=True)
        await m.goto('file:///home/claude/sectionc/dist/index.html'); await m.wait_for_selector('.mm', timeout=120000)
        await m.screenshot(path='/home/claude/shots/v_phone_menu.png', type='jpeg', quality=70)
        await m.tap('button[data-a=new]'); await m.tap('[data-pick=niraj]'); await m.wait_for_timeout(3000)
        await m.screenshot(path='/home/claude/shots/v_phone_game.png', type='jpeg', quality=70)
        print('preset on phone:', await m.evaluate("() => window.SECTION_C.settings.preset"), 'touch visible:', await m.evaluate("() => !document.querySelector('#touch').classList.contains('hidden')"))
        print('errors', errs)
        await b.close()
asyncio.run(main())
