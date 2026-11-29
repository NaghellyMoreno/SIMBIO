// Adaptador de Supabase para el panel en vivo.
// Cumple el mismo contrato que crearFuenteLocal (doc/panel-en-vivo-spec.md):
//   getSnapshot() -> Promise<{ loteActivo, ultimoCerrado, lectura }>
//   subscribe(onChange) -> función de limpieza
// Solo lee por la API REST de PostgREST con la clave pública (anon o
// publishable). Nunca escribe ni da órdenes al prototipo.
// La actualización es por consulta periódica: el esquema no publica `lotes`
// en Realtime y el intervalo por defecto (10 s) cumple el máximo de 60 s.

const ordenActivo = 'inicio.desc.nullslast,creado_en.desc,id.asc';
const ordenCerrado = 'fin.desc.nullslast,creado_en.desc,id.asc';
const columnasLoteHistorial = 'id,estado,inicio,fin,inicio_estimado';
const columnasAlarma = 'id_cursor:id::text,uid_evento,lote_id,t_lote_s,ts,ts_estimada,tipo,detalle';
const ordenAlarma = 't_lote_s.asc.nullslast,id.asc';
const tiposAlarma = 'in.(alarma_critica,aviso,alarma_resuelta)';
const filasPorPagina = 25;

function errorFuente(code, mensaje, detalle = {}) {
  return Object.assign(new Error(mensaje), { code, ...detalle });
}

function cursorValido({ idCursor, tiempoLote }) {
  return typeof idCursor === 'string'
    && /^-?(?:0|[1-9][0-9]{0,18})$/.test(idCursor)
    && BigInt(idCursor) >= -9223372036854775808n
    && BigInt(idCursor) <= 9223372036854775807n
    && (tiempoLote === null || Number.isInteger(tiempoLote));
}

export function configuracionValida(config) {
  return Boolean(config && /^https?:\/\/[^/]+/.test(config.url ?? '') && (config.clave ?? '').length > 20);
}

export function crearFuenteSupabase({
  url,
  clave,
  tokenSesion,
  intervaloMs = 10_000,
  tiempoMaxMs = 10_000,
  fetch: pedir = globalThis.fetch.bind(globalThis),
  temporizador = globalThis,
} = {}) {
  if (!configuracionValida({ url, clave })) throw new TypeError('URL o clave de Supabase no válidas');
  const base = `${url.replace(/\/+$/, '')}/rest/v1/`;
  const encabezados = { apikey: clave, Accept: 'application/json' };
  if (tokenSesion) encabezados.Authorization = `Bearer ${tokenSesion}`;
  else if (clave.startsWith('eyJ')) encabezados.Authorization = `Bearer ${clave}`;

  async function consultarFilas(recurso, parametros) {
    const direccion = `${base}${recurso}?${new URLSearchParams({ select: '*', limit: '1', ...parametros })}`;
    const control = new AbortController();
    const limite = temporizador.setTimeout(() => control.abort(), tiempoMaxMs);
    let respuesta;
    try {
      respuesta = await pedir(direccion, { headers: encabezados, signal: control.signal, cache: 'no-store' });
    } catch (causa) {
      throw errorFuente('offline', 'No se pudo conectar con Supabase', { cause: causa });
    } finally {
      temporizador.clearTimeout(limite);
    }
    if (!respuesta.ok) {
      const texto = await respuesta.text().catch(() => '');
      throw errorFuente('query', `Supabase respondió HTTP ${respuesta.status}`, { status: respuesta.status, detalle: texto });
    }
    const filas = await respuesta.json().catch(() => null);
    if (!Array.isArray(filas)) throw errorFuente('query', 'Respuesta de Supabase no válida');
    return filas;
  }

  async function consultar(recurso, parametros) {
    const filas = await consultarFilas(recurso, parametros);
    return filas[0] ?? null;
  }

  function getLotePorId(id) {
    return consultar('lotes', { id: `eq.${id}`, select: columnasLoteHistorial });
  }

  async function getPaginaAlarmas(loteId, cursor = null) {
    const parametros = {
      select: columnasAlarma,
      lote_id: `eq.${loteId}`,
      tipo: tiposAlarma,
      order: ordenAlarma,
      limit: String(filasPorPagina + 1),
    };
    if (cursor !== null) {
      if (cursor.loteId !== loteId || !cursorValido(cursor)) {
        throw errorFuente('query', 'Cursor del historial no válido para el lote');
      }
      const { idCursor, tiempoLote } = cursor;
      if (tiempoLote === null) {
        parametros.t_lote_s = 'is.null';
        parametros.id = `gt.${idCursor}`;
      } else {
        parametros.or = `(t_lote_s.gt.${tiempoLote},and(t_lote_s.eq.${tiempoLote},id.gt.${idCursor}),t_lote_s.is.null)`;
      }
    }
    const filas = await consultarFilas('eventos', parametros);
    const eventos = filas.slice(0, filasPorPagina);
    let cursorSiguiente = null;
    if (filas.length > filasPorPagina) {
      const ultimo = eventos.at(-1);
      cursorSiguiente = { loteId, idCursor: ultimo.id_cursor, tiempoLote: ultimo.t_lote_s };
      if (!cursorValido(cursorSiguiente)) {
        throw errorFuente('query', 'Supabase devolvió un cursor del historial no válido');
      }
    }
    return { eventos, cursorSiguiente };
  }

  async function getSnapshot() {
    const loteActivo = await consultar('lotes', { estado: 'eq.activo', order: ordenActivo });
    if (loteActivo) {
      const lectura = await consultar('ultima_lectura', { lote_id: `eq.${loteActivo.id}` });
      return { loteActivo, ultimoCerrado: null, lectura };
    }
    const ultimoCerrado = await consultar('lotes', { estado: 'eq.cerrado', order: ordenCerrado });
    return { loteActivo: null, ultimoCerrado, lectura: null };
  }

  const observadores = new Set();
  let reloj = null;

  function subscribe(onChange) {
    observadores.add(onChange);
    if (!reloj) {
      reloj = temporizador.setInterval(() => {
        for (const cambio of observadores) cambio();
      }, intervaloMs);
    }
    return () => {
      observadores.delete(onChange);
      if (observadores.size === 0 && reloj) {
        temporizador.clearInterval(reloj);
        reloj = null;
      }
    };
  }

  return { getSnapshot, subscribe, getLotePorId, getPaginaAlarmas };
}
