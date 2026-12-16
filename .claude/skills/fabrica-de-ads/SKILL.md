---
name: fabrica-de-ads
description: Fábrica de Ads de Homecoming. Produce videos publicitarios verticales con IA (Google Flow con Playwright, voces de Kie, armado con ffmpeg), los nombra con el ADN de nombres, los guarda en el Drive del equipo (VARIACIÓN CREATIVA) y saca los recursos de RECURSOS DE PRODUCTO; también instala y verifica todo lo que hace falta en un computador nuevo y saca el reporte de campañas de Meta. Úsala SIEMPRE que digan "instala la fábrica de ads", "revisa si tengo todo instalado", "configura la fábrica", "haz un anuncio / video / reel para un producto", "adapta este video", "hazlo igualito a este", "variaciones de un producto", "abre Flow", "nombra este video" o "pásame el reporte de campañas", aunque no digan "skill".
---

# Fábrica de Ads

Responde siempre en español, claro y sin tecnicismos: quien usa esto puede no ser programador.

Esta skill tiene tres modos. Elige por lo que pide la persona:

1. **Instalar / verificar** ("instala la fábrica de ads", "revisa si tengo todo", primera vez en un computador).
2. **Producir videos** (anuncio, reel, variaciones, adaptar referencia).
3. **Reporte de campañas** ("pásame el reporte de campañas").

Si es la primera vez en este computador (no existe la carpeta del proyecto), haz el modo 1 antes que cualquier otro.

---

## Modo 1. Instalar y verificar

Objetivo: que la persona termine con todo funcionando, guiándola paso a paso, y revisando tú cada cosa en vez de preguntarle.

### Paso 1. Dónde estás corriendo
- Mira si tienes una terminal (herramienta Bash o similar) en el computador de la persona.
  - Si NO tienes terminal (por ejemplo, chat de claude.ai sin computador conectado): explica que la producción de videos
    necesita la app de escritorio de Claude (Claude Code) en su computador, porque Flow se maneja con su navegador y su sesión
    de Google. Dale el enlace a `INSTALACION.md` (paso A) y termina ahí el modo 1. Sí puedes hacer el paso 2 (conectores).
  - Si estás en una sesión en la nube sin acceso a su computador: lo mismo; los conectores sí se pueden revisar.

### Paso 2. Revisar los conectores de Claude (esto lo revisas TÚ mirando tus herramientas)
Revisa qué herramientas tienes disponibles en esta conversación y reporta:

| Conector | Cómo saber si está | Para qué | Si falta |
|---|---|---|---|
| Google Drive | herramientas `*Google_Drive*` (search_files, create_file) | leer RECURSOS DE PRODUCTO y subir videos cuando no hay Drive para escritorio | claude.ai → Configuración → Conectores → Google Drive → Conectar, con la cuenta del Drive del equipo |
| Meta Ads | herramientas `*FACEBOOK*` (ads_get_ad_entities) | reporte de campañas | claude.ai → Configuración → Conectores → Meta Ads → Conectar, con una cuenta que vea las cuentas publicitarias |
| Navegador de Flow | herramientas `browser_navigate` del servidor `playwright-flow` | manejar Google Flow | sale solo al abrir el proyecto en la app de escritorio y aprobar el servidor (paso 5) |

Si tienes Google Drive, comprueba que ve la estructura del equipo: busca la carpeta `DESARROLLOS <año>` y dentro
`VARIACIÓN CREATIVA` y `RECURSOS DE PRODUCTO`. Si no las ve, la cuenta conectada no tiene acceso: hay que compartirle
`DESARROLLOS <año>` desde la cuenta de Diseño Homecoming.

### Paso 3. Revisar las herramientas del computador
1. Comprueba Node.js: `node --version`. Si no existe o es menor que 20.12, guía la instalación
   (Windows: `winget install OpenJS.NodeJS.LTS`; Mac: `brew install node`) y pide cerrar y abrir la app de Claude.
2. Corre el verificador incluido en esta skill:
   `node "<carpeta de esta skill>/scripts/verificar_instalacion.mjs" "<carpeta del proyecto>"`
   (carpeta del proyecto por defecto: `%USERPROFILE%\fabrica-de-ads` en Windows, `~/fabrica-de-ads` en Mac).
   Revisa: Node, Git, ffmpeg/ffprobe, Python, npx, Google Chrome, Google Drive para escritorio y las carpetas del equipo,
   el proyecto, GitHub, el `.env`, la clave de Kie (comprueba que sea válida y tenga saldo, sin mostrarla),
   los navegadores de Flow y la sesión de Google.
