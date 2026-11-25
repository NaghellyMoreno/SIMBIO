# Bitácora de cambios de SIMBIO

Entradas de la más reciente a la más antigua. Formato y obligatoriedad: ver [REGLA-documentacion-de-cambios.md](REGLA-documentacion-de-cambios.md).

## 2026-11-25 · Documento de los recipientes: garrafón y depósito de melaza
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** se creó `decisiones/10-recipientes-garrafon-y-deposito.md` con las características del garrafón de 10 L (niveles 19 y 26 cm, boca, tapa, aislamiento, ubicación) y del depósito de melaza diluida (posición, forma ancha y baja, tapa, manguera, pinza, dilución, dosis y prueba de 24 h), reunidas de la guía de montaje y de los documentos 02, 03 y 04. Sin cambios de diseño.
- **Por qué:** el equipo pidió dejar por escrito cómo deben ser los recipientes.
- **Archivos afectados:** `Doc/decisiones/10-recipientes-garrafon-y-deposito.md`, `Doc/README.md`
- **Documentos actualizados:** `README.md` (índice)
- **Pendiente derivado:** definir el volumen y material del depósito, la dilución final y los mL por dosis (protocolo del lote), y medir la boca y el área del garrafón en el tramo 5.

## 2026-11-25 · Firmware: divisores separados para pH y MQ-135
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** `DIVISOR_ANALOG` se reemplazó por `DIVISOR_PH = 820/1970` (0,4162) y `DIVISOR_GAS = 1010/1690` (0,5976) en `Simulacion/simbio/config.h`; `sensores.cpp` usa `DIVISOR_PH` para el pH y `DIVISOR_GAS` para el MQ-135. Los comentarios de T07a y T07b apuntan a las nuevas constantes. Sin cambios de lógica.
- **Por qué:** los dos divisores armados son distintos (H20 para el MQ-135, H21 para el pH); con una sola constante el firmware habría calculado mal el voltaje del pH.
- **Archivos afectados:** `Simulacion/simbio/config.h`, `Simulacion/simbio/sensores.cpp`, `Simulacion/pruebas_por_tramo/T07a_mq135/T07a_mq135.ino`, `Simulacion/pruebas_por_tramo/T07b_ph/T07b_ph.ino`
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (H21), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** compilar el firmware completo en el Arduino IDE (no se ha hecho); repetir la calibración del pH en el tramo 10 con el modo de calibración.

## 2026-11-25 · Tramo 7b: calibración del pH aceptada y divisor propio del pH
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** con agua destilada se hizo la prueba de dos puntos con `T07b_ph`: pH 7 = 2.866 mV, pH 4 = 3.263 mV, pendiente **132,3 mV/pH** (`ACEPTADA`, rango 100–250). Al volver a pH 7 leyó entre 6,94 y 7,11 (promedio ~7,03): dentro de 7,00 ± 0,10, pero con una oscilación de ± 0,08 pH, mayor que el ± 0,05 de la guía. El divisor del pH armado es (820 Ω + 330 Ω) arriba y 820 Ω abajo, factor 0,4162, con capacitor de 0,33 µF (decisión H21); con el factor 0,5976 la pendiente salía 93 mV/pH y se rechazaba. En el sketch del repo `T07b_ph.ino` se actualizaron el `DIVISOR` (820/1970), el promedio con `delay(2)` entre muestras y el umbral de `ESTABLE` (3 → 8 mV). No se detectó el DS18B20 (`T=nan`): el sketch supuso 25 °C.
- **Por qué:** ajustar el sketch a lo montado y probado, y registrar el resultado de 7b.
- **Archivos afectados:** `Simulacion/pruebas_por_tramo/T07b_ph/T07b_ph.ino`, `Doc/guia-montaje-por-tramos.md` (hoja de registro)
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (H21), `decisiones/07-pendientes-y-preguntas.md`, hoja de registro
- **Pendiente derivado:** separar en `config.h`/`sensores.cpp` una constante del divisor del pH (el firmware usa un solo `DIVISOR_ANALOG`); repetir la calibración con el firmware principal (DIP, tramo 10); probar con el DS18B20 en el mismo vaso; si la oscilación de ± 0,08 pH molesta, promediar más o usar un divisor con factor mayor; el sketch no se ha compilado con los cambios del repo.

