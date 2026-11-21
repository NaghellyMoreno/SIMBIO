# SIMBIO – Contexto e historias de usuario de la web y la app

**Estado:** propuesta para revisión del equipo · **Fecha:** 2026-11-21
**Fuentes:** `decisiones/01`, `02`, `04`, `07`, `08`, `09`; `SIMBIO – Entradas y salidas del prototipo.md`; `Simulacion/supabase/esquema.sql`; `Simulacion/README.md`.

> Este archivo reúne lo que necesita saber quien construya la web y la app de SIMBIO. Las decisiones vigentes del proyecto siguen en `decisiones/`: si este archivo y una decisión no coinciden, manda la decisión.

---

## 1. Qué es SIMBIO

**Título inscrito (EAiFi 13.0):** *SIMBIO: sistema IoT de control y trazabilidad por lote para la producción artesanal de bioinsumos en Caldas.*

SIMBIO es un prototipo IoT (TRL 4) que controla y registra, lote por lote, la **activación líquida de microorganismos de montaña (MM)** en un garrafón de 10 L (unos 8 L de caldo). Un ESP32 lee seis variables, mueve cuatro actuadores, guarda cada registro en una tarjeta SD y lo envía a una base de datos en la nube (Supabase). La web y la app son la forma de consultar el lote a distancia.

**Problema:** en las biofábricas artesanales de Caldas el lote se sigue con un cuaderno, por color y olor, dos veces al día. No hay registros continuos de pH y temperatura ni trazabilidad por lote, y una desviación (caldo frío, pH que no baja, tanque vacío) se detecta tarde.

**Lo nuevo (M7):** controlar y trazar **cada lote**, con **respaldo sin conexión**, en una biofábrica artesanal.

### Objetivos (P15, textuales en todos los entregables)
- **OG:** Desarrollar un sistema IoT de control y trazabilidad por lote para la producción artesanal de bioinsumos en biofábricas de Caldas.
- **OE1:** Diseñar un protocolo de control de calidad y trazabilidad para la producción de bioinsumos, mediante el mapeo operativo de los parámetros críticos de control (pH y temperatura) en las biofábricas de Caldas.
- **OE2:** Desarrollar un prototipo IoT (TRL 4), basado en el protocolo, para el registro por lote con capacidad de almacenamiento offline.
- **OE3:** Evaluar el desempeño del prototipo implementado en comparación con los métodos tradicionales.

La web y la app hacen parte del **OE2** y entregan los datos que usa el **OE3**.

### Hipótesis (M8, metas por confirmar)
El sistema registra pH y temperatura con error ≤ 0,2 pH y ≤ 0,5 °C, mantiene la temperatura en ±0,5 °C de la consigna ≥ 90 % del tiempo y conserva ≥ 99 % de los registros ante cortes de red, superando al registro tradicional en completitud y detección de desviaciones.

### Materias a las que sirve (A1, A5)
| Materia | Qué exige de la web y la app |
|---|---|
| Fundamentos de IoT | **Web + app** que consulten la base de datos (requisito mínimo A2) |
| Automatización y Control (AyC) | Ver el proceso; el SCADA va aparte, en LabVIEW por Modbus TCP (M10) |
| Emprendimiento (25G8F) | Mostrar el producto en la demo y en el Canvas |
| Investigación para Ingeniería (IPI) | Datos para la validación del OE3 y la hipótesis |

### Equipo
- AyC e IoT: Karen y Camila. Canvas: Camila, Karen y Yonier. Formulación VIP: Karen, Diana y Óscar (M14).
- Óscar Julián Sánchez Toro orienta el bioproceso y la validación; Diana Rocío Varón Serna, el hardware y la comunicación; Karen, la base de datos y el análisis (E6).

### Plazo
**Entrega final: 2026-11-27** (M11). Lote de MM previsto del 21 al 26 de noviembre (pendiente de confirmar en 07). Solo entra lo obligatorio (M3). La fase 2 inscrita en EAiFi dice que web y app ya están construidas: deben estar listas antes del evento (07).

---

## 2. El proceso que se observa

