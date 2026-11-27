# Plan para los agentes · Mini App de Telegram de SIMBIO

**Fecha:** 2026-11-25 · **Estado:** alcance aprobado el 2026-11-27 (S25), implementación pendiente · **Flujo:** [`$simbio-entrega`](agentes-simbio.md)

## 1. Objetivo

Abrir el panel de SIMBIO **dentro de Telegram**, desde el mismo bot que ya envía las alarmas (S22). El operario recibe el aviso, toca «Abrir panel» y ve el lote sin salir del chat ni instalar otra app.

La Mini App es una página web (HTML/JS, S11) que Telegram muestra en su visor. Reutiliza el adaptador de Supabase y la presentación del panel web (S20, S23). El panel consulta los datos del prototipo en modo de solo lectura (S13, RNF-002). El alta y la vinculación se procesan en el servidor.

## 2. Tramos

| Tramo | Historias | Resultado verificable | Prioridad |
|---|---|---|---|
| **MA-1 · Panel en Telegram** | HU-001 a HU-004, HU-015 y RNF-001 a RNF-008 | El botón del bot abre la Mini App con el lote activo, la última lectura, las alarmas, los actuadores y la frescura, con el tema de Telegram y desde 360 px | Primero. Incluye registro y acceso por productor |
| **MA-2 · Lotes y resumen** | HU-006 y HU-009 | Lista de lotes y resumen del lote cerrado dentro de la Mini App, con el botón Atrás de Telegram | Después de MA-1 |
| **MA-3 · Gráficas y eventos** | HU-007 y HU-008 | Gráficas con huecos y línea de tiempo del lote | Opcional. Depende del tramo Histórico de la web |

Cada tramo recorre las seis etapas del flujo. **Este plan cubre MA-1 en detalle**; MA-2 y MA-3 reutilizan el mismo paquete con sus IDs.

> **Orden de entrega.** Primero se verifica la cadena con datos ficticios. La publicación con datos de productores requiere QA de acceso por lote.

## 3. Punto de partida (lo que ya existe)

| Pieza | Ruta | Uso en la Mini App |
|---|---|---|
| Adaptador Supabase (`getSnapshot`, `subscribe`) | `web/supabase.mjs` | Se reutiliza sin cambios de contrato |
| Observador y reconciliación | `web/estado.mjs` | Se reutiliza |
| Presentación (semáforo, alarmas, variables, frescura) | `web/presentacion.mjs` | Se reutiliza; el tema se adapta por CSS |
| Datos de prueba | `web/datos.mjs` | Fixtures para desarrollar sin Supabase ni Telegram |
| Supabase simulado y prueba en Chromium | `web/tests/postgrest-falso.mjs`, `doc/qa/panel-supabase/e2e.mjs` | Base de las pruebas de MA-1 |
| Bot y avisos | `Simulacion/simbio/telegram.cpp` | El ESP32 sigue leyendo `getUpdates`. El registro requiere recibir contactos. Si el mismo bot usa un webhook, el servidor recibe las actualizaciones y el firmware debe dejar de usar getUpdates |
| Configuración del bot | `scripts/telegram-config.mjs` | Se amplía para registrar el botón de menú |

Consultar criterios: `python3 scripts/contexto.py HU-001 HU-002 HU-003 HU-004 HU-015 RNF-001 RNF-002 RNF-003 RNF-004 RNF-005 RNF-006 RNF-007 RNF-008 S13 S20 S22 S23`.

## 4. Decisiones abiertas → `simbio_herramientas`

Se resuelven antes de cerrar la SPEC. Cada una lleva la propuesta inicial, que el agente debe confirmar o corregir con fuentes oficiales (core.telegram.org/bots/webapps y la documentación de Supabase y del hosting).

