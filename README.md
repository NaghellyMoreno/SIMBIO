# SIMBIO

Sistema IoT para el control y la trazabilidad por lote en la producción de bioinsumos.

| Ruta | Contenido |
|---|---|
| [`Simulacion/`](Simulacion/README.md) | Firmware ESP32 para Arduino IDE, circuito Wokwi y pruebas de montaje por tramo. |
| [`supabase/`](supabase/esquema.sql) | Esquema PostgreSQL, vistas y políticas de acceso que comparten el firmware y los clientes. |
| [`diseno/`](diseno/) | [Prototipo interactivo](diseno/prototipos/simbio_mockups_interactivos.html), [vistas previas](diseno/vistas-previas/) y [recursos de marca](diseno/marca/). |
| [`web/`](web/) | Panel en vivo de HU-001 a HU-004, conectado a Supabase o con datos locales de prueba. |
| [`doc/`](doc/README.md) | Decisiones, requisitos, guías, referencias y bitácora. |
| [`scripts/`](scripts/) | Consulta de requisitos por ID, simulador del ESP32 para Supabase, verificación de Supabase y configuración de Telegram. |
| [`.codex/agents/`](.codex/agents/) y [`.agents/skills/`](.agents/skills/) | Perfiles y habilidades que carga Codex. |

El ESP32 controla el prototipo, envía lecturas a Supabase y avisa por Telegram. El panel web lee Supabase con el contrato de la [SPEC del panel en vivo](doc/panel-en-vivo-spec.md). La guía completa de la conexión está en [Integración ESP32 → Supabase → web y Telegram](doc/integracion-supabase-telegram.md). La app Android se desarrollará con Flutter (S21).

## Abrir el panel web local

Desde la raíz del repositorio, ejecuta:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abre [el panel en tu navegador](http://127.0.0.1:8000/web/).

**Con Supabase:** copia `web/config.example.mjs` como `web/config.mjs` y escribe la Project URL y la clave anon/publishable (Git ignora ese archivo). El panel muestra «En vivo · Supabase» y consulta cada 10 s. Sin `web/config.mjs`, o con [`?fuente=local`](http://127.0.0.1:8000/web/?fuente=local), usa los datos de prueba.

**Con datos de prueba:** expande **Simulación local** para elegir un escenario, publicar o reenviar una lectura, cambiar de lote o probar la reconexión. El escenario **Límite de frescura** empieza a 300 segundos y permite avanzar el reloj un segundo para ver el aviso. El panel funciona con datos ficticios y no requiere dependencias de JavaScript ni credenciales.

Pruebas: `node --test web/tests/*.test.mjs` (adaptadores, simulador del ESP32 y campos del firmware frente al esquema) y `node doc/qa/panel-supabase/e2e.mjs` (panel en Chromium con Supabase simulado).

Consulta la [matriz de aceptación](doc/panel-en-vivo-matriz.md), el [informe de QA](doc/panel-en-vivo-qa.md) y la [verificación de los datos locales](doc/panel-en-vivo-datos.md) para reproducir los casos.

## Firmware y requisitos

Para ejecutar Wokwi, sigue la [guía de simulación](Simulacion/README.md). Para consultar una historia desde la raíz, ejecuta `python3 scripts/contexto.py HU-001`.

## Prototipo en Vercel y Telegram

1. En Vercel, usa el proyecto del panel con rama `main` y raíz `web/`. Activa **Include source files outside of the Root Directory** para empaquetar el logo y configura `SIMBIO_WEB_ACCESS=clasico`.
2. Para abrir la demostración con datos ficticios, deja vacías `SIMBIO_WEB_SUPABASE_URL` y `SIMBIO_WEB_SUPABASE_PUBLISHABLE_KEY`. Para lecturas en vivo, configura ambas con la URL y clave pública de la base académica de prototipo. El esquema académico también concede permisos de escritura a la clave pública usada por el firmware.
3. Cuando la portada HTTPS esté disponible, configura **Main Mini App** de `@ProyectoSIMBIO_bot` en BotFather con esa misma URL y el sufijo `/?telegram=1`. El panel se abre desde el perfil del bot o mediante [el enlace directo](https://t.me/ProyectoSIMBIO_bot?startapp) una vez activado. Esta apertura funciona con el mecanismo actual de comandos del firmware y prescinde de un webhook.

[Contrato y pruebas de aceptación](doc/prototipo-acceso-directo-spec.md) · [Configuración de Mini Apps](https://core.telegram.org/bots/webapps#launching-the-main-mini-app).
