// node scripts/flow_lote.cjs <videoDir> enviar 2,3,4 -> <video>/flow/lote.js | node scripts/flow_lote.cjs <videoDir> bajar -> <video>/flow/bajar.js
const fs=require('fs');const path=require('path');
const V=path.resolve(process.argv[2]).replace(/\\/g,'/')+'/'; fs.mkdirSync(V+'flow',{recursive:true}); fs.mkdirSync(V+'clips',{recursive:true});
const L=JSON.parse(fs.readFileSync(V+'flow-videos.json','utf8'));
const [modo,arg]=process.argv.slice(3);
if(modo==='enviar'){
const ns=arg.split(',').map(Number);
const T0=' TIMING: '; const tail=L[0].prompt.slice(L[0].prompt.indexOf(T0)); const conRef=L.find(e=>e.refs.length); const head=conRef?conRef.prompt.slice(0,conRef.prompt.indexOf('SCENE: ')):'';
const items=L.filter(e=>ns.includes(e.n)).map(e=>e.prompt.endsWith(tail)?{...e,prompt:e.prompt.slice(0,-tail.length),cola:1}:e).map(e=>head&&e.prompt.startsWith(head)?{...e,prompt:e.prompt.slice(head.length),cab:1}:e);
fs.writeFileSync(V+'flow/lote.js',`async (page) => {
  const items = ${JSON.stringify(items)}; const COLA = ${JSON.stringify(tail)}; const CAB = ${JSON.stringify(head)};
  const log = [];
  for (let i=0;i<items.length;i++) {
    const e = items[i];
    if (i>0 && i%3===0) await page.waitForTimeout(10000);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    for (const r of e.refs) {
      await page.getByRole('button',{name:'Añadir ingredientes a ventana para peticiones'}).click(); await page.waitForTimeout(1300);
      let okr=false; for (let t=0;t<3 && !okr;t++){ await page.getByPlaceholder('Buscar recursos').fill(''); await page.waitForTimeout(300); await page.getByPlaceholder('Buscar recursos').fill(r.replace('.jpg','')); await page.waitForTimeout(1500+t*1500); okr = await page.locator('role=option', {hasText: r}).first().click({timeout:6000}).then(()=>true).catch(()=>false); }
      if (!okr) { log.push('E'+e.n+' SIN REF '+r); await page.keyboard.press('Escape'); return log.join(' '); }
      await page.waitForTimeout(700);
      const add = page.getByRole('button',{name:'Añadir a petición'});
      if (await add.isVisible().catch(()=>false)) { await add.click(); await page.waitForTimeout(700); }
    }
    const chip = await page.getByRole('button',{name:'Activador de ajustes'}).innerText();
    if (!/Vídeo/.test(chip) || !/x1/.test(chip)) { log.push('E'+e.n+' PARADO chip='+chip); break; }
    const box = page.locator('role=textbox[name="¿Qué quieres crear?"]');
    await box.fill((e.cab ? CAB : '') + (e.cola ? e.prompt + COLA : e.prompt)); await page.waitForTimeout(500);
    const alerta0 = await page.getByText(/actividad inusual/i).count();
    await box.press('Enter'); await page.waitForTimeout(3500);
    const alerta = (await page.getByText(/actividad inusual/i).count()) > alerta0;
    log.push('E'+e.n+(alerta?' ALERTA':' ok'));
    if (alerta) break;
  }
  return log.join(' ');
}`);console.log('enviar',ns.join(','));
} else {
const hechos=fs.readdirSync(V+'clips').filter(f=>/^E\d+\.mp4$/.test(f)).map(f=>+f.slice(1,-4));
const claves=L.map(e=>[e.n,'SCENE: '+e.prompt.split('SCENE: ')[1].slice(0,170)]);
fs.writeFileSync(V+'flow/bajar.js',`async (page) => {
  const claves = ${JSON.stringify(claves)}; const hechos = new Set(${JSON.stringify(hechos)});
  const log = []; const vistos = new Set(); let ajenos = 0;
  const tiles = page.locator('role=group');
  if (!page.url().includes('/edit/') && !(await tiles.count())) return 'sin tarjetas';
  if (!page.url().includes('/edit/')) { const listo = tiles.filter({has: page.locator('video, img')}).filter({hasNotText: 'Error'}).filter({hasNotText: ' %'}).first(); await listo.locator('video, img').first().click({timeout:5000}).catch(async()=>{ await listo.click(); }); }
  await page.waitForTimeout(2000);
  for (let k=0;k<420;k++) {
    const txt = await page.locator('body').innerText();
    if (/hoja-[a-z]+\\.jpg\\n?arrow_back|^$/.test('')) {}
    const c = claves.find(([n,s]) => txt.includes(s));
    const url = page.url();
    if (vistos.has(url)) break; vistos.add(url);
    if (c && !hechos.has(c[0]) && /Duración total/.test(txt) && await page.getByRole('button',{name:'Descargar contenido multimedia'}).isEnabled().catch(()=>false)) {
      const n = c[0];
      await page.getByRole('button',{name:'Descargar contenido multimedia'}).click(); await page.waitForTimeout(800);
      const [dl] = await Promise.all([page.waitForEvent('download',{timeout:90000}), page.locator('role=menuitem[name=/720p/]').click()]);
      await dl.saveAs('${V}clips/E'+String(n).padStart(2,'0')+'.mp4');
      hechos.add(n); log.push('E'+n);
      await page.waitForTimeout(1500);
    } else if (!c) { if (++ajenos >= 180) { log.push('(fin: otro video)'); break; } }
    if (c) ajenos = 0;
    const sig = page.getByRole('button',{name:'Siguiente archivo multimedia'});
    if (!(await sig.isEnabled().catch(()=>false))) break;
    await sig.dispatchEvent('click'); await page.waitForTimeout(1800);
  }
  await page.getByRole('button',{name:'Botón para volver a la página anterior'}).click().catch(()=>{});
  await page.waitForTimeout(1500);
  return 'bajados: '+log.join(' ')+' | total '+hechos.size;
}`);console.log('bajar; ya hay',hechos.length);
}
