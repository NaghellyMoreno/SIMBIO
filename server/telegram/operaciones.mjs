import { randomBytes } from 'node:crypto'
import { digerir, idTelegram, iguales, validarInitData } from './autenticacion.mjs'
import { cuerpoJson, ErrorApi, error, ok } from './respuestas.mjs'

function sesion(req) {
  const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1]
  if (!token) throw new ErrorApi(401, 'sesion_invalida')
  return digerir(token)
}

const codigos = {
  sesion_invalida: 401,
  prueba_invalida: 401,
  acceso_denegado: 403,
  lote_no_disponible: 404,
  limite: 429
}

function resultado(respuesta) {
  if (!respuesta || typeof respuesta !== 'object') throw new Error('Respuesta de persistencia inválida')
  if (!respuesta.error) return ok(respuesta)
  return error(codigos[respuesta.error] ?? 503, respuesta.error)
}

export function crearOperaciones({ repo, tokenBot, secretoWebhook, ahora = Date.now }) {
  return {
    async session(req) {
      if (!tokenBot) throw new Error('Falta token del bot de prueba')
      const datos = cuerpoJson(req)?.initData
      if (typeof datos !== 'string' || !datos || datos.length > 8192) return error(400, 'formato_invalido')

      // In Vercel the proxy overwrites x-vercel-forwarded-for; the verified
      // Telegram user also gets a separate, shared database-backed limit.
      const ip = req.headers['x-vercel-forwarded-for'] ?? req.socket?.remoteAddress ?? 'local'
      const clave = digerir(String(ip).slice(0, 256))
      if (!await repo.rpc('ma1_limitar', { p_clave: `ip:${clave}`, p_maximo: 30 })) {
        return error(429, 'limite')
      }
      const prueba = validarInitData(datos, tokenBot, ahora())
      if (!prueba) return error(401, 'prueba_invalida')
      const token = randomBytes(32).toString('base64url')
      const respuesta = await repo.rpc('ma1_crear_sesion', {
        p_usuario: prueba.usuario,
        p_prueba: prueba.prueba,
        p_vence_prueba: prueba.vencePrueba,
        p_digest: digerir(token)
      })
      const salida = resultado(respuesta)
      return salida.estado === 200 ? ok({ ...salida.cuerpo, token }) : salida
    },

    async registration(req) {
      return resultado(await repo.rpc('ma1_registro', {
        p_digest: sesion(req),
        p_solicitar: req.method === 'POST'
      }))
    },

    async webhook(req) {
      if (!secretoWebhook) throw new Error('Falta secreto del webhook de prueba')
      if (!iguales(req.headers['x-telegram-bot-api-secret-token'], secretoWebhook)) {
        return error(401, 'webhook_invalido')
      }
      const update = cuerpoJson(req)
      const mensaje = update?.message
      const usuario = idTelegram(mensaje?.from?.id)
      const telefono = mensaje?.contact?.phone_number
      if (mensaje?.chat?.type !== 'private' || !usuario ||
          usuario !== idTelegram(mensaje.chat.id) || usuario !== idTelegram(mensaje.contact?.user_id) ||
          !Number.isSafeInteger(update.update_id) || update.update_id < 0 ||
          !Number.isSafeInteger(mensaje.date) || mensaje.date <= 0 || mensaje.date > 8640000000000 ||
          typeof telefono !== 'string' || !/^\+?\d{5,15}$/.test(telefono)) {
        return ok({ ok: true })
      }
      await repo.rpc('ma1_recibir_contacto', {
        p_usuario: usuario,
        p_telefono: telefono,
        p_update: String(update.update_id),
        p_fecha: new Date(mensaje.date * 1000).toISOString()
      })
      return ok({ ok: true })
    },

    async snapshot(req) {
      const digest = sesion(req)
      const lote = req.query?.loteId
      if (lote !== undefined && (typeof lote !== 'string' || !lote || lote.length > 128)) {
        return error(400, 'formato_invalido')
      }
      return resultado(await repo.rpc('ma1_snapshot', {
        p_digest: digest,
        p_lote: lote ?? null
      }))
    }
  }
}
