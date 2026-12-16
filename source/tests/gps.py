import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]; r={}
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1500)
        r['vehicles'] = await pg.evaluate("() => { const V = window.SECTION_C.vehicles; return { total: V.length, sig: V.filter(v => v.id.startsWith('sig_')).map(v => v.id + ':' + v.type), road: V.filter(v => v.id.startsWith('road_')).length } }")
        await pg.evaluate("() => { const G = window.SECTION_C; G.sky.setTime(11*60); const me = G.actors.krish; me.place(-250+4, 60); window.SECTION_C_DEBUG.Cam.yaw = Math.PI; window.SECTION_C_DEBUG.Cam.pitch = 0.35; window.SECTION_C_DEBUG.Cam.init = false; }")
        await pg.wait_for_timeout(2500)
        r['route'] = await pg.evaluate("() => { const R = window.SECTION_C_DEBUG.Route; return { pts: R.points.length, len: Math.round(R.length), kind: R.target && R.target.kind, ribbon: R.ribbon.visible } }")
        await pg.screenshot(path='/home/claude/shots/gps_road.jpg', type='jpeg', quality=70)
        # waypoint far away, then 2D and 3D map
        await pg.evaluate("() => { window.SECTION_C.waypoint = { x: 350, z: -350 }; }"); await pg.wait_for_timeout(1500)
        r['wp_route'] = await pg.evaluate("() => { const R = window.SECTION_C_DEBUG.Route, G = window.SECTION_C; return JSON.stringify({ wp: G.waypoint, pick: R.pickTarget(), target: R.target, pts: R.points.length, len: Math.round(R.length), timer: R.timer }) }")
        await pg.keyboard.press('KeyM'); await pg.wait_for_timeout(800); await pg.screenshot(path='/home/claude/shots/gps_map2d.jpg', type='jpeg', quality=70)
        await pg.click('[data-3d]'); await pg.wait_for_timeout(3000); await pg.screenshot(path='/home/claude/shots/gps_map3d.jpg', type='jpeg', quality=70)
        await pg.mouse.click(700, 500); await pg.wait_for_timeout(500)
        r['3d_click_sets_wp'] = await pg.evaluate("() => window.SECTION_C.waypoint")
        await pg.click('[data-b]'); await pg.wait_for_timeout(500)
        r['mapcam_cleared'] = await pg.evaluate("() => window.SECTION_C.mapCam === null")
        # mission start spawns team van; phone call own vehicle
        await pg.evaluate("() => { const G = window.SECTION_C; G.waypoint = null; G.missions.start('m01'); }"); await pg.wait_for_timeout(800)
        r['team_van'] = await pg.evaluate("() => !!window.SECTION_C.vehicles.find(v => v.id === 'teamvan')")
        await pg.evaluate("() => window.SECTION_C.spawnOwnedVehicle(null, 'krish', true)"); await pg.wait_for_timeout(500)
        r['krish_car_near'] = await pg.evaluate("() => { const G = window.SECTION_C; const v = G.vehicles.find(v => v.id === 'sig_krish'); return Math.round(v.pos.distanceTo(G.actors.krish.pos)); }")
        await pg.screenshot(path='/home/claude/shots/gps_van.jpg', type='jpeg', quality=70)
        print(r); print('errors', errs[:5]); await b.close()
asyncio.run(main())
