import asyncio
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
        await pg.wait_for_timeout(4000); await pg.evaluate("(c)=>{window.CLIP=c}", __import__('sys').argv[1])
        info = await pg.evaluate("""() => { const G = window.MAHANAGAR; G.sky.setTime(14*60); const me=G.actors.krish; const clips=['idle','walk','run','sneak','agree'];
          ['aalok','kushal','niraj'].forEach((id,i)=>{const a=G.actors[id]; a.place(me.pos.x+(i+1)*1.2, me.pos.z, Math.PI); a.task={x:a.pos.x,z:a.pos.z,stay:true};});
          const ids=['krish','aalok','kushal','niraj']; const out=[];
          ids.forEach((id,i)=>{ const m=G.actors[id].model; const k=clips[i+1]||'idle'; m.animate=function(dt){ this.mixer.update(dt); }; m.cur=null; Object.values(m.actions).forEach(a=>a.stop()); m.play(window.CLIP.split(',')[i]||'idle',0,1); out.push(id+':'+m.cur+':'+(m.actions.idle?.getClip().name)+':'+m.actions.idle?.getClip().duration.toFixed(2)+':tracks='+m.actions.idle?.getClip().tracks.length); });
          G.mapCam = { tx: me.pos.x + 1.8, tz: me.pos.z, yaw: Math.PI, pitch: 0.05, dist: 6, ty: 1.0 }; return out; }""")
        await pg.wait_for_timeout(2000); await pg.screenshot(path=OUT+''+__import__('sys').argv[1]+'.png')
        hips = await pg.evaluate("""() => { const G=window.MAHANAGAR; return ['krish','aalok','kushal','niraj'].map(id=>{const m=G.actors[id].model; const v=new (G.actors[id].pos.constructor)(); m.bones.Hips.getWorldPosition(v); const f=new (G.actors[id].pos.constructor)(); m.bones.LeftFoot.getWorldPosition(f); return id+' hipsY='+v.y.toFixed(2)+' footY='+f.y.toFixed(2)+' hipZ-footZ='+(v.z-f.z).toFixed(2)}) }""")
        print(info); print(hips); print(errs[:5]); await b.close()
asyncio.run(main())
