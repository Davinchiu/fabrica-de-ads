// Monta "El cine" (VIL COGNY, réplica de la referencia del cigarrillo) en 1080x1920. Tomas mudas con sonido de Veo de fondo.
//  clips/T1..T19.mp4 (Veo con labios reacomodados a la voz de Kie) + voz/voz.wav entera
//  → subtítulos como la referencia (blanco grueso, frases de ~3 palabras a media altura, caja naranja en la palabra que suena),
//    aviso legal pequeño en las tomas del frasco, música suave → salida/final.mp4 y copia en Descargas.
// Uso: node cogny_cerebro_montar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { FABRICA } from '../../src/env.js';
import { carpetaVariacion, renombrarConConteo } from '../../src/variaciones.js';
const FAB = FABRICA;
const dir = path.join(FAB, 'productos/vil-cogny/ugc/cine');
const J = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const g = J('guion.json');
const cortes = J('voz/cortes.json');
const MUSICA = path.join(FAB, 'productos/vil-cogny/ugc/ugc-01/musica.mp3');
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args, cwd = dir) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
for (const d of ['salida', 'tmp']) fs.mkdirSync(path.join(dir, d), { recursive: true });
const VOZ = path.join(dir, 'voz', 'voz.wav');
const TOTAL = cortes[cortes.length - 1].b;

// 1) Palabras del texto en pantalla alineadas con el STT de Kie (Needleman-Wunsch, tolera la marca mal oída).
const hablado = (w) => w.replace(/VIL/g, 'Bil').replace(/COGNY/g, 'Coñi').replace(/\bB12\b/g, 'B doce').replace(/INVIMA/g, 'Invima');
const pal = g.tomas.map((t) => t.texto || '').join(' ').split(/\s+/).filter(Boolean);
const sw = J('voz/stt.json').words;
const nz = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]/g, '');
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
const tw = pal.map((w) => ({ w }));
for (let k = 0; k < n; k++) if (par[k] >= 0) { tw[k].a = sw[par[k]].start; tw[k].z = sw[par[k]].end; tw[k].ok = true; }
const ini = sw[0].start, finVoz = sw[sw.length - 1].end;
for (let k = 0; k < n; k++) if (!tw[k].ok) {
  let p = k - 1; while (p >= 0 && !tw[p].ok) p--; let q = k + 1; while (q < n && !tw[q].ok) q++;
  const t0 = p >= 0 ? tw[p].z : ini, t1 = q < n ? tw[q].a : finVoz, fr = (k - p) / (q - p);
  tw[k].a = t0 + (t1 - t0) * (fr - 1 / (q - p)) + 0.02; tw[k].z = t0 + (t1 - t0) * fr;
}
console.log(`alineado: ${par.filter((x) => x >= 0).length}/${n}; sin pareja: ${pal.filter((_, k) => par[k] < 0).join(' ')}`);

// 1b) Tomas sin sincronía de labios (mudas, voz en off y frases cortas que Veo dejó sin audio): el clip de Veo recortado a su tramo.
const SINCRO = new Set(Object.keys(J('veo/offsets.json')));
const DESDE = { T42: 0.3, T44: 0.3, T45: 0.3, T48: 0.3 };
fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
if (!process.env.SOLO_SUBS) for (const c of cortes) {
  if (c.habla && !c.fuera && SINCRO.has(c.id)) continue;
  const src = path.join(dir, 'fuente', `${c.id}.mp4`);
  const tieneAudio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', src]).toString().trim() !== '';
  const len = c.b - c.a, ss = DESDE[c.id] ?? 0;
  const aud = tieneAudio ? ['-map', '0:a'] : ['-f', 'lavfi', '-t', String(len), '-i', 'anullsrc=r=44100:cl=mono', '-map', '1:a'];
  ff(['-ss', String(ss), '-i', src, ...(tieneAudio ? [] : aud.slice(0, 6)), '-map', '0:v', ...(tieneAudio ? aud : aud.slice(6)), '-t', len.toFixed(3), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '44100', '-ac', '1', path.join(dir, 'clips', `${c.id}.mp4`)]);
}
// Sonido ambiente: el audio de Veo solo en las tomas mudas (sin nadie hablando); en las demás, silencio.
const ambF = [];
if (!process.env.SOLO_SUBS) cortes.forEach((c, k) => {
  const len = (c.b - c.a).toFixed(3);
  const f = path.join(dir, 'tmp', `amb_${k}.wav`);
  if (!c.habla) ff(['-i', path.join(dir, 'clips', `${c.id}.mp4`), '-vn', '-af', `aresample=44100,apad,atrim=0:${len}`, '-ac', '1', f]);
  else ff(['-f', 'lavfi', '-t', len, '-i', 'anullsrc=r=44100:cl=mono', f]);
  ambF.push(f);
});
fs.writeFileSync(path.join(dir, 'tmp', 'amb.txt'), ambF.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
if (!process.env.SOLO_SUBS) ff(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'tmp', 'amb.txt'), '-c', 'pcm_s16le', path.join(dir, 'tmp', 'ambiente.wav')]);

