# Receta Flow — Plan 45 "Estilo Pixar" (servidor MCP `playwright-flow`, NUNCA `playwright-flow-2`)

Proyecto Flow: "Heightener P45 animados" — <URL del proyecto de Flow>
Ajustes ya puestos: Imagen · 9:16 (Historias) · Nano Banana 2.1 · x1 · 0 puntos. Ingrediente subido: `producto.png`.

## Prompts
`node scripts/ugc-av/p45_animado_prompt.cjs <id> img [n,n]` (desde `fabrica-anuncios`) imprime los prompts exactos (`### E01 ref=false`).
Copia el texto TAL CUAL en el cuadro. `ref=true` = la escena lleva el frasco y debe ir con el ingrediente `producto.png` adjunto.

## Pedir una imagen
- `browser_type` target `internal:role=textbox[name="¿Qué quieres crear?"i]`, text = prompt, submit:true.
- Ritmo: 3 pedidos seguidos, luego `browser_wait_for` time 10, otros 3… Nunca más rápido.
- Si sale "actividad inusual": pausa de 2 minutos (`browser_wait_for` time 30 cuatro veces) y luego continúa de a uno. 3 alertas seguidas = parar y avisar. (Ajuste del dueño 2026-12-09.)
- Nunca comprar puntos, ni "Actualizar", ni aceptar términos, ni `browser_run_code_unsafe`. `browser_evaluate` solo para leer.
- Antes de enviar, si dudas del modelo/proporción, captura: debe decir Nano Banana 2.1, 9:16, x1, 0 puntos.

## Con frasco (ref=true)
Haz juntas las escenas ref=true de un grupo: botón `internal:role=button[name="Añadir ingredientes a ventana para peticiones"i]` → en "Buscar recursos" escribe `producto` → clic en la opción `producto.png` (role=option si existe) → botón "Añadir a petición". Captura para confirmar el chip del frasco junto al cuadro. Luego escribe el prompt y envía. Comprueba con una captura si el chip sigue después de enviar; cuando pases a escenas sin frasco QUITA el chip (la x del chip) y confirma con captura.

## Saber qué recuadro es qué escena
Flow pone a cada imagen un título corto automático en inglés (ej. "Character looking sadly at bridge") y la grilla se ordena por cuándo TERMINÓ, no por cuándo se pidió. Tras cada tanda de 3, espera ~25-40 s y lee los títulos:
`browser_evaluate` → `() => [...document.querySelectorAll('[role=group]')].map(g => g.getAttribute('aria-label'))`
Asigna cada título nuevo a su escena por contenido. Si dudas, descárgala y mírala con Read.

## Descargar (1K)
1. `browser_hover` target `internal:role=group[name="<título exacto>"]`
2. `browser_click` target `internal:role=group[name="<título exacto>"] >> internal:role=button[name="Más opciones"i]`
3. `browser_click` target `internal:role=menuitem[name="Descargar"i]`
4. `browser_click` target `internal:role=menuitem[name="1K Tamaño original"i]`
El archivo cae en `C:/Users/LENOVO/Downloads/flow-playwright/` con `_` cambiado por `-`. Muévelo con Bash a
`fabrica-anuncios/productos/gomas-heightener/ugc/plan45/<id con guion>/img/E##.jpg` (ej. `1-4/img/E02.jpg`).
Si dos recuadros tienen el mismo título, usa `>> nth=0` / `nth=1` y verifica la imagen con Read.

## Revisar cada imagen (Read) — rehacer si falla
- 9:16 vertical, 3D animado de largometraje, sin texto ni letras inventadas (solo la etiqueta del frasco).
- Frasco (ref=true): blanco, TAPA BLANCA con banda "ORIGINAL USA", etiqueta Pure Health MAX HEIGHTENER GUMMIES legible, tamaño real, misma luz que la escena (no pegado, sin halo). Tapa azul o etiqueta inventada = rehacer.
- Gomitas: ositos rojos, nunca corazones ni fresas.
- Lo que pide la escena se entiende. Manos correctas.
Rehacer = volver a pedir el mismo prompt (máx. 2 veces); deja la mejor.

Al terminar borra de `Downloads/flow-playwright` los `page-*` y `console-*` viejos que hayas creado.

# ANIMAR (después del visto bueno del usuario)
Prompts: `node scripts/ugc-av/p45_animado_prompt.cjs <id> anim [n,n]`. El fotograma de inicio de cada escena es la imagen
cuyo título de Flow está en `ugc/plan45/<id>/titulos_flow.json`.
1. Ajustes (botón "Activador de ajustes"): pestaña **Video**, modo **Fotogramas**, proporción **9:16**, modelo
   **Veo 3.1 - Lite [Lower Priority]**, **x1**. Debe decir **0 puntos**. Si no dice 0 puntos, NO envíes: avisa.
