// Monta el reel explicativo de VIL COGNY (cogny_reel.cjs) en 1080x1920:
//  voz/voz.wav + voz/stt.json (tiempos por palabra) + video/E01..E16.mp4 (Veo en Flow, mudos)
//  → subtítulos ARRIBA palabra a palabra con las palabras clave en caja azul (como la referencia), chulos del cierre,
//    banner final, aviso legal pequeño en el frasco, música suave → salida/final.mp4 y copia en Descargas.
// Uso: node cogny_reel_montar.mjs [--solo-tiempos]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { FABRICA } from '../../src/env.js';
import { carpetaVariacion, renombrarConConteo } from '../../src/variaciones.js';
const FAB = FABRICA;
const dir = path.join(FAB, 'productos/vil-cogny/ugc/reel-explicativo');
const g = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const MUSICA = path.join(FAB, 'productos/vil-cogny/ugc/ugc-01/musica.mp3');
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args, cwd = dir) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
for (const d of ['salida', 'tmp']) fs.mkdirSync(path.join(dir, d), { recursive: true });

// 1) Palabras del guion alineadas con la transcripción (Needleman-Wunsch).
const VOZ = path.join(dir, 'voz', 'voz.wav');
const DV = dur(VOZ);
const hablado = (w) => w.replace(/VIL/g, 'Bil').replace(/COGNY/g, 'Coñi').replace(/\bB12\b/g, 'B doce').replace(/INVIMA/g, 'Invima');
const pal = g.guion.split(/\s+/);
const sw = JSON.parse(fs.readFileSync(path.join(dir, 'voz', 'stt.json'), 'utf8')).words;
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
const tw = pal.map((w) => ({ w }));
for (let k = 0; k < n; k++) if (par[k] >= 0) { tw[k].a = sw[par[k]].start; tw[k].z = sw[par[k]].end; tw[k].ok = true; }
const ini = sw[0].start, finVoz = sw[sw.length - 1].end;
for (let k = 0; k < n; k++) if (!tw[k].ok) {
  let p = k - 1; while (p >= 0 && !tw[p].ok) p--; let q = k + 1; while (q < n && !tw[q].ok) q++;
  const t0 = p >= 0 ? tw[p].z : ini, t1 = q < n ? tw[q].a : finVoz, fr = (k - p) / (q - p);
  tw[k].a = t0 + (t1 - t0) * (fr - 1 / (q - p)) + 0.02; tw[k].z = t0 + (t1 - t0) * fr;
}
console.log(`alineado: ${par.filter((x) => x >= 0).length}/${n} palabras; sin pareja: ${pal.filter((_, k) => par[k] < 0).join(' ')}`);
const TOTAL = Math.min(DV, finVoz + 0.9);

// 2) Escenas: cada una desde su palabra "desde" hasta la siguiente.
const esc = g.escenas.map((e, k) => ({ ...e, t0: k === 0 ? 0 : tw[e.palabra].a - 0.08 }));
esc.forEach((e, k) => { e.t1 = k + 1 < esc.length ? esc[k + 1].t0 : TOTAL; e.len = e.t1 - e.t0; });
console.log(esc.map((e) => `E${e.n} ${e.t0.toFixed(1)}-${e.t1.toFixed(1)} (${e.len.toFixed(1)} s) «${e.desde}»`).join('\n'));
if (process.argv.includes('--solo-tiempos')) process.exit(0);

