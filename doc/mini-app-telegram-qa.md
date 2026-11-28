# QA integrado local de MA-1

**Revisión** `0ffa52b` · **Fecha** 2026-11-28 · **Dictamen** PENDIENTE de aceptación con proveedores. [SPEC](mini-app-telegram-spec.md) · [Matriz de QA previo](mini-app-telegram-matriz.md)

Ejecuté las pruebas con Node 24.22.3, PostgreSQL local desechable y Chromium en macOS. El navegador usó el artefacto empaquetado para Vercel, SDK y respuestas HTTP sintéticos. Ninguna prueba accedió al bot SIMBIO ni a datos reales.

| Caso | Resultado local | Evidencia y resultado pendiente |
|---|---|---|
| MA-01 | PASA para primera lectura, cero, valor ausente y lote asignado en fixture | Chromium cargó el artefacto empaquetado. NO EJECUTADO el menú ni el conjunto completo de variantes con Telegram real. |
| MA-02 | NO EJECUTADO | Requiere enlace configurado, grupo y dos cuentas de Telegram. |
| MA-03 | PASA para ancho y cambio de tema | Chromium a 360 px sin desborde en ambos temas. NO EJECUTADO contraste de los tres estados en teléfono. |
| MA-04 | NO EJECUTADO | Falta medir sensor Wokwi a render de Telegram en el entorno privado con reloj externo. |
| MA-05 | PASA para 503, recuperación y suspensión del fixture | El DOM conservó el lote durante 503, eliminó el aviso al recuperar y retiró el contenido al suspender. El test de estado descartó respuestas tardías. NO EJECUTADO el escenario completo de expiración y revocación con proveedores. |
| MA-06 | PASA para navegador sin SDK | Chromium mostró la indicación de abrir desde Telegram e hizo cero solicitudes de API. NO EJECUTADO un cliente Telegram real antiguo. |
| MA-07 | PASA para firma, fechas fuera de ventana, campos repetidos, respuesta sin caché, repetición y límite cubiertos por Node | El artefacto contiene solo archivos públicos autorizados. NO EJECUTADO el tráfico real de Vercel y el recorrido completo de límites temporales en HTTP. |
| MA-08 | PASA para aislamiento SQL local | PostgreSQL validó privilegios y dos productores con asignaciones distintas. NO EJECUTADO PostgREST en proyecto Supabase privado. |
| MA-09 | PASA para consentimiento/cancelación simulados, validación de webhook y registro SQL local | Los tests cubren secreto, identidad del contacto y conservación del vínculo. NO EJECUTADO el diálogo nativo ni el webhook real. |
| MA-10 | PASA para primera lectura en Chromium y selección/cierre cubiertos por SQL local | El fixture pasó de espera a lectura. NO EJECUTADO el recorrido completo con reenvío desde Wokwi privado. |

## Evidencia reproducible

- `node --test server/telegram/tests/*.test.mjs web/telegram/*.test.mjs web/tests/*.test.mjs` pasó **22 de 22**, con permiso de escucha en localhost para las cuatro pruebas del adaptador REST. El primer intento en sandbox recibió `listen EPERM` y se repitió con el permiso local.
- PostgreSQL local pasó al aplicar `supabase/esquema.sql`, `supabase/ma1-privado.sql` y `server/telegram/tests/privacidad.sql` en una base desechable con roles `anon`, `authenticated` y `service_role`, publicación `supabase_realtime` y `ON_ERROR_STOP=1`. La última transacción de prueba terminó con `DO` y `ROLLBACK`.
- `node scripts/empaquetar-ma1.mjs` pasó. `node doc/qa/mini-app/navegador.cjs` pasó en Chromium con Playwright disponible mediante `PLAYWRIGHT_MODULE` y `CHROMIUM_BIN`. El script intercepta todas las solicitudes y prueba el artefacto local. No usa la API real.
## Regresión del panel general

Pasaron las 13 pruebas de `web/tests` en la ejecución local. La regresión de navegador se completó sobre `71b0d36`, que conserva el código de producto de `0ffa52b`. Usé Chromium 159.0.8154.6 y una copia temporal de Git para conservar las capturas de referencia. En esa copia, el guion PV y el servidor estático usaron el puerto local 18976.

| Matriz | Resultado | Evidencia observada |
|---|---|---|
| PV-01 a PV-10 · `node doc/qa/panel-en-vivo/matriz.cjs` | 10 de 10 PASA | Los dos recorridos de publicación a render tomaron 157 y 156 ms con la fuente local. También pasaron el cierre, las alarmas, las transiciones, la recuperación y la vista de 360 px. |
| SB-01 a SB-10 · `node doc/qa/panel-supabase/e2e.mjs` | 10 de 10 PASA | El panel consumió PostgREST simulado y mostró el inicio, las lecturas, la alarma, el atraso, el cierre y la desconexión. El navegador consultó solo el origen local. |

Los tiempos de PV-04 miden el flujo del panel con su fuente local. La medición de HU-015 sigue pendiente en Wokwi y Telegram.

La aceptación requiere bot de pruebas, Vercel, Supabase privado y Wokwi. Antes de productores reales hace falta repetir el aislamiento en ese entorno.
