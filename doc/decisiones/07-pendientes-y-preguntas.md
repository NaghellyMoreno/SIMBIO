# 07 · Pendientes y preguntas abiertas

**Última actualización:** 2026-11-27

Cuando una pregunta se resuelva, se registra la decisión en el documento del tema, se tacha aquí y se anota en la bitácora.

## Preguntas para el profesor
1. Objetivos específicos: 3 (guías y Taller 2) o 4 (esquema AyC). *Por ahora: 3 y 4 respectivamente (A4).*
2. AyC dice 6 semanas, pero el cronograma tiene 8 iteraciones.
3. Cómo adaptar el esquema AyC (planta de alimentos con PLC) a SIMBIO.
4. Qué significa "PIAA".
5. Plantilla Canvas: celdas con `#REF!`, falta hoja de Estructura de costos, porcentajes de ingresos de meses 2–6 suman 90 %.

## Preguntas de la alineación con las cuatro materias (2026-11-17, ver 09)
1. ~~Fechas de entrega~~ Resuelto: 2026-11-27 (09, M11).
2. ~~Mapeo con biofábrica~~ Resuelto: análisis documental + juicio de experto (02, P11).
3. ~~TRL del VIP~~ Resuelto: TRL 4 → 5 (02, P12). Falta: confirmar con Óscar la planta de Tesorito y el puntaje de un desarrollo TRL 5 en la convocatoria.
4. Metas de la hipótesis: 90 % del tiempo en ±0,5 °C y 99 % de registros completos. *Explicadas a Karen el 2026-11-17; pendiente confirmar.*
5. ~~Cita de Xavier~~ Resuelto (09, M13).
6. ~~SCADA~~ Resuelto: LabVIEW (09, M10).
7. ~~Ficha de emprendimiento~~ No la tienen: se redacta una (09, M14).
8. ~~Autores~~ Confirmados (09, M14).
10. EAiFi 13.0: confirmar si se aceptan cuatro inscripciones del mismo proyecto; apellidos de Yonier (textos en https://claude.ai/artifact/Pa3dxmysofsYHLgepFAxUp).
9. Préstamo del pH-metro y el termómetro de laboratorio del 19 al 24 nov.

## Formulación VIP (IPI) – pendientes del 2026-11-17 (noche)
- ~~Investigador responsable (asterisco): Diana propuesta~~ → resuelto 2026-11-18: Óscar es el investigador principal (ver 08, E6). Sigue por confirmar si Diana es de planta u ocasional.
- Escribir el salario base de Óscar y de Diana en `IPI/SIMBIO_Presupuesto_VIP.xlsx`, hoja "Horas investigadores", celdas amarillas F7 y F8 (ver 05, B-VIP3). Confirmar que el proyecto dura 48 semanas.
- Requisito habilitante modalidad A: autorreconocimiento voluntario de Diana o Karen.
- ~~Puntaje TRL 5~~ Resuelto: 80 puntos; total 125.
- Con Óscar: Planta de Bioprocesos de la Granja Tesorito como unidad productora y recuentos microbianos en el laboratorio de Alimentos y Agroindustria.
- Montos del Anexo 1 (horas y valor hora en especie; efectivo VIP: sonda de inmersión, ADS1115, RTC, caja, insumos, medios de cultivo, transporte, ponencia).
- Aplicar en el .docx los textos de `textos/formulacion-b-d1-d3-d4-TRL5.md` y `textos/formulacion-d5-d9-TRL5.md` y las correcciones del doc https://claude.ai/artifact/EvznniHmLNFYiKhiwd3rj8.
- ~~Bibliografía: completar Vu et al. (2026) y la URL de Sigma Electrónica~~ Resuelto: ambas salen del texto.

## Alineación con lo inscrito en EAiFi 13.0 (2026-11-18, ver 02 P14)
- ~~Pasar al .docx de la formulación los textos alineados~~ Hecho el 2026-11-18: `IPI/SIMBIO_Formulacion_VIP.docx`. Anexo 1 diligenciado el 2026-11-18 en `IPI/SIMBIO_Presupuesto_VIP.xlsx` (ver 05, B-VIP1). Falta: horas por semana y valor hora de los investigadores (AÑO 1, celda B8) y cotizaciones. d.1 y d.2 se redactaron de nuevo: revisarlos.
- Título del pptx de IPI (diapositiva 2) y título del VIP: hoy difieren del inscrito ("SIMBIO: sistema IoT de control y trazabilidad por lote para la producción artesanal de bioinsumos en Caldas"). Decidir si se igualan.
- "Seis sensores" del resumen inscrito = seis variables (pH, T del líquido, nivel, gases, T y HR ambiente) con cinco módulos; AyC dice "seis entradas" contando el RFID. Usar la misma cuenta en la sustentación.
- La fase 2 inscrita dice que web y app ya están construidas: deben estar terminadas antes del evento.
- Anexo 1: el transporte a la unidad productora y los insumos de los tres lotes vuelven a ser necesarios (la nota "sin piloto, sobra la ruta" aplica solo a las materias).

## Web y app (2026-11-21, ver `contexto-app-historias-de-usuario.md`)
- Revisar y aprobar el alcance y las historias de usuario HU-001 a HU-016.
- El panel web en Vercel sirve también como Mini App de Telegram (S30).
- Durante el prototipo, el panel abre directamente desde la web y Telegram (S30).
- Crear o no la tabla `mediciones_referencia` para las lecturas del laboratorio (HU-014).
- Android para HU-001 a HU-004. Definir el mecanismo de instalación de la app Flutter. Acordar si consulta por REST o combina REST y Realtime, la frecuencia de reconciliación de lotes y la recuperación al reconectar o volver a la app. Verificar legibilidad y estados de conexión en un dispositivo y medir HU-015 una vez disponibles ambos clientes.

## Decisiones pendientes del equipo
- ~~Unificar la redacción de los objetivos~~ Resuelto el 2026-11-18: se usan los objetivos textuales del equipo (02, P15). Ya están en el VIP, el pptx de IPI y el doc de objetivos; faltan Talleres 1 y 2, artículo e informe de AyC. *2026-11-18: el OE1 de las materias ya coincide con la fase 1 inscrita en el doc de objetivos; faltan talleres, artículo e informe.*
- Anexo 1: diseño completo o reducido (ver 05).
- ~~Herramienta de la app~~ Resuelto el 2026-11-21: Flutter (S21).
- Elegir la publicación del DS18B20.
- Incluir o no el motor agitador.

## Trabajo pendiente
- Actualizar los .docx/.xlsx (formulación, artículo, informe AyC, Canvas) a la configuración del 12 nov (10 L, sin ADS1115/RTC, calentador 25 W, adaptador + L7805).
- ~~Compilar el firmware en Arduino IDE~~ Hecho el 2026-11-25 (04, S22). Falta crear el proyecto Supabase.
- ~~Integrar el panel web con Supabase~~ Implementado el 2026-11-25 (04, S23). Falta verificar consultas, permisos, reconexión y actualización con el proyecto real ([pasos](../integracion-supabase-telegram.md)).
- Crear el bot de Telegram del equipo (@BotFather), decidir si los avisos van a un grupo del equipo y probarlos en Wokwi y en el prototipo (04, S22).
- **Mini App de prototipo (S30).** Verificar el despliegue del panel público en Vercel, configurar la Mini App principal en BotFather y validar apertura, datos y comandos en Telegram. Ver [SPEC](../prototipo-acceso-directo-spec.md).
- HU-015 con consulta cada 10 s puede superar los 10 s en Wokwi (registro cada 5 s): evaluar Realtime o una consulta más frecuente para la web y la Mini App (D5 del plan).
- Decidir si Telegram avisa también los avisos amarillos o solo las alarmas críticas (`TG_AVISAR_AVISOS`). *Por ahora: avisa ambos.*
- ~~Nombres del equipo, docente, grupo de investigación.~~ Resuelto el 2026-11-15 (ver [08](08-equipo-investigador.md)).
- Formulación VIP: pegar la metodología d.4 de `Doc/textos/`, corregir OE1 (OD → aireación) y aplicar las correcciones de 06 en d.1 y d.2.
- Formulación VIP: redactar el título y el resumen ejecutivo (b); llenar el presupuesto (incluir el viaje a la ponencia). ~~d.5–d.8~~ redactadas el 2026-11-17 en `Doc/textos/` (falta pegarlas).
- Bibliografía d.9: completar Vu et al. (2026) y la URL de Sigma Electrónica; confirmar Kumar et al. (2026) y Lana et al. (2022).
- Confirmar la duración del proyecto (cronograma supuesto de 12 meses). ~~Si la fase 3 usa uno o tres lotes~~ Resuelto: tres lotes en la formulación VIP, como se inscribió en EAiFi 13.0 (02, P14); un lote de 10 L en las materias.
- ~~Marcar al investigador responsable con asterisco y confirmar los roles (ver 08, E4)~~ (resuelto en 08, E6).
- Verificar las referencias pendientes de la sección c (ver 06, R3).
- Completar el montaje físico y la calibración. Después, ejecutar el piloto y llenar la Tabla 3 del artículo.
- Confirmar el calendario del montaje: con la secuencia por tramos, el lote de MM iría del 21 al 26 nov (M11 decía 19 al 24); entrega final el 27.
- Conseguir portafusible de 1 A, dos tomas hembra aéreas y una válvula antirretorno (o montar la bomba por encima del garrafón). Precios por cotizar.
- Definir con Óscar la dosis de melaza por lote (mL) y su dilución, para fijar `DOSIS_ABIERTA_MS` en el tramo 11.
