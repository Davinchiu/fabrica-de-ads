# Corre varias pestañas a la vez en el navegador de Playwright, un proyecto de Flow por pestaña.
# uso: py -I scripts/flow_par.py salida.js [--bajar URL videos/a videos/b ...] [--enviar URL videos/x:1-56] ...
#  --bajar: una pestaña recorre ese proyecto y baja las tomas de esos videos que falten en clips/
#  --enviar: una pestaña pide esas tomas en ese proyecto, 1 cada 15 s; con "actividad inusual" sale de Flow,
#            espera 110 s, vuelve y sigue; 3 alertas seguidas = para esa pestaña.
import sys, subprocess, json, re, os
def rango(l):
    out=[]
    for p in l.split(','):
        if '-' in p: a,b=p.split('-'); out+=list(range(int(a),int(b)+1))
        elif p: out.append(int(p))
    return out
# uso nuevo: --tab URL [enviar=videos/x:1-5] [bajar=videos/x] ...  (una pestaña por proyecto: primero envía, luego baja)
args=[x for x in sys.argv[2:] if x!='--mov']; tareas=[]
for a_ in args:
    if a_=='--tab': tareas.append({'url':None,'items':[],'claves':[],'hechos':[]}); continue
    T=tareas[-1]
    if T['url'] is None: T['url']=a_; continue
    modo,val=a_.split('=',1)
    if modo=='bajar':
        v=val; L=json.load(open(v+'/flow-videos.json',encoding='utf8')); os.makedirs(v+'/clips',exist_ok=True)
        abs_=os.path.abspath(v).replace('\\','/')
        for e in L: T['claves'].append([abs_, e['n'], ('CAMERA AND ACTION: '+e['prompt'].split('CAMERA AND ACTION: ')[1][:110]) if '--mov' in sys.argv else 'SCENE: '+e['prompt'].split('SCENE: ')[1][:170]])
        T['hechos']+= [abs_+':'+str(int(f[1:-4])) for f in os.listdir(v+'/clips') if re.match(r'^E\d+\.mp4$',f)]
    else:
        v,lst=val.rsplit(':',1)
        subprocess.run(['node','scripts/flow_lote.cjs',v,'enviar',','.join(map(str,rango(lst)))],check=True,capture_output=True)
        s_=open(v+'/flow/lote.js',encoding='utf8').read()
        its=json.loads(re.search(r'const items = (\[.*?\]); const COLA',s_,re.S).group(1))
        cola=json.loads(re.search(r'const COLA = ("(?:[^"\\]|\\.)*");',s_).group(1))
        cab=json.loads(re.search(r'const CAB = ("(?:[^"\\]|\\.)*");',s_).group(1))
        for e in its: T['items'].append({'n':v.split('/')[-1][:4]+'-E'+str(e['n']),'refs':e['refs'],'p':(cab if e.get('cab') else '')+e['prompt']+(cola if e.get('cola') else '')})
