# Integración ESP32 → Supabase → web y Telegram

**Fecha:** 2026-11-25 · **Firmware:** 1.1.0 · **Decisiones:** [S22 y S23](decisiones/04-software-firmware-y-datos.md)

## Cómo viajan los datos

```text
ESP32 (núcleo 1: control) ──evento()──► cola SD/RAM ──► tarea de red (núcleo 0) ──POST──► Supabase (lotes, lecturas, eventos)
          │                                                     │                                   │
          └──telegramEvento()──► cola de mensajes ──────────────┘──sendMessage / getUpdates──► Telegram (chat o grupo)
                                                                                                     │
Panel web (navegador) ◄──GET cada 10 s: lotes + ultima_lectura (clave pública, solo lectura)─────────┘
```

- El control nunca espera a la red: el núcleo 1 solo encola. La tarea del núcleo 0 envía a Supabase y a Telegram.
- Supabase recibe las mismas filas que el CSV de la SD. Los reenvíos tras un corte no se duplican: `unique (lote_id, t_lote_s)` y `uid_evento`.
- El panel web y el bot solo **leen**. Ninguno da órdenes al prototipo (S13).

## Puesta en marcha (orden recomendado)

| Paso | Qué hacer | Cómo comprobarlo |
|---|---|---|
| 1 | Crear el proyecto Supabase y ejecutar [`supabase/esquema.sql`](../supabase/esquema.sql) en el SQL Editor | Aparecen las tablas `lotes`, `lecturas`, `eventos` y la vista `ultima_lectura` |
| 2 | Exportar la URL y la clave (`export SUPABASE_URL=… SUPABASE_KEY=…`) y ejecutar `node scripts/simular-esp32.mjs --lecturas 3 --cerrar` | Imprime 3 lecturas y «Lote … cerrado» sin errores HTTP |
| 3 | `node scripts/verificar-supabase.mjs` | «OK: el panel web puede leer este proyecto» |
| 4 | Copiar `web/config.example.mjs` → `web/config.mjs` con la misma URL y clave; `python3 -m http.server 8000 --bind 127.0.0.1` y abrir `http://127.0.0.1:8000/web/` | Etiqueta «En vivo · Supabase». Con `node scripts/simular-esp32.mjs` corriendo, las lecturas cambian solas cada ≤ 10 s |
| 5 | Crear el bot con @BotFather; `TELEGRAM_TOKEN=… node scripts/telegram-config.mjs` tras escribir `/start` al bot | Lista el chat_id; con `--probar <chat_id>` llega el mensaje |
| 6 | Completar `Simulacion/simbio/secrets.h` (Supabase y Telegram), exportar el binario y simular en Wokwi | Monitor serie: `[WIFI] Conectado`, `[TELEGRAM] Configurado`; en Telegram «🟢 SIMBIO-01 en línea». Al iniciar un lote, llega «▶️ Lote … iniciado» y el panel lo muestra |
| 7 | Guion de demostración de [Simulacion/README.md](../Simulacion/README.md#3-guion-de-demostración-protocolo-de-pruebas-en-simulación) | Las alarmas del guion llegan a Telegram y el panel cambia de semáforo |

Detalles de Telegram (comandos, avisos y ajustes): [Simulacion/README.md, sección 4b](../Simulacion/README.md#4b-avisos-por-telegram-opcional).

## Pruebas ejecutadas el 2026-11-25

**Entorno:** macOS, arduino-cli 1.6.0 incluido en Arduino IDE 2, núcleo ESP32 3.3.12, ArduinoJson 7.4.3, Node 24.22.3 y Chromium Headless 159.

| Prueba | Resultado |
|---|---|
| Compilación del firmware, modo simulación y modo real, con `secrets.h` sin Telegram (la plantilla anterior) | Compila; 78 % de la flash |
| Compilación con Supabase y Telegram configurados (credenciales ficticias, todo el código activo), modo simulación y real, `--warnings all` | Compila sin advertencias en el código nuevo; 89 % de la flash, 15 % de la RAM estática |
| `node --test web/tests/*.test.mjs` | 13 de 13 pasan: 4 pruebas del adaptador local previas y 9 nuevas. Cubren el ESP32 simulado → API REST → snapshot, el reenvío sin duplicados, el orden del lote activo, la llave foránea, los errores `offline`/`query`, los encabezados de la clave, el temporizador, que cada campo del firmware (`registro.cpp`) exista en `esquema.sql` y el script de Telegram |
| `node doc/qa/panel-supabase/e2e.mjs` (Chromium con Supabase simulado) | 10 de 10 pasan (SB-01 a SB-10): modo en vivo, lote nuevo sin recargar, lecturas, alarma crítica, atraso > 5 min, 360 px sin desborde, cierre, caída de la fuente con datos anteriores, solo GET al mismo origen y modo local con `?fuente=local`. [Escritorio](qa/panel-supabase/escritorio.png) · [Móvil](qa/panel-supabase/movil.png) · [Desconectado](qa/panel-supabase/desconectado.png) |
| Regresión del panel local `doc/qa/panel-en-vivo/matriz.cjs` | 10 de 10 (PV-01 a PV-10) siguen pasando |

**Qué no se pudo probar aquí** (requiere tu cuenta o el hardware):

- Un proyecto Supabase real: el servidor de prueba [`web/tests/postgrest-falso.mjs`](../web/tests/postgrest-falso.mjs) imita PostgREST (filtros, orden, upsert, UNIQUE y llave foránea), pero las políticas RLS y la clave real se verifican con los pasos 2 y 3.
- Wokwi y el ESP32 físico: el firmware compila, pero el envío real a Telegram y a Supabase desde el ESP32 se comprueba con los pasos 6 y 7.
- La API de Telegram con un bot real: se comprueba con el paso 5 y el comando `telegram` del monitor serie.

## Reproducir las pruebas

```sh
node --test web/tests/*.test.mjs
node doc/qa/panel-supabase/e2e.mjs          # PLAYWRIGHT_MODULE y CHROMIUM_BIN si Playwright no está instalado en el proyecto
```

Para compilar desde la terminal (sin abrir Arduino IDE):

```sh
CLI="/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli"
"$CLI" compile --fqbn esp32:esp32:esp32 --export-binaries Simulacion/simbio                       # Wokwi
"$CLI" compile --fqbn esp32:esp32:esp32 --build-property "compiler.cpp.extra_flags=-DSIMBIO_SIM=0" Simulacion/simbio   # real
```

## Seguridad del prototipo

- La clave anon/publishable queda visible en el navegador y en el firmware. Las políticas de `esquema.sql` permiten leer e insertar a quien la tenga, lo que basta para un prototipo académico. Para producción: autenticar el dispositivo o usar una Edge Function (S5).
- `web/config.mjs` y `Simulacion/simbio/secrets.h` están en `.gitignore`. El token de Telegram da control total del bot: no lo compartas. Si se filtra, revócalo con `/revoke` en @BotFather.
- El ESP32 no valida certificados TLS (`setInsecure`), igual que en el envío a Supabase.
