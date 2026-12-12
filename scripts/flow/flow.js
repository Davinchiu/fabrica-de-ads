// Puente entre la fábrica y Google Flow (flow.google.com), que se maneja a mano o con la skill flow-youtube
// desde Claude in Chrome. Flow no tiene API: este script NO abre el navegador ni toca la cuenta de Google;
// solo prepara la lista de lo que hay que pedir y recibe lo descargado en la carpeta del video.
//
// Dos pedidos independientes:
//   clips    (por defecto)  → flow/pedido.json           → clips/E##.mp4
//   imágenes (--imagenes)   → flow/pedido-imagenes.json  → img/E##.jpg
//
// Uso:
//   node scripts/flow.js <carpeta-video> pedido  [--imagenes | --ingredientes] [--todas] [--solo 1,5,9] [--rehacer]
//   node scripts/flow.js <carpeta-video> estado  [--imagenes] [--json]
//   node scripts/flow.js <carpeta-video> recibir [--imagenes] --escena 5 [--archivo <ruta>] [--descargas <carpeta>]
//
// pedido   Clips: las escenas a animar (las de reglas.js, o todas con --todas, que además deja
//          "animar_segundos": "todo" en el storyboard). Imágenes: todas las escenas.
//          --ingredientes: clips directos desde texto con la hoja del personaje adjunta (no hace falta img/E##.jpg;
//          al recibir cada clip se guarda su primer cuadro como img/E##.jpg si falta).
//          Salta lo que ya existe, salvo --rehacer.
// estado   Cuántas van y la siguiente pendiente (imagen de partida, prompt, destino). --json para la skill.
// recibir  Toma el archivo más reciente de Descargas (posterior al pedido y no usado antes: .mp4 para clips;
//          .png/.jpg/.jpeg/.webp para imágenes), revisa que sea horizontal 16:9 (y ≥ 4 s si es clip) y lo deja en
//          su destino (las imágenes se convierten a .jpg). Lo que había antes queda en <carpeta>/respaldo/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { reglas } from './reglas.js';
import { promptClip, promptImagen, promptIngredientes } from './prompt-clip.js';

const [carpeta, accion, ...resto] = process.argv.slice(2);
if (!carpeta || !['pedido', 'estado', 'recibir'].includes(accion)) {
  console.error('Uso: node scripts/flow.js <carpeta-video> pedido|estado|recibir [--imagenes] [opciones]');
  process.exit(1);
}
const V = path.resolve(carpeta);
const IMAGENES = resto.includes('--imagenes');
const INGREDIENTES = resto.includes('--ingredientes'); // clips directos desde texto + hoja del personaje (sin imagen previa)
const TIPO = IMAGENES ? 'imágenes' : 'clips';
const arg = (k, d) => { const i = resto.indexOf(k); return i >= 0 ? resto[i + 1] : d; };
const id2 = (n) => String(n).padStart(2, '0');
const rutaSB = path.join(V, 'storyboard.json');
const rutaPedido = path.join(V, 'flow', IMAGENES ? 'pedido-imagenes.json' : 'pedido.json');
const EXT = IMAGENES ? /\.(png|jpe?g|webp)$/i : /\.mp4$/i;
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const guardar = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1)); };

