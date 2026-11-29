import { iguales } from './autenticacion.mjs'
import { cuerpoJson, error, ok } from './respuestas.mjs'

const formatoLote = /^MM-[0-9]{8}-[0-9]{6}$/
const rutas = {
  lotes: {
    conflicto: 'id',
    fusionar: true,
    campos: 'id uid_rfid proceso dispositivo inicio inicio_estimado fin estado duracion_s aire_min_total dosis_total',
    valida: (fila, dispositivo) => formatoLote.test(fila.id) && fila.dispositivo === dispositivo
  },
  lecturas: {
    conflicto: 'lote_id,t_lote_s',
    campos: 'lote_id t_lote_s ts ts_estimada ph ph_mv temp_liquido temp_ambiente humedad_ambiente nivel_cm volumen_l gas_indice bomba_aire calentador valvula_melaza aire_min_acum dosis_acum setpoint alarmas semaforo',
    valida: (fila) => formatoLote.test(fila.lote_id) && Number.isInteger(fila.t_lote_s) && fila.t_lote_s >= 0
  },
  eventos: {
    conflicto: 'uid_evento',
    campos: 'uid_evento lote_id t_lote_s ts ts_estimada tipo detalle dispositivo',
    valida: (fila, dispositivo) => typeof fila.uid_evento === 'string' &&
      fila.uid_evento.startsWith(`${dispositivo}-`) && fila.dispositivo === dispositivo &&
      (fila.lote_id === null || formatoLote.test(fila.lote_id))
  }
}

export function crearIngesta({ repo, claveWokwi, dispositivo = 'SIMBIO-01' }) {
  return async (req) => {
    if (!claveWokwi || claveWokwi.length < 24) throw new Error('Falta clave de ingesta')
    if (!iguales(req.headers.apikey, claveWokwi)) return error(401, 'credencial_invalida')
    const tabla = req.query?.tabla
    if (!Object.hasOwn(rutas, tabla)) return error(404, 'ruta_invalida')
    const ruta = rutas[tabla]
    if (req.query?.on_conflict !== ruta.conflicto) return error(400, 'conflicto_invalido')
    const filas = cuerpoJson(req)
    const campos = new Set(ruta.campos.split(' '))
    if (!Array.isArray(filas) || !filas.length || filas.length > 20 ||
        JSON.stringify(filas).length > 32000 ||
        !filas.every((fila) => fila && typeof fila === 'object' &&
          Object.keys(fila).every((campo) => campos.has(campo)) && ruta.valida(fila, dispositivo))) {
      return error(400, 'formato_invalido')
    }
    const resolucion = ruta.fusionar ? 'merge' : 'ignore'
    const respuesta = await repo.enviarTelemetria(tabla, ruta.conflicto, filas,
      `resolution=${resolucion}-duplicates,return=minimal`)
    if (respuesta.ok) return ok({ ok: true })
    if ([400, 409, 422].includes(respuesta.status)) return error(respuesta.status, 'registro_rechazado')
    return error(503, 'servicio_indisponible')
  }
}
