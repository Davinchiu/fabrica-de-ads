# Scripts

- `flow/`: preparación de pedidos a Google Flow y scripts de Playwright (enviar tomas, bajar clips, varias pestañas a la vez). `RECETA_FLOW.md` explica el paso a paso.
- `armado/`: sincronía de labios (`p45_sincro_labios.mjs`), transcripción de clips (`*_stt.mjs`) y montaje final (subtítulos, música, sonido ambiente, línea legal, copia para celular).
- `../src/`: cliente de Kie (`kie.js`), lectura del `.env` (`env.js`) y subtítulos (`subtitulos.js`).

Importante: varios scripts de armado traen rutas fijas del computador donde se crearon
(`C:/Users/LENOVO/PROYECTOS COWORK/...` y `Downloads/...`). Antes de usarlos en otro computador,
cambia esas rutas por las tuyas o por las del `.env` (`CARPETA_SALIDAS`).
La clave de Kie nunca va en los scripts: se lee de `KIE_API_KEY` en el `.env`.
