// ADN de nombres de videos (docs/ADN de nombres de videos.pdf):
//   PROD - V5-01 - Ángulo - Formato - Título - Nivel
// Ej.: NH - V5-03 - Miedo - PIX - Mi hijo no crece - T
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, SALIDAS } from './env.js';

export const TABLAS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'config', 'nombres.json'), 'utf8'));
const PROHIBIDOS = /[&#/\\:?"'*<>|]/;
const palabras = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const RE = /^([A-Z]{2,4}) - V(\d+)-(\d{2,}) - (.+?) - ([A-Z]{2,5}) - (.+?) - ([TMB])$/;

export function validarNombre(nombre) {
  const base = nombre.replace(/\.(mp4|mov)$/i, '');
  const m = base.match(RE);
  if (!m) return ['No sigue la fórmula "PROD - V5-01 - Ángulo - Formato - Título - Nivel".'];
  const [, prod, , , angulo, formato, titulo] = m;
  const errores = [];
  if (!TABLAS.productos[prod]) errores.push(`El producto ${prod} no está en config/nombres.json.`);
  if (!TABLAS.formatos[formato]) errores.push(`El formato ${formato} no está en config/nombres.json.`);
  if (palabras(angulo) < 1 || palabras(angulo) > 3) errores.push('El ángulo debe tener de 1 a 3 palabras.');
  if (palabras(titulo) < 3 || palabras(titulo) > 5) errores.push('El título debe tener de 3 a 5 palabras.');
  if (PROHIBIDOS.test(base)) errores.push('Tiene caracteres especiales (& # / : ? " \').');
  return errores;
}

export function armarNombre({ prod, tanda, numero, angulo, formato, titulo, nivel }) {
  const nombre = `${prod} - V${tanda}-${String(numero).padStart(2, '0')} - ${angulo.trim()} - ${formato} - ${titulo.trim()} - ${nivel}.mp4`;
  const errores = validarNombre(nombre);
  if (errores.length) throw new Error(`Nombre inválido "${nombre}":\n- ${errores.join('\n- ')}`);
  return nombre;
}

// Busca en VARIACIÓN CREATIVA (todas las carpetas de mes) los videos ya hechos de un producto.
export function videosDelProducto(prod, raiz = SALIDAS) {
  const hallados = [];
  const recorrer = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) recorrer(path.join(dir, e.name));
      else {
        const m = e.name.match(/^([A-Z]{2,4}) - V(\d+)-(\d{2,}) - /);
        if (m && m[1] === prod) hallados.push({ tanda: Number(m[2]), numero: Number(m[3]) });
      }
    }
  };
  recorrer(raiz);
  return hallados;
}

// Tanda nueva: la más alta usada + 1. Siguiente número dentro de una tanda: el más alto + 1 (no se reutilizan).
export function tandaNueva(prod, raiz) {
  return Math.max(0, ...videosDelProducto(prod, raiz).map((v) => v.tanda)) + 1;
}
export function siguienteNumero(prod, tanda, raiz) {
  return Math.max(0, ...videosDelProducto(prod, raiz).filter((v) => v.tanda === tanda).map((v) => v.numero)) + 1;
}
