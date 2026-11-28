const minuto = 60_000;
const segundo = 1_000;
const iso = (epoch) => new Date(epoch).toISOString();

export const escenarios = [
  { id: 'activo', etiqueta: 'Lote activo · Normal' },
  { id: 'sin-lecturas', etiqueta: 'Lote activo sin lecturas' },
  { id: 'sin-filas', etiqueta: 'Lote activo · Fuente sin lecturas' },
  { id: 'sin-activo', etiqueta: 'Sin lote activo · Hay un cierre' },
  { id: 'cierre-sin-fecha', etiqueta: 'Último cierre sin fecha' },
  { id: 'vacio', etiqueta: 'Sin lotes' },
  { id: 'aviso', etiqueta: 'Aviso · Temperatura' },
  { id: 'critico', etiqueta: 'Crítica · Nivel y pH' },
  { id: 'mixto', etiqueta: 'Críticas y aviso' },
  { id: 'historial-alarmas', etiqueta: 'Historial de alarmas · Varias páginas' },
  { id: 'alarma-desconocida', etiqueta: 'Máscara de alarma desconocida' },
  { id: 'sin-alarmas-informadas', etiqueta: 'Semáforo y alarmas no disponibles' },
  { id: 'actuadores', etiqueta: 'Actuadores · Estados alternos' },
  { id: 'atrasado', etiqueta: 'Datos atrasados · Hora estimada' },
  { id: 'limite', etiqueta: 'Límite de frescura · 300 s' },
  { id: 'captura-nula', etiqueta: 'Sin hora de captura' },
  { id: 'captura-futura', etiqueta: 'Hora de captura futura' },
  { id: 'varios-activos', etiqueta: 'Varios lotes activos' },
  { id: 'desconectado', etiqueta: 'Fuente desconectada' },
  { id: 'error', etiqueta: 'Error de consulta' },
];

function lote(secuencia, inicio, propiedades = {}) {
  return {
    id: `MM-20261121-${String(secuencia).padStart(6, '0')}`,
    uid_rfid: `DEMO-${secuencia}`,
    estado: 'activo',
    inicio: iso(inicio),
    fin: null,
    inicio_estimado: false,
    creado_en: iso(inicio),
    ...propiedades,
  };
}

function medicion(id, loteId, tiempoLote, captura, ingesta, propiedades = {}) {
  return {
    id,
    lote_id: loteId,
    t_lote_s: tiempoLote,
    ts: iso(captura),
    ts_estimada: false,
    ph: 5.8,
    ph_mv: null,
    temp_liquido: 29.8,
    temp_ambiente: 23.5,
    humedad_ambiente: 66.4,
    nivel_cm: 21.7,
    volumen_l: 10.2,
    gas_indice: 0,
    bomba_aire: true,
    calentador: false,
    valvula_melaza: null,
    aire_min_acum: 388.5,
    dosis_acum: 0,
    setpoint: 30,
    alarmas: 0,
    semaforo: 'verde',
    recibido_en: iso(ingesta),
    ...propiedades,
  };
}

const tiempoLoteInicial = 94_620;
const nivelYPhCriticos = { ph: 2.8, nivel_cm: 17.2, volumen_l: 8.1, alarmas: 33, semaforo: 'rojo' };
const valoresEscenario = {
  aviso: { temp_liquido: 27.9, alarmas: 64, semaforo: 'amarillo' },
  critico: nivelYPhCriticos,
  mixto: { ...nivelYPhCriticos, temp_liquido: 27.9, alarmas: 97 },
  'alarma-desconocida': { alarmas: 32768, semaforo: 'amarillo' },
  'sin-alarmas-informadas': { alarmas: null, semaforo: null },
  actuadores: {
    humedad_ambiente: null, bomba_aire: false, calentador: null, valvula_melaza: true,
    setpoint: 30.5, aire_min_acum: 0,
  },
  atrasado: { ts_estimada: true },
  'captura-nula': { ts: null },
};

