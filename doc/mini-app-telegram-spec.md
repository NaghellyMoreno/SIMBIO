# SPEC · MA-1 · Panel privado en Telegram

**Base** `bbfe042` · **Estado** borrador para QA previo · [Plan MA-1](mini-app-telegram-plan.md) · [Decisión S25](decisiones/04-software-firmware-y-datos.md)

El productor usa la Mini App para consultar el lote activo que el equipo SIMBIO le asignó. El equipo aprueba productores, asigna lotes y suspende accesos mediante una operación administrativa fuera del cliente Telegram. El docente o jurado prueba la cadena de Wokwi con datos sintéticos. Este tramo cubre HU-001 a HU-004, HU-015 y RNF-001 a RNF-008. El listado de lotes, las gráficas y el historial completo corresponden a MA-2 y MA-3.

## Decisiones de implementación

- Vercel sirve la página y las funciones HTTPS del mismo origen. El navegador usa el SDK oficial de Telegram. En el bot de prueba se abre desde el menú privado y desde `https://t.me/<bot>/<short_name>`. Para registrar el teléfono se requiere un cliente con `requestContact` disponible (6.9+). [Telegram Mini Apps](https://core.telegram.org/bots/webapps) · [Vercel Functions](https://vercel.com/docs/functions)
- La prueba usa un bot separado con webhook autenticado y un proyecto Supabase privado dedicado con datos sintéticos. Usar el proyecto académico para lotes privados permitiría eludir la autorización gracias a sus políticas abiertas. La migración privada debe quitar el acceso directo a tablas y vistas para `anon` y `authenticated`, mantener RLS y proveer una ingesta autenticada y acotada para la simulación. El adaptador de la Mini App consulta funciones Vercel, que aplican autorización por productor y lote. Las credenciales privilegiadas del servidor y el token permanecen en variables privadas. [Esquema académico](../supabase/esquema.sql) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- El bot existente conserva `getUpdates`. Antes de ofrecer la Mini App desde ese bot, hay que validar cómo recibirá los contactos sin interrumpir avisos ni consultas. Si se elige webhook para ese bot, el servidor debe asumir la recepción de comandos y contactos y el firmware conservar el envío. El enlace en avisos del ESP32 (D6) queda pendiente de aprobación. [Telegram Bot API](https://core.telegram.org/bots/api) · [Plan MA-1](mini-app-telegram-plan.md)
- La consulta privada parte de 2,5 s desde el cliente activo, con una solicitud en curso como máximo y limpieza al salir. La consulta periódica es una hipótesis de implementación de HU-015. Si la medición falla, se diagnostican por separado captura, ingesta y render antes de elegir otro mecanismo. [SPEC del panel](panel-en-vivo-spec.md) · [Plan MA-1](mini-app-telegram-plan.md)

## Contrato

Las rutas del cliente usan JSON, mismo origen y `Cache-Control: no-store`. Los errores devuelven `{"error":"codigo"}`, sin detalles de infraestructura. La sesión se entrega como token opaco aleatorio de 15 minutos, almacenado solo en memoria del cliente, y se transporta con `Authorization: Bearer`. El servidor almacena su digest y comprueba el estado del productor en cada consulta. Al caducar, se pide reabrir desde Telegram si la prueba inicial ya no tiene vigencia.

| Operación | Entrada y origen | Salida y fallos |
|---|---|---|
| `POST /api/telegram/session` | `{initData:string}` crudo del SDK. Verificar la firma según Telegram con el token del bot, comparación en tiempo constante, campos únicos, `auth_date` de hasta 5 min con tolerancia futura de 30 s y usuario firmado válido. Usar el ID de usuario como texto decimal. Limitar intentos y rechazar reutilizaciones de la misma prueba firmada tras emitir sesión. | 200 `{token:string,expiresAt:string,estado:string}`, con estado `sin_registro`, `pendiente`, `aprobado` o `suspendido`. 400 formato inválido, 401 firma/fecha/reutilización inválidas, 429 límite, 503 servicio indisponible. |
| `GET /api/telegram/registration` | Sesión válida. | 200 `{estado:string}` con los mismos estados. 401 sesión inválida o vencida, 503 indisponible. Evitar exponer teléfono e identificadores administrativos. |
| `POST /api/telegram/registration` | Sesión válida. Confirma el consentimiento mostrado en cliente y abre una solicitud de contacto de 5 min, vinculada al usuario firmado y al instante de creación. El cliente llama a `requestContact` tras confirmación del servidor. | 200 `{estado:string}` y, si espera contacto, `expiresAt:string`. 401, 403 si suspendido, 429 o 503. La cancelación deja el alta sin completar y la solicitud caduca. |
| `POST /api/telegram/webhook` | Actualización Telegram. Validar `X-Telegram-Bot-Api-Secret-Token`. Aceptar solo mensaje de chat privado con `from.id`, `chat.id` y `contact.user_id` iguales al usuario de la solicitud vigente; exigir `message.date` dentro de la ventana que abrió el consentimiento. | Aplicar en una transacción. Persistir teléfono como texto validado, estado `pendiente` e ID único de Telegram. Consumir solicitud e identificar duplicados por `update_id`; repetición conserva una sola vinculación y respeta decisiones previas. 200 para actualizaciones ajenas/duplicadas, 401 si secreto inválido, 503 ante fallo temporal de persistencia. |
| `GET /api/telegram/snapshot` | Sesión válida y productor aprobado. `loteId` opcional restringe la consulta a un lote activo asignado. Filtrar por asignación antes de obtener cualquiera de las filas. | 200 con el contrato compartido `{loteActivo,ultimoCerrado,lectura}`. 401 sesión, 403 estado sin acceso, 404 para ID explícito ajeno, inexistente o cerrado, 503 indisponible. Sin asignaciones, devolver las tres propiedades nulas. |

El snapshot usa los tipos, campos, nulos y orden del [contrato de datos del panel](panel-en-vivo-datos.md). Devuelve como máximo un lote activo o el último cerrado autorizado y, para el activo, la lectura con mayor `t_lote_s` del mismo ID. No requiere paginación. Proyectar solo los campos necesarios para las tarjetas; excluir UID RFID, observaciones y datos administrativos. Ejemplo para productor aprobado sin asignaciones:

```json
{"loteActivo":null,"ultimoCerrado":null,"lectura":null}
```

La persistencia administrativa registra un productor por ID y asignaciones únicas por pareja productor–lote. Las relaciones usan llaves foráneas y las operaciones de aprobación, suspensión y asignación quedan reservadas al operador autorizado. Ante una suspensión o retiro de asignación, la próxima consulta retira el dato del cliente al recibir el nuevo estado o un rechazo de autorización. Ante desconexión ordinaria, el último snapshot se puede mostrar marcado como anterior mientras la sesión sigue vigente.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| MA-01 | Productor aprobado y lote activo asignado | Abre el menú privado del bot de prueba | Ve lote, variables y unidades, semáforo y alarmas, actuadores y frescura según PV-01 a PV-08. Cero y nulo se distinguen. |
| MA-02 | Enlace directo configurado en el bot de prueba | Abre el enlace desde Telegram | Llega al panel con acceso sujeto a su propia sesión. Apertura desde aviso del bot existente queda condicionada a D6. |
| MA-03 | Telegram en tema claro u oscuro, viewport de 360 px | Abre la Mini App | Texto y señales se leen con contraste suficiente, sin desborde, con español, coma decimal, fecha AAAA-MM-DD e índice cualitativo. |
| MA-04 | Wokwi con lote sintético activo y carga normal | Cambia un sensor | El valor aparece en menos de 10 s reales desde la interacción hasta el render. Medir al menos cinco cambios distinguibles en fases distintas del ciclo y registrar cada tiempo, el máximo y la cola. |
| MA-05 | Snapshot visible | Falla la red o Supabase y luego se recupera | Indica indisponibilidad, marca datos anteriores y se reconcilia sin recarga. Tras expiración o pérdida de acceso elimina los datos del DOM. |
| MA-06 | Navegador externo o cliente Telegram sin soporte | Abre el enlace o intenta registrarse | Muestra cómo abrir el bot o actualizar Telegram sin entregar datos privados. |
| MA-07 | Artefacto del cliente y prueba directa de la API | Se inspeccionan archivos y tráfico y se envían pruebas manipuladas, caducadas y repetidas | Credenciales privadas ausentes, pruebas inválidas rechazadas y telemetría solo de lectura. |
| MA-08 | Dos productores aprobados con lotes distintos y uno pendiente o suspendido | Prueban snapshot y solicitan por API un ID ajeno | Cada aprobado obtiene solo sus datos, el ID ajeno devuelve 404 y los estados sin acceso devuelven 403. El REST directo de Supabase tampoco expone lotes ni lecturas. |
| MA-09 | Productor sin vínculo y consentimiento pendiente | Cancela, envía contacto ajeno o propio, y repite | Cancelar o contacto ajeno no crea vínculo. Contacto propio aceptado una vez pasa a pendiente. Tras aprobación y asignación obtiene acceso; al suspenderlo lo pierde. |
| MA-10 | Productor aprobado con lote asignado todavía sin lecturas, o con lote que se cierra | Consulta antes y después de la captura o del cierre | Espera la primera lectura sin datos de otro lote y muestra último cerrado autorizado cuando deja de haber activo. |

## Entrega por capa

1. QA previo deriva la matriz de MA-01 a MA-10 y registra la regresión PV-01 a PV-10. Distingue pruebas locales, de dos productores, Telegram real, Supabase privado y Wokwi.
2. Backend entrega migración privada separada, autorización, sesión, vinculación, webhook, mecanismo de ingesta, asignación administrativa y configuración Vercel. Frontend puede trabajar en paralelo con fixtures del contrato y un SDK simulado en `web/telegram/`, reutilizando estado y presentación del panel.
3. QA ejecuta la matriz sobre el mismo SHA, conserva evidencia sin información personal y registra lo que queda sin ejecutar. Desplegar con productores reales exige repetir pruebas de aislamiento, incluido REST directo y la transición del bot existente si se decide usarlo.
