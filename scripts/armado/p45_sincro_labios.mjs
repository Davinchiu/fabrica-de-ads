// Sincronía de labios SIN modelos de lip-sync: reacomoda el tiempo del clip de Veo (que ya movió la boca
// diciendo las mismas palabras) para que cada palabra caiga cuando suena en la voz de Kie. La voz de Kie no se toca.
//
// Entradas en <dir>:
//   voz/voz.wav + voz/stt.json + voz/cortes.json   → voz de Kie (una sola llamada), tiempos por palabra y corte por toma
//   veo/stt_<T>.json o veo/stt_veo.json (+ offsets) → tiempos por palabra de la voz de Veo de cada clip
//   fuente/<T>.mp4                                   → clip de Veo original
// Salida: clips/<T>.mp4 (video reacomodado + voz de Kie de esa toma) y sincro.json (velocidades usadas).
//
// Uso: node p45_sincro_labios.mjs <dir> T1 T2 ...
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [dir, ...tomas] = process.argv.slice(2);
const J = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const kie = J('voz/stt.json').words;
const cortes = Object.fromEntries(J('voz/cortes.json').map((c) => [c.id, c]));
const veoIdx = J('veo/offsets.json'); // { T1: {stt: 'stt_veo.json', offset: 0}, ... }
const cacheVeo = {};
const VMAX = Number(process.env.VMAX || 2.5), VMIN = Number(process.env.VMIN || 0.5), VMAX_PAUSA = Number(process.env.VMAX_PAUSA || 7); // límites de velocidad por tramo para que el gesto no se vea acelerado ni en cámara lenta

// Alineación por subsecuencia común más larga (las transcripciones pueden partir distinto "D3", "Heightener"...).
function lcs(a, b) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const pares = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { pares.push([i, j]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; }
  return pares;
}

const informe = {};
for (const T of tomas) {
  const c = cortes[T];
  const kw = kie.filter((w) => w.start >= c.a - 0.01 && w.end <= c.b + 0.01).map((w) => ({ ...w, s: w.start - c.a, e: w.end - c.a, n: norm(w.text) }));
  const vi = veoIdx[T];
  cacheVeo[vi.stt] ??= J(`veo/${vi.stt}`).words;
  const fin = vi.offset + (vi.dur ?? 8);
  const vw = cacheVeo[vi.stt].filter((w) => w.start >= vi.offset - 0.01 && w.end <= fin + 0.01).map((w) => ({ ...w, s: w.start - vi.offset, e: w.end - vi.offset, n: norm(w.text) }));
  const pares = lcs(kw.map((w) => w.n), vw.map((w) => w.n));
  const durK = c.b - c.a;
  const durV = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(dir, 'fuente', `${T}.mp4`)]).toString());
  // Anclas (tiempo de salida = tiempo de Kie, tiempo de fuente = tiempo de Veo): inicio y fin de cada palabra emparejada.
  let anc = [];
  for (const [i, j] of pares) { anc.push([kw[i].s, vw[j].s]); anc.push([kw[i].e, vw[j].e]); }
  anc.sort((x, y) => x[0] - y[0]);
  // Antes de la primera palabra y después de la última, el video corre a velocidad normal.
  const [k0, v0] = anc[0];
  anc.unshift([0, Math.max(0, v0 - k0)]);
  const [kn, vn] = anc[anc.length - 1];
  anc.push([durK, Math.min(durV - 0.05, vn + (durK - kn))]);
  // Monotonía estricta y velocidades dentro de [VMIN, VMAX]: si un tramo pide más, se recorta el ancla.
  // En las pausas (boca quieta entre dos palabras) se permite correr más rápido: ahí no hay labios que sincronizar.
  const finesK = new Set(pares.map(([i]) => kw[i].e.toFixed(3)));
  const limpio = [anc[0]]; let desfase = 0;
  for (const [k, v] of anc.slice(1)) {
    const [pk, pv] = limpio[limpio.length - 1];
    if (k - pk < 0.04) continue;
    const vel = (v - pv) / (k - pk);
    const enPausa = finesK.has(pk.toFixed(3));
    // Antes de la primera palabra la boca está quieta: se puede sostener la imagen (casi congelada) sin que se note.
    const vmin = limpio.length === 1 ? 0.05 : VMIN;
    const vv = Math.min(enPausa ? VMAX_PAUSA : VMAX, Math.max(vmin, vel));
    const nv = Math.min(durV - 0.05, pv + vv * (k - pk));
    // En el primer tramo (imagen sostenida) el error real es el de la fuente, no dividido por la velocidad casi nula.
    desfase = Math.max(desfase, Math.abs(nv - v) / (limpio.length === 1 ? 1 : Math.max(vv, 0.01)));
    limpio.push([k, nv]);
  }
  limpio[limpio.length - 1][0] = durK;
  // Filtro: cada tramo se recorta de la fuente y se estira al largo que ocupa en la voz de Kie.
  const partes = []; const velocidades = [];
  for (let s = 1; s < limpio.length; s++) {
    const [k1, v1] = limpio[s - 1], [k2, v2] = limpio[s];
    const dk = k2 - k1, dv = Math.max(0.042, v2 - v1);
    velocidades.push(+(dv / dk).toFixed(2));
    partes.push(`[0:v]trim=start=${v1.toFixed(3)}:end=${(v1 + dv).toFixed(3)},setpts=(PTS-STARTPTS)*${(dk / dv).toFixed(4)}[p${s}]`);
  }
  const n = partes.length;
  const filtro = `${partes.join(';')};${Array.from({ length: n }, (_, s) => `[p${s + 1}]`).join('')}concat=n=${n}:v=1:a=0,fps=24,tpad=stop_mode=clone:stop_duration=1,trim=duration=${durK.toFixed(3)}[v]`;
  fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'voz', 'tomas'), { recursive: true });
  const vozT = path.join(dir, 'voz', 'tomas', `${T}.wav`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'voz', 'voz.wav'), '-ss', String(c.a), '-to', String(c.b), '-ar', '44100', '-ac', '1', vozT]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'fuente', `${T}.mp4`), '-i', vozT, '-filter_complex', filtro, '-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', path.join(dir, 'clips', `${T}.mp4`)]);
  informe[T] = { palabras_kie: kw.length, palabras_veo: vw.length, emparejadas: pares.length, dur_kie: +durK.toFixed(2), vel_min: Math.min(...velocidades), vel_max: Math.max(...velocidades), desfase_max_s: +desfase.toFixed(2), vel_media: +((limpio[limpio.length - 1][1] - limpio[0][1]) / durK).toFixed(2) };
  console.log(T, JSON.stringify(informe[T]));
}
fs.writeFileSync(path.join(dir, 'sincro.json'), JSON.stringify(informe, null, 1));
