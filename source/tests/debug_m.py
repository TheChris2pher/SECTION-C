import asyncio, json, sys
from playwright.async_api import async_playwright
MID = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':640,'height':360})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/sectionc/dist/index.html'); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.evaluate("() => { const s = window.SECTION_C.settings; s.npcs = 2; s.shadows=false; s.pixelRatio=0.25; s.viewDist=200; window.SECTION_C.events.emit('settings'); window.SECTION_C.timeScale = 6; }")
        await pg.click('button[data-a=new]'); await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(1000)
        await pg.evaluate(f"() => {{ const G = window.SECTION_C; G.missions.openUI = (a,k,s,cb)=>cb(true,0); G.missions.start('{MID}'); }}")
        for i in range(12):
            await pg.wait_for_timeout(2500)
            st = await pg.evaluate("""() => { const G = window.SECTION_C, D = window.SECTION_C_DEBUG; if (D.Dialogue.cur) D.Dialogue.next(); const M = G.missions; const me = G.actors[G.localId];
              const step0 = M.active && M.active.steps[M.stepIdx]; if (step0 && (step0.t==='drive'||step0.t==='chase') && !me.vehicle) { const vv = G.vehicles.find(x=>!x.seats.some(Boolean)); vv.pos.copy(me.pos); G.vehicleEnter(me, vv, 0); } const v = M.view(); if (v.markers && v.markers[0]) { if (me.vehicle) me.vehicle.pos.set(v.markers[0].x, 0, v.markers[0].z); else me.place(v.markers[0].x, v.markers[0].z); }
              for (const o of D.Interact.list.values()) if (o.owner==='mission' && (!o.role || o.role===G.localId)) { try { o.act(me); } catch(e) { return 'ERR '+e.message; } }
              const tasks = Object.values(G.actors).filter(a=>a.task).map(a=>({id:a.id, arrived:a.task.arrived, left:a.task.left, d: Math.hypot(a.task.x-a.pos.x,a.task.z-a.pos.z).toFixed(1), ctrl:a.control}));
              return JSON.stringify({active: M.active && M.active.id, step: M.stepIdx, t: M.active && M.active.steps[M.stepIdx] && M.active.steps[M.stepIdx].t, text: v.text, tasks, dlg: !!D.Dialogue.cur, inVeh: !!me.vehicle}); }""")
            print(st, flush=True)
        print('errors', errs[:10])
        await b.close()
asyncio.run(main())
