# Web y Mini App sobre el mismo Supabase

**Estado:** contrato acordado · **Alcance:** HU-001, subconjunto de alarmas de HU-008 (S26), RNF-001 y RNF-003 · **Decisión:** S29.

## Actor y resultado

El usuario de la web puede monitorear los lotes que su rol le permite ver. Cada productor continúa consultando en Telegram los lotes que tiene asignados. Una escritura autorizada del dispositivo alimenta a ambos clientes en el mismo proyecto Supabase. El control del proceso sigue en el ESP32 (S5, S11, S13 y S25–S28).

El tramo preserva el panel en vivo, la búsqueda y paginación de alarmas y el modo de demostración explícito. Incluye la transición de la ingesta a la ruta autenticada existente cuando la fuente aún usa la clave pública. El histórico completo de eventos, la administración visual de cuentas y las órdenes remotas quedan fuera del tramo. La historia puede probarse con un dispositivo, dos identidades y dos lotes.

## Acceso acordado

El equipo SIMBIO accede al panel web con correo y contraseña de una cuenta de Supabase Auth provisionada por el equipo. La autorización de lectura requiere que el UUID de la cuenta figure en una lista privada gestionada por el operador. Las cuentas de productores no adquieren acceso a la web por existir en Telegram. La web permite leer la telemetría común a los miembros autorizados y la Mini App mantiene el alcance por lotes asignados. El bot elegido es `@ProyectoSIMBIO_bot`. El firmware recibe actualizaciones de Telegram con `getUpdates` y la Mini App necesita recibir contactos. Telegram excluye el uso simultáneo de `getUpdates` y un webhook para el mismo bot. Se conserva `getUpdates` en producción hasta acordar, implementar y validar una sola ruta de recepción para comandos y contactos. No se activa un webhook remoto en este tramo.

La web usa la clave publicable y el JWT de Supabase Auth. Conserva el JWT y su vencimiento únicamente en memoria y vuelve a solicitar el ingreso al vencer. El módulo elimina la sesión local al cerrar y al perder acceso. Los miembros autenticados reciben únicamente permisos de lectura de telemetría y las políticas RLS aplican la lista privada sobre cada tabla. `ultima_lectura` conserva `security_invoker`. El acceso por clave publicable sin sesión, las escrituras de usuarios web y la lectura de la lista privada quedan denegados. La clave de servicio solo se utiliza del lado servidor.

## Contrato de datos y estados

Las operaciones conservan la interfaz de los adaptadores del [panel en vivo](panel-en-vivo-spec.md) y el [historial](historial-alarmas-spec.md). La fuente es el proyecto privado común con `lotes`, `lecturas`, `eventos` y `ultima_lectura`. Las autorizaciones deben verificarse en servidor o en las políticas de la base antes de entregar cada recurso. La vista `ultima_lectura` usa `security_invoker` y sus permisos dependen de los subyacentes.

| Operación | Contrato |
| --- | --- |
| Ingreso web | Supabase Auth valida correo y contraseña de cuenta provisionada. La web recibe el JWT y su vencimiento y verifica `web_puede_leer()` antes de iniciar las consultas. Un ingreso denegado deja la vista de acceso sin contenido privado. |
| `web_puede_leer()` | RPC sin argumentos, sujeto al JWT del usuario. Devuelve un booleano determinado por `auth.uid()` y la lista privada. Se consulta al abrir sesión y al actualizar el panel como máximo cada 10 s. Una respuesta negativa o una sesión inválida detiene las consultas y limpia la vista. |
| `getSnapshot()` | `{loteActivo, ultimoCerrado, lectura}`, con cada campo anulable. Activo por inicio descendente con nulos al final, creación descendente e ID ascendente. Sin activo, elegir el último cierre por fecha descendente con nulos al final, creación descendente e ID ascendente. Lectura del activo según `ultima_lectura`. |
| `getLotePorId(id)` | ID de texto, estado, inicio y fin con fecha o nulo e indicador de hora estimada. Devuelve nulo si no existe en el conjunto autorizado. |
| `getPaginaAlarmas(loteId, cursor)` | `{eventos, cursorSiguiente}`. Solo `alarma_critica`, `aviso` y `alarma_resuelta`. Hasta 25 eventos y una fila adicional para determinar si hay otra página. Orden por `t_lote_s` ascendente, nulos al final, e ID ascendente. Cursor con `loteId` texto, `tiempoLote` entero o nulo e `idCursor` decimal en texto. Cursor nulo al terminar. |
| `subscribe(onChange)` | Reconsulta cada 10 s mientras hay observadores. Libera recursos al cerrar o al perder autorización. HU-001 admite 60 s como máximo. |
| Ingesta | El firmware conserva el cuerpo, los conflictos y el reenvío. El proxy existente acepta escrituras autenticadas de lotes, lecturas y eventos y escribe en la misma base que consultan ambos paneles. |

Ejemplo de lote sin datos autorizados: `{"loteActivo":null,"ultimoCerrado":null,"lectura":null}`. Ejemplo de historial sin alarmas: `{"eventos":[],"cursorSiguiente":null}`. Si un despliegue privado tiene configuración incompleta, muestra el error. El modo privado se selecciona con `SIMBIO_WEB_ACCESS=equipo` en el proyecto Vercel de la web. Durante la transición, el despliegue puede conservar el acceso directo mediante su configuración anterior. En modo privado, la demostración solo se activa explícitamente y queda señalizada como sintética.