3. Muestra el resultado a la persona como lista con ✅ / ❌ / ⚠️ y arregla lo que falte **de a una cosa**, en este orden.
   Las instalaciones con `winget`/`brew` puedes correrlas tú si la persona aprueba; después de instalar ffmpeg, Git o Python
   puede hacer falta cerrar y abrir la app para que se vean.

### Paso 4. Traer el proyecto
- Si la persona tiene acceso al repositorio `Davinchiu/fabrica-de-ads` (pregúntale si la invitaron), clónalo en la carpeta
  del proyecto: así lo que aprenda el agente se comparte con todo el equipo. Es lo recomendado.
- Si no tiene acceso: copia la carpeta `codigo/` de esta skill a la carpeta del proyecto. Avísale que esa copia no se
  sincroniza y que pida acceso al repositorio.
- Crea `.env` desde `.env.example`. La clave de Kie la pega la persona en el archivo, NUNCA en el chat.

### Paso 5. Abrir Flow por primera vez
- Pide a la persona abrir la carpeta del proyecto en la app de escritorio de Claude y aprobar los servidores
  `playwright-flow` y `playwright-flow-2` cuando se lo pregunte.
- Abre https://labs.google/fx/tools/flow con `browser_navigate` y toma una captura.
  Si pide iniciar sesión, la persona inicia sesión ella misma en esa ventana. Tú nunca escribes correos, contraseñas ni códigos.

### Paso 6. Cerrar
Corre otra vez el verificador. Termina con la lista final y, si todo está ✅, di "Listo, ya puedes pedirme videos".

---

## Modo 2. Producir videos

Las reglas completas están en el `CLAUDE.md` del proyecto (en esta skill: `codigo/CLAUDE.md`). Léelo antes de producir.
Resumen de lo obligatorio:

1. **Al empezar**: `git pull` en el proyecto; revisar `.env`; leer `RECURSOS DE PRODUCTO/<PRODUCTO>/` (foto del frasco,
   referencias, música) y `productos/<producto>/PRODUCTO.md`. Si falta algo, pídelo; no lo inventes.
2. **Guion**: si hay video de referencia, copiarlo igual (estructura, guion, tomas, ritmo) cambiando solo las partes del producto.
3. **Voces** con Kie (máximo 2 personajes por llamada).
4. **Flow** con Playwright (receta en `referencias/receta-flow.md`): escenas S01…, tomas T01…, hojas de personaje para
   personajes recurrentes, Veo Lite. "Actividad inusual" → pausar 2 minutos y seguir sin preguntar.
   Si la persona dice "para", parar todo.
5. **Revisar tomas**: rechazar gesto de "OK", manos contando sin motivo, etiquetas que cambian, frasco deformado.
6. **Armado**: 9:16, subtítulos palabra por palabra, música suave, línea legal, copia para celular.
   Revisar el video completo antes de entregar.
7. **Nombre** con el ADN (`referencias/ADN de nombres de videos.pdf`, tablas en `codigo/config/nombres.json`):
   `PROD - V5-01 - Ángulo - Formato - Título - Nivel`. Usar `armarNombre()` de `src/nombres.js`.
   Lo hecho con IA lleva formato IA (UGCI, no UGCR). Si no está claro el ángulo, título o nivel, proponer y confirmar.
8. **Guardar** en Drive con `guardarVariacion()` de `src/variaciones.js`:
   `VARIACIÓN CREATIVA/<MM - MES>/<PRODUCTO> - <AAAA-MM-DD> - <N> VARIACIONES/`. Al entregar, decir la ruta.
9. **Aprender**: toda corrección de la persona se escribe como regla en `CLAUDE.md` o `PRODUCTO.md`, y se hace commit y push.

Reglas de Meta para los guiones: nada de curar, tratar o hacer dejar adicciones; cigarrillos nunca encendidos ni cerca de niños.

---

## Modo 3. Reporte de campañas (conector Meta Ads)

1. Lista las cuentas publicitarias y revisa cuáles tuvieron gasto en el periodo (por defecto, últimos 7 días).
2. Para las cuentas con gasto, saca por campaña: estado, gasto, compras, costo por compra, ROAS, CTR (y frecuencia/CPM si ayuda),
   ordenado por gasto.
3. Entrega: total de la cuenta, tabla por campaña, y 3 a 5 conclusiones cortas (qué concentra el gasto, qué funciona mejor,
   qué se debería pausar o darle tiempo, avisos de fatiga creativa que dé Meta).
   Aclara que las compras son las que reporta Meta, no pedidos confirmados.
4. Nunca cambies presupuestos ni pauses nada sin que la persona lo pida y lo confirme.