function construirEscenario(escenario, instante) {
  const cerrado = lote(1, instante - 4 * 24 * 60 * minuto, {
    estado: 'cerrado',
    fin: iso(instante - 2 * 24 * 60 * minuto),
  });
  const edad = { atrasado: 301 * segundo, limite: 300 * segundo, 'captura-futura': -minuto };
  const captura = instante - (edad[escenario] ?? 20 * segundo);
  const activo = lote(2, captura - tiempoLoteInicial * segundo, {
    inicio_estimado: escenario === 'atrasado',
  });
  const ultima = medicion(2, activo.id, tiempoLoteInicial, captura, instante, valoresEscenario[escenario]);
  const filaCerrada = medicion(1, cerrado.id, 100_000, instante - 3 * 24 * 60 * minuto, instante - 3 * 24 * 60 * minuto);
  if (escenario === 'vacio') return { lotes: [], lecturas: [] };
  if (escenario === 'sin-activo') {
    const sinFin = lote(3, instante - minuto, { estado: 'cerrado' });
    const anterior = lote(4, instante - 3 * 24 * 60 * minuto, {
      estado: 'cerrado', fin: iso(instante - 3 * 24 * 60 * minuto),
    });
    const empate = lote(7, Date.parse(cerrado.inicio), { estado: 'cerrado', fin: cerrado.fin });
    const creadoAntes = lote(8, Date.parse(cerrado.inicio) - minuto, {
      estado: 'cerrado', fin: cerrado.fin,
    });
    return { lotes: [sinFin, anterior, empate, creadoAntes, cerrado], lecturas: [filaCerrada] };
  }
  if (escenario === 'cierre-sin-fecha') return { lotes: [{ ...cerrado, fin: null }], lecturas: [filaCerrada] };
  if (escenario === 'sin-filas') return { lotes: [activo, cerrado], lecturas: [] };
  if (escenario === 'sin-lecturas') return { lotes: [activo, cerrado], lecturas: [filaCerrada] };
  if (escenario === 'varios-activos') {
    const empate = lote(3, Date.parse(activo.inicio));
    const anterior = lote(4, Date.parse(activo.inicio) - minuto, { creado_en: iso(instante) });
    const sinInicio = lote(5, instante, { inicio: null });
    const creadoAntes = lote(6, Date.parse(activo.inicio), {
      creado_en: iso(Date.parse(activo.creado_en) - minuto),
    });
    const lecturaAjena = medicion(3, empate.id, tiempoLoteInicial + 60, instante, instante);
    return { lotes: [empate, anterior, sinInicio, creadoAntes, cerrado, activo], lecturas: [lecturaAjena, filaCerrada, ultima] };
  }
  return { lotes: [activo, cerrado], lecturas: [ultima, filaCerrada] };
}

function fechasDescendentes(a, b) {
  return (b == null ? -Infinity : Date.parse(b)) - (a == null ? -Infinity : Date.parse(a));
}

function seleccionarLote(lotes, estado, campo) {
  return lotes.filter((fila) => fila.estado === estado).sort((a, b) => (
    fechasDescendentes(a[campo], b[campo])
    || fechasDescendentes(a.creado_en, b.creado_en)
    || a.id.localeCompare(b.id)
  ))[0] ?? null;
}

function seleccionarLectura(lecturas, loteActivo) {
  if (!loteActivo) return null;
  return lecturas.reduce((ultima, fila) => {
    if (fila.lote_id !== loteActivo.id) return ultima;
    return !ultima || fila.t_lote_s > ultima.t_lote_s ? fila : ultima;
  }, null);
}

function errorFuente(code, mensaje) {
  return Object.assign(new Error(mensaje), { code });
}

function alarmasDemostracion(lotes, escenario) {
  const alarmas = [];
  let siguienteId = 9007199254740969n;
  for (const fila of lotes) {
    const activaciones = [
      { tipo: 'alarma_critica', detalle: 'temp_alta', t_lote_s: 0 },
      { tipo: 'alarma_resuelta', detalle: 'temp_alta', t_lote_s: 60 },
    ];
    const actuales = [];
    if (['critico', 'mixto'].includes(escenario) && fila.estado === 'activo') {
      actuales.push(
        { tipo: 'alarma_critica', detalle: 'nivel_bajo', t_lote_s: tiempoLoteInicial },
        { tipo: 'alarma_critica', detalle: 'ph_bajo', t_lote_s: tiempoLoteInicial },
      );
    }
    if (['aviso', 'mixto'].includes(escenario) && fila.estado === 'activo') {
      actuales.push({ tipo: 'aviso', detalle: 'temp_fuera', t_lote_s: tiempoLoteInicial });
    }
    if (escenario === 'historial-alarmas' && fila.estado === 'activo') {
      for (let i = 0; i < 48; i++) {
        actuales.push({ tipo: i % 2 ? 'alarma_resuelta' : 'aviso', detalle: 'gas_alto', t_lote_s: 120 + Math.floor(i / 4) });
      }
      actuales.push(
        { tipo: 'aviso', detalle: 'codigo_nuevo', t_lote_s: null },
        { tipo: 'alarma_resuelta', detalle: 'codigo_nuevo', t_lote_s: null },
      );
    }
    for (const evento of [...activaciones, ...actuales]) {
      const id = String(siguienteId++);
      alarmas.push({
        id_cursor: id,
        uid_evento: `DEMO-${id}`,
        lote_id: fila.id,
        ts: evento.t_lote_s === null || fila.inicio === null
          ? null
          : iso(Date.parse(fila.inicio) + evento.t_lote_s * segundo),
        ts_estimada: fila.inicio_estimado,
        ...evento,
      });
    }
  }
  return alarmas;
}

