# Fábrica de Ads

Agente de Claude para producir videos publicitarios con IA (Flow + Playwright + Kie + ffmpeg).

## Primera vez en un computador nuevo
1. Instalar la app de escritorio de Claude, Git, Node.js y ffmpeg.
2. Clonar este repositorio y abrir la carpeta en Claude.
3. Copiar `.env.example` como `.env` y llenarlo.
4. Instalar Google Chrome y Google Drive para escritorio, y poner en `CARPETA_TRABAJO` la ruta de la carpeta compartida.
5. Abrir el proyecto en Claude, aprobar los servidores `playwright-flow` y `playwright-flow-2` y pedir: "abre Flow".
   La primera vez el agente abre Chrome en la página de Google: inicia sesión tú misma con la cuenta que tiene créditos de Flow.
   Queda guardada en ese computador.

## Cada vez que se trabaja
- Empezar con `git pull` (el agente lo hace).
- Al terminar, el agente anota lo aprendido en `CLAUDE.md` y hace push.
