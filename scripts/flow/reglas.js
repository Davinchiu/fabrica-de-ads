// Reglas de ritmo y animación del canal, compartidas por producir.js y armar.js.
//
// Regla vigente (desde 2026-11-24, la más barata):
//   · Cada escena dura 8 s fijos (storyboard.duracion_escena, por defecto 8).
//   · Solo se anima el primer minuto (storyboard.animar_segundos, por defecto 60): las escenas que empiezan antes del
//     segundo 60 llevan un clip de Veo de 8 s (8 clips ≈ US$1,20). El resto son imágenes con movimiento de cámara.
//   · La narración de cada escena se escribe para ~7 s de voz (máx. 7,4 s): ~110 caracteres en español con Charon,
//     ~90 en inglés documental. Si una voz no cabe, la escena se alarga lo justo y armar.js lo avisa.
//
// Videos hechos con la regla anterior (escenas de 6–10 s según la voz, animadas marcadas a mano con tipo "A"):
// ponen en el storyboard  "duracion_escena": "voz"  y  "animar_segundos": "tipo".
// "animar_segundos": "todo" anima todas las escenas (pensado para Google Flow: ver scripts/flow.js).
export function reglas(SB) {
  const dur = SB.duracion_escena ?? 8;
  const animar = SB.animar_segundos ?? 60;
  let animadas;
  if (SB.metodo === 'titere') {
    animadas = new Set(SB.veo || []); // con títeres, Veo solo en los momentos que se pidan
  } else if (animar === 'todo') {
    animadas = new Set(SB.escenas.map((e) => e.n)); // todo animado (p. ej. con Google Flow, donde el clip no cuesta por API)
  } else if (animar === 'tipo') {
    animadas = new Set(SB.escenas.filter((e) => e.tipo === 'A').map((e) => e.n));
  } else {
    const paso = typeof dur === 'number' ? dur : 8;
    const cuantas = Math.ceil(animar / paso); // escenas que empiezan antes del segundo `animar`
    animadas = new Set(SB.escenas.slice(0, cuantas).map((e) => e.n));
  }
  return { dur, fija: typeof dur === 'number', animadas };
}

// Duración de una escena según su voz (la misma cuenta en armar.js y titere.js).
export const VOZ_DESDE = 0.1, AIRE = 0.25;
export function duracionEscena(R, dv, pausa = 0.3) {
  if (R.fija) return Math.max(R.dur, dv + VOZ_DESDE + AIRE);
  return Math.min(Math.max(6, dv + VOZ_DESDE + pausa), Math.max(10, dv + VOZ_DESDE + pausa));
}
