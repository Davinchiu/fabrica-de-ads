// Verificador de instalación de la Fábrica de Ads.
// Revisa en ESTE computador todo lo que la fábrica necesita y dice, para cada cosa que falte, cómo instalarla.
// Uso:  node verificar_instalacion.mjs [carpeta-del-proyecto] [--json]
// No cambia nada: solo mira. Nunca imprime claves.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';
const HOME = os.homedir();
const PROYECTO = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(HOME, 'fabrica-de-ads'));
const ANIO = new Date().getFullYear();

const resultados = [];
const ok = (id, nombre, detalle = '') => resultados.push({ id, nombre, estado: 'ok', detalle });
const falta = (id, nombre, comoArreglar, detalle = '') => resultados.push({ id, nombre, estado: 'falta', detalle, comoArreglar });
const aviso = (id, nombre, comoArreglar, detalle = '') => resultados.push({ id, nombre, estado: 'aviso', detalle, comoArreglar });

function correr(cmd, cmdArgs = []) {
  const r = spawnSync(cmd, cmdArgs, { encoding: 'utf8', shell: WIN, timeout: 20000 });
  if (r.error || r.status !== 0) return null;
  return (r.stdout || r.stderr || '').trim();
}
const primeraLinea = (t) => (t || '').split(/\r?\n/)[0];
const instalar = (win, mac, linux) => (WIN ? win : MAC ? mac : linux);

// 1. Node.js (>= 20.12 para leer el .env)
{
  const [M, m] = process.versions.node.split('.').map(Number);
  if (M > 20 || (M === 20 && m >= 12)) ok('node', 'Node.js', `v${process.versions.node}`);
  else falta('node', 'Node.js 20.12 o más nuevo',
    instalar('winget install OpenJS.NodeJS.LTS  (o descargar de nodejs.org)', 'brew install node', 'instalar Node 22 LTS desde nodejs.org'),
    `tienes v${process.versions.node}`);
}

// 2. Git
{
  const v = correr('git', ['--version']);
  v ? ok('git', 'Git', v) : falta('git', 'Git', instalar('winget install Git.Git', 'xcode-select --install  (o brew install git)', 'sudo apt install git'));
}

// 3. ffmpeg y ffprobe
for (const bin of ['ffmpeg', 'ffprobe']) {
  const v = correr(bin, ['-version']);
  v ? ok(bin, bin, primeraLinea(v).slice(0, 60))
    : falta(bin, bin, instalar('winget install Gyan.FFmpeg  (y cerrar y abrir la terminal)', 'brew install ffmpeg', 'sudo apt install ffmpeg'));
}

// 4. Python (scripts flow_par.py y pitch_yin.py)
{
  const v = correr(WIN ? 'py' : 'python3', ['--version']) || correr('python', ['--version']);
  v ? ok('python', 'Python', v)
    : falta('python', 'Python 3', instalar('winget install Python.Python.3.12', 'brew install python', 'sudo apt install python3'));
}

// 5. npx (lo usa el navegador de Playwright para Flow)
{
  const v = correr('npx', ['--version']);
  v ? ok('npx', 'npx (para el navegador de Playwright)', v) : falta('npx', 'npx', 'Viene con Node.js: reinstala Node.js LTS.');
}

