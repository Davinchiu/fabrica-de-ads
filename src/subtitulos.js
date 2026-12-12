// Subtítulos ASS (1080×1920) por frases cortas de 2–4 palabras. Cada segmento trae su
// texto y su ventana; las frases se reparten según su largo en caracteres (la voz sale
// del texto, así que el orden es exacto aunque no haya transcripción).

const tiempo = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0');
  return `${h}:${String(m).padStart(2, '0')}:${x}`;
};

function trozos(texto, porTrozo = 3) {
  const palabras = texto.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const out = [];
  for (let j = 0; j < palabras.length;) {
    let n = Math.min(porTrozo, palabras.length - j);
    if (palabras.length - j - n === 1) n++; // no dejar una palabra sola al final
    out.push(palabras.slice(j, j + n).join(' '));
    j += n;
  }
  return out;
}

/**
 * segmentos: [{ inicio, dur, texto }] en segundos. Devuelve el contenido del .ass.
 * estilo: "karaoke" (por defecto: 2–4 palabras en mayúscula, blanco con contorno) o
 * "caja" (frase de hasta ~6 palabras, letra negra sobre caja blanca, estilo UGC de TikTok).
 */
export function assDesdeSegmentos(segmentos, { color = '#FFFFFF', tamano = 82, margenInferior = 520, estilo = 'karaoke' } = {}) {
  const caja = estilo === 'caja';
  const c = color.replace('#', '');
  const assColor = caja ? '&H00000000' : `&H00${c.slice(4, 6)}${c.slice(2, 4)}${c.slice(0, 2)}`;
  const estiloAss = caja
    // BorderStyle 3 = caja opaca del color de OutlineColour (blanco); Outline = margen interno.
    ? `Style: Sub,Arial,58,${assColor},${assColor},&H00FFFFFF,&H00FFFFFF,1,0,0,0,100,100,0,0,3,14,0,2,110,110,640,1`
    : `Style: Sub,Arial Black,${tamano},${assColor},${assColor},&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,7,2,2,80,80,${margenInferior},1`;
  const eventos = [];
  for (const s of segmentos) {
    if (!s.texto?.trim()) continue;
    const partes = trozos(s.texto, caja ? 6 : 3);
    const total = partes.reduce((a, x) => a + x.length, 0);
    let cursor = s.inicio + 0.1;
    const disponible = Math.max(0.5, s.dur - 0.15);
    for (const x of partes) {
      const d = (x.length / total) * disponible;
      const texto = (caja ? (/^\p{Lu}\p{Ll}/u.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x) : x.toUpperCase()).replace(/[{}]/g, '');
      eventos.push(`Dialogue: 0,${tiempo(cursor)},${tiempo(cursor + d)},Sub,,0,0,0,,${texto}`);
      cursor += d;
    }
  }
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${estiloAss}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${eventos.join('\n')}\n`;
}