Activación líquida de MM: proceso **aeróbico** de unos 5 días. El caldo se acidifica (el pH baja) mientras los microorganismos se multiplican con melaza y aire.

| Variable | Cómo la maneja el prototipo |
|---|---|
| Temperatura del caldo | **Controlada:** calentador ON-OFF con consigna de 30 °C ± 0,5 °C (PI por ventana previsto para AyC) |
| Aireación | **Controlada:** bomba 15 min encendida / 15 min apagada; se acumulan los minutos de aire (reemplaza la medición de oxígeno disuelto, P3) |
| Dosificación de melaza | **Controlada:** válvula (servo) abre 8 s cada 24 h |
| pH | Medido; alarma si < 3,0, aviso si sigue > 6,5 después de 48 h |
| Nivel y volumen | Medido; bloquea el calentador bajo 19 cm y pospone la dosis sobre 25 cm |
| Gases (MQ-135) | Índice **cualitativo** 0–100; aviso sobre 60. No es una medida de CO₂ |
| Temperatura y humedad ambiente | Medidas como contexto del lote |

### Ciclo de vida de un lote
1. El operario pasa una **tarjeta RFID** por el lector y presiona **LOTE** antes de 15 s.
2. El ESP32 crea el lote con ID `MM-AAAAMMDD-HHMMSS` y empieza a controlar y registrar (una lectura por minuto en el prototipo real; cada 5 s en Wokwi).
3. Durante el lote se generan **eventos**: dosis de melaza, alarmas, calibraciones, reinicios y reanudaciones.
4. El operario cierra el lote manteniendo **LOTE** 2,5 s. Quedan la duración, los minutos de aire y el número de dosis.

Sin red, los registros esperan en la SD y se suben al volver la conexión, sin duplicados. Si no hubo hora de internet (NTP), el registro queda marcado como **hora estimada**.

### Semáforo y alarmas
- **Verde:** lote sin novedades. **Amarillo:** aviso. **Rojo + buzzer:** alarma crítica.
- La columna `alarmas` es una máscara de bits:

| Bit | Nombre | Tipo | Texto sugerido para la interfaz |
|---|---|---|---|
| 1 | nivel_bajo | crítica | Nivel bajo: calentador bloqueado |
| 2 | nivel_alto | crítica | Nivel alto: dosis pospuesta |
| 4 | sensor_nivel | crítica | Sin lectura de nivel |
| 8 | temp_alta | crítica | Temperatura ≥ 38 °C |
| 16 | sensor_temp | crítica | Sensor de temperatura sin respuesta |
| 32 | ph_bajo | crítica | pH demasiado ácido (< 3,0) |
| 64 | temp_fuera | aviso | Temperatura lejos de la consigna |
| 128 | ph_alto | aviso | El pH no baja (> 6,5 después de 48 h) |
| 256 | sensor_ph | aviso | Sonda de pH desconectada |
| 512 | gas_alto | aviso | Índice de gases alto |
| 1024 | sensor_dht | aviso | Sensor ambiente sin respuesta |
| 2048 | sd | aviso | Tarjeta SD no disponible |
| 4096 | sin_red | aviso | Sin wifi |
| 8192 | rfid | aviso | Lector RFID sin respuesta |
| 16384 | ph_sin_calibrar | aviso | pH sin calibrar |

---

## 3. Datos disponibles para la web y la app

Base de datos: **Supabase** (PostgreSQL + API REST + tiempo real). Esquema en `Simulacion/supabase/esquema.sql`.

| Tabla / vista | Contenido | Uso en la interfaz |
|---|---|---|
| `lotes` | Un registro por lote: `id`, `uid_rfid`, `proceso`, `inicio`, `inicio_estimado`, `fin`, `estado` (activo/cerrado), `duracion_s`, `aire_min_total`, `dosis_total`, `observaciones` | Lista de lotes, ficha del lote |
| `lecturas` | Una fila por minuto: `t_lote_s`, `ts`, `ts_estimada`, `ph`, `temp_liquido`, `temp_ambiente`, `humedad_ambiente`, `nivel_cm`, `volumen_l`, `gas_indice`, estados de `bomba_aire`, `calentador`, `valvula_melaza`, `aire_min_acum`, `dosis_acum`, `setpoint`, `alarmas`, `semaforo` | Gráficas e histórico |
| `eventos` | `tipo`, `detalle`, `ts`, `t_lote_s` por lote | Línea de tiempo del lote |
| `ultima_lectura` (vista) | Última lectura de cada lote | Panel en vivo |

