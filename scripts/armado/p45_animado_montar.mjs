// Monta una iteración "Estilo Pixar" del plan 45 en 1080x1920:
//  voz/voz.wav (una sola llamada a Kie) + video/E01..E10.mp4 (Veo en Flow, mudos) → salida/final.mp4 y copia en Descargas.
//  Tiempos: la voz se alinea con el guion por "reloj de habla" (se quitan los silencios y se reparte por letras de lo que
//  se dice), y los arranques de frase se pegan al final del silencio más cercano. Cada escena dura desde su palabra
//  "desde" hasta la siguiente. Clip más corto que la escena → se ralentiza un poco (máx. 1,6x) y luego se congela.
//  Subtítulos caja con el texto EXACTO del guion; banners del CTA; música suave 10 %; −14 LUFS.
// Uso: node p45_animado_montar.mjs <id> [--sin-musica] [--solo-tiempos]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

import { FABRICA } from '../../src/env.js';
import { carpetaVariacion, renombrarConConteo } from '../../src/variaciones.js';
const FAB = FABRICA;
const require = createRequire(import.meta.url);
const { hablado } = require('./p45_animado_comun.cjs');
const { assDesdeSegmentos } = await import(pathToFileURL(path.join(FAB, 'src/subtitulos.js')).href);
const id = process.argv[2];
const dir = path.join(FAB, 'productos/gomas-heightener/ugc/plan45', id.replace('.', '-'));
const g = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const MUSICA = process.argv.includes('--sin-musica') ? null : path.join(FAB, 'productos/gomas-heightener/ugc/ugc-1-1/musica.mp3');
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args, cwd = dir) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
for (const d of ['salida', 'tmp']) fs.mkdirSync(path.join(dir, d), { recursive: true });