// 2) Video: cada toma dura exactamente su tramo de voz.
const ins = [], fc = [];
if (!process.env.SOLO_SUBS) cortes.forEach((c, k) => {
  const clip = path.join(dir, 'clips', `${c.id}.mp4`);
  const len = c.b - c.a;
  ins.push('-i', clip);
  fc.push(`[${k}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,tpad=stop_mode=clone:stop_duration=1,trim=duration=${len.toFixed(3)},setpts=PTS-STARTPTS[v${k}]`);
});
fc.push(`${cortes.map((_, k) => `[v${k}]`).join('')}concat=n=${cortes.length}:v=1:a=0[cat]`);
const F = 'C\\:/Windows/Fonts/arialbd.ttf';
const txt = (nombre, s) => { const f = path.join(dir, 'tmp', nombre); fs.writeFileSync(f, s); return f.replace(/\\/g, '/').replace(':', '\\:'); };
const tFrasco = cortes.find((c) => c.id === 'T24').a;
fc.push(`[cat]drawtext=fontfile='${F}':textfile='${txt('legal.txt', 'Suplemento dietario. No es un medicamento. Registro INVIMA RSA-2528-2026.')}':fontsize=26:fontcolor=white@0.85:shadowcolor=black@0.6:shadowx=2:shadowy=2:x=(w-text_w)/2:y=1840:enable='between(t,${tFrasco.toFixed(2)},${TOTAL.toFixed(2)})'[vf]`);
const nV = cortes.length;
ins.push('-i', VOZ, '-stream_loop', '-1', '-i', MUSICA, '-i', path.join(dir, 'tmp', 'ambiente.wav'));
const af = `[${nV}:a]aresample=44100,apad,atrim=0:${TOTAL.toFixed(3)},loudnorm=I=-15:TP=-2:LRA=11[voz];[${nV + 1}:a]aresample=44100,atrim=0:${TOTAL.toFixed(3)},volume=0.09,afade=t=out:st=${(TOTAL - 1.5).toFixed(2)}:d=1.5[mu];[${nV + 2}:a]aresample=44100,apad,atrim=0:${TOTAL.toFixed(3)},volume=0.55[amb];[voz][mu][amb]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[a]`;
if (!process.env.SOLO_SUBS) ff([...ins, '-filter_complex', fc.join(';') + ';' + af, '-map', '[vf]', '-map', '[a]', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', TOTAL.toFixed(3), path.join(dir, 'salida', 'limpio.mp4')]);

// 3) Subtítulos como la referencia: frases cortas (hasta 3 palabras, corta en puntuación) a media-baja altura,
//    todas visibles en blanco y la palabra que suena con caja naranja.
const trozos = [];
let cur = [];
pal.forEach((w, k) => { cur.push(k); if (/[.,;:!?]$/.test(w) || cur.length >= 3 || k === pal.length - 1) { trozos.push(cur); cur = []; } });
const T = (s) => { const h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), se = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(mi).padStart(2, '0')}:${se}`; };
const ev = [];
trozos.forEach((tr, q) => {
  const fin = q + 1 < trozos.length ? Math.min(tw[trozos[q + 1][0]].a - 0.06, tw[tr[tr.length - 1]].z + 0.5) : tw[tr[tr.length - 1]].z + 0.6;
  tr.forEach((k, i) => {
    const t0 = i === 0 ? tw[k].a - 0.05 : tw[k].a, t1 = i + 1 < tr.length ? tw[tr[i + 1]].a : fin;
    if (t1 <= t0) return;
    const linea = tr.map((kk, ii) => {
      const w = pal[kk].replace(/[{}]/g, '');
      return ii === i ? `{\\3c&H0A7AFF&\\bord12\\shad0}${w}{\\3c&H000000&\\bord4\\shad3}` : w;
    }).join(' ');
    ev.push(`Dialogue: 0,${T(t0)},${T(t1)},${t0 >= tFrasco - 0.1 ? "Bajo" : "Sub"},,0,0,0,,${linea}`);
  });
});
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Sub,Arial,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,4,3,2,90,90,640,1\nStyle: Bajo,Arial,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,4,3,2,90,90,170,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${ev.join('\n')}\n`;
fs.writeFileSync(path.join(dir, 'salida', 'subs.ass'), ass);
ff(['-i', 'limpio.mp4', '-vf', 'ass=subs.ass', '-c:v', 'libx264', '-crf', '20', '-maxrate', '4.5M', '-bufsize', '9M', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'final.mp4'], path.join(dir, 'salida'));

// 4) Hoja de revisión: un cuadro por toma, a la mitad.
const mitad = cortes.flatMap((c) => ['-ss', ((c.a + c.b) / 2).toFixed(2), '-i', 'final.mp4']);
ff([...mitad, '-filter_complex', cortes.map((_, k) => `[${k}:v]scale=216:384,setsar=1[h${k}]`).join(';') + ';' + cortes.map((_, k) => `[h${k}]`).join('') + `xstack=inputs=${cortes.length}:layout=` + cortes.map((_, k) => `${(k % 10) * 216}_${Math.floor(k / 10) * 384}`).join('|') + ':fill=black', '-frames:v', '1', 'hoja_final.jpg'], path.join(dir, 'salida'));

// Carpeta del día en VARIACIÓN CREATIVA (Drive): <MM - MES>/<PRODUCTO> - <fecha> - <N> VARIACIONES
const dest = carpetaVariacion('VIL COGNY');
const nombre = 'VIL COGNY 13 - El cine.mp4';
fs.copyFileSync(path.join(dir, 'salida', 'final.mp4'), path.join(dest, nombre));
fs.mkdirSync(path.join(dest, 'para celular'), { recursive: true });
ff(['-i', path.join(dest, nombre), '-vf', 'scale=720:1280', '-c:v', 'libx264', '-crf', '26', '-preset', 'medium', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', path.join(dest, 'para celular', nombre)]);
const final = path.join(renombrarConConteo(dest), nombre);
console.log(`✔ ${TOTAL.toFixed(1)} s → ${final}`);
