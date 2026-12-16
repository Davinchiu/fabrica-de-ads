# Guía de instalación — Fábrica de Ads

Esta skill le enseña a Claude a producir videos publicitarios con IA para Homecoming, nombrarlos con el ADN de nombres,
guardarlos en el Drive del equipo y sacar el reporte de campañas de Meta.

Tiempo aproximado: 30 a 45 minutos la primera vez. Claude te va guiando y revisa cada paso por ti.

---

## A. Lo que necesitas antes de empezar

| Qué | Para qué | Dónde se consigue |
|---|---|---|
| Cuenta de Claude (Pro, Max o Team) | usar el agente | claude.ai |
| App de escritorio de Claude | que el agente trabaje en tu computador (Flow, archivos, Drive) | claude.ai/download |
| Cuenta de Google con créditos de Flow | generar escenas y animaciones | labs.google/fx/tools/flow |
| Acceso al Drive de Diseño Homecoming (`DESARROLLOS <año>`) | recursos de producto y guardar videos | que te compartan la carpeta |
| Clave de Kie | voces y sincronización de labios | kie.ai/api-key |
| (Recomendado) Cuenta de GitHub invitada a `Davinchiu/fabrica-de-ads` | que lo que aprenda el agente se comparta con el equipo | pedir la invitación |
| (Opcional) Acceso a las cuentas publicitarias de Meta | reporte de campañas | Business Manager |

Computador con Windows 10/11 o Mac. Claude instala el resto (Node.js, Git, ffmpeg, Python, Chrome, Google Drive para escritorio).

---

## B. Instalar la skill

1. Abre claude.ai → **Configuración → Capacidades (o "Skills")**.
2. Pulsa **Subir skill** y elige el archivo `fabrica-de-ads.zip` tal cual (sin descomprimir).
3. Verifica que aparezca "fabrica-de-ads" y que esté activada.

En la app de escritorio la skill queda disponible automáticamente con la misma cuenta.

Si usas Claude Code en la terminal en vez de la app: descomprime el zip y copia la carpeta `fabrica-de-ads`
en `%USERPROFILE%\.claude\skills\` (Windows) o `~/.claude/skills/` (Mac).

---

## C. Conectar los conectores

En claude.ai → **Configuración → Conectores**:
1. **Google Drive** → Conectar, con la cuenta que ve el Drive de Diseño Homecoming.
2. **Meta Ads** → Conectar (solo si vas a pedir reportes de campañas).

---

## D. Dejar que Claude instale y revise todo

1. Abre la **app de escritorio de Claude** y entra a **Claude Code** en tu computador (no en la nube).
2. Escribe: **"instala la fábrica de ads"**.
3. Claude va a:
   - revisar qué conectores tienes (Drive, Meta) y si ven las carpetas del equipo;
   - correr el verificador, que revisa Node.js, Git, ffmpeg, Python, Chrome, Google Drive para escritorio,
     las carpetas `VARIACIÓN CREATIVA` y `RECURSOS DE PRODUCTO`, el proyecto, GitHub, tu clave de Kie y el navegador de Flow;
   - mostrarte una lista con ✅ (listo), ❌ (falta) y ⚠️ (aviso), e ir instalando o explicándote cada cosa, de a una.
4. Cuando te lo pida:
   - **Clave de Kie**: pégala tú en el archivo `.env` que Claude te abre. **No la pegues en el chat.**
   - **Servidores `playwright-flow`**: apruébalos cuando Claude Code te pregunte.
   - **Google**: cuando se abra Chrome en la página de Google, inicia sesión tú misma. Claude nunca escribe contraseñas.
5. Al final Claude vuelve a revisar todo y te dice "Listo, ya puedes pedirme videos".

Puedes repetir la revisión cuando quieras escribiendo: **"revisa si tengo todo instalado"**.

---

## E. Cómo se usa

- "Haz 3 variaciones de Nourify Heightener estilo Pixar"
- "Adapta este video para VIL COGNY" (y adjuntas el video de referencia)
- "Pásame el reporte de campañas"

Los videos quedan en Drive: `DESARROLLOS <año> / VARIACIÓN CREATIVA / <MM - MES> / <PRODUCTO> - <fecha> - <N> VARIACIONES`,
con nombres como `NH - V5-03 - Miedo - PIX - Mi hijo no crece - T`.

---

## F. Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| "Actividad inusual" en Flow | Normal: Claude espera 2 minutos y sigue. Evita usar la misma cuenta de Google en dos computadores a la vez. |
| El verificador no encuentra Google Drive | Abre Google Drive para escritorio, inicia sesión y espera a que aparezca "Mi unidad". |
| No ve `DESARROLLOS <año>` | Pide que te compartan la carpeta y, en drive.google.com, "Agregar acceso directo a Mi unidad". |
| Kie dice "sin créditos" | Recarga saldo en kie.ai. |
| Instalaste algo y Claude no lo ve | Cierra y abre la app de Claude. |
