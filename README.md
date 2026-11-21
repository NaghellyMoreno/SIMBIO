# SIMBIO

Sistema IoT para el control y la trazabilidad por lote en la producción de bioinsumos.

| Ruta | Contenido |
|---|---|
| [`Simulacion/`](Simulacion/README.md) | Firmware ESP32 para Arduino IDE, circuito Wokwi y pruebas de montaje por tramo. |
| [`supabase/`](supabase/esquema.sql) | Esquema PostgreSQL, vistas y políticas de acceso que comparten el firmware y los clientes. |
| [`diseno/`](diseno/) | [Prototipo interactivo](diseno/prototipos/simbio_mockups_interactivos.html), [vistas previas](diseno/vistas-previas/) y [recursos de marca](diseno/marca/). |
| [`doc/`](doc/README.md) | Decisiones, requisitos, guías, referencias y bitácora. |
| [`scripts/`](scripts/) | Herramientas locales del repositorio, incluida la consulta de requisitos por ID. |
| [`.codex/agents/`](.codex/agents/) y [`.agents/skills/`](.agents/skills/) | Perfiles y habilidades que carga Codex. |

El ESP32 controla el prototipo y envía lecturas a Supabase. La web y la app Android se construirán como clientes del contrato de datos documentado en la [SPEC del panel en vivo](doc/panel-en-vivo-spec.md). Cuando empiece su implementación, cada cliente tendrá su propio directorio y ciclo de compilación. El prototipo visual puede abrirse como archivo HTML local.

Para ejecutar Wokwi, sigue la [guía de simulación](Simulacion/README.md). Para consultar una historia desde la raíz, ejecuta `python3 scripts/contexto.py HU-001`.