// 6. Google Chrome (el navegador que abre Flow)
{
  const rutas = WIN
    ? [path.join(process.env['ProgramFiles'] || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
       path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
       path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe')]
    : MAC ? ['/Applications/Google Chrome.app'] : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'];
  const hallada = rutas.find((r) => r && fs.existsSync(r));
  hallada ? ok('chrome', 'Google Chrome', hallada)
    : falta('chrome', 'Google Chrome', instalar('winget install Google.Chrome', 'brew install --cask google-chrome', 'instalar Chrome desde google.com/chrome'));
}

// 7. Google Drive para escritorio y carpetas del equipo
let drive = null;
{
  const nombres = ['Mi unidad', 'My Drive'];
  const candidatos = [];
  if (WIN) for (const l of 'GHIJKLMNOPQRSTUVWXYZDEF') for (const n of nombres) candidatos.push(`${l}:/${n}`);
  else {
    const cs = path.join(HOME, 'Library', 'CloudStorage');
    if (fs.existsSync(cs)) for (const d of fs.readdirSync(cs).filter((d) => d.startsWith('GoogleDrive'))) for (const n of nombres) candidatos.push(path.join(cs, d, n));
  }
  drive = candidatos.find((c) => fs.existsSync(c)) || null;
  if (!drive) {
    falta('drive', 'Google Drive para escritorio',
      'Instalar desde google.com/drive/download, iniciar sesión con la cuenta del Drive del equipo (Diseño Homecoming) y esperar a que aparezca "Mi unidad".');
  } else {
    ok('drive', 'Google Drive para escritorio', drive);
    const base = path.join(drive, `DESARROLLOS ${ANIO}`);
    for (const [id, sub] of [['drive-variacion', 'VARIACIÓN CREATIVA'], ['drive-recursos', 'RECURSOS DE PRODUCTO']]) {
      const p = path.join(base, sub);
      if (fs.existsSync(p)) ok(id, `Carpeta ${sub}`, p);
      else falta(id, `Carpeta ${sub}`,
        `No la veo en ${base}. Si tu Drive es otra cuenta, pide que te compartan "DESARROLLOS ${ANIO}" y en drive.google.com dale "Agregar acceso directo a Mi unidad". O pon la ruta en el .env (${id === 'drive-variacion' ? 'CARPETA_SALIDAS' : 'CARPETA_RECURSOS'}).`);
    }
    const rec = path.join(base, 'RECURSOS DE PRODUCTO');
    if (fs.existsSync(rec)) {
      const prods = fs.readdirSync(rec, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
      prods.length ? ok('recursos-productos', 'Productos con recursos', prods.join(', '))
        : aviso('recursos-productos', 'Productos con recursos', 'Crear una carpeta por producto en RECURSOS DE PRODUCTO con la foto del frasco, referencias y música.', 'la carpeta está vacía');
    }
  }
}

// 8. Proyecto (código, reglas, .env, navegadores)
let env = {};
{
  if (!fs.existsSync(path.join(PROYECTO, 'CLAUDE.md'))) {
    falta('proyecto', 'Carpeta del proyecto', `No encuentro el proyecto en ${PROYECTO}. Pide a Claude: "instala la fábrica de ads" para que lo clone o lo copie desde la skill.`);
  } else {
    ok('proyecto', 'Carpeta del proyecto', PROYECTO);
    const esRepo = fs.existsSync(path.join(PROYECTO, '.git'));
    esRepo ? ok('repo', 'Conectado a GitHub (aprendizaje compartido)', 'sí')
      : aviso('repo', 'Conectado a GitHub (aprendizaje compartido)', 'Es una copia suelta: lo que aprenda el agente no se comparte. Pide acceso al repositorio Davinchiu/fabrica-de-ads y clónalo.', 'copia sin git');
    if (esRepo) {
      const r = correr('git', ['-C', PROYECTO, 'ls-remote', '--heads', 'origin']);
      r !== null ? ok('github', 'Acceso a GitHub', 'el repositorio responde')
        : falta('github', 'Acceso a GitHub', 'Inicia sesión en GitHub en este computador (git credential o GitHub Desktop) con una cuenta invitada como colaboradora del repositorio.');
    }
    const rutaEnv = path.join(PROYECTO, '.env');
    if (!fs.existsSync(rutaEnv)) {
      falta('env', 'Archivo .env', 'Copiar .env.example como .env en la carpeta del proyecto (Claude lo hace) y llenar la clave de Kie.');
    } else {
      ok('env', 'Archivo .env', rutaEnv);
      for (const l of fs.readFileSync(rutaEnv, 'utf8').split(/\r?\n/)) {
        const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
        if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
      const clave = (env.KIE_API_KEY || '').trim();
      if (!clave || clave === 'pega_aqui_tu_clave') {
        falta('kie', 'Clave de Kie (voces)', 'Crear o copiar la clave en kie.ai/api-key y pegarla TÚ en el .env, en KIE_API_KEY. No la pegues en el chat.');
      } else {
        try {
          const res = await fetch('https://api.kie.ai/api/v1/chat/credit', { headers: { Authorization: `Bearer ${clave}` }, signal: AbortSignal.timeout(15000) });
          const j = await res.json().catch(() => ({}));
          const saldo = j?.data?.credit ?? j?.data?.credits ?? j?.data;
          if (res.ok && (j.code === undefined || j.code === 200)) {
            typeof saldo === 'number' && saldo <= 0
              ? aviso('kie', 'Clave de Kie (voces)', 'La clave sirve pero no tiene créditos: recarga en kie.ai.', 'saldo 0')
              : ok('kie', 'Clave de Kie (voces)', `válida${typeof saldo === 'number' ? `, saldo ${saldo} créditos` : ''}`);
          } else falta('kie', 'Clave de Kie (voces)', 'Kie rechazó la clave: revisa que esté completa en el .env.', `respuesta ${res.status}`);
        } catch (e) {
          aviso('kie', 'Clave de Kie (voces)', 'No pude comprobarla (sin internet o kie.ai no responde). Vuelve a probar.', e.message);
        }
      }
    }
    fs.existsSync(path.join(PROYECTO, '.mcp.json')) ? ok('mcp', 'Navegadores de Flow (.mcp.json)', 'configurados')
      : falta('mcp', 'Navegadores de Flow (.mcp.json)', 'Copiar plantillas/.mcp.json de la skill a la carpeta del proyecto.');
    const perfil = env.PLAYWRIGHT_PROFILE_DIR?.trim() || path.join(HOME, 'fabrica-de-ads-perfil');
    fs.existsSync(path.join(perfil, 'flow-1'))
      ? ok('perfil', 'Sesión de Google en el navegador de Flow', 'el perfil existe (ya se abrió al menos una vez)')
      : aviso('perfil', 'Sesión de Google en el navegador de Flow', 'Abrir el proyecto en Claude, aprobar "playwright-flow" y pedir "abre Flow"; iniciar sesión en Google tú misma en la ventana de Chrome.', 'todavía no se ha abierto');
  }
}

// Resultado
const faltan = resultados.filter((r) => r.estado === 'falta');
const avisos = resultados.filter((r) => r.estado === 'aviso');
if (JSON_OUT) {
  console.log(JSON.stringify({ sistema: process.platform, proyecto: PROYECTO, drive, resultados, listo: faltan.length === 0 }, null, 2));
} else {
  const icono = { ok: '✅', falta: '❌', aviso: '⚠️' };
  console.log(`\nVerificación de la Fábrica de Ads — ${os.hostname()} (${process.platform})\n`);
  for (const r of resultados) {
    console.log(`${icono[r.estado]} ${r.nombre}${r.detalle ? ` — ${r.detalle}` : ''}`);
    if (r.comoArreglar) console.log(`     → ${r.comoArreglar}`);
  }
  console.log(faltan.length === 0
    ? `\nTodo listo${avisos.length ? ` (con ${avisos.length} aviso(s))` : ''}.`
    : `\nFaltan ${faltan.length} cosa(s). Arréglalas en orden y vuelve a correr este verificador.`);
}
process.exitCode = faltan.length ? 1 : 0;
