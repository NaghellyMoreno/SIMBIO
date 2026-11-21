---
name: simbio-entrega
description: Coordina un tramo de la web o app SIMBIO desde la SPEC y QA previo hasta desarrollo y QA ejecutado. Usa el flujo para historias HU y requisitos RNF de SIMBIO.
---

Lee `doc/agentes-simbio.md` para el flujo y mapa de tramos, luego las decisiones y criterios aplicables. Usa un tramo por ejecución y ejecuta solo las etapas solicitadas. Si el encargo termina en QA previo, entrega la SPEC, el contrato y la matriz con su dictamen y detente antes de cambiar código. Si el encargo es solo evaluar herramientas, entrega la comparación y la recomendación. Trabaja desde las decisiones vigentes y marca las propuestas del contexto como tales.

Antes de cerrar la SPEC, llama a `simbio_herramientas` si una decisión tecnológica abierta afecta el tramo o si el usuario pide una comparación. Pasa a planeación la recomendación y sus fuentes. Trata como pendiente cualquier elección aún sin acordar. Si la decisión solo afecta un canal, conserva el avance de los demás.

1. Pide a `simbio_planificacion` la SPEC y el contrato del tramo. Pasa los archivos resultantes a `simbio_qa_previo`. Resuelve solo sus bloqueos antes de implementar.
2. Asigna a `simbio_backend` y `simbio_frontend` archivos distintos. Ejecuta ambos en paralelo si el contrato está acordado y sus cambios no se pisan. Pasa a frontend el contrato y fixtures, y revisa la integración al reunir los cambios.
3. Pide a `simbio_qa_pruebas` ejecutar la matriz contra la revisión integrada. Envía cada fallo al rol propietario, vuelve a probar y entrega evidencia y pendientes.
4. Documenta cambios en la decisión temática y la bitácora según `doc/REGLA-documentacion-de-cambios.md`.

Indica a cada especialista cómo consultar sus IDs con la herramienta de abajo. En cada encargo incluye solo tramo, IDs, rutas y secciones, revisión, archivos asignados y salida esperada. Cada respuesta devuelve referencias, decisiones, evidencia y bloqueos nuevos. Si los roles del proyecto no están cargados, usa el TOML del rol correspondiente en `agentes/roles/` como instrucción para el especialista. Si la sesión carece de delegación, declara qué etapas se ejecutaron en un solo contexto.

## Herramientas para usar menos contexto

- Ejecuta `python3 agentes/simbio-entrega/scripts/contexto.py HU-001 RNF-003 S5` con los IDs asignados. Obtendrás los criterios y la referencia de origen. Abre secciones adicionales solo si el contrato o la revisión las requieren.
- Usa `--validar` con los IDs del traspaso para verificar referencias sin devolver su texto. Para localizar código o símbolos usa `rg -n` en los archivos asignados. Para revisar cambios, empieza con `git diff --stat -- <rutas>` y después abre el diff de esas rutas. Consulta `git status --short -- <rutas>` para incluir archivos nuevos.
- Pasa al siguiente agente solo IDs, rutas y revisión, decisión o resultado, comandos con salida resumida y bloqueos nuevos. Conserva los informes completos en sus archivos y referencia sus secciones.
