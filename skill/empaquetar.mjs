// Arma el descargable de la skill: skill/fabrica-de-ads.zip
// Junta la skill (.claude/skills/fabrica-de-ads) con una copia del proyecto (codigo/), las plantillas y las referencias,
// para que alguien sin acceso al repositorio pueda instalarla.
// Uso (desde la carpeta del proyecto):  node skill/empaquetar.mjs
// Correrlo SIEMPRE después de cambiar reglas, scripts o la skill, y subir el zip nuevo con commit y push.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = path.join(RAIZ, '.claude', 'skills', 'fabrica-de-ads');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-'));
const D = path.join(tmp, 'fabrica-de-ads');
const SALIDA = path.join(RAIZ, 'skill', 'fabrica-de-ads.zip');

// 1. La skill
fs.cpSync(SKILL, D, { recursive: true });

// 2. Copia del proyecto: solo lo que está en git (nunca .env, perfiles ni videos)
const r = spawnSync('git', ['-C', RAIZ, 'ls-files'], { encoding: 'utf8' });
if (r.status !== 0) throw new Error('No pude leer los archivos de git.');
const fuera = (f) => f.startsWith('.claude/') || f.startsWith('skill/');
for (const f of r.stdout.split('\n').filter(Boolean).filter((f) => !fuera(f))) {
  const destino = path.join(D, 'codigo', f);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, f), destino);
}

// 3. Plantillas y referencias
const copiar = (de, a) => { fs.mkdirSync(path.dirname(path.join(D, a)), { recursive: true }); fs.copyFileSync(path.join(RAIZ, de), path.join(D, a)); };
copiar('.env.example', 'plantillas/.env.example');
copiar('.mcp.json', 'plantillas/.mcp.json');
copiar('scripts/flow/RECETA_FLOW.md', 'referencias/receta-flow.md');
copiar('docs/ADN de nombres de videos.pdf', 'referencias/ADN de nombres de videos.pdf');

// 4. Comprimir (la carpeta fabrica-de-ads queda en la raíz del zip)
fs.rmSync(SALIDA, { force: true });
const z = process.platform === 'win32'
  ? spawnSync('tar', ['-a', '-c', '-f', SALIDA, 'fabrica-de-ads'], { cwd: tmp, stdio: 'inherit' })
  : spawnSync('zip', ['-qr', SALIDA, 'fabrica-de-ads'], { cwd: tmp, stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
if (z.status !== 0) throw new Error('No pude crear el zip.');
fs.copyFileSync(path.join(SKILL, 'INSTALACION.md'), path.join(RAIZ, 'skill', 'Guía de instalación - Fábrica de Ads.md'));
console.log(`✔ ${path.relative(RAIZ, SALIDA)} (${Math.round(fs.statSync(SALIDA).size / 1024)} KB)`);
