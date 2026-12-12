// "El cine": transcribe la voz de cada clip de Veo (veo/stt_T#.json + veo/offsets.json) para p45_sincro_labios.
// Los cortes de la voz (voz/cortes.json) los arma cogny_cine_voz.mjs; aquí NO se tocan.
// Uso: node cogny_cine_stt.mjs T01 T02 ...
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { crearTarea, consultarTarea, subirArchivo } from '../../src/kie.js';

import { FABRICA } from '../../src/env.js';
const DIR = path.join(FABRICA, 'productos/vil-cogny/ugc/cine');
const J = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
fs.mkdirSync(path.join(DIR, 'veo'), { recursive: true });

async function stt(T) {
  const wav = path.join(DIR, 'veo', `${T}.wav`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(DIR, 'fuente', `${T}.mp4`), '-vn', '-ac', '1', '-ar', '16000', wav]);
  const url = await subirArchivo(wav);
  const t = await crearTarea('elevenlabs/speech-to-text', { audio_url: url, language_code: 'es', tag_audio_events: false, diarize: false });
  for (let i = 0; i < 60; i++) {
    await dormir(4000);
    const r = await consultarTarea(t);
    if (r.state === 'success') {
      const o = JSON.parse(r.resultJson).resultObject;
      fs.writeFileSync(path.join(DIR, 'veo', `stt_${T}.json`), JSON.stringify({ text: o.text, words: o.words.filter((w) => w.type === 'word').map(({ text, start, end }) => ({ text, start, end })) }));
      console.log(`✔ ${T} (${r.creditsConsumed}): ${o.text}`);
      return;
    }
    if (r.state === 'fail') { console.log('✘', T, r.failMsg); return; }
  }
  console.log('✘', T, 'tiempo agotado');
}

const tomas = process.argv.slice(2);
await Promise.all(tomas.map(stt));

// offsets.json: cada clip tiene su propio stt, desde 0, 8 s.
const g = J('guion.json');
const offs = {};
for (const t of g.tomas) if (fs.existsSync(path.join(DIR, 'veo', `stt_${t.id}.json`))) offs[t.id] = { stt: `stt_${t.id}.json`, offset: 0, dur: 8 };
fs.writeFileSync(path.join(DIR, 'veo', 'offsets.json'), JSON.stringify(offs, null, 1));

