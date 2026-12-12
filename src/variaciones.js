// Guarda un video final en VARIACIÓN CREATIVA con la estructura del equipo:
//   <SALIDAS>/<MM - MES>/<PRODUCTO> - <AAAA-MM-DD> - <N> VARIACIONES/<video>.mp4
// N es la cantidad de videos que hay en la carpeta: al agregar uno, la carpeta se renombra sola.
// Las copias "para celular" van en la subcarpeta "para celular" y no cuentan como variación.
import fs from 'node:fs';
import path from 'node:path';
import { SALIDAS } from './env.js';
import { validarNombre } from './nombres.js';

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO',
  'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const limpiar = (t) => t.replace(/[\\/:*?"<>|]/g, '').trim();

export function carpetaDelMes(fecha = new Date()) {
  const m = fecha.getMonth();
  const dir = path.join(SALIDAS, `${String(m + 1).padStart(2, '0')} - ${MESES[m]}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function fechaISO(fecha) {
  const p = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
}

// Devuelve la carpeta del producto en la fecha dada (la crea si no existe).
export function carpetaVariacion(producto, fecha = new Date()) {
  const mes = carpetaDelMes(fecha);
  const prefijo = `${limpiar(producto).toUpperCase()} - ${fechaISO(fecha)} - `;
  const existente = fs.readdirSync(mes).find((d) => d.startsWith(prefijo));
  if (existente) return path.join(mes, existente);
  const dir = path.join(mes, `${prefijo}0 VARIACIONES`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function contarVideos(dir) {
  return fs.readdirSync(dir).filter((f) => /\.(mp4|mov)$/i.test(f)).length;
}

export function renombrarConConteo(dir) {
  const n = contarVideos(dir);
  const base = path.basename(dir).replace(/ - \d+ VARIACI(ÓN|ONES)$/, '');
  const nuevo = path.join(path.dirname(dir), `${base} - ${n} ${n === 1 ? 'VARIACIÓN' : 'VARIACIONES'}`);
  if (nuevo !== dir) fs.renameSync(dir, nuevo);
  return nuevo;
}

// Copia el video (y su versión para celular, si se da) y deja el conteo del nombre al día.
export function guardarVariacion(producto, archivo, nombre, { celular, fecha = new Date() } = {}) {
  let dir = carpetaVariacion(producto, fecha);
  const destino = limpiar(nombre);
  const errores = validarNombre(destino);
  if (errores.length) console.warn(`AVISO: "${destino}" no sigue el ADN de nombres:\n- ${errores.join('\n- ')}`);
  fs.copyFileSync(archivo, path.join(dir, destino));
  if (celular && fs.existsSync(celular)) {
    fs.mkdirSync(path.join(dir, 'para celular'), { recursive: true });
    fs.copyFileSync(celular, path.join(dir, 'para celular', destino));
  }
  dir = renombrarConConteo(dir);
  return path.join(dir, destino);
}