function sondear(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffprobe no pudo leer ${path.basename(f)}: ${r.stderr.trim().slice(0, 160)}`);
  const j = JSON.parse(r.stdout);
  const s = j.streams?.[0] || {};
  return { ancho: s.width, alto: s.height, segundos: Number(j.format?.duration || 0) };
}

if (accion === 'pedido') {
  const SB = leer(rutaSB);
  const PJ = fs.existsSync(path.join(V, 'personaje.json')) ? leer(path.join(V, 'personaje.json')) : {};
  const hoja = path.join(V, 'ref', 'hoja-personaje.png');
  const conPersonaje = Boolean(PJ.ancla_en) && fs.existsSync(hoja);
  if (!IMAGENES && resto.includes('--todas') && SB.animar_segundos !== 'todo') {
    SB.animar_segundos = 'todo';
    guardar(rutaSB, SB);
    console.log('storyboard.json: animar_segundos = "todo" (armar.js usará el clip de todas las escenas).');
  }
  const solo = arg('--solo') ? new Set(arg('--solo').split(',').map(Number)) : null;
  const { animadas } = reglas(SB);
  const tareas = [];
  const sinImagen = [];
  const sinMov = [];
  for (const e of SB.escenas) {
    if (solo && !solo.has(e.n)) continue;
    if (!IMAGENES && !animadas.has(e.n)) continue;
    const destino = IMAGENES ? path.join(V, 'img', `E${id2(e.n)}.jpg`) : path.join(V, 'clips', `E${id2(e.n)}.mp4`);
    if (!resto.includes('--rehacer') && fs.existsSync(destino)) continue;
    if (IMAGENES) {
      tareas.push({ n: e.n, id: `E${id2(e.n)}`, referencia: conPersonaje ? hoja : null, prompt: promptImagen(e, PJ, conPersonaje), destino, estado: 'pendiente' });
      continue;
    }
    if (INGREDIENTES) {
      if (!e.mov) sinMov.push(`E${id2(e.n)}`);
      tareas.push({ n: e.n, id: `E${id2(e.n)}`, referencia: conPersonaje ? hoja : null, prompt: promptIngredientes(e, PJ), destino, estado: 'pendiente' });
      continue;
    }
    const imagen = path.join(V, 'img', `E${id2(e.n)}.jpg`);
    if (!fs.existsSync(imagen)) { sinImagen.push(`E${id2(e.n)}`); continue; }
    if (!e.mov) sinMov.push(`E${id2(e.n)}`);
    const mov = e.mov || `Bring the scene to life with natural motion that fits the action: ${String(e.prompt || '').split('. ')[0].slice(0, 240)}`;
    tareas.push({ n: e.n, id: `E${id2(e.n)}`, imagen, prompt: promptClip({ ...e, mov }, PJ, conPersonaje), destino, estado: 'pendiente' });
  }
  guardar(rutaPedido, { creado: new Date().toISOString(), tipo: TIPO, video: SB.titulo, formato: '16:9', tareas, usados: [] });
  console.log(`${path.relative(V, rutaPedido)}: ${tareas.length} ${TIPO} por pedir en Flow (${tareas.map((t) => t.id).join(' ') || 'ninguno'}).`);
  if (IMAGENES && conPersonaje) console.log(`  Referencia del personaje para adjuntar en Flow: ${hoja}`);
  if (sinMov.length) console.log(`  Sin "mov" en el storyboard (se usó un movimiento genérico; mejor escribirlo y repetir el pedido): ${sinMov.join(' ')}`);
  if (sinImagen.length) console.log(`  Sin imagen (pide antes las imágenes: flow.js <carpeta> pedido --imagenes): ${sinImagen.join(' ')}`);
}

if (accion === 'estado') {
  if (!fs.existsSync(rutaPedido)) { console.error(`No hay ${path.relative(V, rutaPedido)}: corre primero  flow.js <carpeta> pedido${IMAGENES ? ' --imagenes' : ''}`); process.exit(1); }
  const P = leer(rutaPedido);
  const hechos = P.tareas.filter((t) => t.estado === 'hecho');
  const pendientes = P.tareas.filter((t) => t.estado !== 'hecho');
  const resumen = { video: P.video, tipo: P.tipo || TIPO, total: P.tareas.length, hechos: hechos.length, pendientes: pendientes.map((t) => t.id), siguiente: pendientes[0] || null };
  if (resto.includes('--json')) console.log(JSON.stringify(resumen, null, 1));
  else {
    console.log(`${P.video}: ${hechos.length}/${P.tareas.length} ${TIPO} recibidos.`);
    const s = pendientes[0];
    if (s) console.log(`Pendientes: ${resumen.pendientes.join(' ')}\nSiguiente: ${s.id}\n  ${s.imagen ? 'imagen: ' + s.imagen : 'referencia: ' + (s.referencia || 'ninguna')}\n  prompt: ${s.prompt}`);
  }
}

if (accion === 'recibir') {
  const P = leer(rutaPedido);
  const n = Number(arg('--escena'));
  const t = P.tareas.find((x) => x.n === n);
  if (!t) { console.error(`La escena ${n} no está en ${path.relative(V, rutaPedido)}.`); process.exit(1); }
  let origen = arg('--archivo');
  if (!origen) {
    const dir = arg('--descargas', path.join(os.homedir(), 'Downloads'));
    const desde = new Date(P.creado).getTime();
    const usados = new Set(P.usados || []);
    const candidatos = fs.readdirSync(dir)
      .filter((f) => EXT.test(f))
      .map((f) => ({ f: path.join(dir, f), m: fs.statSync(path.join(dir, f)).mtimeMs }))
      .filter((x) => x.m >= desde && !usados.has(path.basename(x.f)))
      .sort((a, b) => b.m - a.m);
    if (!candidatos.length) { console.error(`No hay ${IMAGENES ? 'una imagen' : 'un .mp4'} nuevo en ${dir} desde que se armó el pedido.`); process.exit(1); }
    origen = candidatos[0].f;
  }
  const info = sondear(origen);
  const proporcion = info.ancho / info.alto;
  if (!(Math.abs(proporcion - 16 / 9) < 0.05)) { console.error(`✗ ${path.basename(origen)} es ${info.ancho}×${info.alto}: no es horizontal 16:9. Revisa la relación de aspecto en Flow.`); process.exit(2); }
  if (!IMAGENES && info.segundos < 4) { console.error(`✗ ${path.basename(origen)} dura ${info.segundos.toFixed(1)} s: demasiado corto.`); process.exit(2); }
  fs.mkdirSync(path.dirname(t.destino), { recursive: true });
  if (fs.existsSync(t.destino)) {
    const resp = path.join(path.dirname(t.destino), 'respaldo');
    fs.mkdirSync(resp, { recursive: true });
    fs.renameSync(t.destino, path.join(resp, `${t.id}-${Date.now()}${path.extname(t.destino)}`));
  }
  if (IMAGENES && !/\.jpe?g$/i.test(origen)) {
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', origen, '-q:v', '2', t.destino], { encoding: 'utf8' });
    if (r.status !== 0) { console.error(`✗ ffmpeg no pudo convertir ${path.basename(origen)}: ${r.stderr.slice(0, 160)}`); process.exit(2); }
    fs.unlinkSync(origen);
  } else {
    try { fs.renameSync(origen, t.destino); } catch { fs.copyFileSync(origen, t.destino); fs.unlinkSync(origen); }
  }
  if (!IMAGENES) {
    // Imagen fija de la escena = primer cuadro del clip (armar.js la usa de portada y respaldo), si no existe.
    const img = path.join(V, 'img', `${t.id}.jpg`);
    if (!fs.existsSync(img)) { fs.mkdirSync(path.dirname(img), { recursive: true }); spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '0.2', '-i', t.destino, '-frames:v', '1', '-q:v', '2', img]); }
  }
  Object.assign(t, { estado: 'hecho', recibido: new Date().toISOString(), archivo_original: path.basename(origen), resolucion: `${info.ancho}x${info.alto}`, ...(IMAGENES ? {} : { segundos: +info.segundos.toFixed(2) }) });
  P.usados = [...new Set([...(P.usados || []), path.basename(origen)])];
  guardar(rutaPedido, P);
  const faltan = P.tareas.filter((x) => x.estado !== 'hecho').length;
  console.log(`✓ ${t.id} ← ${path.basename(origen)} (${info.ancho}×${info.alto}${IMAGENES ? '' : ', ' + info.segundos.toFixed(1) + ' s'}). Faltan ${faltan}.`);
}
