import asyncio, sys
from playwright.async_api import async_playwright
YAW = float(sys.argv[1]) if len(sys.argv) > 1 else 3.14159
MODE = sys.argv[2] if len(sys.argv) > 2 else 'stand'
OUT = sys.argv[3] if len(sys.argv) > 3 else 'chars_stand'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("""([yaw, mode]) => { const G = window.SECTION_C; G.sky.setTime(11*60); G.sky.setWeather('clear', true);
          const ids = ['krish','aalok','kushal','niraj'], x0 = -40, z0 = 20;
          ids.forEach((id, i) => { const a = G.actors[id]; a.control = 'scripted'; a.task = null; a.vehicle = null; a.place(x0 + i * 1.6, z0, 0); a.state = mode === 'stand' ? 'idle' : mode; a.speed = mode === 'walk' ? 1.6 : 0;
            if (mode === 'sit') G.startActivity(a, { type: i % 2 ? 'drink' : 'sitbench', x: x0 + i * 1.6, z: z0, yaw: 0 }); });
          document.querySelector('#hud').style.display = 'none';
          G.mapCam = { tx: x0 + 2.4, tz: z0, ty: 1.0, yaw, pitch: 0.05, dist: 4.2 }; G.camera.fov = 50; G.camera.updateProjectionMatrix(); G.settings.fov = 50; }""", [YAW, MODE])
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=f'/home/claude/shots/{OUT}.jpg', type='jpeg', quality=80)
        print('errors', errs[:4]); await b.close()
asyncio.run(main())
