// Recibe en lote los clips descargados de Flow usando un mapa "nombre del clip" → escena.
// Uso: node scripts/flow-recibir-lote.mjs <carpeta-video> <mapa.json> [--descargas <carpeta>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [carpeta, mapaF, ...resto] = process.argv.slice(2);
const i = resto.indexOf('--descargas');
const dir = i >= 0 ? resto[i + 1] : path.join(os.homedir(), 'Downloads');
const mapa = JSON.parse(fs.readFileSync(mapaF, 'utf8'));
const claves = Object.keys(mapa).sort((a, b) => b.length - a.length); // la más larga primero
let ok = 0, sin = [];
for (const f of fs.readdirSync(dir).filter((x) => /\.mp4$/i.test(x))) {
  const k = claves.find((c) => f.startsWith(c));
  if (!k) { if (/^(Sloth|Sad_sloth)/.test(f)) sin.push(f); continue; }
  const r = spawnSync('node', ['scripts/flow.js', carpeta, 'recibir', '--escena', String(mapa[k]), '--archivo', path.join(dir, f)], { encoding: 'utf8' });
  process.stdout.write(r.stdout || r.stderr);
  if (r.status === 0) ok++;
}
console.log(`Recibidos: ${ok}.${sin.length ? ' Sin escena en el mapa: ' + sin.join(', ') : ''}`);
