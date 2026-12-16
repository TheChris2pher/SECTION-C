# Automated playthrough: a bot completes every main mission + side case in solo
# (and optionally as a different character), checking for runtime errors.
import asyncio, sys, json, time
from playwright.async_api import async_playwright
URL = 'file:///home/claude/sectionc/dist/index.html'
CHAR = sys.argv[1] if len(sys.argv) > 1 else 'krish'
ENDCHOICE = int(sys.argv[2]) if len(sys.argv) > 2 else 0
BOT = r"""
(choice) => new Promise((resolve) => {
  const G = window.SECTION_C, D = window.SECTION_C_DEBUG, me = () => G.actors[G.localId];
  const log = []; window.__botlog = log; let lastKey = '', stuck = 0, t0 = performance.now();
  G.missions.openUI = (actor, kind, s, cb) => { if (kind === 'choice') G.missions.applyChoice(s, Math.min(choice, s.opts.length - 1)); setTimeout(() => cb(true), 50); };
  const tp = (x, z) => { const a = me(); if (a.vehicle) { a.vehicle.pos.set(x, G.world.height(x, z), z); a.vehicle.speed = 0; } else a.place(x, z); };
  const ensureCar = () => { const a = me(); if (a.vehicle) return; const v = G.vehicles.find(v => !v.seats.some(Boolean)); v.pos.copy(a.pos); G.vehicleEnter(a, v, 0); };
  const tick = () => {
    try {
      const M = G.missions;
      if (!M.active) {
        const next = M.available()[0];
        if (!next) { resolve({ ok: true, log, ending: G.campaign.ending, completed: G.campaign.completed.length, side: G.campaign.side.length, evidence: G.campaign.evidence.length, secs: (performance.now() - t0) / 1000 }); return; }
        if (me().vehicle) G.vehicleExit(me());
        log.push('start ' + next.id + ' ' + next.title); M.start(next.id); return setTimeout(tick, 30);
      }
      if (D.Dialogue.cur) { D.Dialogue.next(); return setTimeout(tick, 10); }
      const step = M.active.steps[M.stepIdx] || {}; const v = M.view();
      const key = M.active.id + ':' + M.stepIdx; if (key === lastKey) stuck++; else { stuck = 0; lastKey = key; }
      if (stuck > 4000) { resolve({ ok: false, why: 'stuck at ' + key + ' ' + step.t + ' ' + v.text, log }); return; }
      // AI teammates with tasks: move them there (headless renders slowly)
      for (const a of Object.values(G.actors)) if (a.task && !a.task.arrived) a.place(a.task.x + 0.5, a.task.z + 0.5);
      const t = step.t;
      const subs = t === 'team' ? step.tasks : [step];
      if (subs.some(s => s.t === 'drive' || s.t === 'chase')) ensureCar();
      if (t === 'chase') { const tv = G.missionVehicles[0]; if (tv) { const a = me().vehicle; a.pos.set(tv.pos.x - Math.sin(tv.yaw) * 8, tv.pos.y, tv.pos.z - Math.cos(tv.yaw) * 8); a.yaw = tv.yaw; a.speed = tv.speed; } }
      else if (t === 'tail') { const n = [...G.npcs.named.values()].find(n => n.update); if (n) tp(n.pos.x - 12, n.pos.z - 12); }
      else if (v.markers && v.markers.length) { const m = v.markers[stuck % v.markers.length]; tp(m.x + 0.3, m.z + 0.3); }
      // trigger any mission interactable within reach
      for (const o of D.Interact.list.values()) { if (o.owner !== 'mission') continue; const p = o.pos ? o.pos() : o; if (Math.hypot(p.x - me().pos.x, p.z - me().pos.z) < 3 || stuck % 40 === 39) { if (!o.role || o.role === G.localId) o.act(me()); } }
    } catch (e) { resolve({ ok: false, why: 'exception ' + e.message + ' ' + e.stack, log }); return; }
    setTimeout(tick, 30);
  };
  tick();
})
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':540})
        errs=[]
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=120000)
        await pg.evaluate("() => { const s = window.SECTION_C.settings; s.npcs = 4; s.shadows = false; s.pixelRatio = 0.25; s.viewDist = 200; s.aiDifficulty = 'advanced'; window.SECTION_C.events.emit('settings'); }")
        await pg.click('button[data-a=new]'); await pg.click(f'[data-pick={CHAR}]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { window.SECTION_C.timeScale = 6; }")
        task = asyncio.ensure_future(pg.evaluate(BOT, ENDCHOICE))
        n = 0
        while not task.done():
            await asyncio.sleep(10)
            try:
                lg = await pg.evaluate("() => { const G = window.SECTION_C, M = G.missions, me = G.actors[G.localId]; return (window.__botlog||[]).length + ' ' + (window.__botlog||[]).slice(-1)[0] + ' | step ' + M.stepIdx + ' ' + (M.active && M.active.steps[M.stepIdx] ? M.active.steps[M.stepIdx].t : '-') + ' | ' + M.view().text.replace(/\\n/g,' / ') + ' | veh ' + !!me.vehicle + ' pos ' + me.pos.x.toFixed(0) + ',' + me.pos.z.toFixed(0) + ' dlg ' + !!window.SECTION_C_DEBUG.Dialogue.cur; }")
                print('progress', lg, flush=True)
            except Exception as e: pass
        res = task.result()
        print(json.dumps({k: v for k, v in res.items() if k != 'log'}))
        print('missions started:', len(res['log']))
        await pg.screenshot(path=f'/home/claude/shots/end_{CHAR}.png')
        print('errors:', len(errs)); print('\n'.join(errs[:20]))
        await b.close()
asyncio.run(main())
