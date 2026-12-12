# Scripts

- `flow/`: preparación de pedidos a Google Flow y scripts de Playwright (enviar tomas, bajar clips, varias pestañas a la vez). `RECETA_FLOW.md` explica el paso a paso.
- `armado/`: sincronía de labios (`p45_sincro_labios.mjs`), transcripción de clips (`*_stt.mjs`) y montaje final (subtítulos, música, sonido ambiente, línea legal, copia para celular).
- `../src/`: cliente de Kie (`kie.js`), lectura del `.env` (`env.js`) y subtítulos (`subtitulos.js`).

Rutas: los scripts no tienen rutas fijas. Leen `CARPETA_TRABAJO` (donde están los guiones, voces y clips)
y `CARPETA_SALIDAS` (donde queda el video final) del `.env` de cada persona. Si `CARPETA_SALIDAS` está vacía, se busca
Google Drive y se usa `DESARROLLOS <año>/VARIACIÓN CREATIVA` (con carpetas por mes y por producto, ver `src/variaciones.js`); `CARPETA_TRABAJO` vacía usa la carpeta del proyecto.
La clave de Kie nunca va en los scripts: se lee de `KIE_API_KEY` en el `.env`.