| ID | Decisión | Propuesta inicial | Por qué importa |
|---|---|---|---|
| D1 | **Hosting HTTPS** | Vercel, aprobado. | La Mini App reutiliza el panel, con funciones de servidor para el acceso. |
| D2 | **Acceso privado** | Validar la firma y vigencia de `initData` en Vercel. Vincular el productor mediante el ID verificado de Telegram y su propio contacto, compartido con consentimiento. | Diseño inicial: aprobación y asignación de lotes por el equipo SIMBIO. El productor consulta únicamente los lotes asignados. |
| D3 | **Cómo se abre.** Botón de menú del bot, Main Mini App (`t.me/<bot>/<app>`) o botón en `/panel` | Botón de menú (chat privado) más el enlace directo para grupos | En los grupos, los botones `web_app` del teclado no siempre están disponibles: el aviso de alarma en el grupo del equipo necesita un enlace que funcione |
| D4 | **SDK.** Script oficial `telegram-web-app.js` o `@telegram-apps/sdk` | Script oficial, sin paso de compilación, igual que la web | Mantener HTML/JS sin dependencias (S11, S20). Confirmar la carga desde telegram.org y la versión mínima del cliente |
| D5 | **Actualización para HU-015** (menos de 10 s de Wokwi a la interfaz). Hoy la consulta es cada 10 s y Wokwi registra cada 5 s, así que el peor caso supera 10 s | Realtime sobre `lecturas` como señal de consulta más una consulta periódica de respaldo. Alternativa: consultar cada 3 s en Wokwi | Afecta también a la web (S23). Medirlo es tarea de QA |
| D6 | **Botón «Abrir panel» en los avisos del ESP32** | Agregar un enlace `t.me/<bot>/<app>` al final de las alarmas críticas (cambio de texto en `telegram.cpp`, sin librerías) | Es lo que conecta el aviso con la Mini App. Si se aprueba, es el único cambio de firmware del tramo |

Encargo sugerido:

> Usa `$simbio-entrega` y el agente `simbio_herramientas` para la Mini App de Telegram de SIMBIO (tramo MA-1, plan en `doc/mini-app-telegram-plan.md`, sección 4). Evalúa D1 a D6 con fuentes oficiales y fecha de consulta. Para D5, define la prueba mínima de latencia y su criterio. Entrega la tabla y la recomendación a planeación.

## 5. Paquetes por agente (MA-1)

### 5.1 `simbio_planificacion` · SPEC y contrato
- **Entrada:** este plan, la recomendación de herramientas, [SPEC del panel en vivo](panel-en-vivo-spec.md) y S13, S20, S22 y S23.
- **Salida:** `doc/mini-app-telegram-spec.md` con actor, alcance, estados, criterios Dado/Cuando/Entonces y tareas por capa. El contrato de datos es el mismo de la SPEC del panel y la SPEC solo agrega lo propio de Telegram:
  - estados de la Mini App: dentro de Telegram, fuera de Telegram y cliente sin soporte;
  - tema claro u oscuro según los parámetros de tema de Telegram, con contraste suficiente (RNF-004);
  - uso del área visible y del modo expandido, y botón Atrás (MA-2);
  - qué hacer con `initData` según D2.
- **Criterios de partida**, para que planeación los precise:

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| MA-01 | El bot con el botón de menú configurado | El operario toca «Panel» en el chat privado | Se abre la Mini App y muestra el mismo snapshot que la web (PV-01 a PV-03) |
| MA-02 | Un aviso de alarma crítica en el grupo del equipo | Se toca el enlace del aviso (D6) | Se abre la Mini App en el lote activo |
| MA-03 | Telegram en tema oscuro y en tema claro | Se abre la Mini App | Los colores siguen el tema y el semáforo se lee con color y texto (RNF-004) |
| MA-04 | Wokwi enviando a Supabase | Se cambia un sensor | La Mini App muestra el cambio en menos de 10 s (HU-015, D5) |
| MA-05 | La Mini App abierta | Se pierde la red o falla Supabase | Indica desconexión y marca los datos como anteriores (PV-08, RNF-008) |
| MA-06 | La URL abierta en un navegador normal | Se carga la página | Muestra cómo abrir el bot sin exponer datos privados |
| MA-07 | El código del cliente | Se inspecciona | No contiene el token del bot ni la `service_role`; solo hace GET (RNF-001, RNF-002) |

- **Casos de acceso.** Probar con dos productores. Cada uno ve sus lotes asignados; solicitar un lote ajeno directamente a la API no devuelve datos. Un productor pendiente o suspendido queda sin acceso. Rechazar un contacto ajeno y datos de Telegram inválidos o caducados. Repetir el alta conserva una única vinculación.

