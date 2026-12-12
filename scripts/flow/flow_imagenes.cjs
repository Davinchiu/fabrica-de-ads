// Genera el código de Playwright para pedir imágenes en Flow (modo Imagen ya elegido en el chip).
// Uso: node scripts/flow_imagenes.cjs <items.json> <salida.js>   items: [{k, refs:[...], prompt}]
const fs=require('fs');const [inp,out]=process.argv.slice(2);
const data=JSON.parse(fs.readFileSync(inp,'utf8'));
fs.writeFileSync(out,`async (page) => {
  const items = ${JSON.stringify(data)};
  const log=[];
  for (let i=0;i<items.length;i++){ const e=items[i];
    if(i>0 && i%3===0) await page.waitForTimeout(10000);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    for (const r of e.refs){
      await page.getByRole('button',{name:'Añadir ingredientes a ventana para peticiones'}).click(); await page.waitForTimeout(1300);
      await page.getByPlaceholder('Buscar recursos').fill(r.replace(/\\.(jpg|png)$/,'')); await page.waitForTimeout(1500); await page.locator('role=option',{hasText:r}).first().click(); await page.waitForTimeout(700);
      const add=page.getByRole('button',{name:'Añadir a petición'}); if(await add.isVisible().catch(()=>false)){await add.click(); await page.waitForTimeout(700);} }
    const chip=await page.getByRole('button',{name:'Activador de ajustes'}).innerText();
    if(!/x1/.test(chip)||/Vídeo/.test(chip)){log.push(e.k+' PARADO '+chip);break;}
    const box=page.locator('role=textbox[name="¿Qué quieres crear?"]'); await box.fill(e.prompt); await page.waitForTimeout(500); await box.press('Enter'); await page.waitForTimeout(3500);
    const a=await page.getByText(/actividad inusual/i).count(); log.push(e.k+(a?' ALERTA':' ok')); if(a)break; }
  return log.join(' ');
}`);
console.log('ok',data.length);
