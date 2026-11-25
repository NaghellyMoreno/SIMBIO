# SPEC · Panel en vivo de SIMBIO

**Tramo:** HU-001 a HU-004 · **Entrega:** web local HTML/JS · **Fecha:** 2026-11-21.

El operario consulta el lote activo y sus últimas mediciones, alarmas y actuadores desde el navegador. El ESP32 conserva el control (S5, S11, RNF-002). Este tramo usa datos ficticios locales con las mismas columnas del esquema. Supabase y Android quedan para integración posterior. Las HU y los RNF se toman como criterios de este tramo a partir de la [propuesta de historias](contexto-app-historias-de-usuario.md), cuya aprobación general sigue pendiente según S13.

Referencias visuales: [prototipo interactivo](../diseno/prototipos/simbio_mockups_interactivos.html), [marca](../diseno/marca/) y [vistas previas](../diseno/vistas-previas/). Criterios web desde 360 px, en español, fechas AAAA-MM-DD en zona America/Bogota y decimales con coma. Las etiquetas comunican estados además del color.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| PV-01 · HU-001, RNF-005/006/007 | Lote activo con una lectura | Abro el panel, también a 360 px | Veo el ID, pH, temperatura del caldo y ambiente en °C, nivel en cm, volumen en L, humedad en % e índice de gases cualitativo 0–100. Cero se muestra como valor y nulo como «No disponible». |
| PV-02 · HU-001 | Ningún lote activo, con o sin lotes cerrados | Abro el panel | Veo «Sin lote activo». Si existe un cerrado, veo su ID y su fecha de cierre si se conoce. Si no hay cerrados, veo el estado vacío. |
| PV-03 · HU-001 | Lote activo sin lectura | Abro el panel o cambia el lote activo | Veo el ID activo y «Esperando la primera lectura». Las lecturas de otros lotes quedan fuera de sus tarjetas. |
| PV-04 · HU-001 | Lote activo con o sin lectura | La fuente publica una lectura con mayor `t_lote_s` del lote activo | El panel cambia en un máximo de 60 s desde que el dato está disponible en la fuente, sin recarga manual. Un reenvío de menor `t_lote_s` no lo reemplaza. |
| PV-05 · HU-002, RNF-004 | Semáforo verde, amarillo o rojo y máscaras 0, 33 y 97 | Veo el estado | Leo «Normal», «Aviso» o «Crítica» con el color correspondiente. La máscara 0 muestra «Sin alarmas», 33 muestra las dos críticas de nivel bajo y pH bajo, 97 añade un aviso de temperatura después de las críticas. |
| PV-06 · HU-003, RNF-002 | Lectura con actuadores `true`, `false` y `null` y valores de consigna y acumulados | Veo la sección de actuadores | Leo «ENCENDIDO», «APAGADO» y «No disponible» respectivamente. Veo la consigna en °C, minutos de aire y número de dosis. |
| PV-07 · HU-004, RNF-003/008 | Lecturas a 300 s y 301 s de antigüedad, y horas estimadas | Avanza el reloj o llega otra lectura | A 300 s aún no hay aviso de atraso. A 301 s aparece «Sin datos recientes: revise la conexión del prototipo». Se muestran captura, ingesta y tiempo transcurrido derivado de `t_lote_s`. Captura e inicio marcados como estimados llevan «hora estimada». Si falta la captura o no es evaluable, se indica frescura indeterminada. |
| PV-08 · HU-001/004, RNF-008 | Consulta pendiente, fuente desconectada o consulta fallida | Abro el panel, se pierde la conexión o se produce un fallo | Veo carga, desconexión o error según corresponda. Los datos conservados se identifican como anteriores. Al reconectar o reintentar se consulta de nuevo y se recupera el estado actual. |
| PV-09 · RNF-001/002/005 | Web local servida por HTTP | Inspecciono el cliente y uso el panel a 360 px | El panel se puede leer y usar con teclado, sin credenciales ni operaciones de escritura en el prototipo. |
| PV-10 · HU-001 | Varios activos o un inicio, cambio o cierre sin lectura nueva | La fuente se reconcilia | Se elige un activo de manera estable según el contrato. Un nuevo activo sin lecturas y el cierre del último activo aparecen aunque no llegue una lectura. |

Las historias son verificables de forma independiente con un conjunto pequeño de fixtures y cambios de fuente, aunque HU-002 a HU-004 usan la lectura seleccionada por HU-001. PV-04 mide disponibilidad en la fuente local hasta render, separado de HU-015, que exige medir Wokwi → Supabase → clientes.

## Contrato de datos

[Esquema de referencia](../supabase/esquema.sql) y [decisiones vigentes](decisiones/04-software-firmware-y-datos.md) S5, S6, S7, S10 y S11.

| Operación | Origen y selección | Retorno y errores |
|---|---|---|
| Seleccionar activo | `lotes`, filtro `estado = activo`, ordenar `inicio DESC NULLS LAST, creado_en DESC, id ASC` | Cero o una fila. `limit=1` en la futura consulta. |
| Seleccionar último cerrado | `lotes`, filtro `estado = cerrado`, ordenar `fin DESC NULLS LAST, creado_en DESC, id ASC` | Cero o una fila. `limit=1`; se usa al quedar sin activo. |
| Seleccionar lectura | `ultima_lectura`, filtro `lote_id` del activo seleccionado. Equivale en fixtures a máximo `t_lote_s` para ese ID | Cero o una fila. `limit=1`; nunca se pagina. |
| Entregar snapshot | Adaptador local, lectura coherente de las filas del escenario | `Promise<{ loteActivo: Lote|null, ultimoCerrado: Lote|null, lectura: Lectura|null }>`. Sin activo, `lectura=null`. Con activo, `ultimoCerrado=null`. Falla mediante rechazo con `error.code = "offline"` o `"query"`. |
| Invalidar y reconciliar | Suscripción del adaptador local con aviso sin payload | Cada cambio de fila o conexión vuelve a consultar el snapshot. `subscribe(onChange)` devuelve una función de limpieza. Consultar al iniciar, al reintentar, al reconectar y tras señales de cambio. Solo la consulta más reciente actualiza la UI. |

