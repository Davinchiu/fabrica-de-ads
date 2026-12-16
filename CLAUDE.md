# Fábrica de Ads

Agente compartido para producir videos publicitarios verticales (reels) con IA.
Lo usan varias personas, cada una desde su propio computador, con la app de escritorio de Claude.
Responde siempre en español.

## Cómo está organizado

- `CLAUDE.md` (este archivo): reglas comunes a todos los productos.
- `productos/<producto>/PRODUCTO.md`: lo propio de cada producto (nombre, frases, colores, cierre, frases a evitar).
- `.claude/skills/fabrica-de-ads/`: la skill (instalar y verificar, producir videos, reporte de campañas).
- `skill/`: el descargable de la skill (`fabrica-de-ads.zip`) y su guía de instalación, para pasárselo a otras personas.
- `scripts/flow/`: automatización de Google Flow con Playwright.
- `scripts/armado/`: armado final (subtítulos, música, unión de tomas, línea legal).
- `referencias/`: notas de los videos de referencia (no subir videos pesados).
- `.mcp.json`: los dos navegadores de Playwright para Flow.

## Lo que NUNCA se sube a GitHub

- El perfil del navegador de Playwright (sesión de Google, cookies).
- Claves de API (Kie u otras). Van en `.env`, que está en `.gitignore`.
- Videos, audios e imágenes generados. Viven en la carpeta local de cada persona.

## Configuración local de cada persona

Cada quien crea un `.env` en la raíz (copia de `.env.example`) con su clave de Kie y sus carpetas.
`CARPETA_TRABAJO` es la carpeta de trabajo intermedio (guiones, voces, clips de Flow); puede ser la del proyecto.

## Carpetas del equipo en Google Drive (Diseño Homecoming)

Todo vive en el Drive de Diseño Homecoming, dentro de `DESARROLLOS <año>` (al lado de las carpetas de país):

- `RECURSOS DE PRODUCTO/<PRODUCTO>/`: de aquí se saca TODA la información del producto: fotos de referencia,
  imagen del producto (frasco), logos, música, videos de referencia y textos. Antes de hacer un video, leer esta carpeta.
  Si falta algo (por ejemplo la foto del frasco), pedirlo; no inventarlo ni sacarlo de otro lado.
- `VARIACIÓN CREATIVA/`: aquí van TODOS los videos que se hagan, en cualquier sesión y computador.
  - Una carpeta por mes: `12 - DICIEMBRE`, `01 - ENERO`… (se crea sola cuando no existe).
  - Dentro, una carpeta por producto y fecha: `<PRODUCTO> - <AAAA-MM-DD> - <N> VARIACIONES`
    (ej. `GOMAS HEIGHTENER - 2026-12-12 - 3 VARIACIONES`). N es la cantidad de videos que hay adentro
    y se actualiza sola al agregar uno. Las copias para celular van en la subcarpeta `para celular` y no cuentan.
  - Los scripts lo hacen con `carpetaVariacion()` / `guardarVariacion()` de `src/variaciones.js`. Todo script nuevo que
    guarde videos debe usar esas funciones.
- En el computador, Google Drive para escritorio monta estas carpetas (ej. `G:\Mi unidad\DESARROLLOS 2026\...`);
  los scripts las encuentran solos. Si no, poner `CARPETA_SALIDAS` y `CARPETA_RECURSOS` en el `.env`.
- Si el agente corre donde no hay Drive para escritorio, puede usar el conector de Google Drive con la misma estructura.
Ideal: cada persona usa su propia cuenta de Google con créditos de Flow. Dos personas en la misma cuenta a la vez provocan "actividad inusual".

## Al empezar cada sesión (siempre, en cualquier computador)

1. `git pull` para traer las reglas y scripts más nuevos.
2. Leer el `.env`. Si no existe, crearlo desde `.env.example` y pedirle a la persona solo lo que falte (clave de Kie, carpeta de Drive). Nunca escribir claves en archivos que se suben.
3. Revisar `RECURSOS DE PRODUCTO/<PRODUCTO>/` en Drive (fotos, frasco, referencias) y `VARIACIÓN CREATIVA` (qué variaciones ya se hicieron).
   Si a un producto le falta algo (foto del frasco, plan de guiones, `PRODUCTO.md`), decirlo en vez de inventarlo.