export function crearFuenteLocal({ escenario = 'activo', ahora = Date.now, demoraMs = 150 } = {}) {
  const observadores = new Set();
  let lotes;
  let lecturas;
  let alarmas;
  let enLinea;
  let fallaConsulta;
  let siguienteLote;
  let siguienteLectura;

  function invalidar() {
    for (const cambio of observadores) cambio();
  }

  function seleccionarEscenario(id) {
    if (!escenarios.some((item) => item.id === id)) throw new RangeError(`Escenario desconocido: ${id}`);
    ({ lotes, lecturas } = construirEscenario(id, ahora()));
    alarmas = alarmasDemostracion(lotes, id);
    enLinea = id !== 'desconectado';
    fallaConsulta = id === 'error';
    siguienteLote = 10;
    siguienteLectura = 10;
    invalidar();
  }

  seleccionarEscenario(escenario);

  async function consultar() {
    if (demoraMs > 0) await new Promise((resolver) => setTimeout(resolver, demoraMs));
    if (!enLinea) throw errorFuente('offline', 'Fuente local desconectada');
    if (fallaConsulta) throw errorFuente('query', 'La consulta local falló');
  }

  async function getSnapshot() {
    await consultar();
    const loteActivo = seleccionarLote(lotes, 'activo', 'inicio');
    const ultimoCerrado = loteActivo ? null : seleccionarLote(lotes, 'cerrado', 'fin');
    const lectura = seleccionarLectura(lecturas, loteActivo);
    return {
      loteActivo: loteActivo && { ...loteActivo },
      ultimoCerrado: ultimoCerrado && { ...ultimoCerrado },
      lectura: lectura && { ...lectura },
    };
  }

  async function getLotePorId(id) {
    await consultar();
    const fila = lotes.find((lote) => lote.id === id);
    return fila ? { ...fila } : null;
  }

  async function getPaginaAlarmas(loteId, cursor = null) {
    await consultar();
    const filas = alarmas.filter((fila) => fila.lote_id === loteId);
    let inicio = 0;
    if (cursor !== null) {
      const indice = filas.findIndex((fila) => fila.id_cursor === cursor.idCursor && fila.t_lote_s === cursor.tiempoLote);
      if (cursor.loteId !== loteId || indice < 0) throw errorFuente('query', 'Cursor del historial no válido para el lote');
      inicio = indice + 1;
    }
    const eventos = filas.slice(inicio, inicio + 25).map((fila) => ({ ...fila }));
    const ultimo = eventos.at(-1);
    const cursorSiguiente = filas.length > inicio + eventos.length
      ? { loteId, idCursor: ultimo.id_cursor, tiempoLote: ultimo.t_lote_s }
      : null;
    return { eventos, cursorSiguiente };
  }

  function subscribe(onChange) {
    observadores.add(onChange);
    return () => observadores.delete(onChange);
  }

  function publicarLectura() {
    const activo = seleccionarLote(lotes, 'activo', 'inicio');
    if (!activo) return;
    const ultima = seleccionarLectura(lecturas, activo);
    const instante = ahora();
    const tiempoDesdeInicio = activo.inicio == null ? 0 : Math.floor((instante - Date.parse(activo.inicio)) / segundo);
    const tiempo = Math.max(0, tiempoDesdeInicio, (ultima?.t_lote_s ?? -1) + 1);
    const ph = ultima?.ph === 6.1 ? 6.2 : 6.1;
    lecturas.push(medicion(siguienteLectura++, activo.id, tiempo, instante, instante, { ph }));
    invalidar();
  }

  function reenviarLectura() {
    const activo = seleccionarLote(lotes, 'activo', 'inicio');
    const ultima = seleccionarLectura(lecturas, activo);
    if (!ultima || ultima.t_lote_s === 0) return;
    const tiempo = ultima.t_lote_s - 1;
    const yaExiste = lecturas.some((fila) => fila.lote_id === activo.id && fila.t_lote_s === tiempo);
    if (!yaExiste) {
      const instante = ahora();
      lecturas.push(medicion(siguienteLectura++, activo.id, tiempo, instante - 6 * minuto, instante, { ph: 4.2 }));
    }
    invalidar();
  }

  function iniciarLote() {
    const instante = ahora();
    lotes = lotes.map((fila) => fila.estado === 'activo'
      ? { ...fila, estado: 'cerrado', fin: iso(instante) }
      : fila);
    lotes.push(lote(siguienteLote++, instante));
    invalidar();
  }

  function cerrarLote() {
    const activo = seleccionarLote(lotes, 'activo', 'inicio');
    if (!activo) return;
    activo.estado = 'cerrado';
    activo.fin = iso(ahora());
    invalidar();
  }

  function cambiarConexion(online) {
    if (enLinea === online) return;
    enLinea = online;
    invalidar();
  }

  function simularError(activar) {
    if (fallaConsulta === activar) return;
    fallaConsulta = activar;
    invalidar();
  }

  return { getSnapshot, subscribe, getLotePorId, getPaginaAlarmas, seleccionarEscenario, publicarLectura, reenviarLectura, iniciarLote,
    cerrarLote, cambiarConexion, simularError };
}