Para la web privada, distinguir sin sesión, sesión válida sin permiso, carga, sin lote, sin lecturas, error temporal y sesión expirada. La RPC devuelve `false` para una cuenta autenticada sin membresía. Un 401 indica una sesión inválida. La consulta puntual de un lote fuera del alcance se comporta como lote inexistente. Tras revocar acceso o cerrar sesión, retirar lecturas e historial y descartar respuestas de peticiones iniciadas antes del cambio. Un fallo transitorio del servicio conserva la última captura autorizada con el aviso existente.

## Criterios de aceptación

| Caso | Dado / Cuando / Entonces |
| --- | --- |
| WC-01 | Dado un lote visible para la web y un productor asignado a ese lote, cuando un dispositivo autorizado registra una lectura, ambos canales muestran el mismo ID y los mismos valores. La web se actualiza en hasta 60 s. |
| WC-02 | Dada una identidad anónima, sin permiso o suspendida, cuando solicita un snapshot, un ID o páginas de alarmas, la respuesta no entrega telemetría fuera del permiso acordado. Repetir con REST directo y una clave publicable. |
| WC-03 | Dados dos productores con asignaciones diferentes, cuando abren la Mini App y consultan sus lotes, cada uno recibe solo los asignados y pierde el acceso cuando se suspende. |
| WC-04 | Dado un lote activo sin lectura, un último lote cerrado y un lote con más de 25 alarmas, cuando el usuario permitido recorre esos escenarios, la web conserva vacíos, búsqueda, paginación y cursores. Las fechas estimadas conservan el indicador de RNF-003. |
| WC-05 | Dada una consulta en curso y una sesión que vence o pierde permiso, cuando llega el vencimiento o el siguiente ciclo de autorización de hasta 10 s, se ocultan los datos privados. Una respuesta anterior tardía no vuelve a mostrarlos. |
| WC-06 | Dado un dispositivo con credencial válida, cuando inicia un lote, reenvía una lectura y registra un evento, la base conserva idempotencia y orden. Con clave pública o incorrecta se rechaza la escritura. |

## Dependencias y orden de transición

1. **Planeación y QA previo.** Probar el contrato con cuentas de equipo provisionadas y sin membresía. Confirmar el proyecto destino y la continuidad de la telemetría antes de cualquier cambio en el servicio activo.
2. **Backend.** Aplicar `supabase/web-equipo.sql` después de `supabase/ma1-privado.sql` para configurar la autorización web y los permisos mínimos sobre la base privada. Mantener los permisos de Telegram por asignación y el proxy de ingesta. Verificar aislamiento y escrituras en un entorno de prueba antes de tocar el proyecto activo.
3. **Frontend.** Conservar el adaptador y las pantallas actuales, integrar Supabase Auth y el JWT en memoria y probar sesión, errores y descarte de respuestas tardías.
4. **Operación.** Inventariar lectores y escritores del proyecto actual y verificar respaldo. Si ese proyecto queda como base común, preparar previamente cuentas, cambios de conexión y ruta de ingesta. En la ventana de cambio aplicar las restricciones, configurar los clientes y comprobar la ingesta antes de validar ambos paneles. Si se elige un proyecto distinto, preparar copia de lotes, lecturas y eventos con claves y conteos comprobados; definir pausa de escritura y traspaso final. Confirmar el plan de recuperación sin reabrir permisos a telemetría privada.
5. **QA ejecutado.** Registrar evidencia de escritura única, coincidencia entre paneles, separación de productores, lectura web permitida y rechazo a usuarios sin permiso. La migración del entorno activo queda sujeta a una verificación previa con datos de prueba. Verificar que el cambio no altera el comportamiento actual de `@ProyectoSIMBIO_bot`. La aceptación con ese bot queda pendiente hasta validar cómo recibirá comandos y contactos.

## Configuración del entorno común

- Preparar `esquema.sql` únicamente si el proyecto destino aún no tiene el esquema. Aplicar `ma1-privado.sql` y luego `web-equipo.sql`. En un proyecto con telemetría previa, verificar primero el respaldo y las consultas afectadas por el cambio de permisos.
- En Supabase Auth, provisionar las cuentas de correo y contraseña del equipo. En el SQL Editor, agregar el UUID visible en **Authentication → Users** a la tabla privada. Para revocar, eliminar ese UUID de la tabla. La política lo aplica en la siguiente consulta.

  ```sql
  insert into web_privado.equipo (usuario)
  values ('<uuid-de-la-cuenta-auth>'::uuid)
  on conflict do nothing;
  ```

- En el proyecto Vercel del **panel web**, configurar `SIMBIO_WEB_ACCESS=equipo`, `SIMBIO_WEB_SUPABASE_URL` y `SIMBIO_WEB_SUPABASE_PUBLISHABLE_KEY`, y volver a desplegar. El proyecto web mantiene `web/` como raíz.
- En el proyecto Vercel de **MA-1**, configurar `MA1_SUPABASE_URL` con la misma Project URL y `MA1_SUPABASE_SERVICE_ROLE_KEY` con la clave de servicio de ese proyecto. La [guía de MA-1](mini-app-telegram-backend.md) describe las demás variables. La Mini App mantiene la raíz del repositorio como raíz de despliegue.
- Antes de cerrar las escrituras públicas, verificar en un entorno de prueba que la compilación del dispositivo usa el origen del proyecto Vercel de MA-1 como `SUPABASE_URL` y la credencial de ingesta asociada como `SUPABASE_KEY`. Mantener el mismo identificador configurado para el dispositivo. Comprobar que los lotes y lecturas de prueba se registran en el proyecto común.

Fuentes: [HU/RNF](contexto-app-historias-de-usuario.md), [decisiones S5, S11 y S25–S29](decisiones/04-software-firmware-y-datos.md), [esquema base](../supabase/esquema.sql), [migración privada](../supabase/ma1-privado.sql).