### 5.2 `simbio_qa_previo` · Matriz y dictamen
- **Entrada:** la SPEC de MA-1.
- **Salida:** `doc/mini-app-telegram-matriz.md` con casos MA-xx más la regresión de PV-01 a PV-10 sobre los módulos compartidos. Distinguir lo que se prueba en Chromium con el SDK simulado de lo que necesita un cliente de Telegram real (tema, botón de menú y enlace desde el grupo) o Wokwi (MA-04). Dictamen LISTO o REQUIERE AJUSTES.

### 5.3 `simbio_backend` · Datos, configuración del bot y despliegue
- **Archivos asignados:** `scripts/telegram-config.mjs` (opción para registrar el botón de menú con `setChatMenuButton`), `supabase/esquema.sql` solo si D5 pide publicar algo más en Realtime, configuración del hosting (D1) y, si se aprueba D6, `Simulacion/simbio/telegram.cpp` y `config.h` (enlace en los avisos).
- **Condiciones:** no cambiar el contrato de `getSnapshot`. Ningún secreto en el cliente. La función de Vercel conserva el token del bot como variable privada. Compilar el firmware en modo simulación y real si se toca.
- **Salida:** comandos reproducibles, la URL de prueba y el resultado de `telegram-config.mjs`.

### 5.4 `simbio_frontend` · Mini App
- **Archivos asignados:** `web/telegram/` (`index.html`, `app.mjs` y `tema.css`) y un adaptador fino `web/telegram/entorno.mjs` que aísla el SDK: tema, `ready()`, expansión y botón Atrás, con una versión simulada para pruebas.
- **Condiciones:**
  - Reutilizar `supabase.mjs`, `estado.mjs` y `presentacion.mjs`. Si necesita cambiarlos, coordinarlo y repetir la regresión PV.
  - Sin controles de simulación en producción. Datos de prueba con `?fuente=local`.
  - Liberar temporizadores al cerrar la Mini App.
- Puede avanzar en paralelo con backend usando fixtures y el SDK simulado.
- **Salida:** la Mini App funcionando en local y en Chromium, con instrucciones para abrirla en Telegram con la URL de prueba.

### 5.5 `simbio_qa_pruebas` · Ejecución
- **Salida:** `doc/mini-app-telegram-qa.md` y evidencia en `doc/qa/mini-app-telegram/`, que debe incluir:
  - un guion Chromium al estilo de `e2e.mjs`, con el SDK simulado en tema claro y oscuro;
  - capturas desde un teléfono real con Telegram;
  - la medición de MA-04 con Wokwi;
  - `node --test web/tests/*.test.mjs` y la matriz PV como regresión.
- Lo que no se pueda ejecutar queda como NO EJECUTADO, con su motivo. Dictamen RECOMIENDA INTEGRAR o PENDIENTE.

## 6. Orden y paralelismo

```text
herramientas (D1–D6) → planificación (SPEC) → QA previo (matriz) ─┬─► backend  (bot, hosting, Realtime, firmware D6)
                                                                  └─► frontend (web/telegram/ con fixtures)
                                                                          ↓ integración
                                                                   QA de pruebas → equipo decide
```

Backend y frontend no comparten archivos. El punto de unión es la URL de prueba y la configuración del adaptador.

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Preview inaccesible desde Telegram | Comprobar que el bot de prueba puede abrir el despliegue HTTPS |
| Exponer el token del bot | El token solo vive en `secrets.h` y, si D2 lo pide, como secreto del servidor. QA lo verifica con MA-07 |
| HU-015 no se cumple con consulta cada 10 s | D5: Realtime o una consulta más frecuente en Wokwi, medido por QA |
| Romper el panel web al tocar los módulos compartidos | Regresión PV-01 a PV-10 y `node --test` en cada cambio |
| Exposición entre productores | Retirar las políticas abiertas antes de cargar datos reales y verificar aislamiento de lotes, lecturas y eventos |

## 8. Cómo iniciarlo

> Usa `$simbio-entrega` para el tramo MA-1 de la Mini App de Telegram con el plan `doc/mini-app-telegram-plan.md`. Ejecuta herramientas (D1 a D6), planeación y QA previo. Deja la SPEC y la matriz en `doc/` y detente antes de cambiar código.

Después de aprobar la matriz:

> Usa `$simbio-entrega` para implementar y probar MA-1 según `doc/mini-app-telegram-spec.md` y `doc/mini-app-telegram-matriz.md`. Backend y frontend en paralelo con los archivos asignados en la sección 5 del plan.
