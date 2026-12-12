// Cliente de Kie.ai: crear tarea → consultar hasta terminar → descargar.
// Basado en el cliente del curso (kie-client.js), sin adaptadores: cada modelo
// arma su propio `input` en src/modelos.js.

import fs from 'node:fs';
import path from 'node:path';
import { claveKie, USD_POR_CREDITO } from './env.js';

const BASE = 'https://api.kie.ai';
const BASE_ARCHIVOS = 'https://kieai.redpandaai.co';

const SONDEO = { inicialMs: 3000, factor: 1.4, maximoMs: 15000, timeoutMs: 20 * 60 * 1000 };
const REINTENTOS_RED = 3;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

function cabeceras() {
  return { Authorization: `Bearer ${claveKie()}`, 'Content-Type': 'application/json' };
}

// Petición con reintento ante 429 y 5xx (no cuentan como fallo del modelo).
async function pedir(url, opciones = {}) {
  let ultimoError;
  for (let intento = 1; intento <= REINTENTOS_RED; intento++) {
    let res;
    try {
      res = await fetch(url, { ...opciones, headers: cabeceras() });
    } catch (e) {
      ultimoError = e;
      await dormir(2000 * intento);
      continue;
    }
    const texto = await res.text();
    if (res.status === 401) throw new Error('Kie.ai rechazó la clave (401). Revisa KIE_API_KEY en el .env.');
    if (res.status === 402) throw new Error('Kie.ai: sin créditos (402). Recarga saldo en https://kie.ai');
    if (res.status === 429 || res.status >= 500) {
      ultimoError = new Error(`Kie.ai HTTP ${res.status}: ${texto.slice(0, 200)}`);
      await dormir(3000 * intento);
      continue;
    }
    try {
      return JSON.parse(texto);
    } catch {
      throw new Error(`Kie.ai devolvió algo que no es JSON (HTTP ${res.status}): ${texto.slice(0, 300)}`);
    }
  }
  throw ultimoError;
}

/** Crea una tarea del mercado de modelos y devuelve su taskId. */
export async function crearTarea(model, input) {
  // Kie a veces responde HTTP 200 con code 429 o 5xx en el cuerpo (pasó con 3 anuncios
  // en paralelo): se reintenta con espera creciente antes de rendirse.
  for (let intento = 1; ; intento++) {
    const json = await pedir(`${BASE}/api/v1/jobs/createTask`, {
      method: 'POST',
      body: JSON.stringify({ model, input }),
    });
    if (json.code === 200 && json?.data?.taskId) return json.data.taskId;
    const pasajero = json.code === 429 || json.code >= 500;
    if (!pasajero || intento >= 6) {
      throw new Error(`Kie.ai no creó la tarea (${model}): code=${json.code} ${json.msg || ''}`.trim());
    }
    await dormir(5000 * intento);
  }
}

export async function consultarTarea(taskId) {
  const json = await pedir(`${BASE}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`);
  if (!json?.data) throw new Error(`Kie.ai no devolvió datos de la tarea ${taskId}`);
  return json.data;
}

/** Espera a que la tarea termine y devuelve { urls, creditos, segundos }. */
export async function esperarTarea(taskId, { timeoutMs = SONDEO.timeoutMs } = {}) {
  const inicio = Date.now();
  let espera = SONDEO.inicialMs;
  while (Date.now() - inicio < timeoutMs) {
    const d = await consultarTarea(taskId);
    if (d.state === 'success') {
      // Casi todos los modelos devuelven resultJson.resultUrls; Suno devuelve response.data[].audio_url.
      const resultado = typeof d.resultJson === 'string' ? JSON.parse(d.resultJson || '{}') : d.resultJson || {};
      const pistas = d.response?.data || resultado.data || [];
      const urls = resultado.resultUrls?.length ? resultado.resultUrls : pistas.map((p) => p.audio_url || p.audioUrl).filter(Boolean);
      if (!urls.length) throw new Error(`La tarea ${taskId} terminó sin archivos.`);
      return { urls, creditos: d.creditsConsumed ?? null, segundos: Math.round((Date.now() - inicio) / 1000) };
    }
    if (d.state === 'fail') {
      const err = new Error(`La tarea ${taskId} falló: ${d.failCode || ''} ${d.failMsg || ''}`.trim());
      err.falloDelModelo = true;
      throw err;
    }
    await dormir(espera);
    espera = Math.min(Math.round(espera * SONDEO.factor), SONDEO.maximoMs);
  }
  throw new Error(`Tiempo agotado esperando la tarea ${taskId}.`);
}

const subidas = new Map();

/** Sube un archivo local y devuelve su URL temporal (Kie la borra en unos días). */
export async function subirArchivo(rutaLocal) {
  const absoluta = path.resolve(rutaLocal);
  if (subidas.has(absoluta)) return subidas.get(absoluta);
  const ext = path.extname(absoluta).slice(1).toLowerCase();
  const mime = { png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4' }[ext] || 'image/jpeg';
  const json = await pedir(`${BASE_ARCHIVOS}/api/file-base64-upload`, {
    method: 'POST',
    body: JSON.stringify({
      base64Data: `data:${mime};base64,${fs.readFileSync(absoluta).toString('base64')}`,
      uploadPath: 'fabrica-anuncios',
      fileName: `${Date.now()}-${path.basename(absoluta)}`,
    }),
  });
  const url = json?.data?.downloadUrl || json?.data?.fileUrl;
  if (!url) throw new Error(`Kie.ai no devolvió URL al subir ${path.basename(absoluta)}.`);
  subidas.set(absoluta, url);
  return url;
}

/** Saldo de la cuenta en créditos (o null si no responde). */
export async function consultarSaldo() {
  const json = await pedir(`${BASE}/api/v1/chat/credit`);
  const v = json?.data;
  if (typeof v === 'number') return v;
  return v?.credit ?? v?.credits ?? null;
}

export async function descargar(url, rutaDestino) {
  // La descarga a veces corta la conexión ("fetch failed"): se reintenta antes de rendirse.
  for (let intento = 1; ; intento++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`No pude descargar ${url} (HTTP ${res.status}).`);
      fs.mkdirSync(path.dirname(rutaDestino), { recursive: true });
      fs.writeFileSync(rutaDestino, Buffer.from(await res.arrayBuffer()));
      return rutaDestino;
    } catch (e) {
      if (intento >= 4) throw e;
      await dormir(3000 * intento);
    }
  }
}

// Un "500 Internal Error" de la tarea es una caída pasajera de Kie (no cobra):
// se reintenta. Un rechazo de contenido u otro fallo del modelo, no.
export const esFallaPasajera = (e) => e?.falloDelModelo && /\b500\b|internal error|try again/i.test(e.message);

/** Crea, espera y descarga en un paso, reintentando las fallas pasajeras. Devuelve también el costo en US$. */
export async function generar(model, input, rutaDestino, { reintentos = 2 } = {}) {
  for (let intento = 0; ; intento++) {
    try {
      const taskId = await crearTarea(model, input);
      const { urls, creditos, segundos } = await esperarTarea(taskId);
      await descargar(urls[0], rutaDestino);
      return { ruta: rutaDestino, taskId, creditos, usd: creditos == null ? null : +(creditos * USD_POR_CREDITO).toFixed(4), segundos, intentos: intento + 1 };
    } catch (e) {
      if (intento >= reintentos || !esFallaPasajera(e)) throw e;
      await dormir(10000 * (intento + 1));
    }
  }
}
