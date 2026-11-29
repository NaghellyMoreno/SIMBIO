import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export function iguales(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const izquierda = Buffer.from(a)
  const derecha = Buffer.from(b)
  return izquierda.length === derecha.length && timingSafeEqual(izquierda, derecha)
}

export function idTelegram(id) {
  // Telegram guarantees its user and chat IDs fit in 52 significant bits.
  return Number.isSafeInteger(id) && id > 0 ? String(id) : null
}

export function digerir(valor) {
  return createHash('sha256').update(valor).digest('hex')
}

export function validarInitData(datos, token, ahora) {
  const parametros = new URLSearchParams(datos)
  const claves = [...parametros.keys()]
  if (new Set(claves).size !== claves.length) return null

  const firma = parametros.get('hash')
  const fecha = parametros.get('auth_date')
  if (!/^[a-f0-9]{64}$/.test(firma ?? '') || !/^\d{1,12}$/.test(fecha ?? '')) return null
  const antiguedad = Math.floor(ahora / 1000) - Number(fecha)
  if (antiguedad > 300 || antiguedad < -30) return null

  parametros.delete('hash')
  parametros.sort()
  const cadena = Array.from(parametros, ([clave, valor]) => `${clave}=${valor}`).join('\n')
  const secreto = createHmac('sha256', 'WebAppData').update(token).digest()
  const esperada = createHmac('sha256', secreto).update(cadena).digest('hex')
  if (!iguales(firma, esperada)) return null

  try {
    const usuario = idTelegram(JSON.parse(parametros.get('user'))?.id)
    return usuario ? { usuario, prueba: firma, vencePrueba: new Date((Number(fecha) + 301) * 1000).toISOString() } : null
  } catch {
    return null
  }
}
