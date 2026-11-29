import { createHmac } from 'node:crypto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { digerir, validarInitData } from '../autenticacion.mjs'
import { crearIngesta } from '../ingesta.mjs'
import { crearOperaciones } from '../operaciones.mjs'

const tokenBot = 'token-sintetico'
const ahora = 1795840000000
const authDate = ahora / 1000
const usuario = 4503599627370495
const secretoWebhook = 'test_webhook'
const claveWokwi = 'credencial-sintetica-wokwi'
const req = (method, body, headers = {}, query = {}) => ({ method, body, headers, query })

function datosFirmados(fecha = authDate) {
  const campos = [
    ['auth_date', String(fecha)],
    ['query_id', 'caso de prueba'],
    ['user', JSON.stringify({ id: usuario, first_name: 'Prueba + & niño' })]
  ]
  const secreto = createHmac('sha256', 'WebAppData').update(tokenBot).digest()
  const firma = createHmac('sha256', secreto).update(campos.map((par) => par.join('=')).join('\n')).digest('hex')
  return new URLSearchParams([...campos.reverse(), ['hash', firma]]).toString()
}

test('autentica datos crudos y rechaza duplicados, manipulación y fechas fuera de ventana', () => {
  const datos = datosFirmados()
  assert.equal(validarInitData(datos, tokenBot, ahora).usuario, String(usuario))
  assert.equal(validarInitData(datos + '&auth_date=1', tokenBot, ahora), null)
  assert.equal(validarInitData(datos.replace('caso', 'otro'), tokenBot, ahora), null)
  assert.equal(validarInitData(datosFirmados(authDate - 301), tokenBot, ahora), null)
  assert.equal(validarInitData(datosFirmados(authDate + 31), tokenBot, ahora), null)
  assert.ok(validarInitData(datosFirmados(authDate - 300), tokenBot, ahora))
  assert.ok(validarInitData(datosFirmados(authDate + 30), tokenBot, ahora))
})

test('emite token opaco y pasa solo su digest, controla repetición y rate limit', async () => {
  const llamadas = []
  let intento = 0
  const repo = { async rpc(funcion, args) {
    llamadas.push([funcion, args])
    if (funcion === 'ma1_limitar') return ++intento < 3
    if (funcion === 'ma1_crear_sesion' && intento === 2) return { error: 'prueba_invalida' }
    return { estado: 'pendiente', expiresAt: '2026-11-28T12:00:00Z' }
  } }
  const api = crearOperaciones({ repo, tokenBot, ahora: () => ahora })
  const peticion = req('POST', { initData: datosFirmados() })
  const primera = await api.session(peticion)
  assert.equal(primera.estado, 200)
  assert.equal(primera.cuerpo.token.length, 43)
  assert.equal(llamadas[1][1].p_digest, digerir(primera.cuerpo.token))
  assert.equal(llamadas[1][1].p_usuario, String(usuario))
  assert.equal((await api.session(peticion)).estado, 401)
  assert.equal((await api.session(peticion)).estado, 429)
})

test('contacto recibido requiere webhook autenticado y el mismo usuario del chat', async () => {
  const llamadas = []
  const repo = { async rpc(...args) { llamadas.push(args); return true } }
  const api = crearOperaciones({ repo, secretoWebhook })
  const body = {
    update_id: 123,
    message: { from: { id: usuario }, chat: { id: usuario, type: 'private' },
      date: authDate, contact: { user_id: 567, phone_number: '+573000000000' } }
  }
  const headers = { 'x-telegram-bot-api-secret-token': secretoWebhook }
  assert.equal((await api.webhook(req('POST', body))).estado, 401)
  assert.equal((await api.webhook(req('POST', body, headers))).estado, 200)
  assert.equal(llamadas.length, 0)
  body.message.contact.user_id = usuario
  assert.equal((await api.webhook(req('POST', body, headers))).estado, 200)
  assert.equal(llamadas[0][0], 'ma1_recibir_contacto')
  assert.equal(llamadas[0][1].p_usuario, String(usuario))
  assert.equal(llamadas[0][1].p_update, '123')
})

test('snapshot pasa sesión y lote al único RPC que aplica permisos', async () => {
  const token = 'a'.repeat(43)
  const repo = { async rpc(funcion, args) {
    assert.equal(funcion, 'ma1_snapshot')
    assert.equal(args.p_digest, digerir(token))
    return { error: args.p_lote ? 'lote_no_disponible' : 'acceso_denegado' }
  } }
  const api = crearOperaciones({ repo })
  await assert.rejects(api.snapshot(req('GET')), { estado: 401 })
  const headers = { authorization: `Bearer ${token}` }
  assert.equal((await api.snapshot(req('GET', null, headers, { loteId: 'ajeno' }))).estado, 404)
  assert.equal((await api.snapshot(req('GET', null, headers))).estado, 403)
})

test('ingesta Wokwi conserva contrato de reenvío y rechaza campos privilegiados', async () => {
  const llamadas = []
  const repo = { async enviarTelemetria(...args) { llamadas.push(args); return { ok: true } } }
  const ingesta = crearIngesta({ repo, claveWokwi })
  const query = { tabla: 'lecturas', on_conflict: 'lote_id,t_lote_s' }
  const filas = [{ lote_id: 'MM-20261128-123456', t_lote_s: 0, ph: null }]
  assert.equal((await ingesta(req('POST', filas, {}, query))).estado, 401)
  const headers = { apikey: claveWokwi }
  assert.equal((await ingesta(req('POST', [{ ...filas[0], recibido_en: 'ayer' }], headers, query))).estado, 400)
  assert.equal((await ingesta(req('POST', filas, headers, query))).estado, 200)
  assert.deepEqual(llamadas, [['lecturas', 'lote_id,t_lote_s', filas, 'resolution=ignore-duplicates,return=minimal']])
})
