// Monta una iteración del plan45 (UGC con avatar a cámara) en 9:16:
//  video/T#.mp4 = tomas del avatar (voz nativa), video/A#.mp4 = tomas de apoyo de la escena #.
//  guion.json escenas[] con desde:[T#, fracción] → la escena dura hasta que empieza la siguiente;
//  escena con toma:true = se ve el avatar; si no, encima va A#.mp4 mientras la voz sigue.
//  escena.texto = banner del plan (se quema en la imagen). Subtítulos caja con el texto exacto del guion.
// Uso: node montar_plan45.mjs <carpeta> '<json {T#:[ini,fin]} de habla.py>' [--musica <mp3>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { FABRICA, SALIDAS } from '../../src/env.js';
const FAB = FABRICA;
const { assDesdeSegmentos } = await import(pathToFileURL(path.join(FAB, 'src/subtitulos.js')).href);
const dir = path.resolve(process.argv[2]);
const habla = JSON.parse(process.argv[3]);
const im = process.argv.indexOf('--musica');
const musica = im > 0 ? process.argv[im + 1] : null;
const g = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args, cwd = dir) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
for (const d of ['salida', 'tmp', 'clips_montaje', 'voz']) fs.mkdirSync(path.join(dir, d), { recursive: true });
const FUENTE = 'C\\:/Windows/Fonts/arialbd.ttf';

// 1) Cortes de cada toma: desde justo antes de la voz hasta que termina de hablar (+0,08 s).
const tomas = g.tomas.map((tm) => {
  const src = path.join(dir, 'video', tm.id + '.mp4');
  const [ini, fin] = habla[tm.id];
  const a = Math.max(0, ini - 0.1), z = Math.min(dur(src), fin + 0.08);
  return { ...tm, src, ini, fin, a, z, len: z - a };
});
let t0 = 0;
for (const tm of tomas) { tm.g0 = t0; t0 += tm.len; }
const total = t0;
const idx = Object.fromEntries(tomas.map((tm) => [tm.id, tm]));

// 2) Escenas en tiempo global.
const esc = g.escenas.map((e) => { const tm = idx[e.desde[0]]; return { ...e, g0: tm.g0 + e.desde[1] * tm.len }; });
esc.forEach((e, k) => { e.g1 = k + 1 < esc.length ? esc[k + 1].g0 : total; });

