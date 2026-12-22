import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/mahanagar/dist/index.html'
AUDIT = r"""(c) => { const G=window.MAHANAGAR, W=G.world, R=new G.RaycasterCtor(); R.camera=G.camera; R.far=400; const out={nocol:[],terrain:[],n:0};
  const V=G.actors.krish.pos.constructor; const objs=G.scene.children.filter(o=>o.visible);
  for (let k=0;k<500;k++){ const x=c[0]+(Math.random()-0.5)*500, z=c[1]+(Math.random()-0.5)*500; const gy=W.height(x,z);
    R.set(new V(x,gy+150,z), new V(0,-1,0)); const hits=R.intersectObjects(objs,true).filter(h=>h.object.isMesh&&!h.object.isSkinnedMesh&&!h.object.isSprite&&h.object.material&&!h.object.material.transparent);
    if(!hits.length) continue; out.n++;
    const h=hits[0]; const top=h.point.y-gy;
    // solid thing taller than a kerb right above ground, with no collider => walk-through
    if (top>1.6 && top<80) { const below=hits.find(q=>q.point.y-gy<0.4); const cols=[...W.query(x,z,0.1)].filter(cc=>x>=cc.x0-0.3&&x<=cc.x1+0.3&&z>=cc.z0-0.3&&z<=cc.z1+0.3);
       const isTree = /tree|leaf|foliage|lamp|flag|sign|wire|pole/i.test(h.object.name+' '+(h.object.parent?.name||''));
       if (!cols.length && !isTree && h.object.isInstancedMesh!==true) out.nocol.push([Math.round(x),Math.round(z),+top.toFixed(1),h.object.name||h.object.parent?.name||'?']); }
    // ground surface vs walking height
    const g=hits.filter(q=>Math.abs(q.point.y-gy)<4 && q.face && q.face.normal.y>0.5); if (g.length){ const t=Math.max(...g.map(q=>q.point.y)); if (t-gy>0.35) out.terrain.push([Math.round(x),Math.round(z),+(t-gy).toFixed(2),g[0].object.name||'?']); }
  } return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':800,'height':450}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('.mm', timeout=300000)
        await pg.click('button[data-a=new]'); await pg.click('button[data-s="slot5"]')
        if await pg.query_selector('[data-y]'): await pg.click('[data-y]')
        await pg.click('[data-pick=krish]'); await pg.wait_for_timeout(3000)
        centers=[(6000,0),(400,-400),(0,900),(-6500,4000),(0,-6000)]
        allnc=[]; allt=[]; N=0
        for c in centers:
            await pg.evaluate(f"() => {{ const G=window.MAHANAGAR; G.actors.krish.place({c[0]},{c[1]}); for (const a of Object.values(G.actors)) if(a.id!=='krish') a.place({c[0]}+3,{c[1]}+3); }}")
            await pg.wait_for_timeout(9000)
            r = await pg.evaluate(AUDIT, list(c)); N+=r['n']
            allnc += [[c]+x for x in r['nocol']]; allt += [[c]+x for x in r['terrain']]
        print('samples', N, 'nocollider', len(allnc), 'terrain', len(allt))
        from collections import Counter
        print('nocol by mesh', Counter(x[4] for x in allnc).most_common(12)); print('terrain by mesh', Counter(x[4] for x in allt).most_common(12))
        for x in allnc[:15]: print(' NC', x)
        for x in allt[:15]: print(' T', x)
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
