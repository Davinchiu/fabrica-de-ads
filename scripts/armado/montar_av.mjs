// Monta un UGC "avatar habla a cámara" (Veo con voz nativa): video/T#.mp4 + cubrir (planos de apoyo de la carpeta base
// encima del entrenador mientras su voz sigue) + música suave opcional + subtítulos caja.
// Uso: node montar_av.mjs <carpeta> '<json {T#:[ini,fin]} de habla.py>' [--sin-musica]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { FABRICA, SALIDAS } from '../../src/env.js';
const FAB = FABRICA;
const { assDesdeSegmentos } = await import(pathToFileURL(path.join(FAB, 'src/subtitulos.js')).href);
const dir = path.resolve(process.argv[2]);
const habla = JSON.parse(process.argv[3]);
const conMusica = !process.argv.includes('--sin-musica');
const g = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const base = path.join(dir, '..', g.base);
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args, cwd = dir) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
fs.mkdirSync(path.join(dir, 'salida'), { recursive: true });
fs.mkdirSync(path.join(dir, 'tmp'), { recursive: true });

// 0) Tomas científicas compartidas (biblioteca del guion) copiadas a video/ si faltan.
for (const [k, src] of Object.entries(g.biblioteca || {})) {
  const dst = path.join(base, 'video', k + '.mp4');
  if (!fs.existsSync(dst)) { if (!fs.existsSync(src)) throw new Error('falta la toma científica ' + k + ': ' + src); fs.copyFileSync(src, dst); }
}

// 1) Cada toma recortada desde un poco antes de la voz hasta justo cuando termina de hablar (sin cola quieta; regla del dueño 2026-12-07) y con sus planos de apoyo encima.
let t = 0;
const segs = [], piezas = [], cortes = {};
for (const tm of g.tomas) {
  const src = path.join(dir, 'video', tm.id + '.mp4');
  const D = dur(src);
  const [ini, fin] = habla[tm.id];
  const a = Math.max(0, ini - 0.1), z = Math.min(D, fin + 0.08);
  cortes[tm.id] = [a, z];
  // cubrir_plan (guiones kresi-av): las tomas de apoyo se reparten parejo sobre TODA la toma, así el tramo científico va seguido
  if (!tm.cubrir && tm.cubrir_plan?.length) {
    const paso = (z - a) / tm.cubrir_plan.length;
    tm.cubrir = tm.cubrir_plan.map((clip, k) => ({ clip, desde: a + k * paso, hasta: a + (k + 1) * paso + (k === tm.cubrir_plan.length - 1 ? 0.05 : 0) }));
  }
  const ins = ['-ss', String(a), '-to', String(z), '-i', src];
  let fc = `[0:v]setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[b0]`;
  let ult = 'b0';
  (tm.cubrir || []).forEach((c, k) => {
    const d0 = Math.max(0, c.desde - a), d1 = Math.min(z - a, c.hasta - a);
    if (d1 - d0 < 0.3) return;
    ins.push('-i', path.join(base, 'video', c.clip + '.mp4'));
    fc += `;[${k + 1}:v]trim=0:${(d1 - d0).toFixed(3)},setpts=PTS-STARTPTS+${d0.toFixed(3)}/TB,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[c${k}]` +
      `;[${ult}][c${k}]overlay=eof_action=pass:enable='between(t,${d0.toFixed(3)},${d1.toFixed(3)})'[b${k + 1}]`;
    ult = `b${k + 1}`;
  });
  const out = path.join(dir, 'tmp', tm.id + '.mp4');
  ff([...ins, '-filter_complex', fc, '-map', `[${ult}]`, '-map', '0:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium',
    '-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2', out.replace(/\.mp4$/, '.mov')]);
  piezas.push(out.replace(/\.mp4$/, '.mov'));
  segs.push({ inicio: t + Math.max(0, ini - a), dur: Math.min(fin - ini + 0.2, z - a), texto: tm.texto });
  t += z - a;
}

// 2) Unir, música suave por debajo, −14 LUFS.
const lista = path.join(dir, 'tmp', 'lista.txt');
fs.writeFileSync(lista, piezas.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
const musica = path.join(base, 'musica.mp3');
const args = ['-f', 'concat', '-safe', '0', '-i', lista];
let af = '[0:a]loudnorm=I=-15:TP=-2:LRA=11[voz]';
if (conMusica && fs.existsSync(musica)) {
  args.push('-stream_loop', '-1', '-i', musica);
  af += `;[1:a]atrim=0:${t.toFixed(2)},volume=0.10,afade=t=out:st=${(t - 1.5).toFixed(2)}:d=1.5[m];[voz][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
} else af = af.replace('[voz]', '[a]');
ff([...args, '-filter_complex', af, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium',
  '-c:a', 'aac', '-b:a', '192k', '-t', t.toFixed(2), path.join(dir, 'salida', 'limpio.mp4')]);
fs.writeFileSync(path.join(dir, 'salida', 'subs.ass'), assDesdeSegmentos(segs, { estilo: g.subtitulos?.estilo || 'caja' }));
ff(['-i', 'limpio.mp4', '-vf', 'ass=subs.ass', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-c:a', 'copy', 'final.mp4'], path.join(dir, 'salida'));

// 3) Para CapCut: voz/T#.wav y clips/T#.mp4 ya recortados (con los planos de apoyo puestos).
fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
fs.mkdirSync(path.join(dir, 'voz'), { recursive: true });
for (const tm of g.tomas) {
  const m = path.join(dir, 'tmp', tm.id + '.mov');
  ff(['-i', m, '-vn', '-ac', '2', '-ar', '44100', path.join(dir, 'voz', tm.id + '.wav')]);
  ff(['-i', m, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', path.join(dir, 'clips', tm.id + '.mp4')]);
}
fs.writeFileSync(path.join(dir, 'salida', 'cortes.json'), JSON.stringify({ cortes, segs }, null, 1));
console.log(`✔ ${t.toFixed(1)} s → salida/final.mp4 y salida/limpio.mp4; clips/T#.mp4 y voz/T#.wav para CapCut`);
