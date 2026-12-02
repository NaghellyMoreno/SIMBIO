# 04 · Software: firmware, simulación, base de datos y frontend

**Estado:** vigente · **Última actualización:** 2026-12-01
**Componentes:** [firmware y simulación](../../Simulacion/README.md), [esquema Supabase](../../supabase/esquema.sql) y [diseño de interfaz](../../diseno/).

## Decisiones
| # | Decisión | Fecha | Motivo / alternativa descartada |
|---|---|---|---|
| S1 | **Arduino IDE 2** compila y exporta el binario; **Wokwi para VS Code** lo simula | 2026-11-13 | Wokwi no tiene extensión para Arduino IDE. Se descartó **PlatformIO** |
| S2 | **Un solo firmware** para simulación y prototipo real: `#define SIMBIO_SIM 1/0` en `simbio/config.h` (macro `SIM_O_REAL`) | 2026-11-13 | Evita mantener dos versiones |
| S3 | En Wokwi: DHT22 en lugar de DHT11, potenciómetro como sonda de pH, MQ-2 genérico como MQ-135, LEDs en lugar de cargas de 110 V, tiempos acelerados; el tanque se maneja con los deslizadores (sin modelo térmico) | 2026-11-13 | Limitaciones de Wokwi |
| S4 | Compatible con núcleo ESP32 **2.x y 3.x** | 2026-11-13 | — |
| S5 | Base de datos: **Supabase** (PostgreSQL + API REST). Tablas `lotes`, `lecturas`, `eventos`; vista `ultima_lectura` para web y app. Esquema en `supabase/esquema.sql`. Solo clave anon/publishable, nunca `service_role` | 2026-11-13 | Plan gratuito. Firebase quedó como alternativa descartada |
| S6 | Envío a la nube en una tarea aparte (núcleo 0); **cola offline** en `/cola.txt` de la SD (o RAM), sin duplicados (`unique (lote_id, t_lote_s)`) | 2026-11-13 | El control nunca se detiene sin red |
| S7 | Trazabilidad: lote identificado por tarjeta RFID; ID `MM-AAAAMMDD-HHMMSS`; cada registro guarda `t_lote_s` y `ts_estimada` | 2026-11-13 | Consecuencia de H9 (sin RTC) |
| S8 | Estado del lote y última hora en la flash: el lote **se reanuda** tras un reinicio | 2026-11-13 | Robustez |
| S9 | Calibración de pH de 2 puntos (buffers 7 y 4) con DIP, guardada en flash y validada (pendiente 100–250 mV/pH) | 2026-11-13 | — |
| S10 | Semáforo: verde OK, amarillo aviso, rojo + buzzer crítico. Alarmas como máscara de bits (ver README) | 2026-11-13 | — |
| S11 | Frontend: **web (HTML/JS) + app** leyendo `ultima_lectura`. La plataforma Android se define en S21. | 2026-11-05 | Contrato compartido por los clientes |
| S12 | **Sketches de prueba por tramo** en `Simulacion/pruebas_por_tramo/` (T02 a T09). Entregan los valores de `config.h`: `RELE_ACTIVO_ALTO` (8a), `DIST_SENSOR_FONDO_CM` y `AREA_TANQUE_CM2` (5), `SERVO_CERRADO_GRAD`/`SERVO_ABIERTO_GRAD` (9), `DOSIS_ABIERTA_MS` real (11). El firmware principal pasa a `SIMBIO_SIM 0` en el tramo 10 | 2026-11-18 | Montaje paso a paso (guía de montaje por tramos) |
| S13 | **Alcance propuesto de web y app** en [../contexto-app-historias-de-usuario.md](../contexto-app-historias-de-usuario.md): solo lectura de Supabase (panel en vivo, semáforo y alarmas, histórico, gráficas, eventos, CSV, completitud) más observaciones del lote; **sin órdenes al prototipo** (el control queda en el ESP32 y la consigna en LabVIEW por Modbus). 16 historias (HU-001 a HU-016) con prioridad A/B/C según M3. *Propuesta: pendiente de revisión del equipo* | 2026-11-21 | Pedido de Karen; precisa S11 |
| S14 | Desarrollo por tramos con un contrato verificable por tramo. Ver [Agentes para construir SIMBIO](../agentes-simbio.md). | 2026-11-21 | Alinear planeación, implementación y QA con el material del curso y evitar duplicar contexto |
| S15 | Agente de evaluación de herramientas para las decisiones tecnológicas abiertas. Entrega la comparación y sus fuentes a planeación. | 2026-11-21 | Evaluar compatibilidad, costo y esfuerzo antes de adoptar herramientas |
| S16 | Consultas locales por IDs y traspasos con referencias entre agentes. Ver [herramientas de contexto](../agentes-simbio.md#herramientas-para-reducir-contexto). | 2026-11-21 | Reducir el volumen de requisitos y resultados repetidos entre etapas |
| S17 | ~~El prototipo visual y los recursos de marca se organizan en `public/`.~~ Reemplazada por S19 (2026-11-21). | 2026-11-21 | Compartir una referencia visual de la web y la app. |
| S18 | Las credenciales se configuran localmente en `Simulacion/simbio/secrets.h` a partir de la plantilla versionada. Las exportaciones de Arduino IDE se generan localmente para Wokwi. | 2026-11-21 | Mantener credenciales fuera de Git y evitar versionar archivos de compilación |
| S19 | Separar [Supabase](../../supabase/), [diseño](../../diseno/) y herramientas de desarrollo de [firmware y simulación](../../Simulacion/). Mantener una sola copia de cada perfil y habilidad en la ruta que carga Codex. | 2026-11-21 | Compartir el esquema entre firmware y clientes y ubicar futuros cambios por componente |
| S20 | Primer tramo [web](../../web/) de HU-001 a HU-004 con HTML/JS, un adaptador de consulta y suscripción y datos ficticios compatibles con el esquema. El panel evalúa la frescura por hora de captura y conserva la hora de ingesta para trazabilidad. Ver [SPEC](../panel-en-vivo-spec.md). | 2026-11-21 | Reproducir los estados del panel y validar el contrato antes de conectar Supabase |
| S21 | Desarrollar la app Android de SIMBIO con **Flutter**. | 2026-11-21 | Plataforma elegida para el cliente Android. |
| S22 | **Avisos por Telegram desde el ESP32** (firmware 1.1.0, `telegram.cpp`): Bot API por HTTPS, sin servidor intermedio ni librería nueva. Avisa de alarmas (críticas, avisos y solución de críticas), inicio/cierre/reanudación de lote, dosis y calibración. Comandos **solo de consulta** (`/estado`, `/alarmas`, `/lote`, `/ayuda`), respetando S13. Solo responde a `TELEGRAM_CHAT_ID` (privado o grupo). Corre en la tarea de red del núcleo 0 con cola de 12 mensajes; anti-repetición por alarma (`TG_REPETIR_S`). Token y chat en `secrets.h` (S18). Ver [integración](../integracion-supabase-telegram.md) | 2026-11-25 | Pedido de Naghelly: conexión con Telegram. Se descartó enviarlo desde Supabase (Edge Function + webhook): agrega infraestructura y no avisaría sin Supabase. También se descartó la librería UniversalTelegramBot: ArduinoJson y HTTPClient ya bastan |
| S24 | ~~ **Mini App de Telegram** (*propuesta, pendiente de aprobación del equipo*): página HTML/JS en `web/telegram/` que reutiliza el adaptador y la presentación del panel web, se abre desde el bot de S22 y solo lee (S13). Tramos MA-1 a MA-3 y decisiones abiertas D1 a D6 (hosting, acceso con `initData`, forma de apertura, SDK, actualización para HU-015 y enlace en los avisos) en el [plan](../mini-app-telegram-plan.md)~~ Reemplazada por S25 (2026-11-27). | 2026-11-25 | Pedido de Naghelly. Lleva el panel al mismo canal donde llegan las alarmas sin instalar otra app; complementa, no reemplaza, la app Flutter (S21) |
| S25 | **Mini App en Vercel con acceso privado por productor.** Registro con el número compartido por el productor y vinculación mediante ID de Telegram verificado. Consulta de lotes asignados. | 2026-11-27 | Alcance del flujo privado, aplazado durante el prototipo por S30 (2026-12-01). Ver [plan](../mini-app-telegram-plan.md). |
| S26 | **Historial de alarmas por lote en el panel web.** La fuente consulta avisos, críticas y resoluciones de `eventos` por lote, con páginas de 25 y cursor por tiempo del lote e ID. El identificador bigint se proyecta como texto decimal para conservar su precisión. La fuente local implementa el mismo contrato. | 2026-11-28 | Cubre el subconjunto de alarmas de HU-008 y conserva la vista HU-002. Ver [SPEC](../historial-alarmas-spec.md). |
| S27 | **Backend de prueba privado para MA-1**. Vercel valida sesiones de Telegram y consultas por asignación. Supabase dedicado retira el acceso público a la telemetría y Wokwi escribe mediante un proxy con clave propia. | 2026-11-28 | Permite probar dos productores y el webhook sin cambiar el bot ni el Supabase académico. Ver [guía del backend](../mini-app-telegram-backend.md). |
| S28 | **Cliente de prueba de MA-1**. El panel privado usa el SDK oficial, la API del mismo origen y una sesión en memoria. Consulta cada 2,5 s mientras está visible y retira la telemetría cuando vence la sesión o se pierde el acceso. | 2026-11-28 | Reutiliza la presentación web y distingue consentimiento, aprobación, desconexión y datos anteriores. |
| S29 | **Supabase compartido entre el panel web y MA-1.** La web se reserva a cuentas Supabase Auth del equipo SIMBIO autorizadas por UUID y con acceso de solo lectura mediante RLS. La Mini App conserva lotes asignados por productor y se destina a `@ProyectoSIMBIO_bot`. | 2026-11-29 | Corte privado aplazado durante el prototipo por S30 (2026-12-01). La recepción de contactos debe coordinarse con `getUpdates` antes de activar el webhook. Ver [SPEC](../web-supabase-compartido-spec.md). |
| S30 | **Acceso directo al prototipo.** La web y la Mini App principal de Telegram usan el panel del proyecto Vercel con raíz `web/`. El prototipo usa el modo clásico con datos académicos o la demostración. Se abre sin cuenta ni registro. | 2026-12-01 | Pedido de Naghelly. El perfil del bot abre el panel por HTTPS y el firmware sigue atendiendo los comandos con `getUpdates`. Ver [SPEC](../prototipo-acceso-directo-spec.md). |
| S23 | **Panel web conectado a Supabase** (`web/supabase.mjs`): mismo contrato que el adaptador local (S20), consulta REST con la clave pública cada **10 s** (PV-04 pide ≤ 60 s), solo GET. Configuración en `web/config.mjs` (ignorado por Git, plantilla `config.example.mjs`); sin él o con `?fuente=local` se usan los datos de prueba. Realtime queda opcional: `lotes` no está publicado y la consulta periódica cumple el criterio | 2026-11-25 | Pendiente de S20. Probado con un PostgREST simulado y Chromium; falta verificar contra el proyecto real |

## Parámetros de control (prototipo real; ajustables en `config.h`)
| Parámetro | Real | Wokwi |
|---|---|---|
| Setpoint temperatura | 30 °C ± 0,5 (histéresis) | igual |
| T máxima (bloquea calentador) | 38 °C | igual |
| Nivel mínimo (bloquea calentador) / máximo (no dosifica) | 19 cm / 26 cm | igual |
| Ciclo de aire | 15 min ON / 15 min OFF | 20 s / 20 s |
| Dosis de melaza | cada 24 h, 8 s abierta | cada 90 s, 3 s |
| Registro | cada 60 s | cada 5 s |
| pH crítico / aviso | < 3,0 / > 6,5 después de 48 h | igual / tras 120 s |
| Gracia de temperatura | 2 h | 60 s |
| Índice de gas para aviso | 60 (0–100) | igual |

Enclavamientos del calentador: no enciende con nivel bajo, sin lectura de nivel o temperatura, ni por encima de 38 °C.

## Pendiente
- Compilar en Arduino IDE y reportar errores (solo se revisó con g++ y cabeceras simuladas).
- ~~Compilar en Arduino IDE~~ Hecho el 2026-11-25 con el arduino-cli de Arduino IDE 2 (núcleo 3.3.12), modos simulación y real.
- Crear el proyecto Supabase y poner URL/clave en `simbio/secrets.h` y `web/config.mjs`; seguir los pasos 2 a 4 de la [integración](../integracion-supabase-telegram.md).
- ~~Conectar el panel web a Supabase~~ Implementado (S23); falta verificar permisos, actualización y reconexión contra el proyecto real. Definir la estrategia de actualización e instalación del cliente Flutter.
- Crear el bot de Telegram y probar los avisos en Wokwi y en el prototipo (S22, pasos 5 a 7).
- Modo escalón (modo 2 sin lote), PI por ventana de 60 s (encendido mínimo 5 s, anti-windup, enclavamientos con prioridad; sintonía inicial SIMC desde K, τ y θ del escalón) y servidor Modbus TCP con modbus-esp8266 según M9 (estados de salidas como entradas discretas 10001–10004). Instrucciones en la guía de montaje, sección "Instrucciones del código".
- Solo si las pruebas lo piden: SD en HSPI (tramo 6c) y lectura de pH con cargas apagadas (tramo 10).
