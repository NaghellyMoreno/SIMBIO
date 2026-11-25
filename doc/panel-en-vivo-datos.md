# Datos locales del panel web · HU-001 a HU-004

**Fecha:** 2026-11-21 · **Base:** `cdba261` más los archivos del tramo. Los registros del [adaptador local](../web/datos.mjs) son sintéticos y sus fechas se construyen en relación con el reloj del escenario. El cliente recibe las filas a través de `getSnapshot()` y la señal sin payload de `subscribe(onChange)`.

| Variantes | Comportamiento que permiten comprobar |
|---|---|
| `activo`, `actuadores` | Lecturas completas, índice de gases en cero, humedad nula en la variante y rotación de estados de salidas. Consigna numérica y ceros en aire y dosis. |
| `sin-lecturas`, `sin-filas` | Activo sin lecturas propias, con una lectura de otro lote o con la fuente de lecturas vacía. |
| `sin-activo`, `cierre-sin-fecha`, `vacio` | Último cierre entre candidatos, fin nulo y fuente sin lotes. |
| `aviso`, `critico`, `mixto`, `alarma-desconocida`, `sin-alarmas-informadas` | Máscaras 64, 33, 97, 32768 y nula. La máscara 33 activa los bits 0 y 5 de firmware. La 97 suma el bit 6. |
| `atrasado`, `limite`, `captura-nula`, `captura-futura` | Captura de 301 s con ingesta inmediata y captura e inicio estimados. Frontera de 300 s, captura sin dato y captura por delante del reloj. |
| `varios-activos` | Inicio más nuevo, `inicio=null`, empate de creación/ID y lectura con mayor tiempo en un lote distinto. Cerrar los activos uno a uno deja ver el orden completo. |
| `desconectado`, `error` | Inicio con fallo. Para probar conservación del último snapshot se cambian los estados de conexión o consulta desde un escenario con lectura. |

Publicar genera una fila con mayor `t_lote_s`. Reenviar agrega una captura antigua con ingesta reciente, conservando la fila seleccionada. Iniciar cierra los activos anteriores y agrega un lote sin lecturas. Cerrar cambia el estado del activo seleccionado. Al reconectar se emite una invalidación y se vuelve a consultar. Las acciones escriben en la memoria de la demostración y se reinician al seleccionar un escenario.

## Correspondencia y verificación

- Se cotejaron las columnas de `lotes` y `lecturas`, sus tipos y nulabilidad con el [esquema versionado](../supabase/esquema.sql). El adaptador conserva el vínculo de `lectura.lote_id` y protege la unicidad de `(lote_id,t_lote_s)` al publicar y reenviar. Las fechas son ISO 8601 con zona.
- La selección de lectura usa mayor `t_lote_s` dentro del lote activo, igual que `ultima_lectura`. La elección del activo y del último cerrado sigue la [SPEC](panel-en-vivo-spec.md). El escenario de múltiples activos es compatible con el esquema, que admite varias filas en ese estado.
- Desde la raíz, ejecutar `node --test web/tests/datos.test.mjs`. Resultado en Node v24.22.3: **4 pasaron**. Las aserciones cubren forma de filas expuestas, claves entre lote y lectura, reglas de selección, datos para la frontera de frescura y recuperación local. `node --check web/datos.mjs` pasó.
- La validación compara el adaptador con el SQL versionado y sus reglas de selección. La ejecución PostgreSQL, el acceso con la clave pública y las señales de Realtime se verificarán al integrar Supabase.
