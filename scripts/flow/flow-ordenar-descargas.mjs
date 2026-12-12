// Pone las descargas de Flow (aunque Chrome las deje como .tmp) en una carpeta con el nombre del video,
// como "escena N.mp4", y las recibe en clips/E##.mp4 del proyecto.
// Uso: node scripts/flow-ordenar-descargas.mjs <carpeta-video> <carpeta-origen> <carpeta-destino> <n1,n2,...>
//   Toma los .tmp/.mp4 de <carpeta-origen> ordenados por fecha (el primero = n1) y deben ser tantos como escenas.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [carpeta, origen, destino, lista] = process.argv.slice(2);
const ns = lista.split(',').map(Number);
const archivos = fs.readdirSync(origen).filter((f) => /\.(tmp|mp4)$/i.test(f))
  .map((f) => ({ f: path.join(origen, f), m: fs.statSync(path.join(origen, f)).mtimeMs }))
  .sort((a, b) => a.m - b.m);
if (archivos.length !== ns.length) { console.error(`Hay ${archivos.length} archivos y ${ns.length} escenas: no cuadran.`); process.exit(1); }
fs.mkdirSync(destino, { recursive: true });
archivos.forEach(({ f }, i) => {
  const n = ns[i];
  const r0 = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  const dur = Number(r0.stdout);
  if (!(dur > 4)) { console.log(`✗ ${path.basename(f)} no es un video completo (${r0.stdout.trim() || r0.stderr.trim()})`); return; }
  fs.copyFileSync(f, path.join(destino, `escena ${n}.mp4`));
  const r = spawnSync('node', ['scripts/flow.js', carpeta, 'recibir', '--escena', String(n), '--archivo', f], { encoding: 'utf8' });
  process.stdout.write(`escena ${n}.mp4 · ` + (r.stdout || r.stderr));
});