- `lecturas` y `eventos` están publicadas en **Supabase Realtime**: la interfaz se puede actualizar sola.
- Permisos actuales: con la clave pública (anon) se puede leer todo, insertar en las tres tablas y **actualizar** `lotes`. Es aceptable para el prototipo académico, no para producción.
- La web y la app usan solo la clave **anon/publishable**, nunca la `service_role` (S5).

---

## 4. Actores

| Actor | Quién es | Qué necesita |
|---|---|---|
| **Operario / productor** | Quien prepara y atiende el lote en la biofábrica (en las materias, un integrante del equipo) | Saber desde el celular si el lote va bien y enterarse rápido de una alarma |
| **Investigador / analista** | Karen y el equipo de IPI | Histórico completo, exportar datos, medir completitud y comparar con el registro tradicional y los instrumentos de laboratorio |
| **Experto del bioproceso** | Óscar Sánchez | Revisar cómo evolucionaron pH y temperatura de un lote cerrado |
| **Docente / jurado** | Profesores de AyC, IoT, Emprendimiento e IPI; jurado de EAiFi | Ver en la demo que los datos del ESP32 llegan a la web y a la app |

---

## 5. Alcance

### Dentro del alcance
- **Web** (HTML/JS) y **app móvil** (herramienta por decidir; recomendación del 2026-11-17: MIT App Inventor, por el plazo) que **leen** Supabase (S11).
- Panel en vivo del lote activo, histórico y gráficas por lote, línea de tiempo de eventos, lista de lotes, exportación CSV (web) y observaciones del lote.

### Fuera del alcance (en esta fase)
- **Mandar órdenes al prototipo** desde la web o la app (encender bomba o calentador, cambiar consigna). El control vive en el ESP32; la consigna y el modo ON-OFF/PI se cambian desde LabVIEW por Modbus TCP, solo en red local (M9, M10).
- Iniciar o cerrar lotes desde la interfaz: se hace con la tarjeta RFID y el pulsador LOTE.
- Cuentas de usuario y roles con contraseña (el prototipo usa la clave pública).
- Medir oxígeno disuelto o concentración de CO₂.
- Notificaciones push fuera de la app (por evaluar como trabajo futuro).
- Varios dispositivos o biofábricas a la vez.

---

## 6. Historias de usuario

Prioridad según M3: **A** = obligatorio para la entrega del 2026-11-27; **B** = si sobra tiempo; **C** = trabajo futuro. Canal: **W** web, **M** app móvil.

### Épica 1 · Seguimiento del lote en vivo

**HU-001 · Ver el estado del lote activo** · A · W, M
Como operario, quiero ver la última lectura del lote activo (pH, temperatura del caldo, nivel y volumen, índice de gases, temperatura y humedad ambiente), para saber cómo va sin acercarme al tanque.
- Dado un lote con `estado = activo`, cuando abro la web o la app, entonces veo su ID y cada variable con su unidad (pH, °C, cm, L, índice 0–100, %).
- Dado que llega una lectura nueva, cuando pasa como máximo un minuto, entonces el panel muestra el valor nuevo sin recargar a mano.
- Dado que no hay lote activo, cuando abro el panel, entonces veo "Sin lote activo" y el último lote cerrado.

**HU-002 · Ver el semáforo y las alarmas activas** · A · W, M
Como operario, quiero ver el color del semáforo y el texto de cada alarma activa, para saber qué atender primero.
- Dada una lectura con `semaforo` verde, amarillo o rojo, cuando la veo, entonces el panel usa ese color y una palabra (Normal, Aviso, Crítica) que no depende solo del color.
- Dada una lectura con `alarmas = 33`, cuando la veo, entonces aparecen "Nivel bajo: calentador bloqueado" y "pH demasiado ácido (< 3,0)", con las críticas primero.
- Dado `alarmas = 0`, entonces el panel dice "Sin alarmas".

