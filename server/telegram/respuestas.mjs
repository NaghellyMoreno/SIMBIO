export class ErrorApi extends Error {
  constructor(estado, codigo) {
    super(codigo)
    this.estado = estado
    this.codigo = codigo
  }
}

export const ok = (cuerpo) => ({ estado: 200, cuerpo })
export const error = (estado, codigo) => ({ estado, cuerpo: { error: codigo } })

export function envolver(metodo, operacion) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    let respuesta
    try {
      if (!metodo.includes(req.method)) {
        res.setHeader('Allow', metodo.join(', '))
        throw new ErrorApi(405, 'metodo_no_permitido')
      }
      respuesta = await operacion(req)
    } catch (fallo) {
      respuesta = fallo instanceof ErrorApi
        ? error(fallo.estado, fallo.codigo)
        : error(503, 'servicio_indisponible')
    }
    res.status(respuesta.estado).json(respuesta.cuerpo)
  }
}

export function cuerpoJson(req) {
  if (req.body && typeof req.body === 'object') return req.body
  try {
    return JSON.parse(req.body)
  } catch {
    throw new ErrorApi(400, 'formato_invalido')
  }
}
