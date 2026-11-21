# SPEC inicial · Panel en vivo de SIMBIO

**Estado:** borrador para revisión · **Canales:** web y Android · **Alcance:** HU-001 a HU-004 y RNF-001 a RNF-008.

El operario abre el panel y ve el lote activo, las últimas mediciones, las alarmas y el estado de los actuadores. El flujo contempla carga, disponible, lote activo sin lecturas, sin lote activo, error de consulta y desconexión. El aviso de datos atrasados y la marca de hora estimada pueden convivir con los datos visibles.

## Contrato inicial

| Operación | Fuente | Resultado |
|---|---|---|
| Consultar lotes | `lotes` | `id`, `estado`, `inicio`, `inicio_estimado`, `fin`. Sin activo, se consulta el último cerrado. |
| Consultar lectura | `ultima_lectura`, filtrada por `lote_id` | Cero o una fila. Incluye variables, actuadores, consigna, acumulados, `t_lote_s`, `ts`, `ts_estimada`, `recibido_en`, `alarmas` y `semaforo`. El orden de la vista usa `t_lote_s`. |
| Actualizar panel | REST y, donde se acuerde, Realtime de `lecturas` | Una lectura nueva del lote activo se refleja dentro del minuto. Tras reconexión se vuelve a consultar. Inicio y cierre requieren detectar cambios de `lotes`, que hoy carece de publicación Realtime. |

La API usa la clave pública. Un resultado vacío se representa explícitamente. Ante error o desconexión, la UI indica el estado y ofrece recuperación. Si conserva datos visibles, los identifica como datos anteriores. Un campo nulo se muestra como dato no disponible y conserva la distinción con cero o APAGADO.

## Matriz inicial de QA previo

| Caso | Criterio | Entrada y acción | Resultado esperado |
|---|---|---|---|
| PV-01 | HU-001, RNF-006/007 | Abrir con lote activo y una lectura que incluya un cero y un nulo | ID, unidades y etiquetas correctas. Cero visible y nulo identificado como no disponible. Gas como índice cualitativo. |
| PV-02 | HU-001 | Abrir sin activos y con un lote cerrado | «Sin lote activo» y último lote cerrado. |
| PV-03 | HU-001 | Abrir con lote activo y sin lectura | Se conserva el ID activo y se indica que espera la primera lectura. |
| PV-04 | HU-001 | Ingresar una lectura nueva para el lote activo | Se refleja sin recarga manual dentro de 60 s. Medir desde la disponibilidad de la lectura en Supabase. |
| PV-05 | HU-002, RNF-004 | Pasar por los tres semáforos y usar máscaras `0`, `33` y `97` | Texto y color coherentes. `0` indica «Sin alarmas». `33` muestra nivel bajo y pH bajo. `97` añade el aviso de temperatura después de las críticas. |
| PV-06 | HU-003, RNF-002 | Leer actuadores con estados distintos, consigna y acumulados | Estados, consigna y acumulados visibles. El panel solo consulta y observa. |
| PV-07 | HU-004, RNF-003/008 | Evaluar lectura a 300 y 301 s de antigüedad y tiempos estimados | Aviso a partir de 301 s en esta prueba de segundos enteros. Marca de hora estimada donde corresponda. El tiempo del lote deriva de `t_lote_s`. |
| PV-08 | HU-001/004, RNF-008 | Desconectar, reconectar y entregar un registro antiguo después del actual | Estado de desconexión visible, recuperación por consulta y lectura actual conservada. |
| PV-09 | RNF-001/005 | Revisar configuración y abrir en web de 360 px y Android | Solo clave pública. Panel legible y navegable en cada canal. |

Pruebas propuestas y pendientes de ejecución. Para el recorrido de HU-015 se necesita una medición de extremo a extremo con Wokwi, Supabase y ambos clientes.

## Decisiones para pasar a desarrollo

- Acordar la regla para varios lotes activos y confirmar cómo seleccionar el último cerrado. La propuesta es ordenar por `fin` descendente con desempate estable y reconciliar periódicamente el estado de `lotes`.
- Acordar la fuente de frescura cuando `ts` falta o es estimada. `recibido_en` acredita llegada a Supabase y un reenvío antiguo puede llegar hoy. QA necesita un resultado esperado para esos casos.
- Confirmar el cliente Android y su estrategia de actualización. El prototipo web local puede prepararse con fixtures según el contrato acordado para ese canal.
