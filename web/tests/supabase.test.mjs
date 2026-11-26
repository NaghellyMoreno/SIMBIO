import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { configuracionValida, crearFuenteSupabase } from '../supabase.mjs';
import { crearPostgrestFalso } from './postgrest-falso.mjs';
import {
  crearClienteDispositivo, eventoSimulado, lecturaSimulada, loteSimulado,
} from '../../scripts/simular-esp32.mjs';
import { chatsDe } from '../../scripts/telegram-config.mjs';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const esquema = leer('../../supabase/esquema.sql');

async function conServidor(prueba) {
  const falso = crearPostgrestFalso();
  const url = await falso.iniciar();
  try {
    await prueba({ falso, url, fuente: crearFuenteSupabase({ url, clave: falso.clave }), esp32: crearClienteDispositivo({ url, clave: falso.clave }) });
  } finally {
    await falso.detener();
  }
}

test('valida la configuración del panel', () => {
  assert.equal(configuracionValida(null), false);
  assert.equal(configuracionValida({ url: '', clave: '' }), false);
  assert.equal(configuracionValida({ url: 'https://abc.supabase.co', clave: 'corta' }), false);
  assert.equal(configuracionValida({ url: 'https://abc.supabase.co', clave: 'sb_publishable_0123456789abcdef' }), true);
  assert.throws(() => crearFuenteSupabase({ url: '', clave: '' }), TypeError);
});

test('del ESP32 simulado al snapshot del panel: lote, lecturas, reenvío y cierre', () => conServidor(async ({ falso, fuente, esp32 }) => {
  assert.deepEqual(await fuente.getSnapshot(), { loteActivo: null, ultimoCerrado: null, lectura: null });

  const t0 = Date.parse('2026-11-25T15:00:00Z');
  const lote = loteSimulado(t0);
  assert.match(lote.id, /^MM-20261125-100000$/);   // hora de Colombia, como el firmware
  await esp32.lote(lote);
  let snapshot = await fuente.getSnapshot();
  assert.equal(snapshot.loteActivo.id, lote.id);
  assert.equal(snapshot.lectura, null);

  await esp32.lecturas([lecturaSimulada(lote, 0, t0), lecturaSimulada(lote, 5, t0 + 5000)]);
  await esp32.eventos([eventoSimulado(lote, 1, 0, t0, 'inicio_lote', 'prueba')]);
  snapshot = await fuente.getSnapshot();
  assert.equal(snapshot.lectura.t_lote_s, 5);
  assert.equal(snapshot.lectura.semaforo, 'verde');
  assert.ok(snapshot.lectura.recibido_en);

  // Reenvío tras un corte: el UNIQUE lo ignora y una lectura vieja no reemplaza a la última
  await esp32.lecturas([lecturaSimulada(lote, 5, t0 + 5000, { nivelBajo: true }), lecturaSimulada(lote, 3, t0 + 3000)]);
  snapshot = await fuente.getSnapshot();
  assert.equal(snapshot.lectura.t_lote_s, 5);
  assert.equal(snapshot.lectura.alarmas, 0);
  assert.equal(falso.tablas.lecturas.length, 3);

  await esp32.lecturas([lecturaSimulada(lote, 10, t0 + 10_000, { nivelBajo: true })]);
  snapshot = await fuente.getSnapshot();
  assert.deepEqual([snapshot.lectura.alarmas, snapshot.lectura.semaforo], [1, 'rojo']);

  await esp32.lote({ ...lote, estado: 'cerrado', fin: new Date(t0 + 20_000).toISOString(), duracion_s: 20 });
  snapshot = await fuente.getSnapshot();
  assert.equal(snapshot.loteActivo, null);
  assert.equal(snapshot.lectura, null);
  assert.equal(snapshot.ultimoCerrado.id, lote.id);
  assert.equal(snapshot.ultimoCerrado.uid_rfid, lote.uid_rfid);   // merge-duplicates conserva las columnas
}));

test('elige el lote activo con el orden del contrato', () => conServidor(async ({ fuente, esp32 }) => {
  const base = Date.parse('2026-11-25T15:00:00Z');
  await esp32.lote({ ...loteSimulado(base), id: 'MM-A' });
  await esp32.lote({ ...loteSimulado(base + 60_000), id: 'MM-B' });
  await esp32.lote({ ...loteSimulado(base), id: 'MM-C', inicio: null });
  assert.equal((await fuente.getSnapshot()).loteActivo.id, 'MM-B');   // inicio DESC NULLS LAST
  await esp32.lote({ id: 'MM-B', estado: 'cerrado', fin: new Date(base + 120_000).toISOString() });
  assert.equal((await fuente.getSnapshot()).loteActivo.id, 'MM-A');
}));

test('el firmware rechazado por la llave foránea no rompe el panel', () => conServidor(async ({ esp32, fuente }) => {
  await assert.rejects(esp32.lecturas([lecturaSimulada({ id: 'MM-NO-EXISTE' }, 0, Date.now())]), /HTTP 409/);
  assert.equal((await fuente.getSnapshot()).loteActivo, null);
}));