// 3) Cada toma con sus apoyos y banners encima (así CapCut recibe la escena ya armada).
const piezas = [], segs = [];
for (const tm of tomas) {
  const ins = ['-ss', tm.a.toFixed(3), '-to', tm.z.toFixed(3), '-i', tm.src];
  let fc = `[0:v]setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[b0]`;
  let ult = 'b0', n = 0;
  for (const e of esc) {
    const s0 = Math.max(e.g0, tm.g0), s1 = Math.min(e.g1, tm.g0 + tm.len);
    if (s1 - s0 < 0.05) continue;
    const d0 = s0 - tm.g0, d1 = s1 - tm.g0;
    if (!e.toma) {
      const clip = path.join(dir, 'video', 'A' + e.n + '.mp4');
      const D = dur(clip), largo = e.g1 - e.g0;
      const lento = Math.max(1, largo / (D - 0.1)); // si la escena es más larga que el clip, se ralentiza un poco en vez de congelar
      const off = (s0 - e.g0) / lento; // continuidad cuando la escena cruza de una toma a otra
      ins.push('-i', clip);
      n++;
      fc += `;[${n}:v]trim=${off.toFixed(3)}:${(D).toFixed(3)},setpts=(PTS-STARTPTS)*${lento.toFixed(4)}+${d0.toFixed(3)}/TB,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[c${n}]` +
        `;[${ult}][c${n}]overlay=eof_action=pass:enable='between(t,${d0.toFixed(3)},${d1.toFixed(3)})'[o${n}]`;
      ult = `o${n}`;
    }
    if (e.texto) {
      // Texto largo → dos renglones centrados (se parte antes de "+" o "•", o en el espacio más cercano a la mitad).
      let lineas = [e.texto];
      if (e.texto.length > 26) {
        const m = e.texto.search(/\s[+•]\s/);
        if (m > 0) lineas = [e.texto.slice(0, m).trim(), e.texto.slice(m).trim()];
        else { const sp = [...e.texto.matchAll(/ /g)].map((x) => x.index).sort((p, q) => Math.abs(p - e.texto.length / 2) - Math.abs(q - e.texto.length / 2))[0]; lineas = [e.texto.slice(0, sp), e.texto.slice(sp + 1)]; }
      }
      const yBase = e.n === 10 || /CTA|Oferta/i.test(e.tipo || '') ? 1500 : 300;
      lineas.forEach((ln, j) => {
        const tf = path.join(dir, 'tmp', `banner_${e.n}_${j}.txt`);
        fs.writeFileSync(tf, ln);
        fc += `;[${ult}]drawtext=fontfile='${FUENTE}':textfile='${tf.replace(/\\/g, '/').replace(':', '\\:')}':expansion=none:fontsize=58:fontcolor=white:box=1:boxcolor=${g.banner || "0x2563EB"}@0.94:boxborderw=24:x=(w-text_w)/2:y=${yBase + j * 106}:enable='between(t,${d0.toFixed(3)},${d1.toFixed(3)})'[t${e.n}_${j}]`;
        ult = `t${e.n}_${j}`;
      });
    }
  }
  const out = path.join(dir, 'tmp', tm.id + '.mov');
  ff([...ins, '-filter_complex', fc, '-map', `[${ult}]`, '-map', '0:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium',
    '-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2', '-t', tm.len.toFixed(3), out]);
  piezas.push(out);
  segs.push({ inicio: tm.g0 + (tm.ini - tm.a), dur: Math.min(tm.fin - tm.ini + 0.2, tm.len), texto: tm.texto });
}

// 4) Unir, música suave opcional, −14 LUFS, subtítulos.
const lista = path.join(dir, 'tmp', 'lista.txt');
fs.writeFileSync(lista, piezas.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
const args = ['-f', 'concat', '-safe', '0', '-i', lista];
let af = '[0:a]loudnorm=I=-15:TP=-2:LRA=11[a]';
if (musica && fs.existsSync(musica)) {
  args.push('-stream_loop', '-1', '-i', musica);
  af = `[0:a]loudnorm=I=-15:TP=-2:LRA=11[voz];[1:a]atrim=0:${total.toFixed(2)},volume=0.10,afade=t=out:st=${(total - 1.5).toFixed(2)}:d=1.5[m];[voz][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
}
ff([...args, '-filter_complex', af, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium',
  '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(2), path.join(dir, 'salida', 'limpio.mp4')]);
fs.writeFileSync(path.join(dir, 'salida', 'subs.ass'), assDesdeSegmentos(segs, { estilo: 'caja' }));
ff(['-i', 'limpio.mp4', '-vf', 'ass=subs.ass', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-c:a', 'copy', 'final.mp4'], path.join(dir, 'salida'));

// 5) Para CapCut: clips_montaje/T#.mp4 (escena armada) y voz/T#.wav.
for (const tm of tomas) {
  const m = path.join(dir, 'tmp', tm.id + '.mov');
  ff(['-i', m, '-vn', '-ac', '2', '-ar', '44100', path.join(dir, 'voz', tm.id + '.wav')]);
  ff(['-i', m, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', path.join(dir, 'clips_montaje', tm.id + '.mp4')]);
}
fs.writeFileSync(path.join(dir, 'salida', 'cortes.json'), JSON.stringify({ tomas: tomas.map(({ id, a, z, g0 }) => ({ id, a, z, g0 })), escenas: esc.map(({ n, g0, g1, toma, texto }) => ({ n, g0: +g0.toFixed(2), g1: +g1.toFixed(2), toma: !!toma, texto })), segs }, null, 1));
console.log(`✔ ${total.toFixed(1)} s → salida/final.mp4; clips_montaje/T#.mp4 y voz/T#.wav para CapCut`);