js = r'''async (page) => {
const TAREAS = %s;
async function enviar(pg, T, tag) {
  const log = []; let seguidas = 0;
  await pg.goto(T.url); await pg.waitForTimeout(10000);
  await pg.getByRole('button',{name:'Activador de ajustes'}).click(); await pg.waitForTimeout(1500);
  const panel = await pg.locator('body').innerText(); await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
  if (!/Lower Priority/.test(panel) || !/consumirá\s*0 puntos/.test(panel)) return tag+': PARADO, el modelo no marca 0 puntos';
  for (let i=0;i<T.items.length;i++) {
    const e = T.items[i];
    if (i>0) await pg.waitForTimeout(15000);
    try {
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
      for (const r of e.refs) {
        await pg.getByRole('button',{name:'Añadir ingredientes a ventana para peticiones'}).click(); await pg.waitForTimeout(1300);
        let okr=false; for (let t=0;t<3 && !okr;t++){ await pg.getByPlaceholder('Buscar recursos').fill(''); await pg.waitForTimeout(300); await pg.getByPlaceholder('Buscar recursos').fill(r.replace('.jpg','')); await pg.waitForTimeout(1500+t*1500); okr = await pg.locator('role=option', {hasText: r}).first().click({timeout:6000}).then(()=>true).catch(()=>false); }
        if (!okr) throw new Error('sin ref');
        await pg.waitForTimeout(700);
        const add = pg.getByRole('button',{name:'Añadir a petición'});
        if (await add.isVisible().catch(()=>false)) { await add.click(); await pg.waitForTimeout(700); }
      }
      const chip = await pg.getByRole('button',{name:'Activador de ajustes'}).innerText();
      if (!/Vídeo/.test(chip) || !/x1/.test(chip)) { log.push(e.n+' PARADO chip'); break; }
      const box = pg.locator('role=textbox[name="¿Qué quieres crear?"]');
      await box.fill(e.p); await pg.waitForTimeout(500);
      const a0 = await pg.getByText(/actividad inusual/i).count();
      await box.press('Enter'); await pg.waitForTimeout(3500);
      const alerta = (await pg.getByText(/actividad inusual/i).count()) > a0;
      if (alerta) { seguidas++; log.push(e.n+' ALERTA'); if (seguidas>=3) { log.push('PARADO 3 alertas'); break; }
        await pg.goto('about:blank'); await pg.waitForTimeout(110000); await pg.goto(T.url); await pg.waitForTimeout(10000); i--; continue; }
      seguidas = 0; log.push(e.n.split('-')[1]);
    } catch (err) { log.push(e.n+' FALLO'); await pg.goto(T.url).catch(()=>{}); await pg.waitForTimeout(10000); }
  }
  return tag+' '+(T.items[0]||{n:''}).n.split('-')[0]+': '+log.join(' ');
}
async function bajar(pg, T, tag) {
  await pg.goto(T.url); await pg.waitForTimeout(10000);
  const hechos = new Set(T.hechos); const log = []; const vistos = new Set(); let ajenos = 0;
  const tiles = pg.locator('role=group');
  if (!(await tiles.count())) return tag+': sin tarjetas';
  const listo = tiles.filter({has: pg.locator('video, img')}).filter({hasNotText: 'Error'}).filter({hasNotText: ' %%'}).first();
  await listo.locator('video, img').first().click({timeout:5000}).catch(async()=>{ await listo.click(); });
  await pg.waitForTimeout(2500);
  const todo = () => T.claves.every(([v,n]) => hechos.has(v+':'+n));
  for (let k=0;k<600;k++) {
    if (todo()) break;
    const txt = await pg.locator('body').innerText();
    const c = T.claves.find(([v,n,s]) => txt.includes(s));
    let url = pg.url(); if (vistos.has(url)) { await pg.waitForTimeout(2500); url = pg.url(); if (vistos.has(url)) { const sg = pg.getByRole('button',{name:'Siguiente archivo multimedia'}); await sg.dispatchEvent('click').catch(()=>{}); await pg.waitForTimeout(2500); url = pg.url(); if (vistos.has(url)) { log.push('(fin '+k+')'); break; } continue; } } vistos.add(url);
    if (c && !hechos.has(c[0]+':'+c[1]) && /Duración total/.test(txt) && await pg.getByRole('button',{name:'Descargar contenido multimedia'}).isEnabled().catch(()=>false)) {
      await pg.getByRole('button',{name:'Descargar contenido multimedia'}).click(); await pg.waitForTimeout(800);
      const [dl] = await Promise.all([pg.waitForEvent('download',{timeout:90000}), pg.locator('role=menuitem[name=/720p/]').click()]);
      await dl.saveAs(c[0]+'/clips/E'+String(c[1]).padStart(2,'0')+'.mp4');
      hechos.add(c[0]+':'+c[1]); log.push(c[0].split('/').pop().slice(0,4)+'-E'+c[1]);
      await pg.waitForTimeout(1500);
    } else if (!c) { if (++ajenos >= 250) { log.push('(fin)'); break; } }
    if (c) ajenos = 0;
    const sig = pg.getByRole('button',{name:'Siguiente archivo multimedia'});
    if (!(await sig.isEnabled().catch(()=>false))) break;
    await sig.dispatchEvent('click'); await pg.waitForTimeout(1800);
  }
  // segunda pasada: las ultimas tarjetas del fondo, que el visor no alcanza con "Siguiente"
  for (let r=0;r<8;r++) {
    if (todo()) break;
    await pg.goto(T.url); await pg.waitForTimeout(7000);
    for (let s=0;s<30;s++){ await pg.mouse.move(700,500); await pg.mouse.wheel(0,4000); await pg.waitForTimeout(400);} await pg.waitForTimeout(1500);
    const vids = pg.locator('[role=group]').filter({hasText:'play_circle'});
    const nv = await vids.count(); if (r >= nv) break;
    const tile = vids.nth(nv-1-r);
    await tile.locator('video, img').first().click({timeout:5000}).catch(async()=>{ await tile.click().catch(()=>{}); });
    await pg.waitForTimeout(3000);
    const txt = await pg.locator('body').innerText();
    const c = T.claves.find(([v,n,s]) => txt.includes(s));
    if (c && !hechos.has(c[0]+':'+c[1]) && await pg.getByRole('button',{name:'Descargar contenido multimedia'}).isEnabled().catch(()=>false)) {
      await pg.getByRole('button',{name:'Descargar contenido multimedia'}).click(); await pg.waitForTimeout(800);
      const [dl] = await Promise.all([pg.waitForEvent('download',{timeout:90000}), pg.locator('role=menuitem[name=/720p/]').click()]);
      await dl.saveAs(c[0]+'/clips/E'+String(c[1]).padStart(2,'0')+'.mp4');
      hechos.add(c[0]+':'+c[1]); log.push(c[0].split('/').pop().slice(0,4)+'-E'+c[1]+'*');
    }
  }
  return tag+' bajados: '+log.join(' ');
}
const ctx = page.context(); const pages = [];
const res = await Promise.all(TAREAS.map(async (T,k) => { await new Promise(r=>setTimeout(r,k*4000)); const pg = await ctx.newPage(); pages.push(pg);
  try { let r=''; if (T.items.length) r += await enviar(pg,T,'P'+(k+1)); if (T.claves.length) { if (T.items.length) await pg.waitForTimeout(60000); r += ' ' + await bajar(pg,T,'P'+(k+1)); } return r; } catch(err) { return 'P'+(k+1)+' error: '+String(err).slice(0,120); } }));
for (const pg of pages) await pg.close().catch(()=>{});
return res.join(' || ');
}''' % json.dumps(tareas, ensure_ascii=False)
open(sys.argv[1],'w',encoding='utf8').write(js)
print([(t['url'][-6:], len(t['items']), len(t['claves'])) for t in tareas])
