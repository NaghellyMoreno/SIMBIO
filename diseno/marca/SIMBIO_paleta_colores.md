# SIMBIO — Paleta de colores y guía de uso

**Proyecto:** SIMBIO — Sistema IoT de control y trazabilidad por lote para bioinsumos.\
**Aplicación:** panel web, interfaz móvil y materiales de identidad visual.\
**Referencia:** colores utilizados en el prototipo [prototipo interactivo](../prototipos/simbio_mockups_interactivos.html) y el logo `simbio_logo_vector.svg`.\
**Fecha:** 2026-11-21.

## 1. Paleta principal de la interfaz

| Rol | Variable CSS | HEX | Utilidad |
|---|---|---|---|
| Verde bosque / primario | `--forest` | `#0F4B40` | Color principal de marca, identidad visual e indicadores destacados. |
| Verde profundo | `--deep` | `#103E37` | Navegación oscura, botones seleccionados y zonas que necesitan alto contraste. |
| Verde natural / secundario | `--forest2` | `#23735C` | Iconografía, acentos secundarios, señales de seguimiento y detalles informativos. |
| Verde menta | `--mint` | `#E8F4E9` | Superficies suaves, resaltados discretos y fondos complementarios. |
| Verde lima / acento | `--lime` | `#C2E68C` | Elementos seleccionados, acentos del sistema e indicaciones visuales puntuales. |
| Fondo de la app | `--bg` | `#F3F7F3` | Fondo principal del panel y de las pantallas. |
| Blanco / superficie | `--card` | `#FFFFFF` | Tarjetas, gráficos, formularios y barra superior. |
| Texto principal | `--text` | `#1B3831` | Encabezados, cifras, títulos y cuerpo del contenido. |
| Texto secundario | `--muted` | `#6F8279` | Etiquetas, datos auxiliares, notas, descripciones y metadatos. |
| Bordes | `--border` | `#E3EBE4` | Líneas divisorias, bordes de tarjetas y separación sutil entre bloques. |

## 2. Colores semánticos: estados y alarmas

Estos colores **representan estados del proceso**, no controles del dispositivo. En la interfaz deben acompañarse siempre de un texto explicativo: *Normal*, *Aviso* o *Crítica*.

| Estado | Variable CSS | HEX | Utilidad |
|---|---|---|---|
| Normal | `--ok` | `#277C60` | Lecturas dentro del comportamiento esperado, estados normales y mensajes de confirmación. |
| Aviso | `--warn` | `#AB7029` | Advertencias que requieren revisión, pero no constituyen una alarma crítica. |
| Fondo de aviso | `--warn-bg` | `#FFF8E8` | Recuadros y mensajes de advertencia. |
| Crítico | `--danger` | `#B84C45` | Alarmas críticas del lote, sensores con problemas críticos y condiciones de riesgo. |
| Fondo crítico | `--danger-bg` | `#FFF1ED` | Recuadros de alarmas críticas y mensajes de atención prioritaria. |

**Aplicaciones:**

- **Normal (`#277C60`)**: el lote no presenta alarmas activas.
- **Aviso (`#AB7029`)**: por ejemplo, temperatura fuera de consigna o falta de Wi‑Fi, según las reglas del prototipo.
- **Crítica (`#B84C45`)**: por ejemplo, nivel bajo con calentador bloqueado o pH demasiado ácido.
- **Sin datos recientes**: mostrar una advertencia textual explícita si la última lectura tiene más de cinco minutos; no presentar datos antiguos como actuales.

## 3. Colores complementarios presentes en los mockups

Además de los tokens principales, el archivo HTML usa estos tonos en componentes específicos:

| HEX | Uso concreto |
|---|---|
| `#155B48` | Fondo de botones de acción primaria. |
| `#10463D` / `#10392F` | Extremos del degradado oscuro de la barra lateral. |
| `#145B4B` / `#0E4139` | Extremos del degradado del encabezado principal del lote. |
| `#D5EFB9` | Fondo del elemento activo en la navegación lateral. |
| `#EAF0E9` | Fondo exterior del documento HTML. |
| `#91CE82` | Contorno visible de enfoque para la navegación con teclado. |
| `#FFD17A` | Indicador luminoso de aviso sobre un fondo oscuro. |
| `#FF9690` | Indicador luminoso de alarma crítica sobre un fondo oscuro. |

