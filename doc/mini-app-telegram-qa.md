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
- En la regresión general, pasaron las 13 pruebas de `web/tests`. Las matrices de navegador PV/SB completas quedan NO EJECUTADAS en este informe. El intento de sus guiones sin indicar la ubicación de Playwright terminó en `MODULE_NOT_FOUND`.

La aceptación requiere bot de pruebas, Vercel, Supabase privado y Wokwi. Antes de productores reales hace falta repetir el aislamiento en ese entorno.
