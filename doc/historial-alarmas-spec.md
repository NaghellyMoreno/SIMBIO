# SPEC · Historial de alarmas por lote en la web de SIMBIO

**Revisión de partida:** `bbfe042` · **Estado:** aprobado en [QA previo](historial-alarmas-matriz.md)

## Alcance

El operario o investigador puede consultar cuándo se activó y cuándo se resolvió una alarma registrada por el ESP32 para un lote concreto. Este tramo entrega el subconjunto de alarmas de HU-008, usa el contexto de lotes de HU-006 y conserva el monitoreo de HU-001 a HU-004. La línea de tiempo completa del lote, el listado general de lotes, gráficas, exportación y notificaciones móviles quedan fuera del tramo.

La sección Alarmas conserva el estado activo basado en la última lectura y ofrece un historial separado. Por defecto muestra el lote activo o, si no hay uno, el último cerrado. Permite buscar por ID exacto un lote anterior y volver al contexto automático. La búsqueda explícita conserva su selección hasta que el usuario la cambie. El cierre del lote no implica que todas las alarmas se hayan resuelto.

## Criterios de aceptación

| Caso y fuente | Dado | Cuando | Entonces |
|---|---|---|---|
| HA-01 · HU-002 y HU-008 | Un lote activo con máscara de alarma y eventos registrados | Abro Alarmas | Distingo las alarmas activas de la última lectura y el historial del lote. Cada fila muestra hora de captura, tiempo del lote, tipo y detalle. |
| HA-02 · HU-006 y HU-008 | Un lote activo, uno cerrado y eventos de ambos | Abro el historial y luego busco el ID del cerrado | Veo únicamente los eventos del lote seleccionado. Al volver al contexto automático veo el activo. Si se cierra sin otro activo, el contexto automático muestra el último cerrado. |
| HA-03 · HU-008 | Eventos de crítica, aviso, resolución, dosis y filas con lote nulo | Consulto el lote | Solo salen crítica, aviso y resolución de ese lote. Las resoluciones figuran como «Resuelta». Una alerta sin resolución registrada no genera una fila de resolución implícita. |
| HA-04 · HU-008 | Más de 25 eventos, empates, tiempos nulos, reenvíos e IDs superiores a 2⁵³ − 1 | Cargo las páginas consecutivas | Los eventos figuran del más antiguo al más reciente según el tiempo del lote, con desempate estable y tiempos desconocidos al final. Las páginas no omiten ni repiten filas, incluidos IDs consecutivos fuera del rango entero seguro de JavaScript. «Cargar más» desaparece al agotarse. |
| HA-05 · HU-004 y HU-008 | Una captura estimada, un tiempo del lote igual a cero y campos ausentes | Consulto el historial | La hora válida se muestra en Bogotá, con «hora estimada» cuando corresponde. Cero se muestra; los campos ausentes se indican como no disponibles. Un código de alarma nuevo queda legible. |
| HA-06 · RNF-008 | Una consulta pendiente, una caída de red o un error HTTP | Abro, cambio de lote o reintento | Distingo carga, desconexión y error. Si conservo filas tras un error del mismo lote, las identifico como anteriores. Un cambio de lote quita las filas anteriores e ignora respuestas tardías. |
| HA-07 · HU-006 y HU-008 | No hay lotes, el ID buscado no existe o existe un lote sin alarmas registradas | Abro o busco | Veo mensajes diferenciados para cada caso. Una falla de red se presenta como falla. |
| HA-08 · RNF-002, RNF-005, RNF-006 y RNF-007 | Web a 360 px y uso por teclado | Navego y consulto | Puedo elegir el lote y cargar páginas, sin desborde horizontal. Los tipos se leen como texto y el gas se denomina índice cualitativo. Todas las consultas son GET con clave pública. |
| HA-09 · HU-008 | El lote activo recibe nuevos eventos o reenvíos durante la consulta | Actualizo el historial | La primera página se vuelve a consultar, se incorpora la evidencia nueva según su posición y el recorrido de páginas se reinicia. Una actualización manual también funciona con lotes cerrados que reciben eventos atrasados. |

## Contrato y decisiones de implementación

