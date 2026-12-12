// Prompts de la fábrica que comparten producir.js (Kie) y flow.js (Google Flow), así los dos caminos piden lo mismo.

// Imagen de una escena (con la hoja del personaje como referencia cuando la hay).
export function promptImagen(e, PJ, conPersonaje) {
  const otros = (e.quien || []).map((k) => PJ.secundarios?.[k]).filter(Boolean);
  return [
    conPersonaje ? 'Use the protagonist from the reference sheet EXACTLY. Draw ONE new cinematic scene, never the sheet layout, no labels.' : '',
    `SCENE: ${e.prompt}`,
    conPersonaje ? `Protagonist: ${PJ.ancla_en}` : '',
    otros.length ? `Characters/places in this scene: ${otros.join('; ')}.` : '',
    `Style: ${PJ.estilo_en}`,
  ].filter(Boolean).join(' ');
}

// Clip directo desde texto con la hoja del personaje adjunta (Google Flow, modo "Ingredientes"): sin imagen previa.
// rasgos_en (personaje.json) resume lo que hay que respetar del personaje de la hoja.
export function promptIngredientes(e, PJ) {
  const otros = (e.quien || []).map((k) => PJ.secundarios?.[k]).filter(Boolean);
  const mov = String(e.mov || '').replace(/[.\s]+$/, '');
  return [
    PJ.rasgos_en ? `Use the character from the reference image EXACTLY (${PJ.rasgos_en}).` : '',
    `SCENE: ${e.prompt}`,
    otros.length ? `Characters: ${otros.join('; ')}.` : '',
    mov ? `MOTION: ${mov}.` : '',
    `STYLE: ${PJ.estilo_corto_en || PJ.estilo_en}`,
    'Smooth expressive motion. No speech, no dialogue, no lip-sync, no captions, no subtitles, no watermark, no text unless a word is quoted in the scene.',
  ].filter(Boolean).join(' ');
}

// Animación de una escena (imagen → clip de 8 s).
export function promptClip(e, PJ, conPersonaje) {
  const mov = String(e.mov || '').replace(/[.\s]+$/, '');
  if (PJ.animacion_en) return `${mov}. ${PJ.animacion_en}`;
  if (conPersonaje) return `${mov}. 2D cartoon animation, keep the exact same character design and the same background, smooth expressive cartoon motion, no text, no subtitles, no speech, no lip-sync.`;
  return `${mov}. Photorealistic cinematic documentary footage, natural realistic motion and physics, keep the same scene and lighting, no text, no subtitles, no people talking.`;
}
