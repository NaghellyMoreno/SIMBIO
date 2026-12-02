# SPEC · Acceso directo al prototipo SIMBIO

**Tramo** HU-001 a HU-004 y S26 · **Fecha** 2026-12-01.

Una persona que evalúa el prototipo abre el mismo panel desde el navegador o el perfil del bot de Telegram. Puede consultar la telemetría y las alarmas sin iniciar sesión, registrarse ni compartir su contacto. El panel conserva la lectura de Supabase según S5 y S11 y el control permanece en el ESP32. Este alcance actualiza el flujo de apertura de S25 y S29 durante la etapa de prototipo.

## Decisiones de implementación

- Usar un único despliegue público del panel académico en Vercel con raíz `web/`. La Mini App principal apunta a la URL HTTPS del panel. Se abre desde el perfil del bot o desde `https://t.me/ProyectoSIMBIO_bot?startapp` una vez configurada.
- El modo clásico consume la fuente académica con URL de Supabase y clave anon o publishable. Ambas variables vacías activan la demostración identificada con datos ficticios. La configuración incompleta debe fallar en el build.
- Publicar solo una fuente de telemetría destinada a la etapa académica. El esquema clásico existente concede escritura a la clave pública usada por el firmware. Si la base disponible contiene datos privados o se requiere limitar los permisos del visitante a solo lectura en la base, usar demostración mientras se habilita una fuente académica apta. El panel solo ejecuta consultas.
- Configurar la URL de la Mini App principal mediante BotFather. La apertura del panel utiliza HTTPS y la lectura REST. Para este flujo de Telegram basta conservar la recepción actual del firmware mediante `getUpdates`. [Mini App principal de Telegram](https://core.telegram.org/bots/webapps#launching-the-main-mini-app).

## Contrato de lectura

| Operación | Selección | Retorno |
|---|---|---|
| Captura del panel | `lotes` activos por inicio descendente con nulos al final, fecha de creación descendente e ID ascendente. Cuando hay activo, leer `ultima_lectura` de ese lote, que elige el mayor `t_lote_s`. Si falta activo, seleccionar el último cerrado por fin descendente con nulos al final, creación descendente e ID ascendente. | `{ loteActivo, ultimoCerrado, lectura }` con cada elemento ausente representado por `null`. ID de lote textual, mediciones numéricas, actuadores booleanos, captura e ingesta con zona horaria. Los nulos conservan el estado de dato no disponible. |
| Búsqueda del lote | `lotes` filtrado por ID textual exacto. | `{ id, estado, inicio, fin, inicio_estimado }` o `null`. Inicio y fin pueden ser nulos. |
| Historial de alarmas | `eventos` del lote, tipos `alarma_critica`, `aviso` y `alarma_resuelta`. Orden por `t_lote_s` ascendente con nulos al final e ID ascendente. | Hasta 25 filas con UID, lote, tiempo relativo, captura, indicador de hora estimada, tipo y detalle. Cursor por lote, tiempo relativo nullable e ID bigint en texto. Cursor final `null`. |

El adaptador existente consulta cada 10 s y distingue desconexión de respuesta inválida o error HTTP. El panel muestra carga, ausencia de lote o lecturas, último dato previo ante desconexión y error según corresponda. Caso mínimo para fixtures con el lote `MM-20261113-144205` activo y `lectura: null`: ambos accesos muestran el ID y esperan la primera lectura. [Contrato de panel](panel-en-vivo-spec.md) · [Historial](historial-alarmas-spec.md) · [Esquema](../supabase/esquema.sql).

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| AD-01 | Un despliegue público de prototipo | Abro la portada en una sesión nueva | Veo el panel directamente y puedo consultar la captura y el historial disponible. |
| AD-02 | El bot tiene configurada su Mini App principal con la URL HTTPS del panel | Abro la Mini App desde el perfil del bot o su enlace en Telegram móvil | Veo la misma interfaz y fuente que en la web sin formulario de registro, solicitud de contacto ni inicio de sesión. |
| AD-03 | La fuente académica contiene un lote activo | Llega una nueva lectura | Ambos accesos muestran el mismo ID, mediciones y estados en hasta 60 s desde que el dato está disponible. |
| AD-04 | Ambas variables de Supabase están vacías | Abro el panel desde ambos accesos | La demostración se identifica y presenta datos ficticios. |
| AD-05 | El bot sigue atendido por el firmware | Abro la Mini App y luego ejecuto un comando existente | Ambos recorridos funcionan y el firmware sigue recibiendo el comando. |

## Dependencias y verificación

- Frontend y Vercel reutilizan el panel y su build. La entrada del bot depende de una URL pública ya desplegada.
- Datos verifica la disponibilidad de una fuente académica con las consultas existentes. El modo demostración permite verificar la apertura mientras se habilitan datos en vivo.
- QA verifica el artefacto de Vercel y ejecuta AD-01 a AD-05 con navegador, Telegram móvil y la fuente correspondiente. Registrar la prueba real de Telegram y del firmware cuando estén disponibles.

## QA previo

**Dictamen · LISTO para implementación.** La aceptación con datos en vivo requiere comprobar que la fuente está destinada al prototipo y que sus permisos coinciden con el uso académico acordado. Los casos de esta matriz están pendientes de ejecución.

| Caso y criterio | HU/RNF | Riesgo y nivel | Preparación y entrada | Resultado esperado | Evidencia requerida |
|---|---|---|---|---|---|
| AD-Q01 · AD-01 | HU-001 a HU-004, RNF-003, RNF-004, S26 | Regresión en acceso y lectura · navegador | Abrir `/` con navegador limpio. Usar un lote conocido con alarma y hora estimada. Buscar su ID en el historial. | Aparece el panel sin autenticación. Muestra lote, mediciones con unidades, actuadores, alarma con texto y hora estimada. La búsqueda exacta carga el historial. | Captura y solicitudes de red del artefacto. |
| AD-Q02 · AD-02 | HU-001, RNF-001 | Integración de Telegram · navegador y dispositivo | Desplegar el mismo panel y configurar en BotFather su URL HTTPS con `?telegram=1`. Abrir desde perfil y enlace en Telegram móvil. Simular también un fallo de carga del SDK en navegador. | Telegram abre el mismo panel y fuente sin pedir registro ni contacto. Si el SDK carga, se invoca `ready()` cuando el panel está disponible. Si falla, el panel se presenta y sigue consultando. La portada normal abre sin cargar el SDK. | Solicitudes de red con SDK controlado y grabación de apertura en Telegram móvil. |
| AD-Q03 · AD-03 | HU-001 a HU-004 | Lecturas divergentes o atrasadas · integrado | Abrir web y Telegram apuntando a la misma fuente académica. Iniciar con lote activo sin lectura y emitir una lectura nueva con actuadores conocidos. | Ambas pantallas muestran primero el lote en espera y después el mismo ID y valores dentro de 60 s desde que la lectura está disponible. | Registro de disponibilidad en la fuente y marcas de tiempo en ambos clientes. |
| AD-Q04 · AD-04 | HU-001, RNF-001 | Fuente incorrecta o clave privilegiada expuesta · build y navegador | Empaquetar con ambas variables de Supabase vacías, con solo una de ellas y con una clave privilegiada. Abrir la demo en web y en la URL de Telegram. | La configuración vacía permite ver datos ficticios identificados. La incompleta y la privilegiada fallan en el build. | Resultado de cada build, inspección de la configuración pública y captura de demo. |
| AD-Q05 · AD-05 | RNF-002, S22 | Interrupción de comandos · integrado | Conservar `getUpdates`. Abrir la Mini App, volver al bot y enviar un comando existente como `/estado`. | El panel consulta telemetría y el firmware sigue recibiendo y respondiendo el comando. | Grabación del perfil y conversación de prueba, más registro de recepción. |

## QA ejecutado · 2026-12-01

**Dictamen · RECOMIENDA INTEGRAR.** Verifiqué el artefacto estático generado con `node empaquetar-web.mjs` desde una copia temporal de `web/`, servido en localhost. Usé Playwright con Brave (Chromium), resolución de 400 × 800, SDK interceptado y una API REST sintética. La revisión base fue `6b939e1` con el cambio de apertura directa de `web/panel.mjs`.

| Caso | Resultado local | Evidencia y alcance |
|---|---|---|
| AD-Q01 | PASA para apertura y consulta de historial en el escenario de prueba | En `/?escenario=historial-alarmas` aparecen el lote y los eventos. El formulario de acceso permanece oculto. Las pruebas Node cubren la consulta por ID y la paginación del historial. Queda verificar la portada de Vercel. |
| AD-Q02 | PASA con el SDK controlado | La portada deja en cero las solicitudes al SDK. Con `?telegram=1`, el stub recibe `ready()` con el panel visible. Al bloquear la solicitud, siguen visibles el lote y los eventos. NO EJECUTADO desde el perfil o enlace de Telegram móvil. |
| AD-Q03 | PASA con fuente sintética | Abrí dos páginas sobre el mismo origen REST, una con `?telegram=1`. Ambas muestran el lote `MM-20261113-144205` antes de publicar la lectura en el fixture y actualizan el valor medido de pH a 6,45 en 10,4 s. El servidor de prueba recibió solo consultas GET. NO EJECUTADO con Supabase y Wokwi reales. |
| AD-Q04 | PASA en build y navegador | Con ambas variables vacías, el artefacto exporta URL y clave vacías en modo clásico. Ambas URLs muestran la misma demostración y el mismo contenido del lote. El build falla con solo URL y con una clave de tipo `sb_secret_`. |
| AD-Q05 | NO EJECUTADO en el bot | Requiere probar la apertura seguida de `/estado` en el bot configurado y observar la respuesta del firmware. |

Regresión Node mediante `node --test web/tests/*.test.mjs web/telegram/*.test.mjs server/telegram/tests/*.test.mjs` con **28 de 28 pruebas aprobadas**.
