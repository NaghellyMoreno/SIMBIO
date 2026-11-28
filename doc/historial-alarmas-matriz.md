# QA previo · Historial de alarmas por lote

**Revisión de partida** `bbfe042` más el borrador de la [SPEC](historial-alarmas-spec.md). **Estado de los casos** NO EJECUTADO. Los datos de prueba son ficticios.

| Caso | HU/RNF | Criterio | Riesgo | Nivel | Precondiciones | Entrada | Resultado esperado | Evidencia requerida |
|---|---|---|---|---|---|---|---|---|
| HA-01 | HU-002, HU-008, RNF-004 | Distinguir alarmas activas e historial | Confundir una alarma resuelta con una activa | Integración web | Lote A activo con una última lectura y eventos previos | Abrir Alarmas con una crítica activa y otra resuelta | Sección de estado con la crítica en texto y color. Historial aparte con captura, tiempo del lote, tipo y detalle | Captura y JSON de lectura y eventos |
| HA-02 | HU-006, HU-008 | Aislar el historial por lote y seguir el contexto automático | Mezcla de lotes o descarte de la selección explícita | Integración web | A activo, B y C cerrados con eventos distintos | Abrir, buscar B, cambiar lote activo de A a D, volver a automático y cerrar D | A al abrir, solo B durante la selección explícita, D al volver a automático y D como último cerrado | Secuencia DOM y parámetros de consulta |
| HA-03 | HU-008 | Incluir crítica, aviso y resolución registrados | Futuras falsas resoluciones o eventos ajenos | Contrato e integración | A con crítica, aviso, resolución, dosis y cierre. Una fila de B y otra con lote nulo | Consultar A | Solo los tres tipos de A. La resolución dice «Resuelta» y el cierre no produce una resolución adicional | Solicitud REST y tabla de filas visibles |
| HA-04 | HU-008 | Paginar eventos con orden estable y sin duplicados | Omisión por empate, pérdida de precisión o salto a tiempos nulos | Contrato e integración | Fixtures de 24, 25 y 26 filas y uno de más de 50. Empates cruzan páginas, dos tiempos nulos y reenvío del mismo uid | Recorrer páginas e incluir dos ID contiguos a partir de 9007199254740992 como empate en el límite del cursor | Tiempo ascendente, ID ascendente en empates, nulos al final. Cada uid una vez, última página completa, botón ausente cuando se agota | Secuencia exacta de ID y uid, consultas y límites por página |
| HA-05 | HU-004, HU-008, RNF-006 | Captura y duración fieles a los datos | Convertir cero en ausente o mostrar hora de recepción como captura | Unidad e integración | Una captura estimada ISO con zona que cambia de fecha al localizar, una captura nula, duración cero y código desconocido | Mostrar las filas | Bogotá en formato AAAA-MM-DD, etiqueta de estimación, cero visible y ausencia identificada. Código desconocido legible como texto | Captura y valores originales |
| HA-06 | RNF-008 | Diferenciar estados y descartar respuestas tardías | Filas de otro lote o datos antiguos como actuales | Integración web | Peticiones controlables, A y B con filas distintas | Demorar A, seleccionar B, entregar A al final. Simular caída, error HTTP y reintento en B | Carga visible, solo B tras cambiar. Caída y error diferenciados. Filas conservadas identificadas como anteriores. Reintento recupera B | Cronología de solicitudes/respuestas y DOM |
| HA-07 | HU-006, HU-008, RNF-008 | Distinguir resultados vacíos y error | Presentar una petición fallida como ausencia de datos | Integración web | Respuesta sin lotes, con lote vacío o sin coincidencia exacta | Abrir o buscar en cada estado, repetir con fallo de red | Mensajes distintos para no hay lotes, ID inexistente y lote sin eventos. Fallo de red visible | Capturas y respuestas |
| HA-08 | RNF-002, RNF-004, RNF-005, RNF-006, RNF-007 | Accesibilidad y consultas de solo lectura | Flujo inaccesible o solicitudes de escritura | Navegador y REST | Ancho 360 px, fixture con varias páginas y Supabase con clave pública | Navegar con Tab, elegir lote, buscar y cargar página con teclado | Foco visible, sin desborde, tipos con texto y gas como índice cualitativo. Solicitudes a Supabase por GET con clave pública y filtros por lote cuando corresponden | Capturas, medición de ancho y traza HTTP con credenciales redactadas |
| HA-09 | HU-008 | Actualizar desde el comienzo y reconciliar retrasos | Eventos tardíos quedan fuera del cursor | Integración web | A activo y B cerrado con más de una página y cursor avanzado | Insertar evento antes del cursor y reenviar un uid existente. Actualizar A y luego B con otro evento atrasado | Se consulta la primera página, se reinicia la paginación y se incorpora la fila tardía según su orden. El reenvío solo aparece una vez | Solicitudes, estado del cursor y filas antes y después |

