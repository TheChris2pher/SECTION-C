import asyncio, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'
CHECK = r"""() => { const G=window.MAHANAGAR, W=G.world, out=[];
  const test=(kind,id,p,inVeh)=>{ if(!p) return; if(!isFinite(p.x)||!isFinite(p.y)||!isFinite(p.z)) { out.push([kind,id,'NaN']); return; } if (inVeh) return;
    const gy=W.height(p.x,p.z); if (p.y < gy-0.3) out.push([kind,id,'under',+(gy-p.y).toFixed(2),Math.round(p.x),Math.round(p.z)]);
    for (const c of W.query(p.x,p.z,0.5)) { if (p.y+0.3 > c.h) continue; if (p.x>c.x0+0.05&&p.x<c.x1-0.05&&p.z>c.z0+0.05&&p.z<c.z1-0.05) { out.push([kind,id,'inwall',Math.round(p.x),Math.round(p.z),c.tag||'', +(c.x1-c.x0).toFixed(1)+'x'+(c.z1-c.z0).toFixed(1)]); break; } } };
  for (const a of Object.values(G.actors)) test('actor',a.id,a.pos,!!a.vehicle);
  for (const e of G.Combat.enemies) if(!e.dead) test('enemy',e.id,e.pos,!!e.car);
  for (const n of [...(G.npcs.peds||[]), ...G.npcs.named.values()]) test('npc',n.name||n.id,n.pos,false);

  const THREE_R = G.__ray || (G.__ray = new G.RaycasterCtor()); 
  for (const a of [...Object.values(G.actors), ...G.Combat.enemies.filter(e=>!e.dead)]) { const m=a.model; if(!m||!m.bones||a.vehicle||a.car) continue; let minY=1e9; for (const n of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase','Hips','Head']) { const bn=m.bones[n]; if(!bn) continue; const v=a.pos.clone(); bn.getWorldPosition(v); minY=Math.min(minY,v.y); } const gy=W.height(a.pos.x,a.pos.z); if (minY < gy-0.25) out.push(['model',a.id,'bone-under',+(gy-minY).toFixed(2),a.state||'',a.downT>0?'down':'']); }
  for (const a of Object.values(G.actors)) { const o=a.pos.clone(); o.y+=60; THREE_R.set(o, new o.constructor(0,-1,0)); THREE_R.far=200; THREE_R.camera=G.camera; const hits=THREE_R.intersectObjects(G.scene.children,true).filter(h=>h.object.isMesh&&!h.object.isSkinnedMesh&&h.face&&h.face.normal.y>0.6&&!(h.object.userData.noRay)); const gy=W.height(a.pos.x,a.pos.z); const ground=hits.filter(h=>h.point.y < gy+0.6 && h.point.y > gy-3); const top=ground.length? Math.max(...ground.map(h=>h.point.y)) : null; if (top!=null && top-gy > 0.25 && !a.vehicle) out.push(['terrain',a.id,'mesh-above-height',+(top-gy).toFixed(2),Math.round(a.pos.x),Math.round(a.pos.z),ground[0].object.name||'']); }
  return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':540}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=300000)
        await pg.evaluate("() => { Object.assign(window.MAHANAGAR.settings, {preset:'low'}); }")
        await pg.click('button[data-a=new]'); await pg.click('button[data-s="slot5"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(3000)
        spots = await pg.evaluate("() => { const P=window.MAHANAGAR.POI; return Object.entries(P).filter(([k,v])=>v&&v.x!=null).map(([k,v])=>[k,v.x,v.z]); }")
        print("spots", len(spots)); import random; random.seed(3); pick = random.sample(spots, min(14, len(spots)))
        agg = {}
        for name,x,z in pick:
            await pg.evaluate(f"""() => {{ const G=window.MAHANAGAR, me=G.actors.krish; if (me.vehicle) G.vehicleExit(me,true); me.place({x}+6,{z}+6); for (const a of Object.values(G.actors)) if (a!==me) {{ if(a.vehicle) G.vehicleExit(a,true); a.task=null; a.place({x}+9,{z}+8); }}
              G.Combat.squad({{x:{x}+30,z:{z}+5}}, {{faction:'baagh', n:3, tag:'gt', radius:5}}).forEach(e=>e.alert=true); }}""")
            for i in range(24):
                # make the player run around a bit
                await pg.evaluate(f"() => {{ const me=window.MAHANAGAR.actors.krish; me.move(0.1, Math.cos({i}*0.7), Math.sin({i}*0.7), 'run'); }}")
                await pg.wait_for_timeout(450)
                res = await pg.evaluate(CHECK); agg.setdefault(("checked",""),[]).append(1)
                for r in res:
                    k=(r[0],r[2]); agg.setdefault(k,[]).append([name]+r)
            await pg.evaluate("() => { window.MAHANAGAR.Combat.clear('gt'); }")
        for k,v in agg.items():
            if k[0]=='checked': print('checks', len(v)); continue
            ids=set((x[1],x[2]) for x in v); print(k, 'samples', len(v), 'distinct', len(ids))
            for x in v[:6]: print('   ', x)
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
