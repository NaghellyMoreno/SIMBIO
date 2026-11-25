# SIMBIO

Sistema IoT para el control y la trazabilidad por lote en la producción de bioinsumos.

| Ruta | Contenido |
|---|---|
| [`Simulacion/`](Simulacion/README.md) | Firmware ESP32 para Arduino IDE, circuito Wokwi y pruebas de montaje por tramo. |
| [`supabase/`](supabase/esquema.sql) | Esquema PostgreSQL, vistas y políticas de acceso que comparten el firmware y los clientes. |
| [`diseno/`](diseno/) | [Prototipo interactivo](diseno/prototipos/simbio_mockups_interactivos.html), [vistas previas](diseno/vistas-previas/) y [recursos de marca](diseno/marca/). |
| [`web/`](web/) | Panel en vivo de HU-001 a HU-004 con datos locales de prueba. |
| [`doc/`](doc/README.md) | Decisiones, requisitos, guías, referencias y bitácora. |
| [`scripts/`](scripts/) | Herramientas locales del repositorio, incluida la consulta de requisitos por ID. |
| [`.codex/agents/`](.codex/agents/) y [`.agents/skills/`](.agents/skills/) | Perfiles y habilidades que carga Codex. |

El ESP32 controla el prototipo y envía lecturas a Supabase. El panel web local usa el contrato documentado en la [SPEC del panel en vivo](doc/panel-en-vivo-spec.md). La conexión web a Supabase es el siguiente paso de integración. La app Android se desarrollará con Flutter (S21).

## Abrir el panel web local

Desde la raíz del repositorio, ejecuta:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abre [el panel en tu navegador](http://127.0.0.1:8000/web/). Expande **Simulación local** para elegir un escenario, publicar o reenviar una lectura, cambiar de lote o probar la reconexión. El escenario **Límite de frescura** empieza a 300 segundos y permite avanzar el reloj un segundo para ver el aviso. El panel funciona con datos ficticios y no requiere dependencias de JavaScript ni credenciales.

Consulta la [matriz de aceptación](doc/panel-en-vivo-matriz.md), el [informe de QA](doc/panel-en-vivo-qa.md) y la [verificación de los datos locales](doc/panel-en-vivo-datos.md) para reproducir los casos.

## Firmware y requisitos

Para ejecutar Wokwi, sigue la [guía de simulación](Simulacion/README.md). Para consultar una historia desde la raíz, ejecuta `python3 scripts/contexto.py HU-001`.
