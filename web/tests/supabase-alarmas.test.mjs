import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { crearFuenteSupabase } from '../supabase.mjs';
import { crearFuenteLocal } from '../datos.mjs';

const loteId = 'MM-20261128-072126';
const primerId = 9007199254740969n;

function evento(indice, tiempoLote) {
  return {
    id_cursor: String(primerId + BigInt(indice)),
    uid_evento: `SIMBIO-01-3-${indice}`,
    lote_id: loteId,
    t_lote_s: tiempoLote,
    ts: null,
    ts_estimada: null,
    tipo: 'aviso',
    detalle: 'temp_fuera',
  };
}

function fuentePrueba(respuestas) {
  const consultas = [];
  const fuente = crearFuenteSupabase({
    url: 'https://simbio.example',
    clave: 'sb_publishable_prueba_local',
    fetch: async (url, opciones) => {
      consultas.push({ url: new URL(url), opciones });
      const respuesta = respuestas.shift();
      if (respuesta instanceof Error) throw respuesta;
      return respuesta instanceof Response ? respuesta : Response.json(respuesta);
    },
  });
  return { fuente, consultas };
}

test('consulta el lote exacto con los campos del historial y devuelve null si falta', async () => {
  const lote = { id: loteId, estado: 'cerrado' };
  const { fuente, consultas } = fuentePrueba([[lote], []]);
  assert.deepEqual(await fuente.getLotePorId(loteId), lote);
  assert.equal(await fuente.getLotePorId('otro&tipo=eq.aviso'), null);
  const { url, opciones } = consultas[0];
  assert.equal(url.pathname, '/rest/v1/lotes');
  assert.equal(url.searchParams.get('id'), `eq.${loteId}`);
  assert.equal(url.searchParams.get('select'), 'id,estado,inicio,fin,inicio_estimado');
  assert.equal(opciones.method ?? 'GET', 'GET');
  assert.equal(opciones.headers.apikey, 'sb_publishable_prueba_local');
  assert.equal(consultas[1].url.searchParams.get('id'), 'eq.otro&tipo=eq.aviso');
  assert.equal(consultas[1].url.searchParams.has('tipo'), false);
});

test('pagina después de un empate bigint y después de un tiempo nulo', async () => {
  const filas = Array.from({ length: 51 }, (_, indice) => evento(indice, indice < 26 ? 120 : null));
  const { fuente, consultas } = fuentePrueba([filas.slice(0, 26), filas.slice(25, 51), filas.slice(50)]);
  const primera = await fuente.getPaginaAlarmas(loteId);
  const segunda = await fuente.getPaginaAlarmas(loteId, primera.cursorSiguiente);
  const ultima = await fuente.getPaginaAlarmas(loteId, segunda.cursorSiguiente);

  assert.deepEqual([primera.eventos.length, segunda.eventos.length, ultima.eventos.length], [25, 25, 1]);
  assert.deepEqual([...primera.eventos, ...segunda.eventos, ...ultima.eventos], filas);
  assert.equal(ultima.cursorSiguiente, null);
  assert.equal(primera.cursorSiguiente.idCursor, '9007199254740993');
  const [inicio, empate, desconocido] = consultas.map(({ url }) => url.searchParams);
  assert.equal(inicio.get('lote_id'), `eq.${loteId}`);
  assert.equal(inicio.get('tipo'), 'in.(alarma_critica,aviso,alarma_resuelta)');
  assert.equal(inicio.get('limit'), '26');
  assert.equal(inicio.get('order'), 't_lote_s.asc.nullslast,id.asc');
  assert.match(inicio.get('select'), /^id_cursor:id::text,/);
  assert.equal(empate.get('or'), '(t_lote_s.gt.120,and(t_lote_s.eq.120,id.gt.9007199254740993),t_lote_s.is.null)');
  assert.equal(desconocido.get('t_lote_s'), 'is.null');
  assert.equal(desconocido.get('id'), `gt.${segunda.cursorSiguiente.idCursor}`);
});

test('distingue páginas vacías, cursores ajenos y fallas de red o consulta', async () => {
  const { fuente, consultas } = fuentePrueba([[], new Error('Sin red'), new Response(null, { status: 403 })]);
  assert.deepEqual(await fuente.getPaginaAlarmas(loteId), { eventos: [], cursorSiguiente: null });
  await assert.rejects(fuente.getPaginaAlarmas(loteId, { loteId: 'otro', idCursor: '1', tiempoLote: 0 }), { code: 'query' });
  await assert.rejects(fuente.getPaginaAlarmas(loteId, { loteId, idCursor: '9223372036854775808', tiempoLote: 0 }), { code: 'query' });
  assert.equal(consultas.length, 1);
  await assert.rejects(fuente.getPaginaAlarmas(loteId), { code: 'offline' });
  await assert.rejects(fuente.getPaginaAlarmas(loteId), { code: 'query', status: 403 });
});

test('el historial local separa dos lotes y pagina el escenario de demostración', async () => {
  const fuente = crearFuenteLocal({ escenario: 'historial-alarmas', demoraMs: 0 });
  const { loteActivo } = await fuente.getSnapshot();
  const cerrado = await fuente.getLotePorId('MM-20261121-000001');
  assert.equal(cerrado.estado, 'cerrado');
  assert.equal(await fuente.getLotePorId('inexistente'), null);

  const primera = await fuente.getPaginaAlarmas(loteActivo.id);
  const segunda = await fuente.getPaginaAlarmas(loteActivo.id, primera.cursorSiguiente);
  const ultima = await fuente.getPaginaAlarmas(loteActivo.id, segunda.cursorSiguiente);
  const eventos = [...primera.eventos, ...segunda.eventos, ...ultima.eventos];
  assert.deepEqual([primera.eventos.length, segunda.eventos.length, ultima.eventos.length], [25, 25, 2]);
  assert.equal(ultima.cursorSiguiente, null);
  assert.equal(new Set(eventos.map((evento) => evento.uid_evento)).size, 52);
  assert.ok(eventos.every((evento) => evento.lote_id === loteActivo.id));
  assert.ok(BigInt(primera.cursorSiguiente.idCursor) > BigInt(Number.MAX_SAFE_INTEGER));
  assert.ok(ultima.eventos.every((evento) => evento.t_lote_s === null));
  await assert.rejects(fuente.getPaginaAlarmas(cerrado.id, primera.cursorSiguiente), { code: 'query' });
  assert.equal((await fuente.getPaginaAlarmas(cerrado.id)).eventos.length, 2);
});