**HU-003 · Ver el estado de los actuadores** · A · W, M
Como operario, quiero ver si la bomba de aire, el calentador y la válvula de melaza están encendidos, y la consigna de temperatura, para entender qué está haciendo el sistema.
- Dada la última lectura, entonces veo ENCENDIDO/APAGADO de cada actuador, la consigna en °C, los minutos de aire acumulados y el número de dosis.

**HU-004 · Saber si los datos están al día** · A · W, M
Como operario, quiero saber cuándo llegó la última lectura y si su hora es estimada, para no confiar en datos viejos.
- Dada la última lectura, entonces veo su hora y el tiempo transcurrido del lote (días, horas y minutos desde `t_lote_s`).
- Dado que la última lectura tiene más de 5 minutos, entonces aparece "Sin datos recientes: revise la conexión del prototipo".
- Dado `ts_estimada = true`, entonces la hora aparece marcada como "hora estimada".

**HU-005 · Recibir aviso de una alarma crítica en la app** · B · M
Como operario, quiero que la app me avise con sonido o vibración cuando aparezca una alarma crítica, para reaccionar aunque no esté mirando la pantalla.
- Dada la app abierta, cuando llega una lectura con un bit crítico que no estaba en la anterior, entonces la app vibra o suena una vez y muestra la alarma.

### Épica 2 · Histórico y trazabilidad por lote

**HU-006 · Listar los lotes** · A · W, M
Como investigador, quiero ver la lista de lotes con su ID, tarjeta RFID, inicio, fin, estado y duración, para elegir cuál revisar.
- Dados varios lotes, entonces la lista los ordena del más reciente al más antiguo y distingue los activos de los cerrados.
- Dado un lote con `inicio_estimado = true`, entonces su fecha de inicio aparece marcada como estimada.

**HU-007 · Ver las gráficas de un lote** · A · W (M opcional)
Como investigador, quiero ver la evolución de pH, temperatura del caldo (con la consigna y la banda de ±0,5 °C), nivel y gases a lo largo del lote, para analizar su comportamiento.
- Dado un lote, cuando lo abro, entonces veo una gráfica por variable con el eje de tiempo en horas desde el inicio del lote.
- Dado que hubo un corte de red, entonces la gráfica no une con una línea los tramos sin datos.
- Dado que el lote está activo, entonces las gráficas se actualizan con cada lectura nueva.

**HU-008 · Ver la línea de tiempo de eventos** · A · W
Como experto del bioproceso, quiero ver los eventos del lote en orden (inicio, dosis de melaza, alarmas, calibraciones, reinicios, reanudación, cierre), para relacionarlos con los cambios en las gráficas.
- Dado un lote, entonces veo cada evento con su hora, tiempo de lote, tipo y detalle, del más antiguo al más reciente.

**HU-009 · Ver el resumen de un lote cerrado** · A · W, M
Como experto del bioproceso, quiero ver el resumen del lote cerrado (duración, minutos de aire, número de dosis, pH inicial y final, temperatura media), para valorar el resultado.
- Dado un lote con `estado = cerrado`, entonces veo duración, `aire_min_total`, `dosis_total`, primer y último pH y temperatura media del caldo.

**HU-010 · Exportar los datos de un lote** · A · W
Como investigador, quiero descargar en CSV las lecturas y los eventos de un lote, para analizarlos en una hoja de cálculo o en Python.
- Dado un lote, cuando presiono "Descargar CSV", entonces obtengo un archivo con todas sus lecturas (las mismas columnas de `lecturas`) y otro con sus eventos, con nombre que incluye el ID del lote.

### Épica 3 · Validación del prototipo (OE3)

