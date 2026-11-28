const iconos = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
  events: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7h.01"/>',
  drop: '<path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z"/>',
  thermo: '<path d="M14 14.8V5a3 3 0 1 0-6 0v9.8a5 5 0 1 0 6 0Z"/><path d="M11 9v8"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  gas: '<path d="M5 20c5-3-1-7 3-11M12 21c4-4-2-7 2-16M19 20c4-4-2-7 1-12"/>',
  cloud: '<path d="M20 17a4 4 0 0 0-.7-7.9A7.5 7.5 0 0 0 5 10a4 4 0 0 0 0 7h15Z"/>',
  gauge: '<path d="M4 17a9 9 0 1 1 16 0"/><path d="m12 16 4-6"/><path d="M9 20h6"/>',
  wind: '<path d="M3 8h13a3 3 0 1 0-3-3"/><path d="M2 12h18M4 16h12a3 3 0 1 1-3 3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18"/>',
  alert: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5M12 18h.01"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};

export function icono(nombre) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconos[nombre]}</svg>`;
}

const noDisponible = 'No disponible';
const entidades = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = (texto) => String(texto).replace(/[&<>"']/g, (caracter) => entidades[caracter]);

const fechaBogota = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function fecha(valor, estimada) {
  const tiempo = Date.parse(valor);
  if (!Number.isFinite(tiempo)) return noDisponible;
  const partes = Object.fromEntries(fechaBogota.formatToParts(tiempo).map(({ type, value }) => [type, value]));
  const { year, month, day, hour, minute, second } = partes;
  return `${year}-${month}-${day} ${hour}:${minute}:${second}${estimada ? ' · hora estimada' : ''}`;
}

function numero(valor, decimales) {
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor);
}

function transcurrido(segundos) {
  const totalMinutos = Math.floor(segundos / 60);
  const dias = Math.floor(totalMinutos / 1440);
  const horas = Math.floor(totalMinutos / 60) % 24;
  return `${dias} d ${horas} h ${totalMinutos % 60} min`;
}

export function avisoFrescura(lectura, ahora) {
  if (!lectura) return '';
  const edad = ahora - Date.parse(lectura.ts);
  if (!Number.isFinite(edad) || edad < 0) return 'Frescura indeterminada: revise la hora de captura.';
  return edad > 300_000 ? 'Sin datos recientes: revise la conexión del prototipo' : '';
}

const semaforos = {
  verde: { clase: 'normal', etiqueta: 'Normal' },
  amarillo: { clase: 'warning', etiqueta: 'Aviso' },
  rojo: { clase: 'critical', etiqueta: 'Crítica' },
};

const textosAlarma = [
  'Nivel bajo: calentador bloqueado',
  'Nivel alto: dosis pospuesta',
  'Sin lectura de nivel',
  'Temperatura ≥ 38 °C',
  'Sensor de temperatura sin respuesta',
  'pH demasiado ácido (< 3,0)',
  'Temperatura lejos de la consigna',
  'El pH no baja (> 6,5 después de 48 h)',
  'Sonda de pH desconectada',
  'Índice de gases alto',
  'Sensor ambiente sin respuesta',
  'Tarjeta SD no disponible',
  'Sin wifi',
  'Lector RFID sin respuesta',
  'pH sin calibrar',
];

const codigosAlarma = [
  'nivel_bajo', 'nivel_alto', 'sensor_nivel', 'temp_alta', 'sensor_temp',
  'ph_bajo', 'temp_fuera', 'ph_alto', 'sensor_ph', 'gas_alto', 'sensor_dht',
  'sd', 'sin_red', 'rfid', 'ph_sin_calibrar',
];

export function textoAlarma(codigo) {
  return textosAlarma[codigosAlarma.indexOf(codigo)] ?? codigo ?? noDisponible;
}

function avisoAlarmas(mascara) {
  if (mascara == null) {
    return { clase: 'neutral', titulo: 'Alarmas: No disponible', icono: 'info', alarmas: [] };
  }
  if (mascara === 0) {
    return { clase: 'normal', titulo: 'Sin alarmas', icono: 'check', alarmas: [] };
  }

  const alarmas = [];
  textosAlarma.forEach((mensaje, indice) => {
    if (mascara & (1 << indice)) {
      alarmas.push({ mensaje, clase: indice < 6 ? 'critical' : 'warning' });
    }
  });
  if (mascara & ~((1 << textosAlarma.length) - 1)) {
    alarmas.push({ mensaje: 'Se recibieron bits de alarma desconocidos.', clase: 'warning' });
  }
  const critica = alarmas.some(({ clase }) => clase === 'critical');
  return {
    clase: critica ? 'critical' : 'warning',
    titulo: critica ? 'Alarmas críticas' : 'Avisos del proceso',
    icono: 'alert',
    alarmas,
  };
}

function alarmasPanel(mascara) {
  const aviso = avisoAlarmas(mascara);
  const lista = aviso.alarmas.map(({ clase, mensaje }) => `<li class="${clase}">${escapar(mensaje)}</li>`).join('');
  return `<section id="alarmas" class="alarm ${aviso.clase}" aria-label="Alarmas">
    <span class="alarm-icon">${icono(aviso.icono)}</span>
    <div><h2>${aviso.titulo}</h2>${lista ? `<ul>${lista}</ul>` : ''}</div>
  </section>`;
}

function metrica({ campo, rotulo, valor, unidad, decimales = 1, nota, detalle = '', imagen }) {
  const disponible = valor != null;
  return `<article class="metric" data-campo="${campo}">
    <h3>${rotulo}<span class="metric-icon">${icono(imagen)}</span></h3>
    <p class="metric-value${disponible ? '' : ' unavailable'}">
      ${disponible ? `${numero(valor, decimales)} <small>${unidad}</small>` : noDisponible}
    </p>
    ${nota ? `<p class="metric-note">${nota}</p>` : ''}
    ${detalle}
  </article>`;
}

function variables(lectura) {
  return `<section id="variables" aria-labelledby="variables-title">
    <h2 class="section-head" id="variables-title">Variables del bioproceso</h2>
    <div class="metric-grid">
      ${metrica({ campo: 'ph', rotulo: 'pH del caldo', valor: lectura.ph, unidad: 'pH', decimales: 2, imagen: 'drop' })}
      ${metrica({ campo: 'temp_liquido', rotulo: 'Temperatura del caldo', valor: lectura.temp_liquido, unidad: '°C', imagen: 'thermo' })}
      ${metrica({ campo: 'nivel_cm', rotulo: 'Nivel del caldo', valor: lectura.nivel_cm, unidad: 'cm', imagen: 'layers' })}
      ${metrica({ campo: 'volumen_l', rotulo: 'Volumen estimado', valor: lectura.volumen_l, unidad: 'L', imagen: 'gauge' })}
      ${metrica({ campo: 'gas_indice', rotulo: 'Índice de gases', valor: lectura.gas_indice, unidad: '/ 100', decimales: 0, nota: 'Índice cualitativo 0–100 · MQ-135', imagen: 'gas' })}
      ${metrica({
        campo: 'temp_ambiente', rotulo: 'Temperatura ambiente', valor: lectura.temp_ambiente, unidad: '°C', imagen: 'cloud',
        detalle: `<p class="metric-note" data-campo="humedad_ambiente">Humedad ambiente: ${magnitud(lectura.humedad_ambiente, 1, '%')}</p>`,
      })}
    </div>
  </section>`;
}

function actuador(campo, rotulo, valor, imagen) {
  if (valor == null) return fila(campo, rotulo, noDisponible, imagen);
  const indicador = valor ? '<span class="pill on">ENCENDIDO</span>' : '<span class="pill">APAGADO</span>';
  return fila(campo, rotulo, indicador, imagen);
}

function fila(campo, rotulo, valor, imagen) {
  return `<div data-campo="${campo}"><dt>${icono(imagen)}${rotulo}</dt><dd>${valor}</dd></div>`;
}

function magnitud(valor, decimales, unidad = '') {
  return valor == null ? noDisponible : `${numero(valor, decimales)}${unidad ? ` ${unidad}` : ''}`;
}

function operacion(lectura) {
  return `<section id="actuadores" aria-labelledby="actuadores-title">
    <h2 class="section-head" id="actuadores-title">Operación del prototipo</h2>
    <div class="operation">
      <section class="card">
        <h3>Estado de los actuadores</h3>
        <dl class="stat-list">
          ${actuador('bomba_aire', 'Bomba de aire', lectura.bomba_aire, 'wind')}
          ${actuador('calentador', 'Calentador', lectura.calentador, 'thermo')}
          ${actuador('valvula_melaza', 'Válvula de melaza', lectura.valvula_melaza, 'drop')}
        </dl>
      </section>
      <section class="card">
        <h3>Consigna y acumulados</h3>
        <dl class="stat-list">
          ${fila('setpoint', 'Consigna de temperatura', magnitud(lectura.setpoint, 1, '°C'), 'thermo')}
          ${fila('aire_min_acum', 'Aire acumulado', magnitud(lectura.aire_min_acum, 1, 'min'), 'events')}
          ${fila('dosis_acum', 'Dosis realizadas', magnitud(lectura.dosis_acum, 0), 'drop')}
        </dl>
      </section>
    </div>
  </section>`;
}

function estadoProceso(lectura) {
  if (!lectura) {
    return `<div class="hero-side"><h3>Estado del proceso</h3><p>Esperando la primera lectura</p></div>`;
  }
  const estado = Object.hasOwn(semaforos, lectura.semaforo)
    ? semaforos[lectura.semaforo]
    : { clase: 'neutral', etiqueta: noDisponible };
  return `<div class="hero-side">
    <h3>Estado del proceso</h3>
    <div class="process ${estado.clase}"><span class="dot" aria-hidden="true"></span>${estado.etiqueta}</div>
    <p data-campo="ts">Captura: ${fecha(lectura.ts, lectura.ts_estimada)}</p>
    <p data-campo="recibido_en">Recepción: ${fecha(lectura.recibido_en, false)}</p>
  </div>`;
}

export function panelHTML({ loteActivo, ultimoCerrado, lectura }) {
  if (!loteActivo) {
    return `<section class="empty">
      <div class="hero">
        <div>
          <h2>Sin lote activo</h2>
          ${ultimoCerrado
            ? `<p>Último lote cerrado: <strong>${escapar(ultimoCerrado.id)}</strong></p><p>Cierre: ${fecha(ultimoCerrado.fin, false)}</p>`
            : '<p>No hay lotes cerrados.</p>'}
        </div>
      </div>
    </section>`;
  }
  return `<section class="hero" aria-labelledby="lote-title">
    <div>
      <div class="hero-label"><span class="dot" aria-hidden="true"></span>Lote activo</div>
      <h2 id="lote-title">${escapar(loteActivo.id)}</h2>
      ${loteActivo.proceso ? `<p>${escapar(loteActivo.proceso)}</p>` : ''}
      <p class="hero-meta">
        <span data-campo="inicio">${icono('calendar')} Inicio: ${fecha(loteActivo.inicio, loteActivo.inicio_estimado)}</span>
        ${lectura ? `<span data-campo="t_lote_s">${icono('events')} Tiempo del lote: ${transcurrido(lectura.t_lote_s)}</span>` : ''}
      </p>
    </div>
    ${estadoProceso(lectura)}
  </section>
  ${lectura ? alarmasPanel(lectura.alarmas) + variables(lectura) + operacion(lectura) : ''}`;
}