## 2026-11-25 · Tramo 6a: módulo SD solo funciona
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** con una microSD SDHC de 15.193 MB, `T06a_sd` imprime `Líneas leídas: 11 (esperadas 11)` y `PRUEBA SD: OK`. Queda pendiente abrir `prueba_t06.csv` en el computador y confirmar las 11 líneas, y la prueba 6c (SD y RC522 juntos, 10 minutos sin fallos del RC522). Sin cambios de diseño.
- **Por qué:** prueba 6a de la guía de montaje; ya se consiguió la microSD.
- **Archivos afectados:** `Doc/guia-montaje-por-tramos.md` (fila del tramo 6 de la hoja de registro)
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`, hoja de registro en `guia-montaje-por-tramos.md`
- **Pendiente derivado:** 6c; si el RC522 falla con la SD conectada, mover la SD al segundo bus SPI (HSPI) en `registro.cpp`; confirmar la versión del chip RC522.

## 2026-11-20 · Tramo 7a aprobado: MQ-135 con divisor 680 Ω / (680 Ω + 330 Ω)
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** prueba 7a del MQ-135 superada. Línea base en aire limpio: 226 mV en el módulo según el sketch cargado (que aún tenía el factor antiguo 0,6454; con el factor real 0,5976 serían ~244 mV; el porcentaje de cambio no depende del factor). Con algodón con alcohol a ~5 cm subió a +700 % (pin ~1.167 mV, lejos de saturar) y al retirarlo volvió a −3 % respecto a la base. El sketch que usa el equipo en el Arduino IDE debe actualizarse a `DIVISOR = 1010.0 / 1690.0`.
- **Por qué:** prueba del tramo 7a de la guía de montaje.
- **Archivos afectados:** `Doc/guia-montaje-por-tramos.md` (fila del tramo 7 de la hoja de registro)
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`, hoja de registro en `guia-montaje-por-tramos.md`
- **Pendiente derivado:** anotar en la hoja de registro el índice 0–100 y una foto; actualizar el `DIVISOR` en el sketch del IDE; 7b (pH) sigue aplazada.

## 2026-11-20 · Tramo 7b: se aplaza la prueba del pH por falta de agua destilada
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** no hay agua destilada, así que se aplaza la prueba de dos puntos con buffers (`T07b_ph`), que exige enjuagar la sonda entre buffers. Se sigue con el MQ-135 (7a) y con lo que no necesita agua: ajuste del cero del módulo y medición del nodo. Sin cambios de diseño. Los pines de las señales analógicas son `VP` (GPIO 36, pH) y `VN` (GPIO 39, MQ-135) en la placa.
- **Por qué:** falta agua destilada.
- **Archivos afectados:** ninguno de código
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** conseguir agua destilada antes de calibrar el pH (7b y calibración del tramo 10); el tramo 7 no se aprueba hasta completar 7b.

## 2026-11-20 · Divisores del pH y del MQ-135 con 680 Ω y 330 Ω (tramo 7)
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** el inventario no tiene 1 kΩ ni 820 Ω suficientes (1 kΩ ×1, ya usada en el Echo; 820 Ω ×1; 680 Ω ×9; 330 Ω ×4; 300 Ω ×8). Los divisores del pH y del MQ-135 pasan a 680 Ω arriba y 680 Ω + 330 Ω en serie abajo: factor 0,5976 (antes 0,6454). `DIVISOR_ANALOG` en `Simulacion/simbio/config.h` y `DIVISOR` en los sketches T07a y T07b cambian a 1010/1690; se actualizó el texto de conexiones de ambos. El Echo del HC-SR04 sigue en 680 Ω / 1 kΩ.
- **Por qué:** faltan las resistencias de la guía; con 680/1.360 Ω el nodo daría 3,33 V, por encima del límite del pin.
- **Archivos afectados:** `Simulacion/simbio/config.h`, `Simulacion/pruebas_por_tramo/T07a_mq135/T07a_mq135.ino`, `Simulacion/pruebas_por_tramo/T07b_ph/T07b_ph.ino`, `Doc/guia-montaje-por-tramos.md`
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (H20; H8 reemplazada en el divisor), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** medir las resistencias reales con el multímetro y el nodo con el módulo encendido (< 3,3 V; esperado ~2,99 V); los sketches no se han compilado con el cambio. `sensores.cpp` usa la constante y no requiere edición.

## 2026-11-20 · Tramo 6b: RC522 solo, UID de las tres tarjetas
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** el RC522 solo (sin SD) lee las tres tarjetas MIFARE 1KB. UID anotados: `ADB4AB00`, `54E91505` y `F64CFE93`; el orden de asignación a Lote 1, 2 y 3 lo define el equipo al marcarlas. Se usa un solo lector; el segundo RC522 queda de repuesto. No se informó el valor de `Versión del chip` (debe ser 0x91 o 0x92).
- **Por qué:** prueba 6b de la guía de montaje.
- **Archivos afectados:** ninguno de código
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** confirmar la versión del chip y qué UID corresponde a cada lote; marcar físicamente las tarjetas; 6a y 6c siguen aplazadas.

## 2026-11-20 · Tramo 6: se aplazan 6a y 6c por falta de microSD
- **Quién:** Claude (a pedido del equipo)
- **Qué cambió:** el equipo no tiene la tarjeta microSD FAT32, así que se salta la prueba 6a (SD sola, `T06a_sd`) y, por depender de ella, la 6c (SD y RC522 juntos). Se sigue con 6b (RC522 solo, `T06b_rfid`). El tramo 6 no se da por aprobado hasta completar 6a y 6c. Sin cambios de diseño ni de pines.
- **Por qué:** no hay microSD disponible por ahora.
- **Archivos afectados:** ninguno de código
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** conseguir y formatear la microSD en FAT32 (32 GB o menos) antes del tramo 10, donde se exige el registro en la SD; hacer entonces 6a y 6c (si el RC522 falla con la SD conectada, mover la SD al segundo bus SPI).

