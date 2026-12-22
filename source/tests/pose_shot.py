import asyncio, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'; OUT = '/home/claude/shots/mh/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=300000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'medium'}); }")
        await pg.click('button[data-a=new]'); await pg.wait_for_selector('[data-pick=krish]'); await pg.click('[data-pick=krish]')
        await pg.wait_for_timeout(4000)
        await pg.evaluate("""() => { const G = window.MAHANAGAR; G.sky.setTime(14*60); const me=G.actors.krish; ['aalok','kushal','niraj'].forEach((id,i)=>{const a=G.actors[id]; a.place(me.pos.x+(i+1)*1.4, me.pos.z, Math.PI); a.task={x:a.pos.x,z:a.pos.z,stay:true};}); me.talking=true; G.actors.aalok.talking=true; }""")
        await pg.wait_for_timeout(2500)
        for i,n in enumerate(['t1','t2']):
            await pg.evaluate("""() => { const G = window.MAHANAGAR, me=G.actors.krish; G.mapCam = { tx: me.pos.x + 2.1, tz: me.pos.z, yaw: Math.PI, pitch: 0.05, dist: 6, ty: 1.0 }; }""")
            await pg.wait_for_timeout(1200)
            print(await pg.evaluate("""() => { const G=window.MAHANAGAR; return ['kushal','niraj'].map(id=>{const a=G.actors[id], m=a.model; const v=a.pos.clone(); m.bones.Hips.getWorldPosition(v); const w=Object.entries(m.actions).filter(([k,x])=>x.getEffectiveWeight()>0.01).map(([k,x])=>k+'='+x.getEffectiveWeight().toFixed(2)+(x.isRunning()?'':'(stopped)')).join(','); return id+' '+a.state+' hips='+v.y.toFixed(2)+' ['+w+'] act='+JSON.stringify(a.activity?.type)+' mixerT='+m.mixer.time.toFixed(2)}) }"""))
            await pg.screenshot(path=OUT+'pose_'+n+'.png')
        st = await pg.evaluate("""() => { const G=window.MAHANAGAR; return ['krish','aalok','kushal','niraj'].map(id=>{const a=G.actors[id]; const m=a.model; const w=Object.entries(m.actions).filter(([k,x])=>x.isRunning()&&x.getEffectiveWeight()>0.01).map(([k,x])=>k+'='+x.getEffectiveWeight().toFixed(2)).join(','); return id+' ['+w+'] '+a.state+' fidget='+a.fidget+' extra='+JSON.stringify(a.animExtra||a.extra||{})+' '+':'+(m?.cur)+':veh='+(a.vehicle?a.vehicle.type:'-')+':y='+a.pos.y.toFixed(2)+':ground='+G.world.height(a.pos.x,a.pos.z).toFixed(2)+':modelY='+(m?.root?.position?.y?.toFixed(2))}) }""")
        print(st, errs[:5]); await b.close()
asyncio.run(main())
