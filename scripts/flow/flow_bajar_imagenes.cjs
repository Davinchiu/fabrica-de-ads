// Código Playwright para bajar imágenes de Flow (2K) reconociéndolas por un texto de su prompt.
// Uso: node scripts/flow_bajar_imagenes.cjs <items.json> <salida.js>   items: [{clave:'texto único del prompt', destino:'C:/.../x.jpg'}]
const fs=require('fs');const [inp,out]=process.argv.slice(2);
const items=JSON.parse(fs.readFileSync(inp,'utf8'));
fs.writeFileSync(out,`async (page) => {
  const items = ${JSON.stringify(items)};
  const hechos=new Set(); const log=[]; const vistos=new Set();
  if (!page.url().includes('/edit/')) { const t=page.locator('role=group'); if(!(await t.count())) return 'sin tarjetas'; await t.first().click(); }
  await page.waitForTimeout(2000);
  for (let k=0;k<60 && hechos.size<items.length;k++){
    const url=page.url(); if(vistos.has(url)) break; vistos.add(url);
    const txt=await page.locator('body').innerText();
    const it=items.find(e=>!hechos.has(e.destino)&&txt.includes(e.clave));
    if(it && !/Duración total/.test(txt)){
      await page.getByRole('button',{name:'Descargar contenido multimedia'}).click(); await page.waitForTimeout(800);
      const [dl]=await Promise.all([page.waitForEvent('download',{timeout:90000}), page.locator('role=menuitem[name=/${process.argv[4]||'1K'}/]').click()]);
      await dl.saveAs(it.destino); hechos.add(it.destino); log.push(it.destino.split('/').pop()); await page.waitForTimeout(1500);
    }
    const sig=page.getByRole('button',{name:'Siguiente archivo multimedia'});
    if(!(await sig.isEnabled().catch(()=>false))) break;
    await sig.dispatchEvent('click'); await page.waitForTimeout(1800);
  }
  await page.getByRole('button',{name:'Botón para volver a la página anterior'}).click().catch(()=>{});
  return 'bajadas: '+log.join(' ')+' | faltan '+items.filter(e=>!hechos.has(e.destino)).map(e=>e.clave).join(',');
}`);console.log('ok');