- **Origen de lotes.** Reutilizar la reconciliación de `web/supabase.mjs` para lote activo y último cerrado. Para una búsqueda explícita, consultar `GET /rest/v1/lotes` filtrando `id=eq.<id>` con parámetros codificados, y proyectar `id` (texto), `estado` (activo/cerrado), `inicio` y `fin` (fechas ISO con zona o nulo), `inicio_estimado` (booleano o nulo). Una respuesta exitosa sin fila indica ID inexistente. Mantener la búsqueda en modo consulta.
- **Origen de alarmas.** `GET /rest/v1/eventos` con `lote_id=eq.<id>`, `tipo=in.(alarma_critica,aviso,alarma_resuelta)` y proyección explícita `id_cursor:id::text,uid_evento,lote_id,t_lote_s,ts,ts_estimada,tipo,detalle`. La API entrega el bigint `id` como texto decimal exacto en `id_cursor`, que se conserva como cadena al construir el cursor. `uid_evento` y `lote_id` son texto no nulo en estas filas filtradas; `t_lote_s` es entero nullable, `ts` fecha ISO con zona o nulo, `ts_estimada` booleano o nulo, `tipo` texto del conjunto anterior y `detalle` texto o nulo. La fecha corresponde a captura en el dispositivo. `recibido_en` no sustituye una captura ausente. La vista `ultima_lectura` sigue siendo fuente del estado activo.
- **Orden y páginas.** `order=t_lote_s.asc.nullslast,id.asc`; cursor con el tiempo de lote y el texto decimal `id_cursor` de la última fila mostrada. El orden y los filtros operan sobre `id` bigint, distinto del alias de proyección. Validar que el cursor contenga un entero decimal representable por bigint y conservar su texto al interpolar el filtro. Por ejemplo, para tiempo 120 e ID `"9007199254740993"`, enviar `or=(t_lote_s.gt.120,and(t_lote_s.eq.120,id.gt.9007199254740993),t_lote_s.is.null)`; para tiempo nulo, `t_lote_s=is.null&id=gt.9007199254740993`. Usar parámetros URL codificados, con los dígitos exactos. Solicitar 26 filas y mostrar hasta 25. Cursor y lista pertenecen a un único lote. Reiniciar ambas al actualizar para recoger llegadas tardías detrás del cursor. `uid_evento` es la identidad única del evento y sirve para reconciliar filas en pantalla.
- **Detalle legible.** Traducir los códigos de `NOMBRES` en `Simulacion/simbio/control.cpp` con el catálogo de alarmas del panel. Preservar como texto los códigos desconocidos. Ejemplo mínimo de transición: `{id_cursor:"18",uid_evento:"SIMBIO-01-3-42",lote_id:"MM-20261128-072126",t_lote_s:120,ts:"2026-11-28T12:23:26Z",ts_estimada:false,tipo:"alarma_critica",detalle:"temp_alta"}`; posteriormente una fila con tipo `alarma_resuelta`, detalle `temp_alta` e ID distinto.
- **Permisos y errores.** Clave anon/publishable existente (S5). El esquema ya habilita RLS y permite SELECT de lotes y eventos a anon/authenticated. Este permiso es de lectura pública del prototipo y no acredita aislamiento por productor. Mantener fallas de conexión y de consulta diferenciadas y render seguro como texto. No se requiere migración ni cambios de firmware.
- **Datos locales.** Agregar fixtures del mismo contrato para el modo demostración y pruebas. Identificar la fuente local con el indicador existente del panel. La acción «Actualizar historial» realiza una lectura bajo demanda; la actualización automática de la última lectura conserva su ciclo actual.

## Dependencias y tareas

1. QA previo deriva casos HA-01 a HA-09 y valida el contrato contra `supabase/esquema.sql` y el firmware.
2. Backend implementa las consultas filtradas, cursor, fixtures y clasificación de fallas; entrega interfaz de consumo a frontend.
3. Frontend incorpora el historial a Alarmas, búsqueda, paginación y estados según el contrato; mantiene las alarmas activas.
4. QA ejecuta la matriz integrada y la regresión del panel. La evidencia del fixture y la verificación con Supabase real se registran por separado.

[HU y RNF](contexto-app-historias-de-usuario.md) · [SPEC del panel](panel-en-vivo-spec.md) · [Decisiones de software](decisiones/04-software-firmware-y-datos.md) · [Esquema](../supabase/esquema.sql) · [Generación de alarmas](../Simulacion/simbio/control.cpp) · [Registro de eventos](../Simulacion/simbio/registro.cpp) · [Sintaxis de PostgREST](https://docs.postgrest.org/en/stable/references/api/tables_views.html)