2. Clic en el cuadro de texto `internal:role=textbox[name="¿Qué quieres crear?"i]`.
3. Clic en `internal:role=button[name="Inicio"s] >> nth=-1` (el botón "Inicio" del fotograma, no la casita) → espera 1 s.
4. En "Buscar recursos" escribe parte del título → clic en la opción con el título exacto (role=option) → mira la vista
   previa: debe ser la imagen de esa escena → botón "Añadir a petición" si aparece.
5. Captura: el chip de fotograma de inicio debe mostrar la imagen correcta. Si no, quítalo y repite.
6. `browser_type` del prompt de animación con submit:true.
7. Ritmo 3 + 10 s. Alerta de "actividad inusual": pausa de 2 minutos y continúa de a uno; 3 seguidas = parar y avisar.
8. Descarga: hover en el recuadro del video → "Más opciones" → "Descargar" → "720p Tamaño original" → mover a
   `ugc/plan45/<id>/video/E##.mp4`. Para saber qué video es qué escena: el título automático y, si dudas,
   "Reutilizar petición" muestra el prompt, o mira un fotograma con `ffmpeg -ss 1 -i x.mp4 -frames:v 1 f.jpg` + Read.
9. Revisa cada clip (fotograma a 1 s y a 6 s con ffmpeg + Read): que no se deforme el personaje, que el frasco siga
   igual y legible, sin texto añadido. Rehacer como máximo 2 veces.

## Aprendido al animar (2026-12-09)
- Si la búsqueda del fotograma de inicio da varias opciones (buscar "E1" también encuentra "E10", o títulos repetidos),
  aparece un selector: elige la correcta y pulsa SIEMPRE "Añadir a petición"; si no, el clip sale SIN fotograma de inicio.
  Confírmalo con captura antes de enviar.
- Las descargas tardan ~20 s y solo terminan cuando hay otra acción en el navegador: tras pulsar la descarga haz
  `browser_wait_for` time 20 y mueve el archivo POR SU NOMBRE (el que reporta la descarga), nunca "el último archivo".
- Trabaja solo en el proyecto "Heightener P45 animados" (los proyectos de bloques 1-4 de KRESI son de otra sesión).
- Descarga que falla en silencio (consola `net::ERR_CONNECTION_CLOSED`): si no aparece el evento "Downloaded file", repite el menú.
- Clip con "No se ha podido cargar el vídeo" en la grilla (sin "Más opciones"): clic en la miniatura → vista `/edit/<id>` →
  botón "Descargar contenido multimedia" → "720p Tamaño original". No escribas nada en el cuadro de esa vista.
- Títulos truncados llevan "…" en el nombre del grupo: usa el título exacto con "…".
- Tras poner el fotograma, el botón "Inicio" cambia de nombre: confirma el chip con captura de página completa.
- Haz los pasos dependientes de uno en uno (no lances acción + captura en paralelo).
- Veo Lite tarda 1–2 min por clip: puedes enviar las 10 seguidas (pausa de 10 s cada 3) y luego descargar.
- Si una escena con personaje quieto lo hace caminar o salirse del cuadro, al rehacer añade al final del prompt:
  "The character stays in place and never walks out of frame." (solo en esa escena).
- Títulos repetidos: hacer clic en la opción la añade directo y puede ser la equivocada. Verifica SIEMPRE el chip
  AMPLIADO (zoom de la captura) contra `img/E##.jpg` antes de enviar.
- Si "actividad inusual" persiste tras la pausa de 2 min: otra pausa de ~3 min y recarga la página del proyecto; luego
  envía de a uno con ~15 s de separación.
- Defecto solo al final del clip: no rehagas; anota el segundo en `video/cortes.json` ({"E05": 3.5}); el montaje corta ahí.
- Veo Lite tiende a borrar uno de varios personajes pequeños (duendes, células) a mitad del clip: revisa que sigan todos.
- Las capturas de la herramienta solo se guardan en Downloads/flow-playwright o en PROYECTOS COWORK (no en el scratchpad).
- Al rehacer se puede añadir al final del prompt UNA frase que corrija el defecto visto (frasco opaco con etiqueta
  igual, objeto que no cobra vida, personaje que no se mueve de sitio, cámara fija para el logo pequeño). Anotarlo.

## Aprendido en bloques 4 y 5
- "Contenido de terceros": Flow lo dio con cachorro de león + jirafa + cebras + "roar" (parecido a película conocida). Se resolvió quitando el nombre propio y "roar" de la frase de acción.
- Títulos repetidos en el selector: la lista "Recientes" cambia de orden; no hacer clic en nth. Moverse con ArrowDown (la vista previa cambia sin añadir) y luego "Añadir a petición"; verificar el chip ampliado.
- La captura de un solo elemento puede salir vacía (157 bytes): capturar la página completa y recortar con ffmpeg.
- "No se ha podido generar el audio" → "Reintentar" sin tocar el audio; sale bien.
- Veo Lite deforma robots al "mirar hacia arriba" (la cabeza se abre como tapa) y encoge brazos largos; cortar antes.
- Si un video pasa de 30 MB, el montaje ya usa maxrate 4.5M.
