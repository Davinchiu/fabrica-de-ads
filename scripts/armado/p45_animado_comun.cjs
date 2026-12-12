// Plan 45 Gomas Heightener — formato "Estilo Pixar" (x.4, x.5, x.6): narración (1 llamada a Kie, Gemini TTS) + 10 escenas
// en 3D animado de largometraje hechas en Flow (Nano Banana 2.1 → Veo 3.1 Lite, 0 puntos). Sin la palabra "Pixar" en prompts.
// Cada iteración define en p45_animado_defs.cjs: look/luz/paleta propios, personajes, voz, 10 escenas (desde = palabras del
// guion donde arranca la escena, img, anim, ref:true si sale el frasco) y banners del CTA.
// Uso: node p45_animado_comun.cjs <id|todos>   → escribe ugc/plan45/<id>/guion.json y prompts.txt
process.env.MARCA = 'heightener';
const fs = require('fs'), path = require('path');
const { BOTELLA_3D } = require('./kresi_av_comun.cjs');
const PLAN = require('../../productos/gomas-heightener/planeacion/plan45-2026-12-09.json');
const RAIZ = path.join(__dirname, '../../productos/gomas-heightener/ugc/plan45');
const dash = (id) => id.replace('.', '-');

const FRASCO = BOTELLA_3D.replace('rendered in the same 3D animated style', 'rendered in the same 3D animated style, faithful to the reference photo: WHITE lid (never blue)');
const INTEGRA = 'PRODUCT INTEGRATION: the jar is a physical object inside this 3D scene, rendered with the same materials, lighting, shading and depth of field as everything around it, never a pasted photo, never a sticker, never a cut-out, no white outline or halo. True size: a small jar about 10 cm tall that fits in one adult palm or in a child\'s two hands, in correct scale with the characters and props. Lit by exactly the same light as the scene (same direction, color temperature and softness): soft shading on the curved side away from the light, a subtle highlight on the white lid and the clear shrink band, faint reflections of the scene colors on the white plastic, a soft contact shadow where it rests. The label is printed on a cylinder: the logo, HEIGHTENER and the small texts curve around the jar and get narrower toward the edges, matte ink, never flat graphic text floating on top. If someone holds it, the fingers wrap naturally around it with slight pressure and overlap the edge of the label, and the hand casts a light shadow on it.';
const GOMITAS = 'glossy translucent red bear-shaped gummies (gummy bears, strawberry flavor; never hearts, never real strawberries)';

const estilo = (d, ref) => `Stylized 3D animated feature-film still, ${d.look}. Lighting: ${d.luz}. Color palette: ${d.paleta}. Appealing rounded shapes, believable materials, rich global illumination, cinematic lens and shallow depth of field. Vertical 9:16 full-frame composition. Show only the characters the scene describes, no extra people, creatures or animals. No text, no captions, no letters, no numbers, no watermark${ref ? ' (the only printed text allowed is the label of the HEIGHTENER jar)' : ', no bottles, jars or product packaging of any kind'}.`;
const ANIM = 'Smooth, natural, believable motion only (no rubbery or floaty movement, no sudden jumps), real-time speed, gentle camera move, natural blinks and breathing, correct hands with five fingers, never the middle finger extended, no rude or offensive hand gestures (if pointing, only the INDEX finger), solid physical contact, no object passes through any body, every human or humanoid character has exactly two arms and two hands, anatomically correct (animals keep their natural number of legs), every held object stays firmly gripped by a visible hand, nothing sticks to the body, every character keeps exactly the same face, hair, fur and clothes as the start frame, the HEIGHTENER jar keeps its exact shape, white lid and label, gummies stay red gummy bears, the lighting and colors stay the same, no morphing, no new characters appearing, no text, no subtitles, no dialogue, no voice, no music.';

// Números y siglas como se dicen (el texto en pantalla se queda exacto).
const DICE = [[/\b60\b/g, 'sesenta'], [/\bD3\b/g, 'D tres'], [/\bL-?arginina\b/gi, 'ele arginina'], [/\bL-?ornitina\b/gi, 'ele ornitina']];
const hablado = (t) => DICE.reduce((s, [r, v]) => s.replace(r, v), t).replace(/(^|[.!?¡]\s*)sesenta/g, (m) => m.replace('sesenta', 'Sesenta'));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ-]/g, '');

function armar(d) {
  const plan = PLAN.find((x) => x.id === d.id);
  if (!plan) throw new Error('no existe ' + d.id);
  const err = [];
  const palabras = plan.guion.split(/\s+/);
  const N = palabras.map(norm);
  let desde = -1;
  const esc = d.esc.map((e, k) => {
    const q = e.desde.split(/\s+/).map(norm);
    let i = N.findIndex((_, j) => j > desde && q.every((w, m) => N[j + m] === w));
    if (k === 0 && i !== 0) err.push(`escena 1 debe empezar en la primera palabra (${e.desde})`);
    if (i < 0) err.push(`escena ${k + 1}: no encuentro "${e.desde}" después de la palabra ${desde}`);
    desde = i;
    return { ...e, n: k + 1, palabra: i };
  });
  if (esc.length !== 10) err.push('deben ser 10 escenas');
  const todo = JSON.stringify(d);
  if (/pixar/i.test(todo)) err.push('menciona Pixar');
  if (/\bhearts?\b/i.test(todo.replace(/never hearts/gi, ''))) err.push('corazones');
  if (/blue (lid|cap)b/i.test(todo)) err.push('tapa azul');
  if (err.length) throw new Error(`p45 ${d.id}:\n- ` + err.join('\n- '));
  const sub = (s) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!d.pj[k]) throw new Error(`${d.id}: personaje {${k}} no definido`); return d.pj[k]; })
    .replace(/\{GOMITAS\}/g, GOMITAS);
  d.pj.GOMITAS = GOMITAS;
  const escenas = esc.map((e) => ({
    n: e.n, tipo: plan.escenas[e.n - 1].tipo, desde: e.desde, palabra: e.palabra, ref: !!e.ref, banner: e.banner || null,
    img: `${sub(e.img)} STYLE: ${estilo(d, e.ref)}${e.ref ? ` THE JAR: ${FRASCO}. ${INTEGRA}` : ''}`,
    anim: `Vertical 9:16 animated feature-film shot, 8 seconds, one continuous shot, starting exactly from the start frame. ${sub(e.anim)} ${ANIM}`,
  }));
  const g = { id: d.id, titulo: plan.titulo, guion: plan.guion, dice: hablado(plan.guion), voz: d.voz, escenas, desglose: plan.escenas };
  const DIR = path.join(RAIZ, dash(d.id));
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, 'guion.json'), JSON.stringify(g, null, 1));
  return `ok ${d.id} ${plan.titulo}: ${escenas.filter((e) => e.ref).length} con frasco; escenas en palabras ${escenas.map((e) => e.palabra).join(',')}`;
}

module.exports = { armar, hablado, RAIZ, dash, PLAN };
if (require.main === module) {
  const DEFS = require('./p45_animado_defs.cjs');
  const ids = process.argv[2] && process.argv[2] !== 'todos' ? process.argv.slice(2) : DEFS.map((d) => d.id);
  let mal = 0;
  for (const id of ids) { try { console.log(armar(DEFS.find((d) => d.id === id))); } catch (e) { mal++; console.error(e.message); } }
  if (mal) process.exit(1);
}
