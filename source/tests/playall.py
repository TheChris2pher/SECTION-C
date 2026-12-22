import asyncio, sys, json, time
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'
CHAR = sys.argv[1] if len(sys.argv) > 1 else 'krish'
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else None
SPLIT_ONLY = len(sys.argv) > 3 and sys.argv[3] == 'split'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':540})
        errs=[]
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
        await pg.add_init_script('window.MAHANAGAR_NORENDER = 1')
        await pg.goto(URL)
        await pg.wait_for_selector('.mm', timeout=180000)
        await pg.evaluate("() => { const G = window.MAHANAGAR; Object.assign(G.settings, {preset:'low', npcs:8, traffic:6, shadows:false, post:false, realChars:false, viewDist:300}); }")
        await pg.click('button[data-a=new]')
        await pg.click('button[data-s="slot4"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.wait_for_selector(f'[data-pick={CHAR}]')
        await pg.click(f'[data-pick={CHAR}]')
        await pg.wait_for_timeout(2500)
        await pg.evaluate(open('/home/claude/mahanagar/tests/bot.js').read() + '; true')
        ids = await pg.evaluate("() => [...window.MAHANAGAR_DEBUG.MAIN, ...window.MAHANAGAR_DEBUG.SIDE].map(m => m.id + '|' + (m.steps.some(s=>s.t==='split')?1:0))")
        results = []
        for item in ids:
            mid, sp = item.split('|')
            if ONLY and mid not in ONLY: continue
            if SPLIT_ONLY and sp != '1': continue
            await asyncio.wait_for(pg.evaluate("(id) => { const G = window.MAHANAGAR; G.timeScale = 3; if (G.missions.active) G.missions.abandon(); try { window.MAHANAGAR_DEBUG.UI.clearScreens(); } catch (e) {} G.uiBlocking = false; G.Combat.setWanted(0); const m = [...window.MAHANAGAR_DEBUG.MAIN, ...window.MAHANAGAR_DEBUG.SIDE].find(x=>x.id===id); const i = window.MAHANAGAR_DEBUG.MAIN.indexOf(m); if (i>=0) G.campaign.mission = i; G.missions.refreshStarts(); G.missions.start(id); }", mid), 30)
            t0 = time.time(); status = 'timeout'; last = ''; fails = 0
            while time.time() - t0 < 420:
                r = await asyncio.wait_for(pg.evaluate("() => { const G = window.MAHANAGAR; const st = window.BOT.tick(); const v = G.missions.view(); return [st, G.missions.active ? G.missions.active.id : null, v.text, G.missions.stepIdx, G.missions.failT > 0] }"), 20)
                if r[4]: fails += 1
                if r[1] != mid:
                    ok = await pg.evaluate("(id) => { const c = window.MAHANAGAR.campaign; return c.completed.includes(id) || c.side.includes(id); }", mid)
                    status = 'PASS' if ok else 'ENDED-NOT-COMPLETED'; break
                last = f'step {r[3]} [{r[0]}] {r[2][:160]!r}'
                await pg.wait_for_timeout(120)
            dt = time.time() - t0
            results.append((mid, status, round(dt), fails//10, last if status != 'PASS' else ''))
            print(mid, status, round(dt), 's', 'fails~', fails//10, last if status != 'PASS' else '', flush=True)
        print('ERRORS:', '\n'.join(sorted(set(errs))[:30]))
        await b.close()
asyncio.run(main())