// 1) Silencios de la voz.
const VOZ = path.join(dir, 'voz', 'voz.wav');
const DV = dur(VOZ);
const sd = spawnSync('ffmpeg', ['-hide_banner', '-i', VOZ, '-af', 'silencedetect=noise=-38dB:d=0.14', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const sil = [];
for (const m of sd.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)) sil.push([+m[1], +m[2]]);
const ini = sil.length && sil[0][0] < 0.05 ? sil[0][1] : 0;
const finVoz = sil.length && sil[sil.length - 1][1] > DV - 0.05 ? sil[sil.length - 1][0] : DV;
// tramos con habla
const habla = [];
let c = ini;
for (const [a, b] of sil) { if (b <= ini || a >= finVoz) continue; if (a > c) habla.push([c, a]); c = Math.max(c, b); }
if (finVoz > c) habla.push([c, finVoz]);
const S = habla.reduce((s, [a, b]) => s + b - a, 0);
const real = (x) => { let r = x; for (const [a, b] of habla) { if (r <= b - a) return a + r; r -= b - a; } return finVoz; };

// 2) Palabras del guion con su peso (letras de lo que se dice).
const pal = g.guion.split(/\s+/);
const peso = pal.map((w) => hablado(w).replace(/[^\p{L}\p{N}]/gu, '').length + 1);
const tot = peso.reduce((a, b) => a + b, 0);
const cum = [0];
for (const p of peso) cum.push(cum[cum.length - 1] + p);
// Fronteras de puntuación ↔ silencios internos: programación dinámica monótona.
// puntaje(i,j) = fuerza·min(dur,0.7)·3 − |predicho − real|  (solo si la distancia < 3 s); sin pareja = 0.
const sint = sil.filter(([a, b]) => a > ini + 0.05 && b < finVoz - 0.05);
const fr = [];
for (let k = 1; k < pal.length; k++) {
  const p = pal[k - 1];
  if (/[.!?:;]['’]?$/.test(p)) fr.push({ k, f: 1 }); else if (/[,'’]$/.test(p)) fr.push({ k, f: 0.6 });
}
fr.forEach((b) => { b.p = real((cum[b.k] / tot) * S); });
const I = fr.length, J = sint.length;
const M = Array.from({ length: I + 1 }, () => new Float64Array(J + 1));
const P = Array.from({ length: I + 1 }, () => new Int8Array(J + 1));
const sc = (i, j) => { const d = Math.abs(fr[i].p - sint[j][1]); return d > 3 ? -Infinity : fr[i].f * Math.min(sint[j][1] - sint[j][0], 0.7) * 3 - d; };
for (let i = 1; i <= I; i++) for (let j = 1; j <= J; j++) {
  let best = M[i - 1][j], how = 1;
  if (M[i][j - 1] > best) { best = M[i][j - 1]; how = 2; }
  const m = M[i - 1][j - 1] + sc(i - 1, j - 1);
  if (m > best) { best = m; how = 3; }
  M[i][j] = best; P[i][j] = how;
}
const anc = [{ k: 0, t: ini, z0: null }];
for (let i = I, j = J; i > 0 && j > 0;) {
  if (P[i][j] === 3) { anc.push({ k: fr[i - 1].k, t: sint[j - 1][1], fin: sint[j - 1][0] }); i--; j--; } else if (P[i][j] === 1) i--; else j--;
}
anc.push({ k: pal.length, t: finVoz, fin: finVoz });
anc.sort((a, b) => a.k - b.k);
// Entre anclas, las palabras se reparten por peso sobre el tiempo con habla de ese tramo.
const tw = pal.map((w) => ({ w, a: 0, z: 0 }));
for (let q = 0; q + 1 < anc.length; q++) {
  const A = anc[q], B = anc[q + 1];
  const tramos = habla.map(([a, b]) => [Math.max(a, A.t), Math.min(b, B.fin)]).filter(([a, b]) => b - a > 0.001);
  const L = tramos.reduce((s, [a, b]) => s + b - a, 0) || 0.001;
  const loc = (x) => { let r = x; for (const [a, b] of tramos) { if (r <= b - a + 1e-9) return a + r; r -= b - a; } return B.fin; };
  const w0 = cum[A.k], wT = cum[B.k] - w0;
  for (let k = A.k; k < B.k; k++) { tw[k].a = loc(((cum[k] - w0) / wT) * L); tw[k].z = loc(((cum[k + 1] - w0) / wT) * L); }
}
// Si hay transcripción con tiempos (p45_animado_stt.mjs), manda ella: alineación Needleman-Wunsch palabra a palabra.
const STT = path.join(dir, 'voz', 'stt.json');
if (fs.existsSync(STT)) {
  const sw = JSON.parse(fs.readFileSync(STT, 'utf8')).words;
  const nz = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const A = pal.map((w) => [nz(w), nz(hablado(w))]), B = sw.map((w) => nz(w.text));
  const sim = (i, j) => { const [o, h] = A[i], b = B[j]; if (b === o || b === h) return 2; const r = 1 - Math.min(lev(o, b), lev(h, b)) / Math.max(o.length, b.length, 1); return r >= 0.6 ? 1 : -1; };
  const n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), Pt = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
  for (let i = 1; i <= n; i++) { D[i][0] = -i; Pt[i][0] = 1; }
  for (let j = 1; j <= m; j++) { D[0][j] = -j; Pt[0][j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const c3 = D[i - 1][j - 1] + sim(i - 1, j - 1), c1 = D[i - 1][j] - 1, c2 = D[i][j - 1] - 1;
    D[i][j] = Math.max(c3, c1, c2); Pt[i][j] = D[i][j] === c3 ? 3 : D[i][j] === c1 ? 1 : 2;
  }
  const par = new Array(n).fill(-1);
  for (let i = n, j = m; i > 0 || j > 0;) { const p = i > 0 && j > 0 ? Pt[i][j] : i > 0 ? 1 : 2; if (p === 3) { if (sim(i - 1, j - 1) > 0) par[i - 1] = j - 1; i--; j--; } else if (p === 1) i--; else j--; }
  const faltan = pal.filter((_, k) => par[k] < 0);
  if (faltan.length > 3) console.warn(`⚠ la voz no coincide con el guion en ${faltan.length} palabras: ${faltan.join(' ')}`);
  for (let k = 0; k < n; k++) if (par[k] >= 0) { tw[k].a = sw[par[k]].start; tw[k].z = sw[par[k]].end; tw[k].ok = true; }
  for (let k = 0; k < n; k++) if (!tw[k].ok) { // interpolar entre vecinos alineados
    let p = k - 1; while (p >= 0 && !tw[p].ok) p--; let q = k + 1; while (q < n && !tw[q].ok) q++;
    const t0 = p >= 0 ? tw[p].z : ini, t1 = q < n ? tw[q].a : finVoz, fr = (k - p) / (q - p);
    tw[k].a = t0 + (t1 - t0) * (fr - 1 / (q - p)) + 0.02; tw[k].z = t0 + (t1 - t0) * fr;
  }
  console.log(`alineado con transcripción: ${n - faltan.length}/${n} palabras`);
}
const TOTAL = Math.max(finVoz, tw[tw.length - 1].z) + 0.8;

// 3) Escenas.
const esc = g.escenas.map((e, k) => ({ ...e, t0: k === 0 ? 0 : tw[e.palabra].a - 0.05 }));
esc.forEach((e, k) => { e.t1 = k + 1 < esc.length ? esc[k + 1].t0 : TOTAL; e.len = e.t1 - e.t0; });

// 4) Subtítulos por frase (texto exacto).
const segs = [];
let f0 = 0;
for (let k = 0; k < pal.length; k++) {
  if (/[.,;:!?]['’]?$/.test(pal[k]) || k === pal.length - 1) {
    segs.push({ inicio: tw[f0].a - 0.1, dur: tw[k].z - tw[f0].a + 0.1, texto: pal.slice(f0, k + 1).join(' ') });
    f0 = k + 1;
  }
}
fs.writeFileSync(path.join(dir, 'salida', 'tiempos.json'), JSON.stringify({ ini, finVoz, TOTAL, escenas: esc.map(({ n, desde, t0, t1 }) => ({ n, desde, t0: +t0.toFixed(2), t1: +t1.toFixed(2) })), segs }, null, 1));
console.log(esc.map((e) => `E${e.n} ${e.t0.toFixed(1)}-${e.t1.toFixed(1)} (${e.len.toFixed(1)} s) «${e.desde}»`).join('\n'));
if (process.argv.includes('--solo-tiempos')) process.exit(0);

// 5) Video: 10 clips recortados/ralentizados + banners.
const FUENTE = 'C\\:/Windows/Fonts/arialbd.ttf';
const ins = [], fc = [];
esc.forEach((e, k) => {
  const clip = path.join(dir, 'video', `E${String(e.n).padStart(2, '0')}.mp4`);
  if (!fs.existsSync(clip)) throw new Error('falta ' + clip);
  // video/cortes.json: {"E05": 3.5} = el clip solo sirve hasta ese segundo.
  const cortes = fs.existsSync(path.join(dir, 'video', 'cortes.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'video', 'cortes.json'), 'utf8')) : {};
  const corte = cortes[`E${String(e.n).padStart(2, '0')}`];
  const fin = corte ? Math.min(corte, dur(clip) - 0.1) : dur(clip) - 0.1;
  const D = fin - 0.15;
  const lento = Math.min(1.6, Math.max(1, e.len / D));
  ins.push('-i', clip);
  fc.push(`[${k}:v]trim=start=0.15:end=${fin.toFixed(3)},setpts=(PTS-STARTPTS)*${lento.toFixed(4)},${cortes[`E${String(e.n).padStart(2, "0")}_crop`] ? `crop=${cortes[`E${String(e.n).padStart(2, "0")}_crop`]},` : ""}scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,tpad=stop_mode=clone:stop_duration=${e.len.toFixed(3)},trim=duration=${e.len.toFixed(3)},setpts=PTS-STARTPTS[v${k}]`);
});
fc.push(`${esc.map((_, k) => `[v${k}]`).join('')}concat=n=${esc.length}:v=1:a=0[cat]`);
let ult = 'cat';
for (const e of esc.filter((x) => x.banner)) {
  e.banner.forEach((ln, j) => {
    const tf = path.join(dir, 'tmp', `banner_${e.n}_${j}.txt`);
    fs.writeFileSync(tf, ln);
    fc.push(`[${ult}]drawtext=fontfile='${FUENTE}':textfile='${tf.replace(/\\/g, '/').replace(':', '\\:')}':fontsize=${Math.min(56, Math.floor(1000 / (ln.length * 0.7)))}:fontcolor=white:box=1:boxcolor=0x2563EB@0.95:boxborderw=22:x=(w-text_w)/2:y=${1430 + j * 104}:enable='between(t,${(e.t0 + 0.2).toFixed(3)},${TOTAL.toFixed(3)})'[b${e.n}_${j}]`);
    ult = `b${e.n}_${j}`;
  });
}
const nV = esc.length;
ins.push('-i', VOZ);
let af = `[${nV}:a]aresample=44100,apad,atrim=0:${TOTAL.toFixed(3)},loudnorm=I=-15:TP=-2:LRA=11[voz]`;
let mix = '[voz]';
if (MUSICA && fs.existsSync(MUSICA)) {
  ins.push('-stream_loop', '-1', '-i', MUSICA);
  af += `;[${nV + 1}:a]aresample=44100,atrim=0:${TOTAL.toFixed(3)},volume=0.10,afade=t=out:st=${(TOTAL - 1.5).toFixed(2)}:d=1.5[m];[voz][m]amix=inputs=2:duration=first:normalize=0[mx]`;
  mix = '[mx]';
}
af += `;${mix}loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[a]`;
const limpio = path.join(dir, 'salida', 'limpio.mp4');
ff([...ins, '-filter_complex', fc.join(';') + ';' + af, '-map', `[${ult}]`, '-map', '[a]', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-t', TOTAL.toFixed(3), limpio]);
// La caja pone en minúscula el inicio de cada trozo; los nombres propios (con mayúscula a mitad de frase en el guion) la recuperan.
const propios = new Set([...g.guion.matchAll(/[^.!?¡¿:;"'\s]\s+(\p{Lu}\p{L}+)/gu)].map((m) => m[1]));
const ass = assDesdeSegmentos(segs, { estilo: 'caja' }).replace(/(,,)(\p{Ll})(\p{L}*)/gu, (m, p, l, r) => (propios.has(l.toUpperCase() + r) ? p + l.toUpperCase() + r : m));
fs.writeFileSync(path.join(dir, 'salida', 'subs.ass'), ass);
ff(['-i', 'limpio.mp4', '-vf', 'ass=subs.ass', '-c:v', 'libx264', '-crf', '20', '-maxrate', '4.5M', '-bufsize', '9M', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'final.mp4'], path.join(dir, 'salida'));

// 6) Copia en Descargas.
const bloque = id.split('.')[0];
// Carpeta del día en VARIACIÓN CREATIVA (Drive): <MM - MES>/<PRODUCTO> - <fecha> - <N> VARIACIONES
const dest = carpetaVariacion('GOMAS HEIGHTENER');
fs.mkdirSync(dest, { recursive: true });
const nombre = `Heightener ${id} - ${g.titulo}.mp4`.replace(/[\\/:*?"<>|]/g, '');
fs.copyFileSync(path.join(dir, 'salida', 'final.mp4'), path.join(dest, nombre));
const final = path.join(renombrarConConteo(dest), nombre);
console.log(`✔ ${TOTAL.toFixed(1)} s → ${final}`);