## 2026-11-20 · Alimentación con módulo LM2596 en lugar del L7805 (tramo 1) y avance de tramos 3 y 4
- **Quién:** Claude (a pedido de Karen y su equipo)
- **Qué cambió:** el riel de 5 V pasa a alimentarse con un módulo buck LM2596 ya armado (con disipador y LED), ajustado a 5,00 V sin carga con el potenciómetro multivuelta, en lugar del L7805 discreto de la guía (decisión H19; H7 queda reemplazada). Avance del montaje: tramo 3 (interfaz local) probado y funcionando. Tramo 4: el DS18B20 sumergible lee 22,31 °C con OneWire + DallasTemperature; el GPIO 4 con pull-up funciona; falta confirmar `T04_temperaturas.ino` completo con el DHT11. El diagnóstico descartó interrupciones y solapamiento entre DHT11 y DS18B20 (el código es secuencial y no usa `attachInterrupt`).
- **Por qué:** el equipo tenía el módulo LM2596 disponible y se probó en el montaje.
- **Archivos afectados:** `Doc/decisiones/03-hardware-prototipo.md`, `Doc/guia-montaje-por-tramos.md`
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (H19; H7 reemplazada), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** medir el riel con el MQ-135 conectado (≥ 4,85 V) y con el servo moviéndose (tramo 9); anotar los voltajes medidos en la hoja de registro; confirmar `T04_temperaturas.ino` completo.