## Dictamen

**LISTO**. El contrato de HA-04 proyecta `id_cursor:id::text` y conserva el cursor como texto decimal. El servidor aplica el orden y el filtro a la columna `bigint`. QA ejecutado debe comprobar el límite con IDs consecutivos por encima de 9007199254740991 y confirmar que el cursor conserva el valor exacto en la solicitud REST.

QA ejecutado debe registrar por separado el resultado con fixtures, la regresión del [panel existente](panel-en-vivo-qa.md) y la verificación de consultas y permisos con Supabase real. Se consultaron HU-001 a HU-004, HU-006, HU-008, RNF-002, RNF-004 a RNF-008 y S5 con `scripts/contexto.py`.

## QA ejecutado

**Revisión probada** `f9b8764`. **Fecha** 2026-11-28. **Entorno** macOS, Node y Chromium 159.0.8154.6. Se usaron fixtures locales para los recorridos y la clave pública del panel para una consulta de solo lectura al lote de Wokwi previamente validado. El alcance no incluye medición de latencia.

| Caso | Resultado | Evidencia observada |
|---|---|---|
| HA-01 | NO EJECUTADO | Falta comprobar en una misma vista la independencia de la crítica activa y la resuelta histórica. La regresión PV-05 comprobó el semáforo y los textos por separado. |
| HA-02 | NO EJECUTADO | El adaptador separó el lote activo y un cerrado. El navegador confirmó el retorno a automático desde una búsqueda inexistente. Falta el cambio de lote activo durante una selección manual válida y el cierre en esa secuencia. |
| HA-03 | PASA | La consulta real devolvió 23 eventos del lote cerrado `MM-20261128-072126`, todos del mismo lote y repartidos entre aviso, crítica y resolución. El adaptador envió el filtro de los tres tipos y excluyó otros tipos. |
| HA-04 | NO EJECUTADO | El adaptador preservó el cursor decimal `9007199254740993` en la petición y continuó desde un cursor con tiempo nulo. En Chromium se recorrieron 25, 50 y 52 filas con botón oculto al finalizar. Faltan los tres tamaños de borde y el reenvío controlado. El lote real tenía 23 filas, con ID proyectado como texto. |
| HA-05 | NO EJECUTADO | Chromium mostró tiempo 0, tiempo no disponible y código desconocido como texto. Falta validar una captura estimada y el cambio de fecha en la fila del historial. |
| HA-06 | NO EJECUTADO | Chromium conservó filas como anteriores al desconectar y recuperó las 25 iniciales. El adaptador distinguió un fallo de red de un HTTP 403. Falta entregar en navegador una respuesta de A después de seleccionar B. |
| HA-07 | NO EJECUTADO | Chromium mostró la búsqueda inexistente sin filas. El adaptador devolvió vacío para una consulta válida y separó los errores. Faltan los dos mensajes de historial para fuente sin lotes y lote sin eventos en navegador. |
| HA-08 | NO EJECUTADO | Chromium no mostró desborde a 360 px. PV-09 verificó foco y teclado en el panel y la consulta real se hizo con GET y la clave pública configurada. Falta completar con teclado la búsqueda y paginación del historial. |
| HA-09 | NO EJECUTADO | Falta insertar un evento antes del cursor, reenviar un UID y actualizar tanto el lote activo como el cerrado en el navegador. |

**Regresión.** `node --test web/tests/*.test.mjs` pasó 17 de 17, incluidos cuatro casos del historial. `doc/qa/panel-en-vivo/matriz.cjs` pasó PV-01 a PV-10 y `doc/qa/panel-supabase/e2e.mjs` pasó SB-01 a SB-10. Las capturas de regresión se generaron en una copia temporal para conservar las evidencias anteriores.

**Reproducción.** Ejecutar `node doc/qa/historial-alarmas/navegador.cjs` desde la raíz con Playwright y Chromium disponibles. Se pueden indicar sus rutas con `PLAYWRIGHT_MODULE` y `CHROMIUM_BIN`. El guion abre un servidor local en el puerto 8936 y comprueba la paginación, el ancho móvil, la búsqueda y el fallo de conexión.

**Dictamen PENDIENTE.** Los recorridos ejecutados pasaron y se comprobó la lectura del historial en Supabase real. Quedan los recorridos parciales de la matriz y la paginación en Supabase real con un lote de más de 25 alarmas.