// 3) Video: clips recortados (se usan desde 0.15 s; si la escena es más larga que el clip, se ralentiza hasta 1.5x y se congela).
const ins = [], fc = [];
const cortes = fs.existsSync(path.join(dir, 'video', 'cortes.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'video', 'cortes.json'), 'utf8')) : {};
esc.forEach((e, k) => {
  const id = `E${String(e.n).padStart(2, '0')}`;
  const clip = path.join(dir, 'video', `${id}.mp4`);
  if (!fs.existsSync(clip)) throw new Error('falta ' + clip);
  const fin = cortes[id] ? Math.min(cortes[id], dur(clip) - 0.1) : dur(clip) - 0.1;
  const ini = cortes[id + "_ini"] ?? 0.15; // video/cortes.json: {"E05_ini": 3} = arrancar el clip en ese segundo
  const lento = Math.min(1.5, Math.max(1, e.len / (fin - ini)));
  ins.push('-i', clip);
  fc.push(`[${k}:v]trim=start=${ini}:end=${fin.toFixed(3)},setpts=(PTS-STARTPTS)*${lento.toFixed(4)},${cortes[id + "_crop"] ? `crop=iw*${cortes[id + "_crop"][2]}:ih*${cortes[id + "_crop"][3]}:iw*${cortes[id + "_crop"][0]}:ih*${cortes[id + "_crop"][1]},` : ""}scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,tpad=stop_mode=clone:stop_duration=${e.len.toFixed(3)},trim=duration=${e.len.toFixed(3)},setpts=PTS-STARTPTS[v${k}]`);
});
fc.push(`${esc.map((_, k) => `[v${k}]`).join('')}concat=n=${esc.length}:v=1:a=0[cat]`);
let ult = 'cat';
const F = 'C\\:/Windows/Fonts/arialbd.ttf', FS = 'C\\:/Windows/Fonts/seguisym.ttf';
const txt = (nombre, s) => { const f = path.join(dir, 'tmp', nombre); fs.writeFileSync(f, s); return f.replace(/\\/g, '/').replace(':', '\\:'); };
const cuando = (palabra) => { const k = pal.findIndex((w, i) => nz(w) === nz(palabra) && i >= esc[esc.length - 2].palabra); return tw[k].a; };
// Chulos (derecha, uno debajo del otro, aparecen con la palabra).
const eP = esc.find((e) => e.ref);
g.chulos.forEach(([w, t], j) => {
  const t0 = cuando(w), y = 560 + j * 120;
  fc.push(`[${ult}]drawbox=x=600:y=${y}:w=420:h=92:color=0x0F3D2E@0.92:t=fill:enable='between(t,${t0.toFixed(2)},${eP.t1.toFixed(2)})',drawtext=fontfile='${FS}':text='✔':fontsize=50:fontcolor=0x4ADE80:x=622:y=${y + 18}:enable='between(t,${t0.toFixed(2)},${eP.t1.toFixed(2)})',drawtext=fontfile='${F}':textfile='${txt(`chulo${j}.txt`, t)}':fontsize=40:fontcolor=white:x=690:y=${y + 26}:enable='between(t,${t0.toFixed(2)},${eP.t1.toFixed(2)})'[c${j}]`);
  ult = `c${j}`;
});
// Aviso legal pequeño mientras se ve el frasco.
fc.push(`[${ult}]drawtext=fontfile='${F}':textfile='${txt('legal.txt', 'Suplemento dietario. No es un medicamento. Registro INVIMA RSA-2528-2026.')}':fontsize=26:fontcolor=white@0.85:x=(w-text_w)/2:y=1840:enable='between(t,${eP.t0.toFixed(2)},${TOTAL.toFixed(2)})'[lg]`);
ult = 'lg';
// Banner final (última escena).
const eU = esc[esc.length - 1];
g.banner.forEach((ln, j) => {
  fc.push(`[${ult}]drawtext=fontfile='${F}':textfile='${txt(`banner${j}.txt`, ln)}':fontsize=56:fontcolor=white:box=1:boxcolor=0x6D4FD1@0.95:boxborderw=22:x=(w-text_w)/2:y=${1500 + j * 110}:enable='between(t,${(eU.t0 + 0.2).toFixed(2)},${TOTAL.toFixed(2)})'[b${j}]`);
  ult = `b${j}`;
});
const nV = esc.length;
ins.push('-i', VOZ, '-stream_loop', '-1', '-i', MUSICA);
const af = `[${nV}:a]aresample=44100,apad,atrim=0:${TOTAL.toFixed(3)},loudnorm=I=-15:TP=-2:LRA=11[voz];[${nV + 1}:a]aresample=44100,atrim=0:${TOTAL.toFixed(3)},volume=0.09,afade=t=out:st=${(TOTAL - 1.5).toFixed(2)}:d=1.5[mu];[voz][mu]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[a]`;
ff([...ins, '-filter_complex', fc.join(';') + ';' + af, '-map', `[${ult}]`, '-map', '[a]', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', TOTAL.toFixed(3), path.join(dir, 'salida', 'limpio.mp4')]);

// 4) Subtítulos arriba, palabra a palabra: trozos de hasta 6 palabras (corta en puntuación); la palabra que suena entra
//    y las siguientes están ocultas; las clave van en caja azul.
const CLAVE = new Set(g.clave.map(nz));
const trozos = [];
let cur = [];
pal.forEach((w, k) => { cur.push(k); if (/[.,;:!?]$/.test(w) || cur.length >= 6 || k === pal.length - 1) { trozos.push(cur); cur = []; } });
const T = (s) => { const h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), se = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(mi).padStart(2, '0')}:${se}`; };
const ev = [];
trozos.forEach((tr, q) => {
  const fin = q + 1 < trozos.length ? Math.min(tw[trozos[q + 1][0]].a, tw[tr[tr.length - 1]].z + 0.6) : TOTAL;
  tr.forEach((k, i) => {
    const t0 = i === 0 ? tw[k].a - 0.05 : tw[k].a, t1 = i + 1 < tr.length ? tw[tr[i + 1]].a : fin;
    if (t1 <= t0) return;
    const linea = tr.map((kk, ii) => {
      const w = pal[kk].replace(/[{}]/g, '');
      const vis = ii <= i ? '' : '\\alpha&HFF&';
      return CLAVE.has(nz(w)) ? `{\\3c&HEB6325&\\bord10${vis}}${w}{\\bord0\\3c&H000000&\\alpha&H00&}` : `{${vis || '\\alpha&H00&'}}${w}`;
    }).join(' ');
    ev.push(`Dialogue: 0,${T(t0)},${T(t1)},Top,,0,0,0,,${linea}`);
  });
});
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Top,Arial,72,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,0,3,8,110,110,250,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${ev.join('\n')}\n`;
fs.writeFileSync(path.join(dir, 'salida', 'subs.ass'), ass);
ff(['-i', 'limpio.mp4', '-vf', 'ass=subs.ass', '-c:v', 'libx264', '-crf', '20', '-maxrate', '4.5M', '-bufsize', '9M', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'final.mp4'], path.join(dir, 'salida'));
// Hoja de revisión (1 cuadro por escena, a la mitad).
const mitad = esc.flatMap((e) => ["-ss", ((e.t0 + e.t1) / 2).toFixed(2), "-i", "final.mp4"]);
ff([...mitad, "-filter_complex", esc.map((_, k) => `[${k}:v]scale=270:480,setsar=1[h${k}]`).join(";") + ";" + esc.map((_, k) => `[h${k}]`).join("") + `xstack=inputs=${esc.length}:layout=` + esc.map((_, k) => `${(k % 8) * 270}_${Math.floor(k / 8) * 480}`).join("|"), "-frames:v", "1", "hoja_final.jpg"], path.join(dir, "salida"));

// Carpeta del día en VARIACIÓN CREATIVA (Drive): <MM - MES>/<PRODUCTO> - <fecha> - <N> VARIACIONES
const dest = carpetaVariacion('VIL COGNY');
const nombre = `VIL COGNY 11 - ${g.titulo} (reel explicativo).mp4`;
fs.copyFileSync(path.join(dir, 'salida', 'final.mp4'), path.join(dest, nombre));
const final = path.join(renombrarConConteo(dest), nombre);
console.log(`✔ ${TOTAL.toFixed(1)} s → ${final}`);
