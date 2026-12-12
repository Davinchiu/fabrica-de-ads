// Carga el .env de la raíz del proyecto y expone la configuración.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const rutaEnv = path.join(RAIZ, '.env');
if (fs.existsSync(rutaEnv)) process.loadEnvFile(rutaEnv);

const MARCADORES = new Set(['', 'pega_aqui_tu_clave']);

export function claveKie() {
  const clave = (process.env.KIE_API_KEY || '').trim();
  if (MARCADORES.has(clave)) {
    throw new Error(`Falta KIE_API_KEY. Ábrela en ${rutaEnv} y pega tu clave de https://kie.ai/api-key`);
  }
  return clave;
}

export const TOPES = {
  usdPorAnuncio: Number(process.env.TOPE_USD_POR_ANUNCIO || 2),
  usdPorDia: Number(process.env.TOPE_USD_POR_DIA || 10),
};

// Predeterminados de la fábrica (país, CTA, ritmo…): config/predeterminados.json.
const rutaConfig = path.join(RAIZ, 'config', 'predeterminados.json');
export const CONFIG = fs.existsSync(rutaConfig) ? JSON.parse(fs.readFileSync(rutaConfig, 'utf8')) : {};

// 1 crédito de Kie.ai = US$0,005 (kie.ai/pricing, 2026-10-29).
export const USD_POR_CREDITO = 0.005;

// Carpetas de trabajo de cada persona (se configuran en el .env; nada de rutas fijas en los scripts).
// CARPETA_TRABAJO: donde están productos/<producto>/ugc/... (por defecto, la raíz de este proyecto).
// CARPETA_SALIDAS: la carpeta VARIACIÓN CREATIVA en Google Drive. CARPETA_RECURSOS: RECURSOS DE PRODUCTO.
//   Si no están en el .env, se busca Google Drive para escritorio (G:/Mi unidad, G:/My Drive u otra letra)
//   y se usan las carpetas dentro de "DESARROLLOS <año>". Si no hay Drive, Descargas (con aviso).
import os from 'node:os';
export const FABRICA = process.env.CARPETA_TRABAJO?.trim() || RAIZ;

export function buscarDrive() {
  const nombres = ['Mi unidad', 'My Drive'];
  const candidatos = [];
  if (process.platform === 'win32') {
    for (const letra of 'GHIJKLMNOPQRSTUVWXYZDEF') for (const n of nombres) candidatos.push(`${letra}:/${n}`);
  } else {
    const cs = path.join(os.homedir(), 'Library', 'CloudStorage');
    if (fs.existsSync(cs)) {
      for (const d of fs.readdirSync(cs).filter((d) => d.startsWith('GoogleDrive'))) {
        for (const n of nombres) candidatos.push(path.join(cs, d, n));
      }
    }
  }
  return candidatos.find((c) => fs.existsSync(c)) || null;
}

// Estructura en el Drive de Diseño Homecoming:
//   <Drive>/DESARROLLOS <año>/VARIACIÓN CREATIVA/<MM - MES>/<PRODUCTO> - <AAAA-MM-DD> - <N> VARIACIONES/   ← videos
//   <Drive>/DESARROLLOS <año>/RECURSOS DE PRODUCTO/<PRODUCTO>/                                           ← fotos, frasco, referencias
const ANIO = new Date().getFullYear();
function enDesarrollos(sub) {
  const drive = buscarDrive();
  return drive ? path.join(drive, `DESARROLLOS ${ANIO}`, sub) : null;
}

function carpetaSalidas() {
  const delEnv = process.env.CARPETA_SALIDAS?.trim();
  if (delEnv) return delEnv;
  const d = enDesarrollos('VARIACIÓN CREATIVA');
  if (d) return d;
  console.warn('AVISO: no encontré Google Drive. El video queda en Descargas. Pon CARPETA_SALIDAS en el .env.');
  return path.join(os.homedir(), 'Downloads');
}
export const SALIDAS = carpetaSalidas();

export const RECURSOS = process.env.CARPETA_RECURSOS?.trim() || enDesarrollos('RECURSOS DE PRODUCTO');