4. Si el trabajo usa Flow: abrir Flow con el servidor `playwright-flow` (ver abajo) y comprobar que la sesión de Google está iniciada.

## Abrir Google Flow con Playwright

- El navegador lo abren los servidores MCP de `.mcp.json`: `playwright-flow` (el principal) y `playwright-flow-2` (segundo navegador para trabajar en paralelo).
  La primera vez, Claude pide aprobar los servidores del proyecto: aprobarlos.
- Cada uno guarda su perfil (con la sesión de Google) en `%USERPROFILE%\fabrica-de-ads-perfil\flow-1` y `flow-2`, en el computador de cada persona. Nunca se sube.
- Al empezar: `browser_navigate` a https://labs.google/fx/tools/flow y tomar captura.
  - Si ya muestra los proyectos: seguir.
  - Si pide iniciar sesión: decirle a la persona "inicia sesión con tu cuenta de Google en la ventana que abrí y avísame". El agente NUNCA escribe correos, contraseñas ni códigos de verificación. Esto pasa una sola vez por computador y por perfil.
- Las descargas caen en `Downloads\flow-playwright` (y `flow-playwright-2`). El paso a paso está en `scripts/flow/RECETA_FLOW.md`.
- Si `playwright-flow-2` está ocupado por otro proceso, seguir solo con `playwright-flow`.

## Nombre de cada video (ADN de nombres)

Todo video (de la diseñadora o de IA) se nombra con seis bloques separados por " - ", sin cambiar el orden:
`PROD - V5-01 - Ángulo - Formato - Título - Nivel` → ej. `NH - V5-03 - Miedo - PIX - Mi hijo no crece - T`.
Documento completo: `docs/ADN de nombres de videos.pdf`. Tablas: `config/nombres.json`.

- PROD: código del producto (2 o 3 letras) de la tabla. Producto nuevo: dos o más palabras → inicial de las dos primeras;
  una palabra compuesta → inicial de cada parte; una palabra simple → tres primeras letras; si ya existe, una letra más.
  Se agrega a `config/nombres.json` ANTES de usarlo, y se avisa a la persona.
- V5-01: tanda y número del video con dos dígitos. Cada grupo nuevo de variaciones es una tanda nueva
  (`tandaNueva()` de `src/nombres.js` mira lo que ya hay en VARIACIÓN CREATIVA). Los números no se reutilizan:
  si se descarta el 03, el siguiente es 04 (`siguienteNumero()`).
- Ángulo: ángulo de venta, 1 a 3 palabras. Título: gancho o tema, 3 a 5 palabras.
- Formato: abreviatura de la tabla. Lo hecho con IA por este agente lleva la versión IA (UGCI, no UGCR).
  Estilo nuevo: una palabra → tres primeras letras; varias → inicial de cada palabra principal; si choca, una cuarta letra;
  si puede ser real o IA → base + R o I. Se agrega a la tabla antes de usarlo.
- Nivel: solo T (TOFU), M (MOFU) o B (BOFU). Nunca "MOFU" ni números.
- Sin caracteres especiales (& # / : ? " ').
- Usar `armarNombre()` de `src/nombres.js`, que valida todo. Si el ángulo, el título o el nivel no salen claros del guion,
  proponerlos y confirmar con la persona antes de guardar.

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
- TODO video final se guarda en `VARIACIÓN CREATIVA` del Drive (ver "Carpetas del equipo"). Nunca dejarlo solo en Descargas o en el proyecto. Al entregar, decir la ruta en Drive.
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
2. Si cambió un paso del proceso, actualizar `.claude/skills/fabrica-de-ads/SKILL.md`. Si cambió cualquier regla, script o la skill,
   regenerar el descargable con `node skill/empaquetar.mjs` para que el zip quede al día.
3. Antes de empezar a trabajar: `git pull`. Después de actualizar reglas: commit con un mensaje claro (quién y qué se aprendió) y `git push`.
4. Si hay conflicto con lo que escribió otra persona, conservar ambas reglas y preguntar cuál vale.