## 2026-11-19 · Artículo final único para AyC e IoT y revisión de pendientes
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se redactó el artículo final en el doc "SIMBIO – Artículo final (AyC e IoT)" (https://claude.ai/artifact/BhhSUsCaAyeT1CUjog75z5), un solo texto para las dos materias: título inscrito en EAiFi, autores Karen y Camila, resumen de ~199 palabras + 5 palabras clave, abstract, introducción con los objetivos textuales (P15), trabajos relacionados (Tabla 1), metodología (protocolo, Figura 1 de arquitectura, hardware 10 L sin ADS1115 ni RTC, modelo FOPDT estimado por balance de energía: τ ≈ 3,7 h y K ≈ 10 °C con UA ≈ 2,5 W/°C; PI por ventana con SIMC; Supabase, Modbus TCP y LabVIEW; comparación de plataformas con criterios técnicos, prácticos y éticos; protocolo de pruebas y métricas), resultados con tablas listas para llenar (marcadas [dato]), discusión con limitaciones, conclusiones y 49 referencias APA 7. Se agregaron cuatro referencias que no estaban en la biblioteca: Skogestad (2003), Modbus Organization (2012), Supabase (s. f.) y Google Firebase (s. f.). Reemplaza al borrador SIMBIO_Articulo_Borrador.docx (que no está en la carpeta).
- **Por qué:** Karen pidió identificar lo que falta para cerrar AyC e IoT y generar el artículo final, el mismo para ambas materias.
- **Archivos afectados:** ninguno local (el artículo vive en claude.ai)
- **Documentos actualizados:** docs del proyecto `claude/estado-entregables.md`
- **Pendiente derivado:** llenar los [dato] con el montaje, el escalón, ON-OFF vs PI, las fallas provocadas y el lote de MM; apellidos y correos de Camila; foto del prototipo; video; web, app, Modbus, PI y LabVIEW; agregar `secrets.h` al .gitignore antes de poner la clave real (hoy está versionado con valores de ejemplo).

## 2026-11-18 · d.5 Resultados esperados en párrafos
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** la sección d.5 de la formulación VIP pasó de tablas (resultado, indicador, medio de verificación) a párrafos, con los mismos resultados, indicadores, medios de verificación y puntos. Se quitó la tabla resumen de productos y los 125 puntos quedaron en el párrafo inicial. El formato no fija límite de palabras para d.5.
- **Por qué:** Karen pidió los resultados en párrafos y no en tablas.
- **Archivos afectados:** `IPI/SIMBIO_Formulacion_VIP.docx`, `Doc/textos/formulacion-d5-d9-TRL5.md`
- **Documentos actualizados:** ninguno (doc de la formulación en claude.ai: la tabla de d.5 se reemplazó por el texto nuevo)
- **Pendiente derivado:** ninguno.

## 2026-11-18 · Óscar como investigador principal y horas en el presupuesto
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** Óscar Julián Sánchez Toro queda como investigador principal (con asterisco), 6 h/semana; Diana y Karen como coinvestigadoras, 4 h/semana. En el Anexo 1 se agregó la hoja "Horas investigadores" (48 semanas; valor hora docente = salario base × 1,6 ÷ 160; Karen a $6.250/h = $1.200.000) enlazada al rubro 1.1 en especie, y el rubro 1.2 pasó a llamarse "Auxiliares – apoyo económico a estudiante de maestría (num. 8 de los términos)". En la formulación se actualizaron el encabezado, los roles con horas en d.4 (998 palabras), el párrafo de especie y la tabla de personal del desglose.
- **Por qué:** Karen definió al investigador principal, las cargas horarias y la fórmula del valor hora, y preguntó por qué decía "Auxiliares" si los términos no los cubren.
- **Archivos afectados:** `IPI/SIMBIO_Formulacion_VIP.docx`, `IPI/SIMBIO_Presupuesto_VIP.xlsx`, `Doc/textos/formulacion-b-d1-d3-d4-TRL5.md`
- **Documentos actualizados:** `decisiones/08-equipo-investigador.md` (E6, reemplaza E4), `decisiones/05-presupuesto.md` (B-VIP3), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** escribir el salario base de Óscar y Diana en las celdas amarillas F7 y F8; confirmar las 48 semanas y la vinculación de Diana.

## 2026-11-18 · Documento de entradas y salidas de SIMBIO
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se creó el doc "SIMBIO – Entradas y salidas del prototipo" (https://claude.ai/artifact/SYEPxaJfCsfg6nCDRTSwox): diagrama del sistema, tabla de las 6 entradas (E1–E6) y de las 4 salidas + 1 opcional (S1–S5) con pin, señal, rango y regla de control, matriz de qué entrada decide cada salida, alarmas críticas y avisos, mandos del operario y salidas de datos. Sin cambios de diseño: refleja el plan del 12 nov y el firmware actual.
- **Por qué:** Karen pidió un documento que explique las entradas y salidas del prototipo.
- **Archivos afectados:** ninguno local; copia en Markdown en los docs del proyecto (`claude/entradas-y-salidas.md`)
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (enlace en "Configuración resultante")
- **Pendiente derivado:** definir pin y conexión del agitador si se incluye (07).

## 2026-11-18 · Guía de montaje por tramos y sketches de prueba
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se creó la guía de montaje del prototipo en 12 tramos (0 a 11), con un criterio de aceptación por tramo y la prueba con melaza al final (doc "SIMBIO – Guía de montaje por tramos": https://claude.ai/artifact/QbPEWdqhXDLZFjRGxTH8FU). Se agregaron 12 sketches de prueba independientes, uno por tramo, con los pines del 12 nov y las mismas librerías del firmware (DHTesp, MFRC522, OneWire, DallasTemperature; servo por LEDC sin librería). La guía incluye las instrucciones para el código pendiente de AyC (modo escalón, PI por ventana de tiempo con anti-windup y servidor Modbus TCP según M4 y M9).
- **Por qué:** Karen pidió montar el prototipo paso a paso, comprobando cada tramo, y dejar la melaza para el final.
- **Archivos afectados:** `Simulacion/pruebas_por_tramo/` (nuevo: README y sketches T02 a T09)
- **Documentos actualizados:** `decisiones/03-hardware-prototipo.md` (H14–H18 y reglas de conexión), `decisiones/04-software-firmware-y-datos.md` (S12 y pendientes), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** confirmar el calendario (lote de MM del 21 al 26 nov en vez del 19 al 24); conseguir portafusible de 1 A, dos tomas hembra aéreas y una válvula antirretorno (o montar la bomba por encima del garrafón); compilar cada sketch en el Arduino IDE (solo tuvieron revisión de sintaxis).

## 2026-11-18 · Biblioteca completa y depurada para Mendeley
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se generó `Doc/mendeley/SIMBIO_biblioteca_completa.bib` con las 63 referencias únicas del proyecto (las 41 de la formulación VIP + 22 de hojas de datos, normas y guías usadas en el artículo y el informe de AyC), sin duplicados, con las correcciones de la revisión (Saber, patente US 11655444 B2, Kumar) y los autores institucionales protegidos con doble llave para que Mendeley no los parta. Todas llevan la palabra clave SIMBIO.
- **Por qué:** reimportar la colección limpia; el RIS anterior generó duplicados y Mendeley partió los nombres de entidades.
- **Archivos afectados:** `Doc/mendeley/SIMBIO_biblioteca_completa.bib` (nuevo)
- **Documentos actualizados:** ninguno
- **Pendiente derivado:** vaciar la colección en Mendeley e importar el .bib; Vu et al. (2026) sigue sin verificar.

## 2026-11-18 · Revisión de la biblioteca de Mendeley: duplicados y verificación
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se revisó la exportación de la colección SIMBIO (86 entradas): 25 pares duplicados (21 con sufijo a/b y 4 de normas o entidades con el autor mal leído). Se verificaron en la web las referencias 2024–2026 y las patentes. Correcciones aplicadas en la bibliografía d.9 del .docx y en los archivos de Mendeley: autor de Saber et al. (2026) → "Saber, W. I. A."; título real de la patente US 11655444 B2 (Precision Fermentation, 2023); Kumar et al. (2026) con volumen 2(2) y DOI.
- **Por qué:** Karen preguntó si había referencias duplicadas o que no se pudieran encontrar.
- **Archivos afectados:** `IPI/SIMBIO_Formulacion_VIP.docx`, `Doc/textos/formulacion-d5-d9-TRL5.md`, `Doc/mendeley/SIMBIO_referencias.ris` y `.bib`
- **Documentos actualizados:** ninguno
- **Pendiente derivado:** fusionar duplicados en Mendeley; corregir en la diapositiva 13 del pptx de IPI las páginas de Prasetyono et al. (29–38, no 28–37); Vu et al. (2026) sin confirmar (no se cita en la formulación).

## 2026-11-18 · Archivos de importación para Mendeley
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se generaron `Doc/mendeley/SIMBIO_referencias.ris` y `.bib` con las 41 referencias de la bibliografía (d.9) de la formulación VIP, con la palabra clave SIMBIO.
- **Por qué:** agregar las referencias a la colección SIMBIO de Mendeley.
- **Archivos afectados:** `Doc/mendeley/SIMBIO_referencias.ris`, `Doc/mendeley/SIMBIO_referencias.bib` (nuevos)
- **Documentos actualizados:** ninguno
- **Pendiente derivado:** fusionar en Mendeley (vista Duplicates) las referencias que ya estaban en la colección.

## 2026-11-18 · Objetivos ya escritos, textuales en todos los entregables
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** el OG y los OE1–OE3 del equipo van textuales (02, P15). Formulación VIP: d.3 literal; b (495 palabras), d.2, d.4 (991), d.5 y d.7 ajustados (OE1 = mapeo operativo de pH y temperatura por análisis documental + juicio de experto; aireación como condición de operación; fase 2 = desarrollo del prototipo; fase 3 = evaluación frente a los métodos tradicionales). pptx de IPI: diapositiva 10 con los objetivos textuales. Docs de la formulación y de objetivos de las materias actualizados.
- **Por qué:** Karen pidió respetar los objetivos ya escritos.
- **Archivos afectados:** `IPI/SIMBIO_Formulacion_VIP.docx`, `IPI/MORENO_KAREN.pptx`, `Doc/textos/formulacion-b-d1-d3-d4-TRL5.md`, `Doc/textos/formulacion-d5-d9-TRL5.md`, `Doc/textos/formulacion-d1-d2-d6-2026-11-18.md`, docs https://claude.ai/artifact/EvznniHmLNFYiKhiwd3rj8 y https://claude.ai/artifact/VmBQf8keFHNugZEcZyStBR
- **Documentos actualizados:** `decisiones/02-proceso-y-objetivos.md` (P15; objetivos de P14 marcados como reemplazados), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** pasar los mismos objetivos a los Talleres 1 y 2, el artículo y el informe de AyC (este último usa 4 objetivos por su esquema).

## 2026-11-18 · Anexo 1 en el formato de presupuesto y d.10 ajustada
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se diligenció `2026-11-13_Formato_Presupuesto_General.xlsx` (AÑO 1) y se repararon sus fórmulas (05, B-VIP2). Con la guía de formulación presupuestal que entregó Karen, la distribución se ajustó para cumplir los términos y la hoja % RUBROS: servicios personales 20 %, gastos generales 32,5 %, inversión 47,5 % (05, B-VIP1). En el .docx de la formulación se actualizaron d.10 y el desglose del Anexo 1 (apoyo a la estudiante $7.000.000; equipos $16.631.788 con medidor multiparamétrico de referencia; viajes con montos).
- **Por qué:** Karen entregó el formato oficial del presupuesto y la guía de orientación.
- **Archivos afectados:** `IPI/SIMBIO_Presupuesto_VIP.xlsx` (nuevo), `IPI/SIMBIO_Formulacion_VIP.docx`
- **Documentos actualizados:** `decisiones/05-presupuesto.md`, `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** horas por semana y valor hora de los tres investigadores (celda B8 de AÑO 1); cotizaciones de equipos, insumos, recuentos y viaje.

## 2026-11-18 · Formulación VIP completa en el formato oficial (.docx)
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se diligenció el formato en blanco `2026-09-04 FORMATO-FORMULACION-PROYECTO.docx` con todo el proyecto alineado a las fases inscritas: encabezado (título inscrito, grupos, tipo, área, integrantes con Diana como responsable propuesta, lugar, presupuesto $35.000.000), b, c, d.1–d.10 y el desglose del Anexo 1. Como no apareció la versión llena anterior, **d.1 y d.2 se redactaron de nuevo** (828 y 945 palabras + Tabla 1 de vigilancia) solo con datos ya verificados; d.6 se recortó a una página. Interlineado 1,5 (con doble, la sección d pasaba de 15 páginas). Validado sin errores de esquema; 29 páginas.
- **Por qué:** Karen pidió el entregable completo y alineado.
- **Archivos afectados:** `IPI/SIMBIO_Formulacion_VIP.docx` (nuevo), `Doc/textos/formulacion-d1-d2-d6-2026-11-18.md` (nuevo)
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** horas por semana y valores en especie del Anexo 1; cotizaciones de equipos y viaje; confirmar a Diana como responsable y su vinculación; revisar d.1 y d.2 frente a la versión anterior si aparece.

## 2026-11-18 · Todo alineado con las tres fases inscritas en EAiFi 13.0
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** las fases y los resultados del resumen de IPI ya inscrito pasan a ser la referencia fija. Formulación VIP: OE1 = construir el protocolo por análisis documental + juicio de experto (antes "ajustar" a la unidad); OE2 = adaptar el prototipo TRL 4 (RFID, SD, nube, web y app); fase 1 sin lote de línea base (actividades: análisis documental, parámetros y rangos, trazabilidad, juicio de experto); fase 2 con 2.1 Condiciones del sitio; fase 3 con error medio absoluto, sesgo, límites de concordancia, completitud y detección oportuna de desviaciones; resultados con "código abierto" y "primera serie de registros continuos". Resumen ejecutivo 498 palabras, d.4 995 palabras. pptx de IPI: pregunta, objetivo general y objetivos específicos (diapositivas 8–10) con la redacción vigente. Doc de objetivos de las materias: OE1 y su metodología sin visita ni entrevista. Doc de inscripciones: resultados de IPI iguales al texto enviado (sin la frase de la estudiante de maestría).
- **Por qué:** Karen pidió respetar las fases ya inscritas en el evento y alinear todo con ellas.
- **Archivos afectados:** `Doc/textos/formulacion-b-d1-d3-d4-TRL5.md`, `Doc/textos/formulacion-d5-d9-TRL5.md` (respaldos en `Doc/textos/_respaldo/`), `IPI/MORENO_KAREN.pptx` (respaldo `IPI/MORENO_KAREN_respaldo_2026-11-18.pptx`), docs https://claude.ai/artifact/EvznniHmLNFYiKhiwd3rj8, https://claude.ai/artifact/Pa3dxmysofsYHLgepFAxUp y https://claude.ai/artifact/VmBQf8keFHNugZEcZyStBR
- **Documentos actualizados:** `decisiones/02-proceso-y-objetivos.md` (P14; OE1 y OE2 VIP de P12 marcados como reemplazados), `decisiones/09-alineacion-cuatro-materias.md` (M15), `decisiones/07-pendientes-y-preguntas.md`, `README.md`
- **Pendiente derivado:** pasar los textos al .docx; decidir si se iguala el título; terminar web y app antes del evento; reponer en el Anexo 1 el transporte y los insumos de los tres lotes.

## 2026-11-17 · Términos de referencia de la convocatoria 2026/2027 aplicados a la formulación (ejercicio)
- **Quién:** Claude (a pedido de Karen; es un ejercicio de estudio, no se postulará)
- **Qué cambió:** desarrollo tecnológico TRL ≥ 5 = 80 puntos (Tabla 4) → productos comprometidos 125 puntos (TRL 5 80 + ponencia nacional 20 + póster nacional 15 + artículo no indexado 10). Monto único $35.000.000; inversión y dotación ≥ 30 %; apoyo a estudiante de posgrado ≤ 1,5 SMMLV/mes (SMMLV 2026 $1.750.905); tiempo de investigadores como recurrente. Presupuesto de ejercicio: equipos 10.500.000 (30 %), apoyo a la estudiante 13.131.788 (1,5 SMMLV × 5 meses), materiales 4.368.212, servicios técnicos 3.000.000, viajes y eventos 4.000.000. Área estratégica: Biotecnología y agroindustria. Requisito habilitante: modalidad A (mujeres: Diana y Karen). Responsable propuesta: Diana (Óscar firma los términos como Vicerrector (E)). +5 puntos adicionales posibles por TRL ≥ 3 acreditado.
- **Por qué:** Karen entregó los términos de referencia.
- **Archivos afectados:** `Doc/textos/formulacion-d5-d9-TRL5.md` (puntajes), doc https://claude.ai/artifact/EvznniHmLNFYiKhiwd3rj8 (sección "Lo que dicen los términos de referencia")
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** vinculación de Diana (planta u ocasional); autorreconocimiento para la modalidad A; cotizaciones para los equipos.

## 2026-11-17 · Formulación VIP (IPI): diagnóstico y textos TRL 4 → 5
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se revisó el .docx de la formulación contra las decisiones vigentes y se prepararon: título propuesto (14 palabras), áreas de conocimiento por la lista Colciencias, resumen ejecutivo (489 palabras), hipótesis, correcciones puntuales de c, d.1 y d.2 (dato "siete de 27", "mínima pérdida de datos", cifras de Saber et al., frases de Rodríguez-Valencia y Vu et al. quitadas para dar espacio a la hipótesis), párrafo de antecedentes y vacío nuevos, 2 patentes en la vigilancia, objetivos TRL 4 → 5, d.4 reescrita (952 palabras, sin entrevista, validación en tres lotes en una unidad productora; se propone la Planta de Bioprocesos de la Granja Tesorito), d.5–d.9 actualizados (40 referencias; sin Vu et al. ni Sigma Electrónica; precio del sensor de OD con DFRobot, USD 169).
- **Por qué:** terminar el formato de formulación, que es el entregable de Investigación para Ingeniería.
- **Archivos afectados:** `Doc/textos/formulacion-b-d1-d3-d4-TRL5.md` (nuevo), `Doc/textos/formulacion-d5-d9-TRL5.md` (nuevo; el de d5–d9 anterior se conserva), doc "SIMBIO – Formulación VIP (IPI): qué falta y textos para pegar" (https://claude.ai/artifact/EvznniHmLNFYiKhiwd3rj8)
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** investigador responsable; puntaje TRL 5 en la Tabla 4; confirmar Tesorito y recuentos con Óscar; metas de la hipótesis; montos del Anexo 1; aplicar los cambios en el .docx.

## 2026-11-17 · Textos de inscripción a EAiFi 13.0 (cuatro materias)
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se redactaron los cuatro resúmenes para el formulario de EAiFi 13.0 (AyC, IoT, Emprendimiento e IPI): título, institución, programa, autores, introducción, objetivo, metodología, resultados, palabras clave y 7–8 referencias APA por materia. Cada resumen tiene entre 460 y 488 palabras (límite 500). AyC e IoT con resultados preliminares; Emprendimiento con el modelo de negocio; IPI con la propuesta VIP (TRL 4 → 5) y resultados esperados.
- **Por qué:** inscribir el mismo proyecto en el evento por las cuatro materias.
- **Archivos afectados:** doc "SIMBIO – Inscripciones EAiFi 13.0" (https://claude.ai/artifact/Pa3dxmysofsYHLgepFAxUp)
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** confirmar con la organización si se aceptan cuatro inscripciones del mismo proyecto; apellidos de Yonier; metas de la hipótesis; verificar Park et al. (2020) y el año de Kalamaras et al.

## 2026-11-17 · Respuestas de Karen: entrega 27 nov, OE1 documental, VIP a TRL 5, LabVIEW, cita de Xavier
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** plan rehecho para entregar el 2026-11-27 (lote de MM 19–24 nov); OE1 por análisis documental + juicio de experto (sin entrevista); dos versiones de objetivos (materias TRL 4, VIP TRL 4 → 5 con tres lotes, entorno propuesto: Planta de Bioprocesos de la Granja Tesorito); SCADA en LabVIEW en lugar de FUXA; cita de Xavier corregida en el pptx de IPI (2026 → Xavier y Rodrigues 2024, referencia y enlace); autores por entregable confirmados.
- **Por qué:** respuestas de Karen a las 8 preguntas abiertas.
- **Archivos afectados:** `IPI/MORENO_KAREN.pptx` (diapositiva 11; respaldo `IPI/MORENO_KAREN_respaldo_2026-11-17.pptx`), doc "SIMBIO – Alineación con las cuatro materias" (sección "Respuestas del 17 nov" y plan)
- **Documentos actualizados:** `decisiones/02-proceso-y-objetivos.md` (P11–P13, objetivos vigentes), `decisiones/09-alineacion-cuatro-materias.md` (M10–M14; M4 y M6 marcadas como reemplazadas), `decisiones/06-referencias.md`, `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** confirmar metas de la hipótesis; confirmar con Óscar la planta de Tesorito y el puntaje TRL 5; préstamo de pH-metro y termómetro; redactar la ficha de emprendimiento; firmware PI + Modbus; VI de LabVIEW.

## 2026-11-17 · Alineación de SIMBIO con las cuatro materias
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se analizaron los PIAA y las guías de AyC, IoT, Emprendimiento e IPI frente al estado del proyecto; se armó la matriz de brechas (A/B/C), el plan de dos semanas (lote de MM desde el 2026-11-21), las especificaciones de AyC (identificación de la planta, PI por ventana, Modbus TCP, FUXA), la hipótesis propuesta y 27 referencias nuevas (7 blancas, 18 grises, 2 patentes). Decisiones M1–M9.
- **Por qué:** que un solo prototipo y un solo texto base cumplan las cuatro materias, con los materiales ya comprados.
- **Archivos afectados:** doc "SIMBIO – Alineación con las cuatro materias" (https://claude.ai/artifact/VDSKLMHXbpAA7DP74ZwbrR), `Doc/README.md`
- **Documentos actualizados:** `decisiones/09-alineacion-cuatro-materias.md` (nuevo), `decisiones/01-alcance-y-entregables.md` (A5), `decisiones/06-referencias.md` (R4), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** implementar M4 en el firmware; corregir el Canvas EQ_3; agregar hipótesis e impactos cultural y global al formato VIP; responder las 8 preguntas abiertas.

## 2026-11-17 · Secciones d.5 a d.9 de la formulación VIP
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se redactaron los resultados esperados (d.5), los impactos (d.6), el cronograma de 12 meses (d.7), los compromisos (d.8) y la bibliografía APA de 34 referencias (d.9). Productos comprometidos: TRL 3–4 (50) + ponencia nacional (20) + póster nacional (15) + artículo en revista no indexada (10) = 95 puntos (mínimo 80). Todo alineado con los objetivos de la formulación (OE1 con pH, temperatura y oxígeno disuelto; OE3 frente a métodos tradicionales); el número de lotes se dejó neutro.
- **Por qué:** completar el formato de formulación.
- **Archivos afectados:** `Doc/textos/formulacion-d5-d9-resultados-a-bibliografia.md`, `Doc/README.md`
- **Documentos actualizados:** `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** completar Vu et al. (2026) y la URL de Sigma Electrónica; confirmar Kumar et al. (2026) y Lana et al. (2022); confirmar la duración de 12 meses; decidir uno o tres lotes y ajustar d.4; prever en el Anexo 1 el viaje a la ponencia.

## 2026-11-15 · Equipo investigador y metodología de la formulación VIP
- **Quién:** Claude (a pedido de Karen)
- **Qué cambió:** se registraron los integrantes, los grupos, el tipo de proyecto y los roles; se redactaron la sección c (trayectoria del equipo, 493 palabras) y la d.4 (metodología en 3 fases, 995 palabras) de la formulación VIP; se fijaron las metas de validación del OE3 y el muestreo; se anotaron las inconsistencias del .docx (OE1 con OD, correcciones de referencias sin aplicar).
- **Por qué:** completar las secciones c y d.4 del formato de formulación.
- **Archivos afectados:** `Doc/textos/formulacion-c-equipo-investigadores.md`, `Doc/textos/formulacion-d4-metodologia.md`, `Doc/README.md`
- **Documentos actualizados:** `decisiones/08-equipo-investigador.md` (nuevo, E1–E5), `decisiones/02-proceso-y-objetivos.md` (P7–P10 y objetivos de la formulación), `decisiones/01-alcance-y-entregables.md` (estado de la formulación), `decisiones/06-referencias.md` (R3), `decisiones/07-pendientes-y-preguntas.md`
- **Pendiente derivado:** pegar la d.4 en el .docx; corregir el OE1; aplicar las correcciones de 06; confirmar roles e investigador responsable; verificar las referencias de R3; unificar los objetivos.

## 2026-11-14 · Convenciones generales para commits
- **Quién:** Claude
- **Qué cambió:** se establecieron los tipos y usos permitidos para los mensajes de commit (`feat`, `fix`, `docs`, `style`, `refactor`, `test` y `chore`).
- **Por qué:** mantener un historial de cambios consistente y entendible en el proyecto.
- **Archivos afectados:** `CLAUDE.md`, `doc/REGLA-documentacion-de-cambios.md`
- **Documentos actualizados:** regla general de trabajo y regla de documentación
- **Pendiente derivado:** ninguno

## 2026-11-14 · Creación de la documentación de decisiones y de la regla
- **Quién:** Claude
- **Qué cambió:** se crearon `Doc/README.md`, la regla de documentación, esta bitácora, `Doc/decisiones/01…07` y `CLAUDE.md` en la raíz.
- **Por qué:** dejar por escrito las decisiones tomadas y obligar a documentar todo cambio futuro.
- **Archivos afectados:** `Doc/`, `CLAUDE.md`
- **Documentos actualizados:** todos (creación)
- **Pendiente derivado:** ninguno

## 2026-11-13 · Simulación Wokwi, firmware y base de datos
- **Qué cambió:** carpeta `Simulacion/` con sketch de Arduino IDE, `diagram.json`, `wokwi.toml` y esquema Supabase.
- **Documentos:** 04 (S1–S10)
- **Pendiente derivado:** compilar en Arduino IDE; crear el proyecto Supabase; web + app.

## 2026-11-12 · Configuración de bajo costo para fases iniciales
- **Qué cambió:** sin ADS1115 ni RTC; pH y MQ-135 al ADC1; hora NTP + flash; módulo SD; HC-SR04 para nivel; servo como válvula de melaza; caja de paso; nuevo plan de pines; presupuesto $233.184.
- **Documentos:** 03 (H2, H3, H8–H11), 05 (B1, B2)
- **Pendiente derivado:** actualizar formulación, artículo, informe AyC y Canvas.

## 2026-11-11 · Kit de pH, préstamos, alimentación, gases y calentador
- **Qué cambió:** kit PH-4502C + E201 + buffers; componentes prestados; adaptador Techman + L7805 (sin 12 V ni LM2596); MQ-135 en vez de MQ-5; calentador de acuario de 25 W.
- **Documentos:** 03 (H4–H7, H12)

## 2026-11-08 · Tanque de 20 L a 10 L
- **Documentos:** 02 (P5)

## 2026-11-05 · Alcance, proceso piloto, OD y referencias
- **Qué cambió:** requisitos de ambos cursos; título; objetivos; activación líquida de MM; opción B para el OD; piloto de 3 lotes de 5 días; verificación de referencias; Talleres 1 y 2.
- **Documentos:** 01 (A1–A4), 02 (P1–P4, P6), 06 (R1, R2)
