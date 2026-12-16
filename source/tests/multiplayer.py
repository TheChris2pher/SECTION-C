# Two players on separate browser profiles connect through a local PeerJS server.
import asyncio, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/sectionc/dist/index.html'
SET = "(n) => { const s = window.SECTION_C.settings; Object.assign(s, {peerHost:'127.0.0.1', peerPort:'9000', peerPath:'/sectionc', peerSecure:false, playerName:n, npcs:2, shadows:false, pixelRatio:0.3, viewDist:200}); window.SECTION_C.events.emit('settings'); }"
async def page(b, name, errs):
    ctx = await b.new_context(viewport={'width':800,'height':450}); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}')); pg.on('console', lambda m: errs.append(f'{name}: {m.text}') if m.type=='error' else None)
    await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=120000); await pg.evaluate(SET, name); return pg, ctx
async def main():
    errs = []; results = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        host, _ = await page(b, 'Hari', errs); cli, cctx = await page(b, 'Bob', errs)
        await host.click('button[data-a=private]'); await host.wait_for_selector('[data-copy]', timeout=30000)
        code = await host.evaluate("() => window.SECTION_C.net.code"); results['room_code'] = code
        await cli.click('button[data-a=mp]'); await cli.click('button[data-a=join]'); await cli.fill('#code', code); await cli.click('[data-j]')
        await cli.wait_for_selector('[data-ready]', timeout=30000); await host.wait_for_timeout(1500)
        results['lobby_host_sees'] = await host.evaluate("() => window.SECTION_C.net.lobby.players.map(p => p.name + ':' + p.char)")
        await host.screenshot(path='/home/claude/shots/mp_lobby.png')
        await cli.click('[data-ready]'); await host.wait_for_timeout(1500)
        await host.click('[data-start]'); await cli.wait_for_function("() => window.SECTION_C.running", timeout=30000); await host.wait_for_timeout(3000)
        results['client_local'] = await cli.evaluate("() => window.SECTION_C.localId")
        results['host_sees_client_ctrl'] = await host.evaluate("() => window.SECTION_C.actors.aalok.control")
        # client walks; host should see movement
        before = await host.evaluate("() => window.SECTION_C.actors.aalok.pos.x + ',' + window.SECTION_C.actors.aalok.pos.z")
        await cli.evaluate("() => { const a = window.SECTION_C.actors[window.SECTION_C.localId]; a.place(a.pos.x + 6, a.pos.z + 3); }")
        await host.wait_for_timeout(2500)
        after = await host.evaluate("() => window.SECTION_C.actors.aalok.pos.x.toFixed(1) + ',' + window.SECTION_C.actors.aalok.pos.z.toFixed(1)")
        cpos = await cli.evaluate("() => { const a = window.SECTION_C.actors[window.SECTION_C.localId]; return a.pos.x.toFixed(1) + ',' + a.pos.z.toFixed(1); }")
        results['movement_sync'] = {'host_before': before, 'host_after': after, 'client': cpos}
        # host starts a mission; client must see it and the dialogue
        await host.evaluate("() => window.SECTION_C.missions.start('m01')"); await cli.wait_for_timeout(2500)
        results['client_mission_view'] = await cli.evaluate("() => (window.SECTION_C.remoteMission||{}).title")
        results['client_dialogue'] = await cli.evaluate("() => document.querySelector('#subs').innerText.slice(0,80)")
        await cli.screenshot(path='/home/claude/shots/mp_client.png')
        # client advances dialogue via host
        n0 = await host.evaluate("() => window.SECTION_C.campaign.log.length")
        await cli.evaluate("() => window.SECTION_C_DEBUG.Dialogue.advance()"); await host.wait_for_timeout(1500)
        results['client_advanced_dialogue'] = (await host.evaluate("() => window.SECTION_C.campaign.log.length")) > n0
        # disconnect -> AI takeover, reconnect -> control back
        await cctx.close(); await host.wait_for_timeout(11000)
        results['after_disconnect'] = await host.evaluate("() => window.SECTION_C.actors.aalok.control")
        cli2, _ = await page(b, 'Bob', errs)
        await cli2.click('button[data-a=mp]'); await cli2.click('button[data-a=join]'); await cli2.fill('#code', code); await cli2.click('[data-j]')
        await cli2.wait_for_function("() => window.SECTION_C.running", timeout=40000); await host.wait_for_timeout(3000)
        results['after_reconnect_host'] = await host.evaluate("() => window.SECTION_C.actors.aalok.control")
        results['after_reconnect_client_char'] = await cli2.evaluate("() => window.SECTION_C.localId")
        results['private_save_untouched_on_client'] = await cli2.evaluate("() => !window.SECTION_C.saveData.campaigns.private")
        print(json.dumps(results, indent=1)); print('errors:', errs[:10])
        await b.close()
asyncio.run(main())
