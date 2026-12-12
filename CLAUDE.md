# Fábrica de Ads

Agente compartido para producir videos publicitarios verticales (reels) con IA.
Lo usan varias personas, cada una desde su propio computador, con la app de escritorio de Claude.
Responde siempre en español.

## Cómo está organizado

- `CLAUDE.md` (este archivo): reglas comunes a todos los productos.
- `productos/<producto>/PRODUCTO.md`: lo propio de cada producto (nombre, frases, colores, cierre, frases a evitar).
- `.claude/skills/video-ad-desde-referencia/`: el proceso completo paso a paso.
- `scripts/flow/`: automatización de Google Flow con Playwright.
- `scripts/armado/`: armado final (subtítulos, música, unión de tomas, línea legal).
- `referencias/`: notas de los videos de referencia (no subir videos pesados).

## Lo que NUNCA se sube a GitHub

- El perfil del navegador de Playwright (sesión de Google, cookies).
- Claves de API (Kie u otras). Van en `.env`, que está en `.gitignore`.
- Videos, audios e imágenes generados. Viven en la carpeta local de cada persona.

## Configuración local de cada persona

Cada quien crea un `.env` en la raíz (copia de `.env.example`) con sus rutas y claves.
El perfil de Playwright se guarda en la ruta de `PLAYWRIGHT_PROFILE_DIR` y se inicia sesión en Google una sola vez.
Ideal: cada persona usa su propia cuenta de Google con créditos de Flow. Dos personas en la misma cuenta a la vez provocan "actividad inusual".

## Reglas de producción (aprendidas)

### Adaptación de referencias
- Cuando piden adaptar un video de referencia: copiarlo igual (estructura, guion, tomas, ritmo).
  Solo se cambian las partes donde se habla del producto, por el producto nuestro.
- Si el usuario decide dejar una frase como está, no volver a proponer cambiarla.

### Google Flow
- Aviso de "actividad inusual": pausar 2 minutos y seguir, sin preguntar.
- Si la persona pide esperar más tiempo (ej. 2 horas), respetar esa espera.
- Si la persona dice "para", detener todo envío a Flow hasta que diga que siga.
- Nombrar escenas S01, S02… y tomas animadas T01, T02… para evitar confusiones.
- Para personajes recurrentes: crear primero hojas de personaje y usarlas como referencia en cada escena.
- Animación con Veo Lite (0 puntos) salvo que se pida otra cosa.
- Si una toma sale bloqueada por "contenido de terceros", cambiar el texto en pantalla de esa toma y reenviar; la voz se mantiene.
- Si una toma sale sin audio, regenerarla o poner la voz del narrador encima.

### Revisión de tomas (rechazar y regenerar si aparece)
- Gesto de "OK" con la mano (prohibido).
- Manos contando con los dedos sin que lo pida el guion.
- Etiquetas o textos del producto que cambian entre tomas, o letreros/números extraños (taparlos o recortar).
- El producto deformado (mantener la forma real del frasco y del contenido).

### Voz
- Voz por Kie. La herramienta acepta máximo 2 personajes por llamada: dividir y luego unir.
- Sincronización de labios con desfase máximo de 0.02 s.

### Armado final
- Formato vertical 9:16, con copia aparte "para celular".
- Subtítulos palabra por palabra, palabras clave en cajas azules.
- Chips de cierre aparecen junto con la voz.
- Música suave de fondo; sonido ambiente en escenas sin voz.
- Línea legal pequeña al final.
- Revisar el video completo de corrido antes de entregar, no solo un cuadro por toma.

### Meta (anuncios)
- Nada de promesas de curar, tratar o hacer dejar adicciones.
- Cigarrillos: nunca encendidos ni cerca de niños; Meta igual puede rechazar anuncios que los muestren.

## Cómo sigue aprendiendo este agente

Al final de cada sesión, o cuando la persona corrija algo ("no hagas X", "siempre Y"):
1. Agregar la regla nueva en la sección que corresponda de este archivo (o en el `PRODUCTO.md` si es de un solo producto). Escribir la regla, no la anécdota.
2. Si cambió un paso del proceso, actualizar la skill.
3. Antes de empezar a trabajar: `git pull`. Después de actualizar reglas: commit con un mensaje claro (quién y qué se aprendió) y `git push`.
4. Si hay conflicto con lo que escribió otra persona, conservar ambas reglas y preguntar cuál vale.