Estos son **colores de componente**. Para mantener un sistema visual coherente, los tokens de la sección 1 deben seguir siendo la referencia principal.

## 4. Colores del logo vectorial

El logo emplea una gota, formas de paisaje, planta, microorganismos y conexiones IoT. Los valores que siguen están presentes en el archivo SVG.

| HEX | Parte del logo y función |
|---|---|
| `#0D5144` | Inicio del degradado del contorno de la gota. |
| `#0A3E38` | Final del degradado del contorno; aporta profundidad. |
| `#239D72` | Inicio del degradado de la mezcla líquida; representa biotecnología. |
| `#88C750` | Final del degradado del líquido; refuerza la asociación con naturaleza. |
| `#229D75` | Silueta de montañas, referencia al territorio de Caldas. |
| `#A7D36F` | Una de las hojas de la planta. |
| `#BEE685` | Segunda hoja, aportando un contraste claro. |
| `#D5F4B1` | Tallo de la planta. |
| `#E9FFDA` | Formas de microorganismos y burbujas dentro de la gota. |
| `#0A5144` | Pistas y nodos electrónicos. |
| `#0C5145` | Logotipo tipográfico «SIMBIO». |
| `#91C548` | Hoja decorativa en la tipografía. |
| `#26675A` | Leyenda «BIOINSUMOS · IOT · TRAZABILIDAD». |

> **Nota:** el logo usa matices cercanos, pero no idénticos, a los tokens principales de la interfaz. Esto responde al detalle de sus formas y degradados.

## 5. Variables CSS listas para reutilizar

Copia este bloque en la hoja de estilos de la plataforma:

```css
:root {
  /* Identidad y superficies */
  --forest: #0F4B40;
  --deep: #103E37;
  --forest2: #23735C;
  --mint: #E8F4E9;
  --lime: #C2E68C;
  --bg: #F3F7F3;
  --card: #FFFFFF;

  /* Tipografía y separación */
  --text: #1B3831;
  --muted: #6F8279;
  --border: #E3EBE4;

  /* Estados del proceso */
  --ok: #277C60;
  --warn: #AB7029;
  --warn-bg: #FFF8E8;
  --danger: #B84C45;
  --danger-bg: #FFF1ED;
}
```

### Ejemplos de aplicación

```css
body {
  background: var(--bg);
  color: var(--text);
}

.card {
  background: var(--card);
  border: 1px solid var(--border);
}

.sidebar {
  background: var(--deep);
  color: #FFFFFF;
}

.button-primary {
  background: #155B48;
  color: #FFFFFF;
}

.alert-warning {
  background: var(--warn-bg);
  border-left: 4px solid var(--warn);
}

.alert-critical {
  background: var(--danger-bg);
  border-left: 4px solid var(--danger);
}
```

## 6. Reglas para implementar la identidad

1. **Consistencia:** aplicar los mismos tokens en web y Android; reservar las variaciones de verde del SVG para el logo.
2. **Jerarquía:** usar verde profundo para elementos estructurales; verde bosque para la marca; verde lima para acentos puntuales, no para texto extenso.
3. **Legibilidad:** usar el texto oscuro sobre fondos claros y blanco sobre fondos oscuros. Comprobar contraste antes de aplicar tonos claros en texto pequeño.
4. **Alarmas accesibles:** combinar siempre el color con la palabra *Normal*, *Aviso* o *Crítica* y con la descripción del evento; nunca depender únicamente del color.
5. **Semántica:** no confundir los colores de alarma con los colores de los actuadores. La web y la app muestran estados, pero no activan ni desactivan bombas, calentadores o válvulas.
6. **Unidades y etiquetas:** conservar la terminología del proyecto: pH, °C, cm, L, %, *índice de gases* (0–100). El índice de gases no representa ppm de CO₂.

---

**Documento de identidad cromática — SIMBIO.**\
Los colores de las secciones 1 y 2 están definidos como variables en el prototipo HTML; los de las secciones 3 y 4 corresponden a estilos y elementos presentes en los archivos entregados.
