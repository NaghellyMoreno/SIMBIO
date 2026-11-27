# Agentes para construir SIMBIO

El chat principal coordina seis especialistas. La unidad de trabajo es un tramo con historias y requisitos identificados, un contrato de datos y casos de aceptación. Se parte de [las historias propuestas](contexto-app-historias-de-usuario.md), [las decisiones vigentes](decisiones/04-software-firmware-y-datos.md) y [el esquema SQL](../supabase/esquema.sql).

| Etapa | Agente | Entrega al siguiente rol |
|---|---|---|
| Evaluación de herramientas | `simbio_herramientas` | Comparación con fuentes oficiales, recomendación para planeación y prueba pendiente si aplica |
| Planeación y arquitectura | `simbio_planificacion` | SPEC, contrato, dependencias y decisiones abiertas |
| QA previo | `simbio_qa_previo` | Dictamen y matriz de aceptación, con bloqueos del tramo |
| Backend | `simbio_backend` | Consultas, cambios de datos necesarios y fixtures verificables |
| Frontend | `simbio_frontend` | Web y Android según el tramo, con estados visibles y pruebas locales |
| QA de pruebas | `simbio_qa_pruebas` | Resultados por caso y recomendación de integración |

## Cómo iniciarlo

En un chat de Codex abierto en este repositorio, usa:

> Usa `$simbio-entrega` para planear y hacer QA previo del panel en vivo de SIMBIO (HU-001 a HU-004). Deja la SPEC, el contrato y la matriz de aceptación en el repositorio. Registra qué hace falta decidir para Android.

El [borrador del panel en vivo](panel-en-vivo-spec.md) contiene el contrato inicial, los casos propuestos y las decisiones abiertas.

También puedes pedir un solo rol para un cambio puntual. Los perfiles se mantienen en [`.codex/agents/`](../.codex/agents/) y la habilidad en [`.agents/skills/simbio-entrega/`](../.agents/skills/simbio-entrega/SKILL.md), desde donde Codex los carga. Si la habilidad aún no aparece en la sesión, indica la ruta de su archivo al pedir el flujo.

## Evaluación de herramientas

Ejecuta esta etapa al decidir una herramienta que afecte al tramo. El agente verifica compatibilidad, esfuerzo, costos y límites con fuentes actuales. Planeación usa la recomendación para preparar el contrato y registra la elección cuando el equipo la acuerda.

> Usa `$simbio-entrega` y el agente `simbio_herramientas` para comparar MIT App Inventor y Flutter para el panel Android. Evalúa Supabase REST y Realtime, instalación, esfuerzo de desarrollo y cómo verificar HU-015. Entrega una recomendación con fuentes oficiales.

## Orden propuesto para el MVP

| Tramo | Historias prioritarias | Resultado verificable |
|---|---|---|
| Panel en vivo | HU-001 a HU-004, web y Android | Lote activo y última lectura, alarmas, actuadores, vigencia y hora estimada |
| Histórico | HU-006 y HU-009 en ambos canales, HU-007 y HU-008 en web | Lista, resumen, gráficas con huecos y eventos por lote |
| Trazabilidad | HU-010, HU-011 y HU-013 en web | CSV paginado, completitud y persistencia de observaciones con permisos acordados |
| Demo integrada | HU-015, web y Android | Medición Wokwi → Supabase → cada interfaz con criterio de menos de 10 s |
| Mini App de Telegram (propuesta, S24) | MA-1: HU-001 a HU-004 y HU-015; MA-2: HU-006 y HU-009 | Panel dentro de Telegram, abierto desde el bot de avisos. Ver [plan](mini-app-telegram-plan.md) |

Vincula RNF-001 a RNF-008 a los tramos donde se puedan observar. La elección de plataforma Android afecta su implementación. El hosting afecta publicación y demo final. Los fixtures permiten iniciar en local mientras se habilita Supabase. La política de acceso y persistencia de observaciones se debe resolver para HU-013. Para HU-011 confirma el redondeo y los extremos de la ventana, además de distinguir los intervalos de simulación y prototipo.

## Arquitectura y patrones aplicables

