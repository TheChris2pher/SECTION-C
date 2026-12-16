# Clicks through every main-menu button and every in-game screen, checking for errors.
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':700}); errs=[]; ok=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        async def back(): await pg.evaluate("() => window.SECTION_C_DEBUG.UI.back()")
        for a in ['story','mp','chars','settings','credits','exit']:
            await pg.click(f'.mm button[data-a={a}]'); await pg.wait_for_timeout(300); ok.append('menu:'+a); await back(); await pg.wait_for_timeout(200)
        await pg.click('.mm button[data-a=settings]')
        for t in ['graphics','audio','controls','gameplay','accessibility','network']:
            await pg.click(f'[data-t={t}]'); await pg.wait_for_timeout(150); ok.append('settings:'+t)
        await pg.click('[data-t=graphics]'); await pg.click('[data-p=medium]'); await pg.click('[data-t=controls]'); await pg.click('[data-bind=jump]'); await pg.keyboard.press('KeyG')
        ok.append('rebind jump->' + await pg.evaluate("() => window.SECTION_C.settings.binds.jump"))
        await pg.click('[data-reset]'); await pg.click('[data-y]'); await back()
        await pg.click('.mm button[data-a=new]'); await pg.click('[data-pick=aalok]'); await pg.wait_for_timeout(1500)
        for s in ['pause','map','journal','caseboard','inventory','characters','phone','wardrobe','dealer','settings','credits']:
            await pg.evaluate(f"() => window.SECTION_C_DEBUG.UI.open('{s}')"); await pg.wait_for_timeout(250)
            ok.append('screen:'+s); await pg.screenshot(path=f'/home/claude/shots/ui_{s}.jpg', type='jpeg', quality=60); await back(); await pg.wait_for_timeout(100)
        await pg.evaluate("() => window.SECTION_C_DEBUG.UI.open('journal')"); 
        for t in ['story','side','log']: await pg.click(f'[data-t={t}]')
        await back()
        # switch character, call vehicle, save
        await pg.evaluate("() => window.SECTION_C_DEBUG.UI.open('characters')"); await pg.click('[data-sw=kushal]'); ok.append('switched to ' + await pg.evaluate("() => window.SECTION_C.localId"))
        await pg.evaluate("() => window.SECTION_C.spawnOwnedVehicle('sedan')"); ok.append('vehicles ' + str(await pg.evaluate("() => window.SECTION_C.vehicles.length")))
        await pg.evaluate("() => window.SECTION_C_DEBUG.UI.open('pause')"); await pg.click('[data-a=save]'); await pg.click('[data-a=quit]'); await pg.click('[data-y]'); await pg.wait_for_selector('.mm button[data-a=continue]')
        ok.append('continue button after quit')
        print(ok); print('errors', errs)
        await b.close()
asyncio.run(main())
