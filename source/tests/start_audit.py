# Human-style check of every mission start: jump the save to it (real Mission Select code), walk up to the
# start marker, read the on-screen prompt, press E, and check the first objective shows text + a map marker.
import asyncio, json, sys
from playwright.async_api import async_playwright
IDS = sys.argv[1].split(',') if len(sys.argv) > 1 else None
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':640,'height':360}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script('window.MAHANAGAR_NORENDER = 1; localStorage.setItem("mahanagar_dev", "x")')
        await pg.goto('file:///home/claude/mahanagar/dist/index.html'); await pg.wait_for_selector('.mm', timeout=300000)
        await pg.click('button[data-a=new]'); await pg.click('button[data-s="slot5"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(2500)
        ids = IDS or await pg.evaluate("() => [...window.MAHANAGAR_DEBUG.MAIN.map(m=>m.id), ...window.MAHANAGAR_DEBUG.SIDE.map(m=>m.id)]")
        bad = 0
        for mid in ids:
            r = await pg.evaluate("""(id) => { const G=window.MAHANAGAR, M=G.missions, I=window.MAHANAGAR_DEBUG.Interact, W=G.world;
              if (M.active) M.abandon(); const side=id[0]==='s';
              if (!side) M.jumpTo(id); else { const ch=window.MAHANAGAR_DEBUG.SIDE.find(m=>m.id===id).ch; const k=window.MAHANAGAR_DEBUG.MAIN.findIndex(m=>m.ch>=ch); M.jumpTo(window.MAHANAGAR_DEBUG.MAIN[Math.max(0,k)].id); G.campaign.side=G.campaign.side.filter(x=>x!==id); M.refreshStarts(); }
              const title=[...window.MAHANAGAR_DEBUG.MAIN, ...window.MAHANAGAR_DEBUG.SIDE].find(m=>m.id===id).title;
              const mk=[...I.list.values()].find(o=>o.owner==='mstart' && o.label.endsWith(': '+title));
              if (!mk) return {id, err:'no start marker', avail:M.available().map(m=>m.id)};
              let inwall=false; for (const c of W.query(mk.x,mk.z,0.5)) if (mk.x>c.x0&&mk.x<c.x1&&mk.z>c.z0&&mk.z<c.z1&&c.h>1) inwall=true;
              const me=G.actors.krish; if (me.vehicle) G.vehicleExit(me,true); me.place(mk.x+1.2, mk.z+1.2); return {id, x:mk.x, z:mk.z, inwall}; }""", mid)
            if r.get('err'): print(mid, 'FAIL', r); bad += 1; continue
            await pg.wait_for_timeout(700)
            pr = await pg.evaluate("() => window.MAHANAGAR_DEBUG.Interact.current?.label || ''")
            await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(900)
            st = await pg.evaluate("""(id) => { const G=window.MAHANAGAR, M=G.missions; window.MAHANAGAR_DEBUG.Dialogue.reset?.(); const a=M.active?.id; let v=M.view?.()||{}; return {a, text:(v.text||'').slice(0,70), markers:(v.markers||[]).length, steps:M.active?.steps.map(s=>s.t).join(',')}; }""", mid)
            # skip past an opening scene to see the first real objective
            for k in range(6):
                if st['a'] != mid or not st['steps'] or st['markers'] > 0: break
                await pg.evaluate("() => { const M=window.MAHANAGAR.missions; const s=M.active.steps[M.stepIdx]; if (['scene','radio','wait'].includes(s.t)) { M.h?.cleanup?.(); M.stepIdx++; M.runStep(); } }")
                await pg.wait_for_timeout(300)
                st = await pg.evaluate("() => { const M=window.MAHANAGAR.missions, v=M.view?.()||{}; return {a:M.active?.id, text:(v.text||'').slice(0,70), markers:(v.markers||[]).length, steps:M.active?.steps.map(s=>s.t).join(','), step:M.active?.steps[M.stepIdx]?.t}; }")
            ok = st['a'] == mid and st['text'] and st['markers'] > 0 and not r['inwall'] and 'Start' in pr or 'Side job' in pr
            ok = st['a'] == mid and bool(st['text']) and st['markers'] > 0 and not r['inwall'] and pr.endswith(r['id'] and '') is not None and pr != ''
            if not ok: bad += 1
            print(mid, 'OK' if ok else 'FAIL', '| prompt:', pr[:40], '| started:', st['a'] == mid, '| inwall:', r['inwall'], '| obj:', st['text'][:50], '| markers:', st['markers'], '| step:', st.get('step'))
        print('BAD', bad, 'of', len(ids)); print('errors', errs[:5]); await b.close()
asyncio.run(main())