**HU-011 · Ver la completitud de registros** · A · W
Como investigador, quiero ver cuántas lecturas se recibieron frente a las esperadas en un lote, para medir la meta de ≥ 99 % de registros conservados.
- Dado un lote, entonces veo lecturas recibidas, lecturas esperadas (duración ÷ intervalo de registro de 60 s) y el porcentaje.

**HU-012 · Ver el tiempo dentro de la banda de temperatura** · B · W
Como investigador, quiero ver el porcentaje del tiempo con la temperatura del caldo dentro de ±0,5 °C de la consigna, para medir la meta de ≥ 90 %.
- Dado un lote, entonces veo ese porcentaje, calculado después del periodo de gracia de 2 h del inicio.

**HU-013 · Escribir observaciones del lote** · A · W
Como operario, quiero escribir observaciones del lote (color, olor, espuma, lo que hice), para que el registro del sistema y el tradicional queden juntos.
- Dado un lote, cuando escribo una observación y guardo, entonces queda en `lotes.observaciones` y aparece al volver a abrir el lote.

**HU-014 · Registrar mediciones de referencia del laboratorio** · B · W
Como investigador, quiero registrar las lecturas del pH-metro, el termómetro y el oxímetro prestados (dos veces al día) junto a la lectura del prototipo de esa hora, para calcular error medio absoluto, sesgo y límites de concordancia.
- Dado un lote, cuando registro hora, pH, temperatura y OD de referencia, entonces la web los guarda y muestra al lado la lectura del prototipo más cercana en tiempo y la diferencia.
- *Requiere una tabla nueva en Supabase (por ejemplo, `mediciones_referencia`): no existe en el esquema actual.*

### Épica 4 · Demostración

**HU-015 · Mostrar la demo con la simulación** · A · W, M
Como docente o jurado, quiero ver en la web y en la app los datos que genera el prototipo (o la simulación en Wokwi), para comprobar que la cadena sensor → ESP32 → nube → interfaz funciona.
- Dado Wokwi enviando a Supabase, cuando cambio un sensor en la simulación, entonces la web y la app muestran el cambio en menos de 10 s (registro cada 5 s en Wokwi).

**HU-016 · Entender qué es SIMBIO** · B · W
Como visitante, quiero una página corta que explique qué hace SIMBIO, las variables que mide y el equipo, para entender el proyecto antes de ver los datos.
- Dada la web, entonces hay una sección "Acerca de" con el proceso, las 6 entradas y 4 salidas, y los integrantes.

---

## 7. Requisitos no funcionales

| Id | Requisito |
|---|---|
| RNF-001 | La web y la app usan solo la clave anon/publishable de Supabase; la `service_role` nunca aparece en el código del cliente (S5) |
| RNF-002 | La interfaz no envía órdenes al prototipo: el control nunca depende de la web ni de la app (S6) |
| RNF-003 | Toda lectura con `ts_estimada = true` y todo lote con `inicio_estimado = true` se muestran marcados como hora estimada |
| RNF-004 | El estado (normal, aviso, crítica) se comunica con color **y** texto |
| RNF-005 | La app funciona en un celular Android; la web, en pantallas desde 360 px de ancho |
| RNF-006 | Los textos están en español; decimales con coma (6,5) y fechas AAAA-MM-DD |
| RNF-007 | El MQ-135 se presenta como "índice de gases" cualitativo, nunca como ppm de CO₂ |
| RNF-008 | Sin conexión, la interfaz lo dice y no muestra datos viejos como si fueran actuales |

---

## 8. Preguntas abiertas
1. Herramienta de la app: **MIT App Inventor** (recomendado por plazo) o Flutter (07).
2. ¿Dónde se publica la web? (GitHub Pages, Netlify u otra; sin decidir).
3. ¿Se acepta que cualquiera con la URL vea los datos, o se agrega un inicio de sesión simple con Supabase Auth?
4. ¿Se crea la tabla de mediciones de referencia (HU-014) o esas mediciones se llevan en una hoja de cálculo aparte?
5. Metas de la hipótesis (90 % y 99 %) pendientes de confirmar (07).
6. Falta crear el proyecto Supabase y poner URL y clave en `secrets.h`; antes, agregar `secrets.h` al `.gitignore`.
