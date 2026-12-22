# 4 players (Squad) and 3 players (Trio): lobby, unique characters, AI count, mission + role task sync.
import asyncio, json
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:9000/'
SET = "(n) => { const s = window.MAHANAGAR.settings; Object.assign(s, {peerHost:'', playerName:n, npcs:0, shadows:false, pixelRatio:0.2, viewDist:150, traffic:2}); window.MAHANAGAR.events.emit('settings'); }"
async def run(b, n, errs):
    pages = []
    for i, name in enumerate(['Host','P2','P3','P4'][:n]):
        ctx = await b.new_context(viewport={'width':480,'height':300}); pg = await ctx.new_page()
        pg.on('pageerror', lambda e, nm=name: errs.append(f'{nm}: {e}'))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=180000); await pg.evaluate(SET, name); pages.append(pg)
    h = pages[0]; await h.click('button[data-a=private]'); await h.wait_for_selector('[data-copy]', timeout=30000)
    code = await h.evaluate("() => window.MAHANAGAR.net.code")
    for pg in pages[1:]:
        await pg.click('button[data-a=mp]'); await pg.click('button[data-a=join]'); await pg.fill('#code', code); await pg.click('[data-j]')
        await pg.wait_for_selector('[data-ready]', timeout=40000); await pg.click('[data-ready]'); await pg.wait_for_timeout(800)
        print('joined ->', await h.evaluate("() => JSON.stringify(window.MAHANAGAR.net.lobby.players.map(p => [p.name, p.char, p.ready, p.connected]))"), [await q.evaluate("() => !!window.MAHANAGAR.net") for q in pages[1:]], flush=True)
    await h.wait_for_timeout(2000)
    print('lobby before start', await h.evaluate("() => JSON.stringify(window.MAHANAGAR.net.lobby.players.map(p => [p.name, p.char, p.ready, p.connected]))"), 'canStart', await h.evaluate("() => window.MAHANAGAR.net.canStart()"), flush=True)
    await h.click('[data-start]')
    try:
        for pg in pages[1:]: await pg.wait_for_function("() => window.MAHANAGAR.running", timeout=40000)
    except Exception as e:
        for i, pg in enumerate(pages): print(i, await pg.evaluate("() => JSON.stringify({running: window.MAHANAGAR.running, net: !!window.MAHANAGAR.net, started: window.MAHANAGAR.net && window.MAHANAGAR.net.started, toasts: [...document.querySelectorAll('.toast')].map(t => t.innerText)})"))
        print('lobby after', await h.evaluate("() => JSON.stringify(window.MAHANAGAR.net.lobby.players.map(p => [p.name, p.char, p.ready, p.connected]))"))
        raise
    await h.wait_for_timeout(3000)
    r = {}
    r['chars'] = [await pg.evaluate("() => window.MAHANAGAR.localId") for pg in pages]
    r['ai_on_host'] = await h.evaluate("() => Object.values(window.MAHANAGAR.actors).filter(a => a.control === 'ai').map(a => a.id)")
    r['mode_hud'] = await h.evaluate("() => document.querySelector('#mp').innerText.split('\\n')[0]")
    # mission 2 has role tasks for aalok/kushal/krish: check role adaptation
    await h.evaluate("() => { const G = window.MAHANAGAR; G.campaign.mission = 1; G.missions.start('m002'); }")
    await h.wait_for_timeout(2500)
    r['clients_see_mission'] = [await pg.evaluate("() => (window.MAHANAGAR.remoteMission||{}).title || null") for pg in pages[1:]]
    r['role_prompt_for_aalok_only'] = await h.evaluate("() => { const i = window.MAHANAGAR_DEBUG.Interact; return [...i.list.values()].filter(o => o.owner === 'mission').map(o => o.label + ' -> ' + (o.role || 'anyone')); }")
    return r
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        print('SQUAD', json.dumps(await run(b, 4, errs)))
        await b.close()
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        print('TRIO', json.dumps(await run(b, 3, errs)))
        await b.close()
    print('errors', errs[:10])
asyncio.run(main())