test('clasifica errores: clave incorrecta es query y sin servidor es offline', async () => {
  const falso = crearPostgrestFalso();
  const url = await falso.iniciar();
  const mala = crearFuenteSupabase({ url, clave: 'sb_publishable_clave_incorrecta_000' });
  await assert.rejects(mala.getSnapshot(), { code: 'query', status: 401 });
  await falso.detener();
  const caida = crearFuenteSupabase({ url, clave: falso.clave });
  await assert.rejects(caida.getSnapshot(), { code: 'offline' });
});

test('envía Authorization solo con claves JWT y nunca escribe', async () => {
  const vistas = [];
  const pedir = async (direccion, opciones) => {
    vistas.push({ direccion, opciones });
    return new Response('[]', { status: 200 });
  };
  await crearFuenteSupabase({ url: 'https://x.supabase.co/', clave: 'sb_publishable_0123456789abcdef', fetch: pedir }).getSnapshot();
  await crearFuenteSupabase({ url: 'https://x.supabase.co', clave: 'eyJhbGciOiJIUzI1NiJ9.abc.def', fetch: pedir }).getSnapshot();
  assert.equal(vistas[0].opciones.headers.Authorization, undefined);
  assert.equal(vistas[0].opciones.headers.apikey, 'sb_publishable_0123456789abcdef');
  assert.equal(vistas.at(-1).opciones.headers.Authorization, 'Bearer eyJhbGciOiJIUzI1NiJ9.abc.def');
  for (const { direccion, opciones } of vistas) {
    assert.equal(opciones.method, undefined);
    assert.match(direccion, /^https:\/\/x\.supabase\.co\/rest\/v1\/lotes\?/);
  }
  const consulta = new URL(vistas[0].direccion).searchParams;
  assert.equal(consulta.get('order'), 'inicio.desc.nullslast,creado_en.desc,id.asc');
  assert.equal(consulta.get('limit'), '1');
  await assert.rejects(
    crearFuenteSupabase({ url: 'https://x.supabase.co', clave: 'sb_publishable_0123456789abcdef', fetch: async () => new Response('{}') }).getSnapshot(),
    { code: 'query' },
  );
});

test('la suscripción consulta cada intervalo y se limpia', () => {
  let tic = null;
  let limpiado = 0;
  const temporizador = {
    setInterval: (fn, ms) => { assert.equal(ms, 10_000); tic = fn; return 1; },
    clearInterval: () => { limpiado++; tic = null; },
    setTimeout, clearTimeout,
  };
  const fuente = crearFuenteSupabase({ url: 'https://x.supabase.co', clave: 'sb_publishable_0123456789abcdef', temporizador, fetch: async () => new Response('[]') });
  let avisos = 0;
  const quitarA = fuente.subscribe(() => avisos++);
  const quitarB = fuente.subscribe(() => avisos++);
  tic();
  assert.equal(avisos, 2);
  quitarA();
  tic();
  assert.equal(avisos, 3);
  quitarB();
  assert.equal(limpiado, 1);
  assert.equal(tic, null);
});

function columnas(tabla) {
  const bloque = esquema.split(`create table if not exists public.${tabla} (\n`)[1].split('\n);')[0];
  return new Set([...bloque.matchAll(/^\s+(\w+)\s+(?:text|timestamptz|boolean|bigint|integer|real)\b/gm)].map(([, c]) => c));
}

function clavesFirmware(funcion) {
  const fuente = leer('../../Simulacion/simbio/registro.cpp');
  const cuerpo = fuente.split(funcion)[1].split('\n}\n')[0];
  return [...cuerpo.matchAll(/(?:d\[|ponerNum\(d, )"(\w+)"/g)].map(([, c]) => c);
}

test('cada campo que envía el firmware existe en el esquema SQL', () => {
  for (const [funcion, tabla] of [['void registrarAhora()', 'lecturas'], ['void evento(', 'eventos'], ['void encolarLote(', 'lotes']]) {
    const claves = clavesFirmware(funcion);
    assert.ok(claves.length > 5, funcion);
    const sql = columnas(tabla);
    for (const clave of claves) assert.ok(sql.has(clave), `${tabla}.${clave} (firmware) no existe en esquema.sql`);
  }
  const simulador = Object.keys(lecturaSimulada({ id: 'x' }, 0, Date.now()));
  assert.deepEqual(new Set(simulador), new Set(clavesFirmware('void registrarAhora()')));
});

test('el script de Telegram reconoce chats privados y grupos', () => {
  const chats = chatsDe([
    { message: { chat: { id: 123, first_name: 'Ana', last_name: 'Ruiz' } } },
    { my_chat_member: { chat: { id: -100987, title: 'Equipo SIMBIO' } } },
    { message: { chat: { id: 456, username: 'operario' } } },
    { edited_message: {} },
  ]);
  assert.deepEqual([...chats], [['123', 'Ana Ruiz'], ['-100987', 'Equipo SIMBIO'], ['456', 'operario']]);
});
