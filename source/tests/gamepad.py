# Emulated Xbox-layout controller: menu navigation, movement, sprint release, camera, pause.
import asyncio
from playwright.async_api import async_playwright
INIT = """
window.__pad = { axes: [0,0,0,0], buttons: Array.from({length:17}, () => ({pressed:false, value:0})) };
navigator.getGamepads = () => [{ id: 'Emulated Xbox', index: 0, connected: true, mapping: 'standard', axes: window.__pad.axes, buttons: window.__pad.buttons }];
window.__press = (i, on) => { window.__pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':600}); await pg.add_init_script(INIT); errs=[]; r={}
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        async def tap(i): 
            await pg.evaluate(f"() => window.__press({i}, true)"); await pg.wait_for_timeout(250); await pg.evaluate(f"() => window.__press({i}, false)"); await pg.wait_for_timeout(250)
        await tap(13)  # D-pad down -> focus first button (New Game)
        r['focused'] = await pg.evaluate("() => document.activeElement.textContent.trim()")
        await tap(0)   # A -> click
        r['screen_after_A'] = await pg.evaluate("() => !!document.querySelector('[data-pick]')")
        await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1500)
        r['device'] = await pg.evaluate("() => window.SECTION_C_DEBUG.UI && document.querySelector('#prompt') ? 'ok' : 'x'")
        start = await pg.evaluate("() => { const a = window.SECTION_C.actors.krish; return [a.pos.x, a.pos.z]; }")
        await pg.evaluate("() => { window.__pad.axes[1] = -1; }"); await pg.wait_for_timeout(2500)
        mid = await pg.evaluate("() => { const a = window.SECTION_C.actors.krish; return [a.pos.x, a.pos.z, a.state]; }")
        r['moved_m'] = round(((mid[0]-start[0])**2 + (mid[1]-start[1])**2) ** 0.5, 1); r['state_full_stick'] = mid[2]
        await pg.evaluate("() => window.__press(10, true)"); await pg.wait_for_timeout(1200); r['state_L3'] = await pg.evaluate("() => window.SECTION_C.actors.krish.state")
        await pg.evaluate("() => { window.__press(10, false); window.__pad.axes[1] = -0.4; }"); await pg.wait_for_timeout(1500)
        r['state_after_L3_release_half_stick'] = await pg.evaluate("() => window.SECTION_C.actors.krish.state")
        await pg.evaluate("() => { window.__pad.axes[1] = 0; }")
        await tap(3); r['camera_after_Y'] = await pg.evaluate("() => window.SECTION_C_DEBUG.Cam.mode")
        await tap(3)
        await tap(9); r['pause_open'] = await pg.evaluate("() => !!document.querySelector('[data-a=resume]')")
        await tap(1); r['pause_closed_with_B'] = await pg.evaluate("() => !document.querySelector('[data-a=resume]')")
        print(r); print('errors', errs); await b.close()
asyncio.run(main())
