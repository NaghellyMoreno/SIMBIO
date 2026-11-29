# QA previo · Web y Mini App sobre el mismo Supabase

**Contrato:** [SPEC de base compartida](web-supabase-compartido-spec.md) · **Decisión:** S29 · **Revisión:** 2026-11-29

**Dictamen previo:** listo para implementación en local. El corte al proyecto activo requiere confirmar la ruta de ingesta y el plan de continuidad. La recepción de contactos del bot real queda pendiente hasta resolver el uso de `getUpdates`. Esta matriz describe resultados esperados.

| Caso | Preparación y acción | Resultado esperado | Entorno |
| --- | --- | --- | --- |
| WC-01 | Preparar una cuenta Auth con membresía y un productor aprobado que comparte lote con el panel. Escribir una lectura nueva una vez mediante el proxy con clave de dispositivo. Consultar ambos consumidores. | Ambos ven el mismo lote y valores. La web actualiza en hasta 60 s. La tabla tiene una sola lectura para la clave de conflicto. | SQL y adaptadores locales. Prueba con el despliegue y Telegram antes del corte. |
| WC-02 | Aplicar esquema base, `ma1-privado.sql` y `web-equipo.sql`. Usar clave publicable sola, JWT de miembro, JWT válido sin membresía y JWT expirado. Consultar RPC, lotes, vista y eventos. Intentar una escritura con cada rol web. | La sesión de miembro recibe `true` y puede leer. Un usuario autenticado sin membresía recibe `false` y carece de acceso a las filas. El rol anónimo carece de permiso para ejecutar la RPC y leer telemetría. Ningún rol web puede escribir ni leer el registro privado de miembros. | Roles PostgreSQL y API PostgREST en prueba. |
| WC-03 | Asignar lotes distintos a dos productores y suspender uno. Consultar con sus sesiones de Telegram y comparar con la autorización web. | La Mini App limita acceso por asignación y suspensión. Una cuenta de web sin membresía no adquiere acceso por el alta de Telegram. | SQL y funciones locales. La validación con el bot real requiere resolver la recepción de contactos. |
| WC-04 | Abrir el panel con cuenta autorizada. Cubrir activo sin lectura, cerrado reciente y 26 alarmas, incluidas fechas estimadas e ID bigint. | Se conservan los vacíos, búsqueda, orden, cursor exacto y segunda página. Hora estimada sigue señalizada. | Adaptador y navegador. |
| WC-05 | Iniciar sesión y cargar datos. Revocar la membresía durante una consulta, vencer el JWT o cerrar sesión. Liberar una respuesta retenida mientras aparece la vista de ingreso. | El panel verifica membresía cada 10 s como máximo durante el sondeo. La revocación, vencimiento y cierre limpian datos y consultas. La respuesta anterior no se vuelve a mostrar. | Navegador con reloj y red controlados. |
| WC-06 | Publicar lote, lectura, reenvío y evento con la clave de dispositivo. Repetir con clave incorrecta y clave publicable. | La clave válida conserva la idempotencia. Las otras son rechazadas. La lectura común desde ambos canales funciona después de repetir el envío. | Proxy local con prueba SQL y prueba de ingesta con datos sintéticos antes del corte. |
| WC-07 | Empaquetar la web con configuración académica, modo `equipo`, modo `equipo` con configuración incompleta y visitar `?fuente=local`. | Se conserva el despliegue académico durante la transición. El modo equipo muestra el ingreso y no se degrada a datos de prueba por error de configuración. La simulación explícita permanece identificada. | Build y navegador. |

La validación remota de `@ProyectoSIMBIO_bot` requiere comprobar los comandos del firmware, los contactos y que exista una sola ruta de recepción. En este tramo se comprueba que no cambia su configuración de webhook. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)

## QA ejecutado

- **Node:** 28 pruebas pasaron para el panel, el historial, el acceso, la ingesta simulada y la Mini App.
- **PostgreSQL 17 desechable:** pasaron las verificaciones de MA-1 antes y después de la migración web, y las de membresía, aislamiento y revocación de `web-equipo-pruebas.sql`.
- **Chromium con respuestas controladas:** pasaron el ingreso permitido y denegado, el JWT de la cuenta en las consultas, el mantenimiento de la última captura ante un 503, la limpieza por revocación y expiración, el descarte del historial tardío y la demostración explícita. Pasaron las regresiones del historial y del artefacto de la Mini App.
- **Pendiente:** validar una lectura única en los dos clientes con la base común, el dispositivo y el bot reales. El modo clásico permanece como valor predeterminado hasta el corte.
