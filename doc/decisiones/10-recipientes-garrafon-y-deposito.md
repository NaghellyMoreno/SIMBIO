# 10 · Recipientes del prototipo: garrafón del caldo y depósito de melaza

**Estado:** vigente (fases iniciales) · **Última actualización:** 2026-11-25

Recoge las características de los dos recipientes del prototipo, tomadas de la guía de montaje por tramos (tramos 5, 8, 9 y 11) y de los documentos 02, 03 y 04. Si un valor no está definido en esas fuentes, aparece como pendiente.

## Garrafón del caldo (tanque)
| Característica | Valor | Fuente |
|---|---|---|
| Volumen | **10 L**; ~8 L de caldo (~23 cm de profundidad). Menos de 5 L no se recomienda | 02 P5 |
| Nivel mínimo | **19 cm**: por debajo se bloquea el calentador | 04 |
| Nivel máximo | **26 cm**: por encima no se dosifica melaza | 04 |
| Boca | Ancha. El HC-SR04 abre un haz de ~15° y a 30 cm cubre un círculo de ~8 cm; si la boca es angosta, el eco rebota en el cuello y hay que ampliarla o usar una tapa más ancha | Guía, tramo 5 |
| Tapa | Dos agujeros para los transductores del HC-SR04 (perpendicular al líquido y centrado); placa del sensor por fuera, cubierta contra condensación y salpicaduras. Pasos para la manguera de aire, la sonda de pH, el DS18B20 y la manguera de dosificación | Guía, tramos 5, 8 y 9; 03 H2 |
| Calentador | Sumergido por encima de su marca mínima, a 1–2 cm de las paredes y lejos de las sondas | 03 H6 |
| Piedra difusora | Al fondo, lejos de la sonda de pH y del DS18B20. La bomba de aire va por encima del borde o con válvula antirretorno | Guía, tramo 8; 03 H16 |
| Aislamiento | Sin aislar pierde ~2,5 W/°C (estimación). Si el escalón se estabiliza por debajo de 30 °C, forrar con icopor o aislante reflectivo dejando una ventana para ver el nivel | 03 H18 |
| Limpieza | Limpio antes de cada prueba; lavarlo, con la manguera de aire y las sondas, antes del lote de MM | Guía, tramos 0 y 11 |
| Marcas | Marcar por fuera cada 2 cm para comparar con el nivel del sensor | Guía, tramo 5 |
| Ubicación | Zona de agua separada de la baja tensión: la protoboard nunca queda debajo ni al lado | Guía, tramo 0 |

## Depósito de melaza diluida (dosificación)
| Característica | Valor | Fuente |
|---|---|---|
| Posición | Por encima del garrafón, para que baje por gravedad | Guía, tramo 9 |
| Forma | Más **ancho y bajo** que alto y angosto: la altura del líquido cambia menos al vaciarse y la dosis varía menos | Guía, tramo 9 |
| Tapa | Con tapa: la melaza diluida fermenta sola. Se prepara fresca cada 2–3 días durante el lote | Guía, tramo 11 |
| Salida | Manguera de silicona hasta la tapa del garrafón, con la salida **por encima del nivel máximo (26 cm)** para que nunca toque el caldo | Guía, tramo 9 |
| Válvula | Pinza: el brazo del servo SG90 presiona la manguera contra un tope fijo, sobre una base rígida | 03 H3; guía, tramo 9 |
| Dilución | De partida, 1 parte de melaza por 1–2 de agua; sin diluir no baja por una manguera delgada. La proporción final la define el protocolo del lote | Guía, tramo 11 |
| Altura del líquido | La misma que tendrá en el lote cuando se calibra la dosis | Guía, tramo 11 |
| Dosis | Tiempo de apertura inicial 8 s (`DOSIS_ABIERTA_MS`); se ajusta con el caudal medido. Meta: variación menor del 10 % entre 5 dosis y cero goteo con la pinza cerrada 30 min | Guía, tramos 9 y 11 |
| Prueba de obstrucción | Manguera llena y pinza cerrada 24 h; después una dosis. Si sale menos, aumentar la dilución o mover la manguera unos milímetros en la pinza | Guía, tramo 11 |

## Pendientes por definir
- Volumen y material del depósito de melaza (la guía no los fija; usar plástico alimentario limpio).
- Proporción final de dilución y mL por dosis (protocolo del lote, Óscar).
- Medidas reales del garrafón: diámetro de la boca, área (`AREA_TANQUE_CM2`) y distancia al fondo (`DIST_SENSOR_FONDO_CM`), que salen del tramo 5.
