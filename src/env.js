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