Para web local, el adaptador ofrece `getSnapshot()` y `subscribe(onChange)`. Los fixtures aportan filas `lotes` y `lecturas` por escenario y respetan la FK y la unicidad de `(lote_id,t_lote_s)`. Usar un reloj inyectable o construir las fechas relativas al reloj del escenario para reproducir casos de atraso y refresco en cualquier fecha. Los controles de demostración para cambiar escenarios, publicar una lectura y simular fallos de fuente pertenecen al entorno local.

- **Lote.** `id` texto, `estado` activo o cerrado, `creado_en` fecha obligatoria. `inicio` y `fin` fechas anulables. `inicio_estimado` booleano anulable.
- **Lectura.** `lote_id` texto, `t_lote_s` entero de segundos, `recibido_en` fecha obligatoria. `ts` fecha de captura anulable y `ts_estimada` booleano anulable. `ph`, `temp_liquido`, `temp_ambiente`, `humedad_ambiente`, `nivel_cm`, `volumen_l`, `gas_indice`, `aire_min_acum` y `setpoint` son números anulables. `dosis_acum` y `alarmas` son enteros anulables. `bomba_aire`, `calentador` y `valvula_melaza` son booleanos anulables. `semaforo` es texto anulable. Los campos de tabla que no consume la pantalla pueden permanecer en las filas de fixtures.
- **Ejemplo mínimo.** `{"loteActivo":null,"ultimoCerrado":null,"lectura":null}` describe una fuente alcanzable y vacía. `{"loteActivo":{"id":"MM-20261121-090000","estado":"activo","creado_en":"2026-11-21T14:00:00Z","inicio":"2026-11-21T14:00:00Z","inicio_estimado":false,"fin":null},"ultimoCerrado":null,"lectura":null}` describe un activo esperando su primera lectura.

## Reglas de presentación y transición

- **Estados base.** Carga inicial, lote activo con lectura, activo sin lectura, sin activo, error y desconexión. Tras un error o desconexión, se puede conservar el último snapshot exitoso con una indicación visible de datos anteriores. Al recibir un snapshot exitoso se retira esa advertencia de conexión; la frescura se evalúa por separado.
- **Tiempos.** Las fechas viajan como ISO 8601 con zona explícita y se muestran en hora de Colombia. El tiempo del lote usa días, horas y minutos enteros de `t_lote_s`, sin contar segundos ni extrapolar. Mostrar por separado hora de captura `ts` y hora de recepción `recibido_en`. Marcar `ts` e `inicio` como «hora estimada» cuando su bandera sea `true`. La frescura se calcula como `ahora - ts > 300000 ms` con captura válida y no futura, incluida la estimada. Si falta, es inválida o futura, mostrar frescura indeterminada. Una reingesta reciente no da vigencia a una captura antigua. Reevaluar con un reloj periódico aunque no haya nuevas filas.
- **Alarmas.** Leer el semáforo recibido. Mapeo verde/amarillo/rojo a Normal/Aviso/Crítica. `null` o valor no reconocido se muestra «No disponible». Usar los bits 0–14 de [firmware](../Simulacion/simbio/simbio.h) y [README](../Simulacion/README.md), ordenando las críticas (bits 0–5) antes de los avisos (bits 6–14), en orden ascendente dentro de cada grupo. El bit 0 se muestra como «Nivel bajo: calentador bloqueado», el 5 como «pH demasiado ácido (< 3,0)». Advertir si llegan bits desconocidos. Solo la máscara 0 equivale a «Sin alarmas».
- **Actualización.** Conciliar el activo y su lectura con cada notificación. Probar el cambio de activo aunque todavía no haya lectura y el cierre al volver del estado de desconexión. En una futura conexión a Supabase, el esquema publica `lecturas` y `eventos`, pero no `lotes`. Reconciliar `lotes` y `ultima_lectura` periódicamente con margen frente a los 60 s (intervalo inicial propuesto de 30 s) y al reconectar. Realtime puede adelantar la reconciliación. El evento de Realtime es una señal de consulta, sin reemplazo directo de la lectura en pantalla.

## Tareas y dependencias

| Capa | Resultado esperado |
|---|---|
| Datos | Fixtures reproducibles de activo normal, activo sin lecturas, sin lote (con y sin cerrado), alarmas y actuadores, datos atrasados y desconexión. Incluir nulos, reenvío, horas estimadas y transiciones. Verificar campos, tipos, referencias y selección frente al esquema. |
| Web | Adaptador y panel HTML/JS bajo `web/`, con la identidad del proyecto y acceso por HTTP local. Usar el contrato y los datos verificados para probar los estados del panel. |
| QA | Completar la matriz antes de implementar. Ejecutar luego sobre la integración con evidencia reproducible por PV y su entorno. |
| Supabase | Probar en una fase posterior las consultas, permisos con clave anon/publishable, actualización, reconexión y criterios de latencia con el proyecto habilitado. |
| Android | La app se desarrollará con Flutter (S21). Quedan por definir la instalación, el manejo del ciclo de vida, la recuperación y la estrategia REST/Realtime. Reutilizar reglas de datos y comprobar legibilidad y HU-015 en un dispositivo Android. |

La web local usa HTML/JS según S11. La matriz de este tramo se ejecuta en el navegador.
