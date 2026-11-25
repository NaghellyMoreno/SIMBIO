# QA ejecutado · Panel web en vivo de SIMBIO

**Resultado local:** 10 de 10 casos pasan. **Dictamen:** RECOMIENDA INTEGRAR el tramo local HU-001 a HU-004. **Fecha:** 2026-11-21.

Se probó el árbol de trabajo integrado sobre `cdba261` con Chromium Headless 159.0.8154.6 en macOS, servido por Python HTTP en `127.0.0.1:8000`. El navegador usó 1280 × 900 y 360 × 800 px. Se cargaron los escenarios sintéticos del adaptador local. El [guion reproducible](qa/panel-en-vivo/matriz.cjs) mide tiempos en el navegador y ejecuta las pruebas de reloj y concurrencia también sobre los módulos de presentación y estado.

| Caso | Esperado según la [matriz](panel-en-vivo-matriz.md) | Observado | Resultado |
|---|---|---|---|
| PV-01 | Lote y siete mediciones, unidades, cero, nulo y diseño a 360 px | Lote `MM-20261121-000002`, pH 5,80, caldo 29,8 °C, nivel 21,7 cm, volumen 10,2 L, gas 0/100 identificado como cualitativo, ambiente 23,5 °C y humedad 66,4 %. En la variante nula, humedad «No disponible». `scrollWidth=360`. [Escritorio](qa/panel-en-vivo/escritorio.png) · [Móvil](qa/panel-en-vivo/movil.png) | PASA |
| PV-02 | Ausencia de activo y contexto del último cerrado | «Sin lote activo» en los tres escenarios. Cerrado `000001` con fecha conocida, el mismo ID con cierre no disponible y «No hay lotes cerrados» con fuente vacía. | PASA |
| PV-03 | Activo esperando primera lectura sin mostrar datos ajenos | `000002` visible y sin tarjeta pH con fila de otro lote y sin filas. Al iniciar un lote desde una lectura visible desaparecen las tarjetas y aparece «Esperando la primera lectura». | PASA |
| PV-04 | Lectura nueva visible sin recargar en hasta 60 s | 153 ms para actualizar una lectura y 153 ms para presentar la primera. Reloj monotónico desde el clic de publicación, que agrega la fila de manera síncrona, hasta detectar el nuevo pH 6,10 en el DOM. El reenvío no reemplazó el pH. El escenario de varios activos ignoró una fila ajena con mayor `t_lote_s`. | PASA |
| PV-05 | Semáforo con color y texto, máscaras ordenadas | Normal verde, Aviso amarillo y Crítica roja, con fondos RGB (143, 226, 174), (255, 209, 122) y (255, 150, 144). Máscaras 0, 64, 33 y 97 con mensajes y orden esperados. Bit 15 identificado como desconocido. Máscara y semáforo nulos como no disponibles. | PASA |
| PV-06 | Estados informativos de actuadores, consigna y acumulados | La rotación entre verdadero, falso y nulo produjo ENCENDIDO, APAGADO y «No disponible» según la columna. Consigna 30,5 °C, aire 0,0 min y dosis 0. Sin controles dentro de los actuadores. | PASA |
| PV-07 | Límite estricto de 300 s, fecha y tiempo del lote | La UI mostró aviso al pasar de 300 a 301 s con el reloj de demostración. En el módulo, edades de 299999 y 300000 ms sin aviso y 300001 ms con aviso. Captura atrasada pese a ingesta reciente, inicio y captura estimados, captura nula, inválida y futura indeterminadas. `93784` s se mostró como 1 d 2 h 3 min y `2026-11-21T02:00:00Z` como 2026-11-20 21:00:00 en Bogotá. | PASA |
| PV-08 | Carga, fallos diferenciados y recuperación | Carga visible con demora controlada del módulo. Desconexión conservó pH 5,80 marcado como anterior mientras se publicaba otra fila. Reconexión presentó 6,10. Error y reintento persistieron hasta resolver la falla simulada. Dos consultas del módulo resueltas en orden inverso mostraron solo el resultado nuevo. | PASA |
| PV-09 | Operación local de consulta y teclado desde 360 px | Tab, Mayús+Tab y Enter operaron el selector de simulación. Foco visible en el resumen. Todas las solicitudes fueron GET al servidor local. La inspección de fuentes no encontró claves ni llamadas externas. Sin errores JavaScript registrados. [Foco a 360 px](qa/panel-en-vivo/foco.png) | PASA |
| PV-10 | Selección estable, cambio y cierre sin lecturas | Con candidatos empatados y fechas nulas, se seleccionó `000002` para el activo y `000001` para el cerrado. La secuencia en pantalla pasó de `000002` a `000003`, a `000010` sin lectura y después a «Sin lote activo». Las pruebas del adaptador comprobaron también los desempates. | PASA |

## Reproducción

Desde la raíz, sirve la web y ejecuta el guion con Playwright disponible para Node y Chromium instalado. Puedes indicar rutas locales con `PLAYWRIGHT_MODULE` y `CHROMIUM_BIN` si el entorno ya dispone de ellos fuera del proyecto.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

```sh
node doc/qa/panel-en-vivo/matriz.cjs
node --test web/tests/datos.test.mjs
```

Las cuatro pruebas del adaptador también pasaron. Revisan compatibilidad SQL y claves foráneas, selección de filas, tipos y nulos, notificaciones y reconexión.

## Integración pendiente

| Alcance | Resultado | Prueba pendiente |
|---|---|---|
| Supabase · HU-001 a HU-004 y RNF-001 | NO EJECUTADO | Ejecutar REST/Realtime o reconciliación, comprobar permisos de la clave pública y validar frescura, reconexión y actualización con lecturas reales del entorno. |
| Android · HU-001 a HU-004 y RNF-005 | NO EJECUTADO | Elegir plataforma y estrategia REST/Realtime. Verificar instalación, legibilidad, ciclo de vida y recuperación en un dispositivo. |
| Recorrido Wokwi → Supabase → web y Android · HU-015 | NO EJECUTADO | Medir latencia de extremo a extremo respecto al criterio de menos de 10 s. |

<details>
<summary>Huellas SHA-256 de la revisión probada</summary>

```text
9f11769f0660e8288e8afcaad058d345f9dae61f21b992b3e5ca8ee857cf7643  web/index.html
e15286fce6b493850469ed8d222578b199f831babfe1b34c4fef16b05217c706  web/panel.css
3d5a6ccf63fe2036487cd77cb6c1bb3850ed108e54b6d47699cfc07344c85991  web/panel.mjs
310afab8df6d9fea7ad8f3f0a5878b118349f49675f93c304d98c91fb0d691ab  web/presentacion.mjs
878b798203001b78bb98ef0ea64ee858097913d343ea9bfb2e780a5c0ab0657c  web/datos.mjs
056ede8a4a4511b591ddea46e5149e60a36b23296840efb436f0ed876011000e  web/estado.mjs
```

</details>