- **Despliegue.** Web HTML/JS y cliente Android consumen la API de Supabase. El ESP32 sigue enviando datos y controla los actuadores. El esquema existente es la base del contrato.
- **Adapter.** Encapsula REST y Realtime detrás de operaciones por lote. La UI recibe los mismos tipos con datos de prueba y con Supabase.
- **Observer.** Una suscripción actualiza el estado del lote. La reconexión recupera el estado por consulta y la navegación libera los recursos de observación.
- **Composición.** Tarjetas, semáforo y estados de interfaz se integran en pantallas por funcionalidad. Los componentes de presentación reciben datos y dejan la consulta en el adaptador.
- **Strategy.** Considera parametrizar la política de actualización cuando Android, web o simulación necesiten cadencias distintas. Cada política debe conservar los criterios de frescura acordados para su entorno.

## Entregas breves entre roles

Usa un paquete por tramo con HU/RNF, referencias de decisión, contrato y archivos asignados. Cada agente agrega únicamente sus cambios, evidencia y preguntas que afectan el siguiente paso. Si cambia un campo o criterio, actualiza el contrato compartido y revisa los casos afectados antes de integrar. El equipo resuelve decisiones de alcance. El coordinador integra el trabajo autorizado con la evidencia de QA.

Para el panel en vivo, QA debe distinguir lote ausente, lote activo sin lecturas y datos atrasados. Como Realtime publica lecturas y eventos y la vista selecciona por mayor `t_lote_s`, define cómo reconocer inicio, cambio y cierre antes de recibir otra lectura. Aclara qué hacer con varios lotes activos y qué reloj mide frescura: `ts` representa la captura y `recibido_en` la ingesta. Un reenvío antiguo debe conservar su condición de dato histórico. Incluye la máscara `33`, el límite de más de cinco minutos, horas estimadas, nulos y reconexión. Mide por separado el criterio de actualización de HU-001 y la latencia de HU-015. Si un entorno no está disponible, registra sus casos como pendientes de ejecución.

## Commits e integración a main

1. Cada agente puede registrar los cambios de su encargo en la rama de trabajo. Revisa el diff preparado y agrega las rutas explícitamente. Si la rama y el índice son compartidos, el coordinador ordena los commits de uno en uno.
2. QA registra el SHA probado, el resultado de las verificaciones aplicables y su dictamen. El coordinador o su delegado comprueba el remoto y actualiza su referencia a `origin/main`. Si el código cambia al integrar, repite las verificaciones afectadas sobre el resultado.
3. Si el destino permite integración directa y puede avanzar sin divergencias, usa fast-forward. Si requiere revisión o checks remotos, publica la rama y usa un pull request. Fusiona cuando se cumplan los requisitos configurados en el repositorio. Resuelve conflictos conservando los cambios de ambas partes y vuelve a probar.
4. Verifica que el commit de integración esté en el `main` remoto. En la entrega, informa el SHA y el resultado de pruebas, o el permiso o requisito que bloqueó el commit, la mezcla o el push.

## Herramientas para reducir contexto

| Herramienta | Cuándo usarla |
|---|---|
| `python3 scripts/contexto.py HU-001 RNF-003 S5` | Obtener extractos literales y sus líneas de origen. Admite HU, RNF y decisiones S. |
| El mismo comando con `--validar` | Comprobar que las referencias de un traspaso existen. La cobertura y los resultados los verifica QA. |
| `rg -n`, `git status --short` y `git diff --stat` con rutas acotadas | Encontrar lo relevante, incluidos archivos nuevos, antes de abrir el código o el diff completo. |

El script usa Python 3 y su biblioteca estándar. Los requisitos y decisiones se leen desde los documentos vigentes cada vez. Envía al siguiente rol las rutas de los artefactos, los IDs y solo los cambios, resultados o bloqueos relevantes.

## Material del curso aplicado

| Material | Aplicación |
|---|---|
| SIMBIO-Guia-montaje-por-tramos.pptx | Las diapositivas se titulan «De la especificación a la planificación». Se aplican INVEST, estados, criterios verificables y dependencias técnicas. La guía física del proyecto está en [doc/guia-montaje-por-tramos.md](guia-montaje-por-tramos.md). |
| Presentacion_Arquitectura_Software.pptx | Distinguir decisiones de despliegue, organización interna y comunicación, según las diapositivas 10 y 11. |
| Diseño de Patrones.pdf | Adapter y Observer para aislar Supabase y propagar actualizaciones. Strategy se evalúa cuando hay políticas intercambiables. |
| Frontend_S3.pptx | Aplicar composición, contrato JSON, estados asíncronos, accesibilidad y revisión por canal. |
| QA_Agent_Software_3-1.pptx | Trazar SPEC → criterio → prueba → ejecución → evidencia. Aplicar diseño de casos según riesgo y guardar resultados reproducibles. |
