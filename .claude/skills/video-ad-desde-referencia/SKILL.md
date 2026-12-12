---
name: video-ad-desde-referencia
description: Produce un video publicitario vertical con IA a partir de un video de referencia o un guion, usando Google Flow (con Playwright), voces de Kie y armado con ffmpeg. Usar cuando digan "adapta este video", "hazlo igualito a este", "haz un video para <producto>", "crea el reel" o pasen un video de referencia.
---

# Video ad desde referencia

Antes de empezar: `git pull`, leer `CLAUDE.md` y `productos/<producto>/PRODUCTO.md`.

## 1. Guion
- Transcribir la referencia y dividirla en tomas con sus tiempos.
- Copiar todo igual; cambiar solo las líneas donde se habla del producto.
- Mostrar el guion a la persona solo si hay frases de riesgo para Meta; si ya decidió antes, no volver a preguntar.

## 2. Voces
- Generar con Kie (máx. 2 personajes por llamada; dividir y unir).
- Guardar una pista por personaje y una pista final con los tiempos.

## 3. Personajes y escenas en Flow
- Si hay personajes recurrentes: hojas de personaje primero.
- Generar escenas S01… con las hojas como referencia (`scripts/flow/`).
- Revisar cada escena contra la lista de rechazo de `CLAUDE.md`.

## 4. Animación
- Animar cada toma T01… (Veo Lite).
- "Actividad inusual": pausar 2 minutos y seguir.
- Tomas sin audio o bloqueadas: ver reglas en `CLAUDE.md`.

## 5. Sincronización y armado (`scripts/armado/`)
- Lip-sync (desfase máx. 0.02 s).
- Subtítulos palabra por palabra, cajas azules en palabras clave, chips de cierre, música suave, ambiente, línea legal, banner de cierre del producto.
- Exportar 9:16 y copia "para celular".

## 6. Revisión y entrega
- Ver el video completo de corrido.
- Entregar con un resumen corto de qué tomas tuvieron arreglos.

## 7. Aprender
- Anotar en `CLAUDE.md` o `PRODUCTO.md` toda corrección nueva de la persona, commit y push.
